# ASP.NET Core Monolith Backend Migration: Walkthrough

We have successfully migrated the Auction System backend prototype from a file-based, synchronous Next.js API layer to a modern, decoupled **ASP.NET Core Minimal API (.NET 10)** architecture with **Entity Framework Core (SQLite)** and **SignalR (WebSockets)**.

---

## 🛠️ Key Enhancements & Code Deliverables

### 1. Backend Monolith Project Setup
- **[backend/Program.cs](file:///d:/antigravity/auction%20prototype/backend/Program.cs):** Coordinates services, database context setup, CORS settings, SignalR Hub endpoints, and Minimal API routes mapping.
- **[backend/Properties/launchSettings.json](file:///d:/antigravity/auction%20prototype/backend/Properties/launchSettings.json):** Configures local standard endpoints to port `5000` (HTTP) and `5001` (HTTPS) to integrate seamlessly with Next.js environment configurations.
- **[backend/appsettings.json](file:///d:/antigravity/auction%20prototype/backend/appsettings.json):** Configured with the SQLite connection string `Data Source=auction.db`.

### 2. Entity Framework Core Relational Data Schema
We mapped the mock document-based JSON structure to relational tables inside:
- **[User.cs](file:///d:/antigravity/auction%20prototype/backend/Models/User.cs)**
- **[Listing.cs](file:///d:/antigravity/auction%20prototype/backend/Models/Listing.cs)** (incorporates version token checks for optimistic concurrency locks)
- **[Bid.cs](file:///d:/antigravity/auction%20prototype/backend/Models/Bid.cs)** (uses performance composite index on `ListingId` and `Amount`)
- **[AutoBid.cs](file:///d:/antigravity/auction%20prototype/backend/Models/AutoBid.cs)** (enforces unique constraint per lot per user)
- **[Invoice.cs](file:///d:/antigravity/auction%20prototype/backend/Models/Invoice.cs)**
- **[Watchlist.cs](file:///d:/antigravity/auction%20prototype/backend/Models/Watchlist.cs)** (junction table for many-to-many relationship)
- **[AuctionDbContext.cs](file:///d:/antigravity/auction%20prototype/backend/Data/AuctionDbContext.cs):** Configures relationships, composite primary keys, indices, and cascade restrictions to ensure structural referential integrity.

### 3. Business Logic Engines & Services
- **[BiddingService.cs](file:///d:/antigravity/auction%20prototype/backend/Services/BiddingService.cs):** Handles dynamic incremental checks, sniper protection time extensions, proxy auto-bidding matching, and database transaction isolation.
- **[AuctionExpirationWorker.cs](file:///d:/antigravity/auction%20prototype/backend/Services/AuctionExpirationWorker.cs):** An ASP.NET Core Hosted Service (`BackgroundService`) running continuously every 5 seconds. Automatically closes expired listings, calculates platform fee invoices (10% commission, 15% VAT on commission), and pushes the closed event to connected SignalR users.

### 4. Real-time Communication
- **[AuctionHub.cs](file:///d:/antigravity/auction%20prototype/backend/Hubs/AuctionHub.cs):** Handles client WebSocket connection groups.

### 5. Frontend SignalR Adaptation
- **[AuctionContext.js](file:///d:/antigravity/auction%20prototype/src/context/AuctionContext.js):** 
  - Integrated `@microsoft/signalr` package to establish connection with the hub.
  - Subscribed to `ReceiveBid` and `AuctionClosed` updates to modify local state reactively without polling database.
  - Cleaned up the 1.5s short poll, replacing it with a slow 15-second background fallback poll for general data sync (users, watchlists, invoices).
  - Redirected all fetch endpoints to use `http://localhost:5000` via a fallback config.

### 6. Architectural System Documentation
- **[SystemDesign.md](file:///d:/antigravity/auction%20prototype/SystemDesign.md):** 
  - Replaced Next.js mock DB serverless diagram with the new Decoupled ASP.NET Core Monolithic Architecture diagram.
  - Documented resolved architectural enhancements, detailing concurrency locks, background sweeper workers, and SignalR live push engines.

---

## 🧪 Verification & Test Results

We created an independent unit testing project containing 12 distinct test suites to validate all business rules and concurrency controls:
- **[backend.tests/BiddingServiceTests.cs](file:///d:/antigravity/auction%20prototype/backend.tests/BiddingServiceTests.cs):** Runs mock database assertions against an in-memory SQLite provider.

### Unit Test Execution Result
Running the test suite via `dotnet test` completes successfully with all tests passing:
```bash
Passed!  - Failed:     0, Passed:    12, Skipped:     0, Total:    12, Duration: 3 s - backend.tests.dll (net10.0)
```

---

## 🚀 How to Run the Migrated Monolith

To run both services side-by-side locally, open two terminal sessions:

### 1. Run C# ASP.NET Core Backend
Ensure your dotnet SDK is available, navigate to the backend folder and run:
```bash
cd backend
dotnet run
```
On startup, it will automatically compile, create the local SQLite `backend/auction.db` database file, and seed it with the default prototype lots, user accounts, bids, and outstanding invoice mock records.

### 2. Run React Next.js Client
Ensure your Node packages are up-to-date in the root directory:
```bash
npm run dev
```
The React frontend will start on `http://localhost:3000`, connect to the ASP.NET Core SignalR hub on port `5000`, and start reflecting bid updates and auction closures in real time!
