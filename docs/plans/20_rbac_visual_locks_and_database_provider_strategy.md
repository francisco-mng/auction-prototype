# Implementation Plan 20: Role-Based Access Control (RBAC), Visual Resource Locks & Database Provider Strategy

This document records the architectural specifications for **End-to-End Role-Based Access Controls (RBAC)**, visual UI resource locks, and the **Database Provider Strategy** (SQLite MVP to PostgreSQL/MySQL Production).

---

## 1. Domain & Access Control Architecture

```mermaid
graph TD
    User["Active User / Request"] --> RoleCheck{"Check User Role & Account Status"}
    
    RoleCheck -- Non-Admin on Lot Listing / Admin Endpoint --> Deny403["Backend: 403 Forbidden\nFrontend: 🔒 Admin Lock Screen"]
    RoleCheck -- Admin on Bid Action --> DenyAdminBid["Backend: Bidding Conflict Exception\nFrontend: 🔒 Conflict of Interest Lock"]
    RoleCheck -- Admin Creating Lot --> AdminPublish["Admin selects SellerId as Consignor & Publishes Lot"]
    RoleCheck -- Unqualified Trader on Listing Action --> DenySell["Backend: Qualification Exception\nFrontend: 🔒 Seller Qualification Lock"]
    RoleCheck -- Authorized Role & Status --> AllowResource["Access Granted"]
```

### Access Control Rules & Enforcement
1. **Admin Listing Privilege & Consignor Selection**:
   - `POST /api/auctions` is restricted strictly to Administrators (`user.Role == "admin" || user.IsAdmin`).
   - The Admin selects the verified seller (`SellerId`) from approved trader accounts upon physical warehouse intake.
2. **Dashboard Visual Locks (`src/app/dashboard/page.js`)**:
   - Non-admins attempting to access `/dashboard?tab=admin` are presented with a glassmorphism **`🔒 Admin Authorization Required`** lock screen.
3. **Bidding Panel Visual Locks (`src/app/auction/[id]/page.js`)**:
   - `🔒 Conflict of Interest`: Prohibits Platform Administrators from placing bids or setting up proxy auto-bids on active lots.
   - `🔒 Account Moderation Lock`: Restricts bidding for Banned users until overdue invoice debts are settled.
   - `🔒 Debt Settled — Pending Admin Reinstatement`: Locks bidding while account reinstatement is under manual Admin review.

---

## 2. Database Provider Strategy (SQLite -> PostgreSQL / MySQL Production Roadmap)

### A. Current MVP Provider (SQLite)
- Active connection: `"Data Source=auction.db"`.
- Configured in `backend/Program.cs` via `Microsoft.EntityFrameworkCore.Sqlite`.

### B. Multi-Provider Configuration Architecture
The `AuctionDbContext` is built using standard EF Core entity mappings, explicit foreign keys, and `DeleteBehavior.Restrict`/`Cascade` rules, making it 100% provider-agnostic.

```csharp
var dbProvider = builder.Configuration["DatabaseProvider"] ?? "Sqlite";
builder.Services.AddDbContext<AuctionDbContext>(options =>
{
    if (dbProvider.Equals("PostgreSQL", StringComparison.OrdinalIgnoreCase))
    {
        // Production PostgreSQL switch
        options.UseNpgsql(builder.Configuration.GetConnectionString("PostgresConnection"));
    }
    else if (dbProvider.Equals("MySQL", StringComparison.OrdinalIgnoreCase))
    {
        // Production MySQL switch
        options.UseMySql(builder.Configuration.GetConnectionString("MySqlConnection"), ServerVersion.AutoDetect(...));
    }
    else
    {
        options.UseSqlite(builder.Configuration.GetConnectionString("DefaultConnection") ?? "Data Source=auction.db");
    }
});
```

### C. Production Migration Steps
1. **PostgreSQL Migration**:
   - Install NuGet package: `Npgsql.EntityFrameworkCore.PostgreSQL`.
   - Update `appsettings.json`: `"DatabaseProvider": "PostgreSQL"`, `"ConnectionStrings": { "PostgresConnection": "Host=localhost;Database=auctionstrading_db;Username=postgres;Password=secret" }`.
   - Generate initial Postgres migration: `dotnet ef migrations add InitialPostgreSQL --context AuctionDbContext`.
   - Apply migration: `dotnet ef database update --context AuctionDbContext`.

2. **MySQL / MariaDB Migration**:
   - Install NuGet package: `Pomelo.EntityFrameworkCore.MySql`.
   - Update `appsettings.json`: `"DatabaseProvider": "MySQL"`, `"ConnectionStrings": { "MySqlConnection": "Server=localhost;Database=auctionstrading_db;Uid=root;Pwd=secret;" }`.
   - Generate initial MySQL migration: `dotnet ef migrations add InitialMySQL --context AuctionDbContext`.
   - Apply migration: `dotnet ef database update --context AuctionDbContext`.
