# Implementation Plan 21: Overdue Invoice Auto-Ban Sweep & Test Verification

This document records the architectural specifications and verification rules for **Sweep 2: Overdue Invoice Auto-Banning** in the ASP.NET Core background expiration worker service.

---

## 1. Domain & Business Logic Overview

```mermaid
sequenceDiagram
    autonumber
    participant Worker as AuctionExpirationWorker (BackgroundService)
    participant DB as SQLite / Relational DB
    participant Hub as SignalR AuctionHub
    participant Client as Next.js React Client

    Worker->>DB: Query unpaid buyer_invoices created <= (DateTime.UtcNow - 7 days)
    DB-->>Worker: Return list of overdue buyer invoices
    Worker->>DB: Set User.HasLatePayments = true, User.AccountStatus = "Banned"
    Worker->>DB: SaveChangesAsync()
    Worker->>Hub: Broadcast UserBanned (userId, reason)
    Hub-->>Client: Receive UserBanned event & invalidate React Query cache
    Client->>Client: Render 🔒 Account Moderation Lock screen & disable bid buttons
```

### Key Business Rules
1. **7-Day Payment Grace Window**:
   - Invoices marked with `status == "unpaid"` and `InvoiceType == "buyer_invoice"` whose `CreatedAt` timestamp is `<= DateTime.UtcNow.AddDays(-7)` are classified as delinquent.
2. **Account Moderation & Banning**:
   - User account status is updated to `"Banned"`.
   - `HasLatePayments` flag is set to `true`.
   - `DeactivationReason` is stamped with the audit trace timestamp (e.g. `Permanently banned: Buyer invoice overdue by more than 7 days as of YYYY-MM-DD.`).
3. **Real-time SignalR Event Broadcasting**:
   - `AuctionExpirationWorker` emits a `UserBanned` event with `userId` and `reason`.
   - Next.js client invalidates `['auctions']` and `['invoices']` TanStack Query cache, triggering reactive updates to UI lock banners (`🔒 Account Moderation Lock`).

---

## 2. Component Specifications

### A. Backend Expiration Worker (`backend/Services/AuctionExpirationWorker.cs`)
- Filters `Invoices` table for `Status == "unpaid"` AND `InvoiceType == "buyer_invoice"` AND `CreatedAt <= overdueThreshold`.
- Fetches matching non-admin `Users` who are not already marked `AccountStatus == "Banned"`.
- Updates `HasLatePayments = true`, `AccountStatus = "Banned"`, and sets `DeactivationReason`.
- Persists changes via `db.SaveChangesAsync()` and broadcasts `UserBanned` event via `_hubContext.Clients.All.SendAsync()`.

### B. Automated Test Suite (`backend.tests/FinancialAndInvoiceTests.cs`)
- **`OverdueInvoiceSweep_ShouldBanUser_WhenInvoiceUnpaidMoreThan7Days`**: Ensures delinquent users are auto-banned.
- **`OverdueInvoiceSweep_ShouldNotBanUser_WhenInvoiceWithinGracePeriod`**: Ensures users within the 7-day window remain Active.
- **`OverdueInvoiceSweep_ShouldNotBanUser_WhenInvoiceIsPaid`**: Ensures paid invoices do not trigger auto-banning.

### C. Frontend SignalR Sync (`src/context/AuctionContext.jsx`)
- Listens for `UserBanned` connection event and invalidates TanStack React Query cache for instant reactive moderation UI state rendering.
