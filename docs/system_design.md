# System Design & Architecture: Auctions Trading SA Commercial Liquidation Auction Platform

> **Status: Live MVP** — This document reflects the current implemented state of the system. The backend migration to ASP.NET Core Minimal APIs is complete. SQLite is the active database provider for the MVP. See Section 7 for the PostgreSQL/MySQL production migration roadmap.

This document provides a detailed overview of the system architecture, data models, workflows, and core business logic for the **Auctions Trading SA System** — a premium real-time commercial liquidation auction platform operating on an **Admin-Managed On-Site Physical Consignment Model**.

---

## 1. High-Level Architectural Overview

The application is structured as a decoupled full-stack application. The Client Layer (Next.js / React) communicates with the **Backend API Layer (ASP.NET Core Minimal APIs)** via HTTP REST endpoints for state mutations and establishes a persistent **SignalR WebSocket Connection** to receive real-time push notifications. Data persistence is managed using **Entity Framework Core** with a relational database (SQLite/PostgreSQL).

### System Components & Data Flow

```mermaid
graph TD
    subgraph Client Layer (React / Next.js)
        UI[Pages & Custom Components] --> |Consumes Context| AC[AuctionContext Provider]
        AC --> |HTTP REST Actions| API_Gate[ASP.NET Core Minimal APIs]
        AC <--> |Real-Time Event Stream| SignalR_Hub[SignalR AuctionHub]
    end

    subgraph Backend API Layer (ASP.NET Core Monolith)
        API_Gate --> |Bidding / Proxy Engines| BS[BiddingService]
        API_Gate --> |Direct DB Actions| DBContext[AuctionDbContext]
        
        BackgroundWorker[AuctionExpirationWorker] --> |Continuous Expiration Sweep 5s| DBContext
        BackgroundWorker --> |Broadcast Close Events| SignalR_Hub
        BS --> |Broadcast Bid Events| SignalR_Hub
    end

    subgraph Relational Database (SQLite / PostgreSQL)
        DBContext --> |Read / Write Transactions| R_DB[(Relational DB)]
    end
```

---

## 2. Data Models & Database Schema

Data is persisted using **Entity Framework Core** against a **SQLite** database (`backend/auction.db`) for the MVP. The schema is designed to be provider-agnostic — switching to PostgreSQL or MySQL requires only a config change and an EF migration command (see Section 7).

### A. Historical Reference: Original JSON Mock Schema

> **Note**: The `src/lib/db.json` document-based mock layer has been fully replaced by the ASP.NET Core EF Core backend. This section is kept as a historical reference of the original prototype structure.

```mermaid
classDiagram
    class Database {
        +User[] users
        +Listing[] listings
        +Invoice[] invoices
        +Map watchlists
        +String currentUser
    }
    class User {
        +String id
        +String name
        +String email
        +String role ("buyer" | "seller" | "admin")
        +String idNumber
        +Boolean isBuyer
        +Boolean isSeller
    }
    class Listing {
        +String id
        +String title
        +String description
        +String category
        +String image
        +Number reservePrice
        +Number startingBid
        +Number currentBid
        +String highBidder
        +Bid[] bids
        +String startTime
        +String endTime
        +String sellerId
        +String status ("active" | "closed")
        +AutoBid[] autoBids
    }
    class Bid {
        +String userId
        +String userName
        +Number amount
        +String timestamp
        +Boolean isAutoBid
    }
    class AutoBid {
        +String userId
        +Number maxAmount
    }
    class Invoice {
        +String id
        +String auctionId
        +String auctionTitle
        +String buyerId
        +String buyerName
        +String sellerId
        +String sellerName
        +String invoiceType ("buyer_invoice" | "seller_payout")
        +Number appliedBuyerRate
        +Number appliedSellerRate
        +Number appliedVatRate
        +Number finalBidPrice
        +Number commission
        +Number vat
        +Number totalAmount
        +String status ("unpaid" | "paid" | "pending_buyer_payment" | "settled")
        +String createdAt
        +String paidAt
    }
    class CommissionRateHistory {
        +String id
        +Number buyerPremiumRate
        +Number sellerCommissionRate
        +Number vatRate
        +String effectiveFrom
        +String createdByAdminId
        +String note
    }

    Database --> User : contains
    Database --> Listing : contains
    Database --> Invoice : contains
    Database --> CommissionRateHistory : contains
    Listing --> Bid : nested array
    Listing --> AutoBid : nested array
```

### B. Relational Database Schema & Entities (ERD)

For a relational database architecture, the nested arrays (`bids`, `autoBids`) and unstructured mappings (`watchlists`) are normalized into standalone tables with foreign key constraints to enforce referential integrity.

```mermaid
erDiagram
    USERS {
        string Id PK
        string Name
        string Email
        string Role
        string IdNumber
        boolean IsBuyer
        boolean IsSeller
    }
    LISTINGS {
        string Id PK
        string Title
        string Description
        string Category
        string Image
        decimal StartingBid
        decimal CurrentBid
        string HighBidderId FK
        datetime StartTime
        datetime EndTime
        string SellerId FK
        string Status
        int Version
    }
    BIDS {
        string Id PK
        string ListingId FK
        string UserId FK
        decimal Amount
        datetime Timestamp
        boolean IsAutoBid
    }
    AUTOBIDS {
        string Id PK
        string ListingId FK
        string UserId FK
        decimal MaxAmount
    }
    INVOICES {
        string Id PK
        string AuctionId FK
        string BuyerId FK
        string SellerId FK
        string InvoiceType
        decimal AppliedBuyerRate
        decimal AppliedSellerRate
        decimal AppliedVatRate
        decimal FinalBidPrice
        decimal Commission
        decimal Vat
        decimal TotalAmount
        string Status
        datetime CreatedAt
        datetime PaidAt
    }
    COMMISSION_RATE_HISTORIES {
        string Id PK
        decimal BuyerPremiumRate
        decimal SellerCommissionRate
        decimal VatRate
        datetime EffectiveFrom
        string CreatedByAdminId
        string Note
    }
    WATCHLISTS {
        string UserId PK, FK
        string ListingId PK, FK
    }

    USERS ||--o{ LISTINGS : "seller of"
    USERS ||--o{ LISTINGS : "high bidder of"
    USERS ||--o{ BIDS : "places"
    USERS ||--o{ AUTOBIDS : "sets"
    USERS ||--o{ INVOICES : "buyer in"
    USERS ||--o{ INVOICES : "seller in"
    USERS ||--o{ WATCHLISTS : "has"
    USERS ||--o{ COMMISSION_RATE_HISTORIES : "creates"
    
    LISTINGS ||--o{ BIDS : "has"
    LISTINGS ||--o{ AUTOBIDS : "has"
    LISTINGS ||--o| INVOICES : "generates"
    LISTINGS ||--o{ WATCHLISTS : "in"
```

### C. Entity Definition & Constraints

1. **`USERS`**: Core user accounts.
   * `Id`: Primary Key (UUID/String).
   * `Role`: Constrained to `'trader'` or `'admin'`. Represents unified user accounts.
   * `IsBuyer`: Boolean (`true` for all accounts, enabling bidding, watching, and tax invoice viewing).
   * `IsSeller`: Boolean (`true` for qualified seller accounts, enabling consignment lot tracking & payout statements).
   * `IsAdmin`: Boolean (`true` for platform administrators).
   * `AccountStatus`: String constrained to `'Approved'`, `'PendingDocumentSubmission'`, `'PendingAdminApproval'`, `'Banned'`, or `'PendingAdminReinstatement'`.
   * `HasLatePayments`: Boolean flag. The `AuctionExpirationWorker` sweeps for `unpaid` invoices older than 7 days, sets this flag, and transitions `AccountStatus` to `'Banned'`. Settling debt triggers `'PendingAdminReinstatement'` pending manual admin review.
2. **`LISTINGS`**: Represents the items up for bidding.
   * `SellerId`: Foreign Key referencing `USERS.Id` (Cascade restrict).
   * `HighBidderId`: Foreign Key referencing `USERS.Id` (Nullable, holds the winning bidder).
   * `Status`: String constrained to `'active'` or `'closed'`.
   * `Version`: Integer concurrency token to support Optimistic Concurrency Control (OCC).
3. **`BIDS`**: Chronological audit trail of all bids.
   * `ListingId`: Foreign Key referencing `LISTINGS.Id` (Cascade delete).
   * `UserId`: Foreign Key referencing `USERS.Id` (Cascade restrict).
   * *Index Recommendation:* Composite index on `(ListingId, Amount DESC)` to optimize finding the highest bid.
4. **`AUTOBIDS`**: Current configured proxy maximums.
   * `ListingId`: Foreign Key referencing `LISTINGS.Id` (Cascade delete).
   * `UserId`: Foreign Key referencing `USERS.Id` (Cascade restrict).
   * *Constraint:* Unique index on `(ListingId, UserId)` to restrict users to one auto-bid configuration per lot.
5. **`INVOICES`**: Transaction records created on auction close.
   * `AuctionId`: Foreign Key referencing `LISTINGS.Id` (Cascade restrict).
   * `BuyerId`: Foreign Key referencing `USERS.Id` (Cascade restrict).
   * **Fulfillment, Transport & Logistics Policy**: Native transport dispatch is not provided by the platform. **Item delivery/transport to the warehouse must be organized and paid directly by the seller** during drop-off hours (Mon-Wed 08h00-17h00, Thu 08h00-12h00, Sat 08h00-14h00, Closed Fridays & Sundays). Likewise, **item collection or courier dispatch post auction close must be organized and paid directly by the winning buyer** within 7 business days post invoice settlement.
   * **Admin-Managed On-Site Physical Consignment Model**: All auction listings are created and published **exclusively by Administrators** via `POST /api/auctions` (403 Forbidden for non-admins). The Admin selects the verified qualified trader (`SellerId`) as the consignor upon physical warehouse intake. Sellers view their consigned lots and payout statements in read-only mode from their Seller Consignment Desk on `/dashboard`.
6. **`WATCHLISTS`**: Many-to-many junction table linking users to watched listings.
   * `UserId` + `ListingId`: Composite Primary Key.

---

## 3. Core Business Logic & Algorithms

All central business rules are implemented in the backend services: [BiddingService.cs](file:///d:/antigravity/auction%20prototype/backend/Services/BiddingService.cs), [AuctionExpirationWorker.cs](file:///d:/antigravity/auction%20prototype/backend/Services/AuctionExpirationWorker.cs), and [SellerQualificationService.cs](file:///d:/antigravity/auction%20prototype/backend/Services/SellerQualificationService.cs).

### A. Dynamic Bid Increments
Bidders cannot place arbitrary amounts; bids must satisfy the current bid plus a minimum increment dependent on the valuation of the lot. Calculated via `getMinIncrement(currentBid)`:

| Current Bid Value Range | Minimum Required Increment |
| :--- | :--- |
| **R 0 – R 499** | **R 50** |
| **R 500 – R 1,999** | **R 100** |
| **R 2,000 – R 9,999** | **R 250** |
| **R 10,000 and above** | **R 500** |

*Note: For an auction with no bids, the minimum required bid is the `startingBid` itself.*

---

### B. Sniper Protection
To prevent bidders from placing bids at the last millisecond to win without competition (sniping), the system extends the auction timeline if a bid is placed in the final window:
* **Trigger Window**: Less than or equal to **2 minutes** (`120,000 ms`) remaining before `endTime`.
* **Scope**: Only the specific listing receiving a bid in this final window has its `endTime` extended by 2 minutes. All other listings on the site continue to close at their original scheduled time.
* **Action**: Extends `endTime` to exactly **2 minutes** from the current timestamp.
* **Impact**: Ensures other bidders always have at least 2 minutes to respond to a new bid on that specific item.

---

### C. Weekly Auction Schedule
By default, standard auctions follow a recurring weekly timeline:
* **Start Time**: Friday at **5:00 PM** (`17:00` local time).
* **End Time**: Sunday at **5:00 PM** (`17:00` local time).
* **Operation**: All items scheduled for a given weekly cycle open for bidding simultaneously on Friday at 5:00 PM and close on Sunday at 5:00 PM (unless individually extended by sniper protection).

---

### D. Proxy Auto-Bidding Engine
Proxy bidding allows a user to input the maximum amount they are willing to pay for a lot. The system then automatically bids on their behalf, incrementing the price only as much as necessary to outbid competitors up to their maximum limit.

#### The Proxy Matching Algorithm Flowchart

```mermaid
flowchart TD
    Start[User A sets Auto-Bid with Max Amount] --> CheckRole{Is User A High Bidder?}
    CheckRole -->|Yes| SaveMax[Save/Update Max Amount. End]
    CheckRole -->|No| TriggerBid[Trigger Auto-Bid Immediate Direct Bid]

    TriggerBid --> PlaceBid[PlaceBid Function Called]
    PlaceBid --> GetActiveAuto{Get active Auto-Bids on lot from others User B}

    GetActiveAuto -->|No active Auto-Bids| RegularBid[Record User A Bid. User A becomes High Bidder]
    GetActiveAuto -->|Active Auto-Bid User B exists| CompareMax{User A Bid vs User B Max}

    CompareMax -->|User A Bid < User B Max| Outbid[User A is immediately outbid by User B]
    Outbid --> SystemCounterBid[System places counter-bid for User B at User A Bid + Increment]
    SystemCounterBid --> HighBidderB[User B remains High Bidder]

    CompareMax -->|User A Bid >= User B Max| Win[User A outbids User B]
    Win --> FinalBidB[Record User B's Max Amount as their final bid history entry]
    FinalBidB --> HighBidderA[Record User A's bid. User A becomes High Bidder]
    HighBidderA --> RemoveB[Remove User B's auto-bid configuration]
```

---

### E. Background Expiry & Invoice Generation (Implemented)
Auction expiry and invoice generation are handled by the **`AuctionExpirationWorker`** (`BackgroundService`), which runs continuously inside the ASP.NET Core host process.

**Every 5 seconds, two sweeps run:**
1. **Expired Listings Sweep**: Finds `active` listings with `EndTime <= DateTime.UtcNow`, closes them, computes buyer invoice + seller payout records using the active commission rates, persists them to the database, and broadcasts an `AuctionClosed` SignalR event to all connected clients.
2. **Overdue Invoice Sweep** *(Plan 21)*: Finds `unpaid` invoices with `CreatedAt <= DateTime.UtcNow.AddDays(-7)`, sets `User.HasLatePayments = true`, transitions `AccountStatus` to `'Banned'`, and broadcasts a `UserBanned` SignalR event.

#### Fee Calculation Formula
$$\text{Commission} = \text{Final Bid Price} \times 0.10$$
$$\text{VAT} = \text{Commission} \times 0.15$$
$$\text{Total Amount} = \text{Final Bid Price} + \text{Commission} + \text{VAT}$$

---

## 4. Frontend & Component Architecture

### Page Routes & Views

1. **Home Page (`/`)**:
   * Interactive catalog of active and closed listings with search, category filters, and paginated grid (Items Per Page: 3/6/9/12/All).
   * Live status indicators and user bid status badges ("Winning" / "Outbid").
   * `CountdownTimer` component with sniper-alert glow (< 2 minutes remaining).
2. **Auction Detail Page (`/auction/[id]`)**:
   * Lot details, product description, and real-time platform fee calculator.
   * Chronological bid history audit log (manual + auto-proxy bids).
   * Two-stage inline bid button + auto-bid form with min-increment quick chips.
   * Live sniper protection alert banner.
   * **RBAC Visual Locks**: 🔒 Conflict of Interest (admins cannot bid), 🔒 Account Moderation Lock (banned users), 🔒 Debt Settled — Pending Reinstatement.
3. **Control Dashboard (`/dashboard`)**:
   * **Buyer Console**: Active watchlist lots, bid outcome summary, outstanding invoices, Invoice PDF modal, EFT payment simulation.
   * **Seller Consignment Desk**: Read-only consignment inventory and payout ledger for seller-consigned lots. Seller Information Sheet + digital signature form.
   * **Admin Console** *(admin role only, 🔒 locked otherwise)*: KPI stats, lot creation form with Consignor (Seller) selector, user management, commission rate editor, banking settings, ledger audit log, database reset.
4. **Registration Page (`/register`)**: Full registration form with auto-login redirect.

### Shared UI Components
* **`Header.js`**: Global nav with `MY AUCTION ▼` dropdown, `[USER NAME] ▼` account menu, `CONTACT` modal trigger, `🧪 Simulator` prototype persona switcher, and `ThemeToggle`.
* **`ThemeToggle.jsx`**: Dark/Light theme persistence via `localStorage` with hydration safety.
* **`CountdownTimer.js`**: Time remaining with sniper-alert glow.
* **`TwoStageInlineBidButton.js`**: Confirm-before-submit two-stage bid UX.
* **`QuickIncrementChips.js`**: Fast bid amount increment chips (+R50, +R100, etc.).
* **`ContactModal.jsx`**: Warehouse address, drop-off hours, support contacts. Portal-mounted to `document.body`.
* **`InvoicePDFModal.jsx`**: Printable buyer tax invoice + seller payout statement PDF view.
* **`AdminCommissionRatesModal.js`**: Commission rate editor + audit history (admin-only).
* **`AdminBankingSettingsModal.jsx`**: Platform banking details editor (admin-only).
* **`SellerInformationSheetModal.jsx`**: FICA document submission + digital signature canvas.
* **`RegisterUserModal.jsx`**: Inline registration modal.
* **`DigitalSignatureCanvas.jsx`**: HTML canvas signature input for seller agreement.

---

## 5. Architectural Status & Production Roadmap

### Current State (MVP — Implemented)

| Component | Status | Details |
|---|---|---|
| Relational DB (SQLite via EF Core) | ✅ Live | `backend/auction.db`, auto-migrated on startup |
| ACID Transactions + OCC | ✅ Live | `Version` concurrency token on `Listings` table |
| Real-time SignalR WebSockets | ✅ Live | `AuctionHub` broadcasts bid, close, and invoice events |
| Background Expiration Worker | ✅ Live | `AuctionExpirationWorker` sweeps every 5 seconds |
| Admin-Managed Consignment Listing | ✅ Live | `POST /api/auctions` (admin-only, 403 for traders) |
| Seller Qualification Service | ✅ Live | FICA docs, banking, drop-off hours validation |
| Role-Based Access Control (RBAC) | ✅ Live | Visual lock screens + backend 403 guards |
| Multi-Provider DB Config (PostgreSQL/MySQL) | ⚠️ Stub | Config switch exists; real UseNpgsql() wiring pending Plan 21 |
| Authentication (JWT / NextAuth) | ❌ Not started | Currently using `LiveConfig.CurrentUserId` prototype simulator |
| Image Upload / Multi-Photo Gallery | ❌ Not started | Planned — Plan 22 |
| Overdue Invoice Auto-Ban Sweep | ❌ Not started | Planned — Plan 21 |

### Production Roadmap (Remaining)

1. **PostgreSQL Migration** (Plan 24):
   * Wire `UseNpgsql()` in `Program.cs` (already planned in Plan 21).
   * Generate EF migrations: `dotnet ef migrations add InitialPostgres`.
   * Update connection string in `appsettings.json`.
2. **Image Storage** (Plan 22):
   * MVP: Serve uploaded images from `backend/wwwroot/uploads/` as static files.
   * Production: Migrate to Azure Blob Storage, AWS S3, or Cloudflare R2.
3. **Secure Authentication** (Plan 25):
   * Backend: Replace `LiveConfig.CurrentUserId` with JWT Bearer token validation.
   * Frontend: Integrate **NextAuth.js** for session management.
4. **Email Notifications** (Future):
   * Trigger invoice emails on auction close (SMTP or SendGrid).
5. **Redis Distributed Locks** (Future):
   * Replace in-memory `ResourceLockManager` with Redis-backed `RedLock.net` for multi-instance deployment safety.

---

## 6. Integration Plan: ASP.NET Core Minimal APIs Backend

This migration blueprint details the configuration, implementation, and integration steps required to replace the Next.js Mock DB layer ([db.js](file:///d:/antigravity/auction%20prototype/src/lib/db.js)) with a robust **ASP.NET Core Minimal API** backend using **Entity Framework Core** and a relational database (e.g., PostgreSQL).

```mermaid
graph LR
    NextJS[Next.js Frontend] -->|HTTP / TanStack Query| MinimalAPI[ASP.NET Core Minimal API]
    MinimalAPI -->|EF Core / LINQ| DB[(PostgreSQL Database)]
    MinimalAPI -.->|SignalR Push| NextJS
```

### Phase 1: Backend API Skeleton & Setup
1. **Initialize Project:** Create the project using the Web API template in Minimal API mode:
   ```bash
   dotnet new webapi -o AuctionSystem.Api --use-program-main false
   ```
2. **Install NuGet Packages:**
   * ORM & Database Provider:
     ```bash
     dotnet add package Microsoft.EntityFrameworkCore.Design
     dotnet add package Npgsql.EntityFrameworkCore.PostgreSQL
     ```
   * Authentication & Documentation:
     ```bash
     dotnet add package Microsoft.AspNetCore.Authentication.JwtBearer
     dotnet add package Swashbuckle.AspNetCore
     ```

### Phase 2: C# Entity Data Models
Define C# classes representing the relational ERD schema. Enable EF Core mapping annotations and configure relationships:

```csharp
// Models/Listing.cs
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

public class Listing
{
    [Key]
    public string Id { get; set; } = Guid.NewGuid().ToString();
    
    [Required, MaxLength(200)]
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Image { get; set; } = string.Empty;

    [Column(TypeName = "decimal(18,2)")]
    public decimal ReservePrice { get; set; }
    
    [Column(TypeName = "decimal(18,2)")]
    public decimal StartingBid { get; set; }

    [Column(TypeName = "decimal(18,2)")]
    public decimal CurrentBid { get; set; }
    
    public string? HighBidderId { get; set; }
    public User? HighBidder { get; set; }

    public DateTime StartTime { get; set; }
    public DateTime EndTime { get; set; }

    [Required]
    public string SellerId { get; set; } = string.Empty;
    public User? Seller { get; set; }

    [Required]
    public string Status { get; set; } = "active"; // "active" | "closed"

    // Concurrency Token for OCC (Optimistic Concurrency Control)
    [ConcurrencyCheck]
    public int Version { get; set; } = 1;

    public ICollection<Bid> Bids { get; set; } = new List<Bid>();
    public ICollection<AutoBid> AutoBids { get; set; } = new List<AutoBid>();
}
```

```csharp
// Data/AuctionDbContext.cs
using Microsoft.EntityFrameworkCore;

public class AuctionDbContext : DbContext
{
    public AuctionDbContext(DbContextOptions<AuctionDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<Listing> Listings => Set<Listing>();
    public DbSet<Bid> Bids => Set<Bid>();
    public DbSet<AutoBid> AutoBids => Set<AutoBid>();
    public DbSet<Invoice> Invoices => Set<Invoice>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Define composite primary key for watchlists join table
        modelBuilder.Entity<Watchlist>()
            .HasKey(w => new { w.UserId, w.ListingId });

        // Configure indexes for performance
        modelBuilder.Entity<Bid>()
            .HasIndex(b => new { b.ListingId, b.Amount });

        base.OnModelCreating(modelBuilder);
    }
}
```

### Phase 3: Minimal API Routes Mapping
In `Program.cs`, configure routes using endpoint routing groups (`RouteGroupBuilder`) to map incoming Next.js client requests directly to database contexts:

```csharp
// Program.cs
var builder = WebApplication.CreateBuilder(args);

// Configure DbContext with Postgres
builder.Services.AddDbContext<AuctionDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddCors();

var app = builder.Build();

app.UseCors(policy => policy
    .WithOrigins(builder.Configuration["FrontendUrl"] ?? "http://localhost:3000")
    .AllowAnyHeader()
    .AllowAnyMethod()
    .AllowCredentials());

var api = app.MapGroup("/api");

// Get active listings
api.MapGet("/auctions", async (AuctionDbContext db) => 
    await db.Listings
        .Where(l => l.Status == "active")
        .OrderBy(l => l.EndTime)
        .ToListAsync());

// Submit a bid (incorporates concurrency checks & auto-bids)
api.MapPost("/auctions/{id}/bid", async (string id, BidRequest request, BiddingService biddingService) =>
{
    try
    {
        var result = await biddingService.PlaceBidAsync(id, request.UserId, request.Amount, request.ExpectedVersion);
        return Results.Ok(result);
    }
    catch (DbUpdateConcurrencyException)
    {
        return Results.Conflict(new { error = "Conflict: Another bid has been registered. Please refresh." });
    }
    catch (Exception ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
});

app.Run();
```

### Phase 4: Porting Domain Logic & Concurrency Control

#### 1. Dynamic Bid Increments (C# Implementation)
```csharp
public decimal GetMinIncrement(decimal currentBid)
{
    if (currentBid < 500) return 50;
    if (currentBid < 2000) return 100;
    if (currentBid < 10000) return 250;
    return 500;
}
```

#### 2. Concurrency Control Implementations
During peak auction traffic, optimistic locking may lead to too many user retries. The backend will support both strategies depending on requirements:
* **Optimistic Concurrency Control (OCC):** 
  When updating the `Listing`, EF Core maps the concurrency query as:
  `UPDATE "Listings" SET "CurrentBid" = @newBid, "Version" = @newVersion WHERE "Id" = @id AND "Version" = @expectedVersion;`
  If `DbUpdateConcurrencyException` is thrown, EF Core automatically rolls back local changes and reports a `409 Conflict`.
* **Pessimistic Locking (Alternative):**
  If highly competitive bidding occurs, block concurrent threads at the database layer using a transaction with an update lock:
  ```csharp
  using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead);
  // Execute a 'FOR UPDATE' raw SQL statement to lock the listing row in Postgres
  var listing = await db.Listings
      .FromSqlRaw("SELECT * FROM \"Listings\" WHERE \"Id\" = {0} FOR UPDATE", id)
      .SingleOrDefaultAsync();
  ```

### Phase 5: Expiration Worker (Removing Lazy Checks)
To resolve the "Lazy Expiry" limitation (where invoices are only created when an active call hits the site), integrate an ASP.NET **Hosted Service** that runs continuously in the background to sweep expired listings:

```csharp
// Services/AuctionExpirationWorker.cs
public class AuctionExpirationWorker : BackgroundService
{
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<AuctionExpirationWorker> _logger;

    public AuctionExpirationWorker(IServiceProvider serviceProvider, ILogger<AuctionExpirationWorker> logger)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _serviceProvider.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AuctionDbContext>();
                
                var expiredAuctions = await db.Listings
                    .Where(l => l.Status == "active" && l.EndTime <= DateTime.UtcNow)
                    .ToListAsync(stoppingToken);

                foreach (var lot in expiredAuctions)
                {
                    lot.Status = "closed";
                    
                    // Generate Invoice logic
                    if (lot.HighBidderId != null && lot.CurrentBid > 0)
                    {
                        var commission = lot.CurrentBid * 0.10m;
                        var vat = commission * 0.15m;
                        var total = lot.CurrentBid + commission + vat;

                        db.Invoices.Add(new Invoice {
                            Id = $"INV-{Guid.NewGuid().ToString()[..8].ToUpper()}",
                            AuctionId = lot.Id,
                            BuyerId = lot.HighBidderId,
                            FinalBidPrice = lot.CurrentBid,
                            Commission = commission,
                            Vat = vat,
                            TotalAmount = total,
                            Status = "unpaid",
                            CreatedAt = DateTime.UtcNow
                        });
                    }
                }

                if (expiredAuctions.Any())
                {
                    await db.SaveChangesAsync(stoppingToken);
                    _logger.LogInformation($"Processed {expiredAuctions.Count} expired auctions.");
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error checking expired auctions");
            }

            // Check every 5 seconds
            await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
        }
    }
}
```

### Phase 6: Next.js Client & TanStack Query Integration

To handle real-time concurrency, client-side updates, and network reliability, we integrate **TanStack Query** (React Query) alongside **SignalR WebSockets**:

```mermaid
graph TD
    UI[React Components] -->|useQuery| TQ_Cache[(TanStack Query Cache)]
    UI -->|useMutation| API[ASP.NET Core API]
    
    API -->|409 Conflict| UI
    UI -.->|Rollback / Retry| TQ_Cache
    
    SignalR[SignalR Hub Connection] -->|Live Update Event| Invalidate[Invalidate / Update Cache]
    Invalidate --> TQ_Cache
```

#### 1. How TanStack Query Fits Into the Architecture
- **Query Cache Management:**
  - TanStack Query maintains a cached state of listings and invoices.
  - React components subscribe to queries (e.g., `useQuery({ queryKey: ['auctions'], queryFn: fetchAuctions })`).
- **SignalR Push Sync:**
  - When the client receives a `ReceiveBid` WebSocket event from SignalR, the client updates the state instantly:
    1. **Direct Cache Mutation:** Directly updates the query cache state in place using `queryClient.setQueryData(['auctions'], oldData => updateListing(oldData, newBid))` to avoid extra HTTP roundtrips.
    2. **Query Invalidation:** Triggers an asynchronous background refetch via `queryClient.invalidateQueries({ queryKey: ['auctions'] })` to ensure structural alignment with the database.
- **Mutation & Error Handling:**
  - Placing a bid is managed via a mutation (`useMutation`). If the backend returns a `409 Conflict` (due to a stale version check), the mutation's error handler intercepts it, notifies the user, and invalidates the query to pull the latest version and bid amount:
    ```javascript
    const bidMutation = useMutation({
      mutationFn: ({ id, amount, expectedVersion }) => placeBidOnServer(id, amount, expectedVersion),
      onError: (err) => {
        if (err.status === 409) {
          alert("Conflict: Another bid has been registered. Retrying with latest price.");
          queryClient.invalidateQueries({ queryKey: ['auctions'] });
        }
      }
    });
    ```
- **Optimistic Updates:**
  - On submitting a bid, TanStack Query optimistically modifies the cache to show the bid as successful immediately.
  - If the server rejects the request (e.g., due to a concurrency error, failing reserve checks, or proxy outbid), the mutation configuration automatically rolls back the UI state to the last known correct database snapshot.

---

## 7. Database Provider Architecture & Production Migration Roadmap

### A. MVP Database Provider (SQLite)
- Current implementation uses `Microsoft.EntityFrameworkCore.Sqlite` in `backend/Program.cs` (`Data Source=auction.db`).
- SQLite is lightweight, zero-configuration, and ideal for fast local prototype iteration and unit testing (`backend.tests`).

### B. Multi-Provider Abstraction Layer
The `AuctionDbContext` is built using standard EF Core entity definitions, explicit foreign keys, composite keys (`Watchlist`), and `DeleteBehavior.Restrict`/`Cascade` rules compatible with PostgreSQL and MySQL.

```csharp
var dbProvider = builder.Configuration["DatabaseProvider"] ?? "Sqlite";
builder.Services.AddDbContext<AuctionDbContext>(options =>
{
    if (dbProvider.Equals("PostgreSQL", StringComparison.OrdinalIgnoreCase))
    {
        options.UseNpgsql(builder.Configuration.GetConnectionString("PostgresConnection"));
    }
    else if (dbProvider.Equals("MySQL", StringComparison.OrdinalIgnoreCase))
    {
        options.UseMySql(builder.Configuration.GetConnectionString("MySqlConnection"), ServerVersion.AutoDetect(...));
    }
    else
    {
        options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection") ?? "Data Source=auction.db");
    }
});
```

### C. Production Migration Steps

#### 1. PostgreSQL Migration (`Npgsql`)
- **Package**: `Npgsql.EntityFrameworkCore.PostgreSQL`
- **Config**: Set `"DatabaseProvider": "PostgreSQL"` in `appsettings.json`.
- **Commands**:
  ```bash
  dotnet ef migrations add InitialPostgreSQL --context AuctionDbContext
  dotnet ef database update --context AuctionDbContext
  ```

#### 2. MySQL / MariaDB Migration (`Pomelo`)
- **Package**: `Pomelo.EntityFrameworkCore.MySql`
- **Config**: Set `"DatabaseProvider": "MySQL"` in `appsettings.json`.
- **Commands**:
  ```bash
  dotnet ef migrations add InitialMySQL --context AuctionDbContext
  dotnet ef database update --context AuctionDbContext
  ```


