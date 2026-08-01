# ASP.NET Core Minimal API Migration Plan (Auction System)

This plan details the migration of the Auction System prototype backend from a mock, file-based Next.js API layer (`src/lib/db.js` / `src/lib/db.json`) to a production-ready **ASP.NET Core Minimal API** backend using **Entity Framework Core**, **SignalR** (for real-time updates), and a relational database (e.g., PostgreSQL).

## User Review Required

> [!IMPORTANT]
> **Database Selection:** We propose using **PostgreSQL** as the default relational database provider via `Npgsql.EntityFrameworkCore.PostgreSQL`, as it is highly compatible with Docker, standard hosting platforms, and modern .NET applications.
>
> **Authentication Method:** We recommend replacing the mock client-side user switching with a stateless **JWT (JSON Web Token) authentication** mechanism, mapped to a secure C# class structure. For local testing, we can keep a developer endpoint to generate mock tokens for different roles (`buyer`, `seller`, `admin`).
>
> **Real-time Engine:** By using **SignalR**, we will eliminate the client-side 1.5s short polling. SignalR will push new bids, sniper protection extensions, and invoice notifications to the React frontend immediately.

## Open Questions

> [!WARNING]
> 1. **Do you have a preferred relational database?** (e.g., PostgreSQL, SQL Server, SQLite for local testing). We will configure PostgreSQL by default, but EF Core makes it easy to switch.
> 2. **Authentication Infrastructure:** Should we set up a lightweight local JWT implementation, or integrate with an external Identity Provider (e.g., Auth0, Microsoft Entra, or standard ASP.NET Core Identity)?
> 3. **Run Configuration:** Would you like a `docker-compose.yml` to spin up PostgreSQL and the backend API, or should we run the database and api bare-metal locally?

---

## Proposed Changes

We will introduce a new backend service under a `/backend` directory at the root of the workspace. This isolates the backend logic from the Next.js React frontend code, turning the project into a standard decoupled full-stack application.

```mermaid
graph LR
    NextJS[Next.js Frontend] -->|HTTP REST / JWT| MinimalAPI[ASP.NET Core Minimal API]
    NextJS <-->|WebSockets / SignalR| Hub[AuctionHub]
    MinimalAPI -->|EF Core / LINQ| DB[(PostgreSQL Database)]
    BackgroundWorker[Background Expiration Worker] -->|Sweeps Expired Lots| DB
    BackgroundWorker -->|Triggers Push| Hub
```

### [NEW] Backend Web API

#### [NEW] [Program.cs](file:///d:/antigravity/auction%20prototype/backend/Program.Program.cs)
Configure the ASP.NET Core WebApplication host, dependencies, CORS, database contexts, background workers, SignalR hubs, and Minimal API routes.

#### [NEW] [backend.csproj](file:///d:/antigravity/auction%20prototype/backend/backend.csproj)
Define the project file targeting `.NET 8` / `.NET 9` and including required NuGet packages:
- `Microsoft.EntityFrameworkCore.Design`
- `Npgsql.EntityFrameworkCore.PostgreSQL`
- `Microsoft.AspNetCore.SignalR.Core`
- `Microsoft.AspNetCore.Authentication.JwtBearer`

#### [NEW] [appsettings.json](file:///d:/antigravity/auction%20prototype/backend/appsettings.json)
Configure database connection strings, CORS origins, JWT secrets, and logging levels.

---

### [NEW] Data Layer & Relational Schema (EF Core)

#### [NEW] [User.cs](file:///d:/antigravity/auction%20prototype/backend/Models/User.cs)
Represents application users and roles.
```csharp
namespace AuctionSystem.Api.Models;

public class User
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = "buyer"; // "buyer" | "seller" | "admin"
    public string? IdNumber { get; set; }
}
```

#### [NEW] [Listing.cs](file:///d:/antigravity/auction%20prototype/backend/Models/Listing.cs)
Represents auction items. Includes concurrency fields and relational navigation properties.
```csharp
using System.ComponentModel.DataAnnotations;

namespace AuctionSystem.Api.Models;

public class Listing
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Image { get; set; } = string.Empty;
    public decimal ReservePrice { get; set; }
    public decimal StartingBid { get; set; }
    public decimal CurrentBid { get; set; }
    public string? HighBidderId { get; set; }
    public User? HighBidder { get; set; }
    public DateTime StartTime { get; set; }
    public DateTime EndTime { get; set; }
    public string SellerId { get; set; } = string.Empty;
    public User? Seller { get; set; }
    public string Status { get; set; } = "active"; // "active" | "closed"
    
    [ConcurrencyCheck]
    public int Version { get; set; } = 1;

    public ICollection<Bid> Bids { get; set; } = new List<Bid>();
    public ICollection<AutoBid> AutoBids { get; set; } = new List<AutoBid>();
}
```

#### [NEW] [Bid.cs](file:///d:/antigravity/auction%20prototype/backend/Models/Bid.cs)
Represents auction bids (manual or proxy bids).
```csharp
namespace AuctionSystem.Api.Models;

public class Bid
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string ListingId { get; set; } = string.Empty;
    public Listing? Listing { get; set; }
    public string UserId { get; set; } = string.Empty;
    public User? User { get; set; }
    public decimal Amount { get; set; }
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
    public bool IsAutoBid { get; set; }
}
```

#### [NEW] [AutoBid.cs](file:///d:/antigravity/auction%20prototype/backend/Models/AutoBid.cs)
Represents maximum automatic proxy bids registered by users.
```csharp
namespace AuctionSystem.Api.Models;

public class AutoBid
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string ListingId { get; set; } = string.Empty;
    public Listing? Listing { get; set; }
    public string UserId { get; set; } = string.Empty;
    public User? User { get; set; }
    public decimal MaxAmount { get; set; }
}
```

#### [NEW] [Invoice.cs](file:///d:/antigravity/auction%20prototype/backend/Models/Invoice.cs)
Created when an auction closes with a winner.
```csharp
namespace AuctionSystem.Api.Models;

public class Invoice
{
    public string Id { get; set; } = string.Empty;
    public string AuctionId { get; set; } = string.Empty;
    public Listing? Auction { get; set; }
    public string BuyerId { get; set; } = string.Empty;
    public User? Buyer { get; set; }
    public decimal FinalBidPrice { get; set; }
    public decimal Commission { get; set; }
    public decimal Vat { get; set; }
    public decimal TotalAmount { get; set; }
    public string Status { get; set; } = "unpaid"; // "unpaid" | "paid"
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
```

#### [NEW] [Watchlist.cs](file:///d:/antigravity/auction%20prototype/backend/Models/Watchlist.cs)
Junction table mapping users to watched listings.
```csharp
namespace AuctionSystem.Api.Models;

public class Watchlist
{
    public string UserId { get; set; } = string.Empty;
    public User? User { get; set; }
    public string ListingId { get; set; } = string.Empty;
    public Listing? Listing { get; set; }
}
```

#### [NEW] [AuctionDbContext.cs](file:///d:/antigravity/auction%20prototype/backend/Data/AuctionDbContext.cs)
Entity Framework database context.
- Configures composite keys for `Watchlist`.
- Maps relationships and cascade behaviors.
- Sets database indexes, such as a composite index on `(ListingId, Amount)` for `Bid` to optimize retrieval.

---

### [NEW] Business Services & Workflows

#### [NEW] [BiddingService.cs](file:///d:/antigravity/auction%20prototype/backend/Services/BiddingService.cs)
Implements all core auction mechanics from `db.js` using atomic operations, handling:
1. **Dynamic Bid Increments:**
   ```csharp
   public decimal GetMinIncrement(decimal currentBid)
   {
       if (currentBid < 500) return 50;
       if (currentBid < 2000) return 100;
       if (currentBid < 10000) return 250;
       return 500;
   }
   ```
2. **Sniper Protection:**
   Extends `EndTime` to exactly 2 minutes from the current time if a bid is placed in the final 2 minutes.
3. **Proxy Bidding Engine:**
   Porting the automated bid-matching logic (comparing new bids against existing max proxy configurations, placing automated counter-bids, updating database state).
4. **Concurrency Controls:**
   We will support two strategies for concurrency during peak traffic:
   - **Optimistic Concurrency Control (OCC):** Handles concurrency via EF Core version tokens (`[ConcurrencyCheck] Version`). Throws `DbUpdateConcurrencyException` when a parallel bid beats the current request.
   - **Pessimistic Locking:** Resolves bids using Postgres row locks:
     ```csharp
     using var tx = await _db.Database.BeginTransactionAsync();
     var lot = await _db.Listings
         .FromSqlRaw("SELECT * FROM \"Listings\" WHERE \"Id\" = {0} FOR UPDATE", auctionId)
         .SingleOrDefaultAsync();
     ```

#### [NEW] [AuctionExpirationWorker.cs](file:///d:/antigravity/auction%20prototype/backend/Services/AuctionExpirationWorker.cs)
An ASP.NET Core `IHostedService` (Background Worker) that runs continuously.
- Checks database every 5 seconds for listings where `EndTime` has elapsed and `Status == "active"`.
- Marks listings as `closed`.
- Generates `Invoice` entries for lots containing bids:
  - `Commission = FinalBidPrice * 0.10M`
  - `Vat = Commission * 0.15M`
  - `TotalAmount = FinalBidPrice + Commission + Vat`
- Broadcasts the close event to all active clients via SignalR to trigger immediate UI state transitions.

#### [NEW] [AuctionHub.cs](file:///d:/antigravity/auction%20prototype/backend/Hubs/AuctionHub.cs)
SignalR real-time websocket endpoint. Broadcaster for bid updates, timeline extensions, and auction close events.

---

### [NEW] API Routes & Controller Endpoints

Mapped directly in `Program.cs` for minimal overhead:

- **Auctions:**
  - `GET /api/auctions` - Lists active auctions.
  - `GET /api/auctions/{id}` - Details of a single lot with bid history.
  - `POST /api/auctions` - Creates a listing (Sellers only).
  - `POST /api/auctions/{id}/bid` - Submits a bid (manual or auto-bid update).
  - `POST /api/auctions/{id}/auto-bid` - Configures/updates maximum proxy bid.
  - `POST /api/auctions/{id}/watch` - Toggles watchlist for listing.
- **Invoices:**
  - `GET /api/invoices` - Returns outstanding invoices for the authenticated user.
  - `POST /api/invoices/{id}/pay` - Records payment on invoice.
- **Utility:**
  - `POST /api/reset` - flushes tables and seeds mock dataset (equivalent to `resetDatabase()` in `db.js`).

---

### [MODIFY] Next.js Client Adaptation

#### [MODIFY] [AuctionContext.js](file:///d:/antigravity/auction%20prototype/src/context/AuctionContext.js)
Update state management:
1. **Initialize SignalR Connection:** Install `@microsoft/signalr` package and connect to `http://localhost:5000/hubs/auctions`.
2. **Listen to Events:** Update local state reactively upon receiving events:
   - `ReceiveBid(auctionId, bidderId, amount, bids)`
   - `AuctionExtended(auctionId, newEndTime)`
   - `AuctionClosed(auctionId, invoice)`
3. **Redirect Fetch Calls:** Redirect all API calls away from internal `/api/*` routes to backend API endpoints (e.g. `process.env.NEXT_PUBLIC_API_URL`).

---

## Networking & Distributed Architecture Brainstorming

Since this system needs to scale seamlessly from a simple **monolithic setup** (for single-node deployment / local development) to a fully **distributed cloud-native system** (for handling heavy spikes in auction traffic), we propose a dual-mode architectural blueprint.

### 1. Monolithic Architecture (Single-Node / Local Dev)
In this mode, the system runs as a single ASP.NET Core process. It is highly cost-effective and simple to deploy.

- **Networking:**
  - Clients connect directly to the Web API via HTTPS.
  - A single SignalR hub manages in-memory WebSocket connections.
  - The `AuctionExpirationWorker` runs locally as an ASP.NET Core `IHostedService` on a timed interval.
- **Data Persistence:**
  - Local PostgreSQL or SQLite database.
  - Concurrency is resolved via standard Entity Framework Optimistic Concurrency Control (OCC) or in-memory transaction locks.

### 2. Distributed Architecture (Multi-Node / High Scale)
When traffic scales (especially in the last minutes of high-value auctions), we scale the Web API horizontally.

```mermaid
graph TD
    Client[Next.js Client App] -->|HTTPS / WSS| ALB[Application Load Balancer / Ingress]
    ALB --> API1[API Node 1]
    ALB --> API2[API Node 2]
    
    API1 <-->|Pub/Sub sticky sessions| RedisBackplane[(Redis Hub Backplane)]
    API2 <-->|Pub/Sub sticky sessions| RedisBackplane
    
    API1 -->|OCC / Write| DB[(PostgreSQL Primary)]
    API2 -->|OCC / Write| DB
    
    API1 -.->|Read| DBReplica[(PostgreSQL Read Replica)]
    API2 -.->|Read| DBReplica
    
    Worker[Distributed Worker Node] -->|Distributed Lock| DB
    RedisBackplane --> Worker
```

- **SignalR Backplane (Redis Hub):**
  - WebSockets require sticky sessions on load balancers, or a backplane to sync messages across server instances.
  - We will integrate `Microsoft.AspNetCore.SignalR.StackExchangeRedis`. When a bid is placed on Node 1, it publishes to the Redis backplane, which broadcasts the event to clients connected to Node 2.
- **Distributed Expiration Scheduling:**
  - Running a local `BackgroundService` on multiple API nodes would result in race conditions (multiple servers trying to close the same auction and generating duplicate invoices).
  - **Solution:** We will use **RedLock.net** (Distributed locks via Redis) to ensure only one node executes the expiration sweep at any given second, OR delegate the expiration sweep to a dedicated single-instance background worker pod, OR use a distributed scheduler like **Hangfire** or **Quartz.NET** backed by the database.
- **Database Scaling (Read/Write Split):**
  - Since >90% of auction traffic is catalog browsing and viewing (`GET /api/auctions`), we configure EF Core with two connection strings:
    - **Write Connection:** Directs bidding, user registration, and invoicing writes to the Primary DB.
    - **Read Connection:** Directs catalog queries to Read Replicas.
- **Optimistic Concurrency Control (OCC) vs. Distributed Locks:**
  - Standard OCC (`[ConcurrencyCheck]`) is fine for moderate loads. Under heavy concurrent bid storms, we can leverage **Redis-based Distributed Locks** (`RedLock.net`) on the specific auction ID (`lock:auction:{id}`) before executing the proxy bidding service, guaranteeing serializable transaction execution without hammering PostgreSQL locks.

---

## Verification Plan

### Automated Tests

### Manual Verification
1. **Concurrency Testing:**
   - Use mock HTTP requests concurrently to verify transaction isolation and optimistic/pessimistic locking.
2. **SignalR Validation:**
   - Open two distinct browser sessions (Buyer A and Buyer B) and verify that bids placed in session A propagate to session B's UI instantly without page reload or polling network activities.
3. **Background Expiration Worker Verification:**
   - Set an auction lot `endTime` to 10 seconds in the future.
   - Verify that exactly at expiry, status transitions to `closed` in database and UI, and an invoice is generated automatically.
