# Deals4Africa Auction System: Development Walkthrough

We have built a **premium real-time commercial liquidation auction platform** on a fully decoupled full-stack architecture. The backend is a robust **ASP.NET Core Minimal API (.NET 10)** with **Entity Framework Core (SQLite)** and **SignalR WebSockets**. The frontend is a **Next.js 15 (App Router)** client with **TanStack React Query**, optimistic updates, and a polished dark/light design system.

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
- **[BiddingService.cs](file:///d:/antigravity/auction%20prototype/backend/Services/BiddingService.cs):** Handles dynamic incremental checks, sniper protection time extensions, proxy auto-bidding matching, and OCC database transaction isolation.
- **[AuctionExpirationWorker.cs](file:///d:/antigravity/auction%20prototype/backend/Services/AuctionExpirationWorker.cs):** An ASP.NET Core Hosted Service (`BackgroundService`) running continuously every 5 seconds. Sweep 1: closes expired listings and generates buyer invoices + seller payouts. Sweep 2 *(Plan 21 completed)*: auto-bans buyers with overdue invoices > 7 days.
- **[SellerQualificationService.cs](file:///d:/antigravity/auction%20prototype/backend/Services/SellerQualificationService.cs):** Validates seller FICA document certification, seller agreement completion, banking details, and drop-off business hours compliance.
- **[ResourceLockManager.cs](file:///d:/antigravity/auction%20prototype/backend/Services/ResourceLockManager.cs):** In-memory singleton async lock for resource-level concurrency control.

### 4. Real-time Communication
- **[AuctionHub.cs](file:///d:/antigravity/auction%20prototype/backend/Hubs/AuctionHub.cs):** Handles client WebSocket connection groups.

### 5. Frontend Architecture
- **[AuctionContext.jsx](file:///d:/antigravity/auction%20prototype/src/context/AuctionContext.jsx):**
  - Integrated `@microsoft/signalr` package to establish connection with the hub.
  - Subscribed to `ReceiveBid`, `AuctionClosed`, `InvoicePaid`, and `UserBanned` events for reactive real-time state updates without polling.
  - TanStack React Query manages the cache; SignalR events call `queryClient.setQueryData()` for instant updates and `invalidateQueries()` for background sync.
- **[use-auction-queries.js](file:///d:/antigravity/auction%20prototype/src/hooks/use-auction-queries.js):** TanStack Query mutations with optimistic updates and automatic rollback on conflict (409).

### 6. Key Frontend Features Delivered
- **[MultiPhotoGallery.jsx](file:///d:/antigravity/auction%20prototype/src/components/MultiPhotoGallery.jsx):** Interactive multi-photo gallery featuring main stage image view, scrollable thumbnail selector strip, hover zoom effect, and full-screen lightbox modal preview (*Plan 22 completed*).
- **[SellerInformationSheetModal.jsx](file:///d:/antigravity/auction%20prototype/src/components/SellerInformationSheetModal.jsx):** Refactored to native Vanilla CSS glassmorphism styling, fixing unstyled raw modal overlay issues (*Plan 23 completed*).
- **Header Navigation & Dashboard Overhaul**: Integrated primary `DASHBOARD` nav link, mapped `WATCHLIST` and `INVOICES` to `/dashboard?tab=*`, and added route redirect aliases under `src/app/buyer/` (*Plan 23 completed*).
- **Dynamic Commission System & Global Rate Binding**: Replaced static percentage strings with live `activeConfig` rates across auction details, seller agreement disclosures, invoice PDFs, dashboard headers, and layout footers (*Plan 24 completed*).
- **Master Consignment & Consignor Auto-Lookup**: Implemented `GET /api/users/{id}/consignor-profile` and auto-filled Consignor Profile Card on `/admin/lots`, displaying verified bank details, FICA status, and Master Agreement references (`#SIS-2026-001`) (*Plan 25 completed*).
- **Consignment Batch Ref Code System & Fast Warehouse Intake**: Implemented `ConsignmentBatch` & `ConsignmentBatchItem` models, pre-registration UI with collapsible 3-step UX instructions, unique Ref Code generation (`D4A-2026-0001`), admin batch quick-lookup bar, and single-click lot quick-fill (*Plan 26 completed*).
- **Consignment Batch UX Polish**: Added dedicated post-submission Success View with clear "Next Steps", a prominent PDF print button, and a "Create Another Batch" flow. Resolved duplicated onboarding instructions and fixed inconsistent dashboard data flow to hide Seller tools from Admin users.
- **Master Agreement Domain Decoupling & Optimistic Cache Integration**: Decoupled item inventory capturing from the one-time Master Seller Agreement modal so sellers register identity, payout banking, and legal T&C signatures once. Integrated TanStack Query cache (`['auctions']`) optimistic updates with automatic rollback on error for instant zero-lag UI response.
- **Workflow Step Badges & Focus Strategy**: Updated Step 1 to display `✅ Completed` with a `[View / Update Payout Bank]` button once signed, and Step 2 as `🔵 Active`. Implemented targeted DOM focus navigation (focuses item description input on agreement modal close, and PDF download button on batch creation completion).
- **Item Capturing Inventory UI Polish**: Added clear column headers (`1. Item Description *`, `2. Quantity *`, `3. Item Condition *`, `4. Est. Value (R)`), descriptive section subtitles, and a condition dropdown selector (e.g. "Good Condition (Tested)", "Brand New / Sealed Box", "Used", "Faulty") across both `SellerInformationSheetModal` and `SellerConsignmentBatchManager` to make required inputs crystal clear to sellers.
- **Consignment Item Photo Upload & Fast Intake Integration**: Integrated multi-photo upload attachments (`📷 Attach Photos`) into the consignment batch builder, saving files via `POST /api/uploads` and rendering 38x38px thumbnail image strips. Item photos automatically render in the printable A4 PDF manifest (`ConsignmentBatchPDFModal.jsx`) for physical warehouse verification, and auto-populate into the Admin Lot Creation form (`/admin/lots`) upon clicking `⚡ Quick-Fill Lot Form`.
- **TDD Test Suite Expansion**: Added `src/components/__tests__/SellerConsignmentBatchManager.test.jsx` unit tests verifying photo upload controls, server file upload calls, thumbnail preview rendering, and image URL batch payload serialization.
- **Seller Acknowledgments & Terms Guidance UX**: Added an explicit, gold-highlighted instruction subtitle (`👉 Please read and check each box below to acknowledge agreement to our terms & conditions.`) right above the 8 T&C checkboxes in `SellerInformationSheetModal.jsx`.
- **Consignment Batch Summary PDF Engine & Signed Agreement Audit Viewer**: Created `ConsignmentBatchPDFModal.jsx` for A4 intake paper manifests and `AdminAgreementViewerModal.jsx` for legal compliance audits displaying acknowledged T&Cs, banking snapshot, and base64 canvas signature (*Plan 26 completed*).
- **Strict Legal Qualification Gate**: Enforced `SellerAgreementSigned == true` requirement in `SellerQualificationService.cs` so lots cannot be published without explicit digital T&C consent (*Plan 26 completed*).
- **Paginated Auction Grid**: Items per page (3/6/9/12/All), page navigation, item count summary.
- **Invoice PDF Modal**: Printable tax invoice + seller payout statement.
- **Two-Stage Bid Button**: Confirm before commit UX to prevent accidental bids.
- **Dark/Light Theme**: Persisted to localStorage with SSR hydration safety.

---

## 🧪 Verification & Test Results

The test suite covers core business logic across 6 test files:

| Suite | Tests | File |
|---|---|---|
| Bidding Engine & Increment Rules | 9 | `BiddingServiceTests.cs` |
| Proxy Auto-Bidding Engine | 5 | `BiddingServiceTests.cs` |
| Concurrency & Resource Locks | 4 | `BiddingServiceTests.cs`, `ResourceLockTests.cs` |
| Seller Qualification & Compliance | 10 | `SellerQualificationTests.cs` |
| Financials, Invoicing & Auto-Ban Sweep | 8 | `FinancialAndInvoiceTests.cs` |
| User Registration & Promotion | 2 | `UserRegistrationTests.cs` |
| **Total** | **38 / 38 Passed** | |

**Frontend Vitest Unit Tests**: **20 / 20 Passed** (`src/components/__tests__/`)

**ESLint**: 0 errors (`npm run lint`)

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
