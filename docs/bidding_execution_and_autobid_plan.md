# Bidding Execution Flow & Automatic Proxy Auto-Bid Plan

This document details the exact execution flow of the Auction System bidding engine, including optimistic concurrency control, sniper protection, and real-time WebSocket pushes via SignalR. It also presents a technical architecture plan to make multi-user proxy auto-bidding resolve automatically and instantly up to the winning limit.

---

## Part 1: Comprehensive Bidding Execution Flow

The sequence diagram below demonstrates what happens from the moment a user clicks **"Submit Direct Bid"** on the React frontend to the backend ASP.NET Core Minimal API execution and SignalR WebSocket notification.

```mermaid
sequenceDiagram
    autonumber
    actor Buyer as Buyer (React Client)
    participant Context as AuctionContext (SignalR + Fetch)
    participant API as ASP.NET Core Minimal API
    participant Engine as BiddingService.cs
    participant DB as SQLite / PostgreSQL (EF Core)
    participant Hub as AuctionHub (SignalR WebSockets)
    actor Others as Other Active Buyers

    Buyer->>Context: Click "Submit Direct Bid" (Amount, Version)
    Context->>API: POST /api/auctions/{id}/bid (Payload: userId, amount, expectedVersion)
    
    API->>Engine: PlaceBidAsync(auctionId, userId, amount, expectedVersion)
    Engine->>DB: Begin Transaction (IsolationLevel)
    Engine->>DB: SELECT * FROM Listings WHERE Id = auctionId (Include Bids, AutoBids)
    
    alt Version Mismatch (Concurrency Conflict)
        Engine-->>API: Throw DbUpdateConcurrencyException
        API-->>Context: HTTP 409 Conflict ("Another bid has been registered. Please refresh.")
        Context-->>Buyer: Trigger TanStack Query Invalidation & Alert User
    else Version Matches & Listing Active
        Note over Engine,DB: 1. Validate Amount >= CurrentBid + MinIncrement<br/>2. Check Sniper Protection (Time Remaining <= 2 mins)
        
        alt Sniper Protection Triggered
            Engine->>Engine: Extend Listing.EndTime by +2 minutes
        end

        Note over Engine,DB: 3. Evaluate Active Competing Auto-Bids

        alt Active Competing Auto-Bid Exists & Max > User Amount
            Engine->>Engine: Calculate Counter-Bid = User Amount + Increment (Cap at Auto-Bid Max)
            Engine->>DB: INSERT User Bid Record & INSERT Auto-Counter Bid Record
            Engine->>DB: UPDATE Listing (CurrentBid = CounterBid, HighBidderId = AutoBidUser, Version = Version + 1)
        else User Amount >= Competing Auto-Bid Max
            Engine->>DB: INSERT Beaten Auto-Bid Final Record & INSERT User Bid Record
            Engine->>DB: DELETE Beaten AutoBid Record
            Engine->>DB: UPDATE Listing (CurrentBid = User Amount, HighBidderId = User, Version = Version + 1)
        else No Competing Auto-Bids
            Engine->>DB: INSERT User Bid Record
            Engine->>DB: UPDATE Listing (CurrentBid = User Amount, HighBidderId = User, Version = Version + 1)
        end

        Engine->>DB: Commit Transaction
        Engine-->>API: Return BidResult (Success, NewCurrentBid, HighBidder, SniperTriggered)
        
        API->>Hub: BroadcastToGroupAsync(auctionId, "ReceiveBid", BidData)
        Hub-->>Others: WebSocket Push: Live Bid Update
        
        API-->>Context: HTTP 200 OK (BidResult)
        Context-->>Buyer: Update Local State / Query Cache
    end
```

---

## Part 2: Detailed Step-by-Step Bidding Engine Mechanics

### 1. Dynamic Increment Calculation
Instead of a fixed increment, the minimum required bid increment scales dynamically based on the current price tier:

| Current Price Tier | Min Increment | Next Required Minimum |
| :--- | :--- | :--- |
| **R 0.00 – R 499.99** | **R 50.00** | CurrentBid + R 50 |
| **R 500.00 – R 1,999.99** | **R 100.00** | CurrentBid + R 100 |
| **R 2,000.00 – R 9,999.99** | **R 250.00** | CurrentBid + R 250 |
| **R 10,000.00+** | **R 500.00** | CurrentBid + R 500 |

### 2. Sniper Protection (Anti-Sniping Engine)
- If a bid is submitted when the time remaining on the listing is **$\le$ 2 minutes (120 seconds)**:
  - `Listing.EndTime` is automatically extended by **+2 minutes** from the current timestamp (`now.AddMinutes(2)`).
  - The `SniperTriggered` flag is returned in the response payload and pushed via SignalR so all connected web clients extend their countdown timers in real time.

### 3. Optimistic Concurrency Control (OCC)
- Every `Listing` contains a `Version` integer property marked with `[ConcurrencyCheck]`.
- When a bid request arrives, EF Core issues:
  ```sql
  UPDATE Listings 
  SET CurrentBid = @newBid, HighBidderId = @userId, Version = Version + 1 
  WHERE Id = @id AND Version = @expectedVersion;
  ```
- If another user's bid completed a millisecond earlier, `Version` in the DB will have already incremented. The SQL statement returns 0 rows updated, triggering a `DbUpdateConcurrencyException`. The transaction is rolled back cleanly.

### 4. Self-Bidding Prevention
- Sellers are strictly prohibited from bidding on their own listings.
- When a bid request is received by the backend, the bidding engine performs a validation check:
  ```csharp
  if (lot.SellerId == userId)
      throw new InvalidOperationException("Sellers cannot bid on their own items");
  ```
- This check is applied to both manual bids and auto-bid setup requests. If the condition is met, an error response is returned to the client and no bid transaction is processed.

---

## Part 3: Architecture Plan for Automatic Multi-User Proxy Auto-Bidding

### The Challenge with Multi-User Auto-Bids
Currently, when User A sets an Auto-Bid (Max $R5,000$) and User B subsequently sets an Auto-Bid (Max $R7,000$), single-pass evaluation outbids the current price, but does not execute an immediate proxy battle between User A and User B until another manual bid triggers the service.

### Proposed Automated Proxy Resolver Architecture

```mermaid
flowchart TD
    Start[User Sets or Updates Auto-Bid] --> Lock[Acquire Transaction Lock on Listing]
    Lock --> Fetch[Fetch All Active Auto-Bids for Listing sorted by MaxAmount DESC]
    Fetch --> CheckCount{Active Auto-Bids Count?}
    
    CheckCount -->|0 or 1| SingleAuto[Apply standard bid up to starting/current price + 1 increment]
    CheckCount -->|>= 2 Auto-Bids| ProxyBattle[Execute Automated Multi-Proxy Resolution]
    
    ProxyBattle --> Identify[Top Bidder = 1st MaxAmount<br/>Runner-Up = 2nd MaxAmount]
    
    Identify --> Compare{Top Max vs Runner-Up Max}
    
    Compare -->|Top Max == Runner-Up Max| EqualMax[Set Winning Bid = Top Max<br/>High Bidder = 1st Registered User<br/>Remove 2nd Auto-Bid]
    Compare -->|Top Max > Runner-Up Max| TopWins[Calculate Winning Price = RunnerUp.MaxAmount + Increment<br/>Capped at Top.MaxAmount<br/>High Bidder = 1st Max User<br/>Remove Runner-Up & All Inferior Auto-Bids]
    
    EqualMax --> WriteHistory[Record Audit Bids for Both Users]
    TopWins --> WriteHistory
    
    WriteHistory --> Commit[Commit Transaction & Broadcast SignalR Push]
```

### Technical Blueprint & Code Refactoring Plan

To implement automatic instant resolution across any number of registered proxy auto-bids, we refactor `BiddingService.cs` with an explicit `ResolveProxyBidsAsync` algorithm:

```csharp
public async Task<BidResult> ResolveProxyBidsAsync(string auctionId)
{
    var lot = await _db.Listings
        .Include(l => l.AutoBids)
        .FirstOrDefaultAsync(l => l.Id == auctionId);

    if (lot == null || !lot.AutoBids.Any()) return null;

    // Sort all registered proxy auto-bids by MaxAmount descending, then by Timestamp ascending (first-come priority)
    var sortedAutoBids = lot.AutoBids
        .OrderByDescending(ab => ab.MaxAmount)
        .ThenBy(ab => ab.Id) // tie-breaker
        .ToList();

    var topAutoBid = sortedAutoBids[0];
    
    if (sortedAutoBids.Count == 1)
    {
        // Only one auto-bidder exists. Ensure they are leading by 1 increment over current bid
        var currentPrice = lot.CurrentBid > 0 ? lot.CurrentBid : lot.StartingBid;
        var minInc = GetMinIncrement(currentPrice);
        var requiredBid = lot.CurrentBid > 0 ? lot.CurrentBid + minInc : lot.StartingBid;

        if (lot.HighBidderId != topAutoBid.UserId && topAutoBid.MaxAmount >= requiredBid)
        {
            var bidAmount = Math.Min(requiredBid, topAutoBid.MaxAmount);
            lot.CurrentBid = bidAmount;
            lot.HighBidderId = topAutoBid.UserId;
            lot.Version += 1;

            _db.Bids.Add(new Bid {
                Id = Guid.NewGuid().ToString(),
                ListingId = auctionId,
                UserId = topAutoBid.UserId,
                Amount = bidAmount,
                Timestamp = DateTime.UtcNow,
                IsAutoBid = true
            });
        }
    }
    else
    {
        // Two or more competing auto-bids exist! Execute instant mathematical proxy war
        var runnerUpAutoBid = sortedAutoBids[1];

        // The winning price is Runner-Up's MaxAmount + 1 Dynamic Increment (capped at Top Auto-Bid's MaxAmount)
        var runnerUpMax = runnerUpAutoBid.MaxAmount;
        var inc = GetMinIncrement(runnerUpMax);
        var winningPrice = Math.Min(runnerUpMax + inc, topAutoBid.MaxAmount);

        // 1. Record Runner-Up's max as a historical bid entry
        _db.Bids.Add(new Bid {
            Id = Guid.NewGuid().ToString(),
            ListingId = auctionId,
            UserId = runnerUpAutoBid.UserId,
            Amount = runnerUpMax,
            Timestamp = DateTime.UtcNow.AddMilliseconds(-50),
            IsAutoBid = true
        });

        // 2. Record Top Bidder's winning counter-bid
        _db.Bids.Add(new Bid {
            Id = Guid.NewGuid().ToString(),
            ListingId = auctionId,
            UserId = topAutoBid.UserId,
            Amount = winningPrice,
            Timestamp = DateTime.UtcNow,
            IsAutoBid = true
        });

        // 3. Update Listing
        lot.CurrentBid = winningPrice;
        lot.HighBidderId = topAutoBid.UserId;
        lot.Version += 1;

        // 4. Remove all beaten auto-bids (all auto-bids except topAutoBid)
        foreach (var beaten in sortedAutoBids.Skip(1))
        {
            _db.AutoBids.Remove(beaten);
        }
    }

    await _db.SaveChangesAsync();
    return new BidResult(true, lot.HighBidderId, lot.CurrentBid, false, false, "Proxy auto-bids evaluated automatically.");
}
```

### Expected Behavior After Implementing Plan:

1. **User A sets Auto-Bid (Max R5,000):**
   - Current price: R1,000.
   - User A becomes high bidder at R1,000.
2. **User B sets Auto-Bid (Max R7,000):**
   - System evaluates User A ($R5,000$) vs User B ($R7,000$).
   - Dynamically calculates increment on $R5,000$ (which is $R250$).
   - System records User A's final bid history entry at $R5,000$.
   - System records User B's winning bid entry at $R5,250$ ($5000 + 250$).
   - User A's Auto-Bid is removed; User B's Auto-Bid remains active up to $R7,000$.
   - SignalR pushes a single instant WebSocket update to all connected clients!
