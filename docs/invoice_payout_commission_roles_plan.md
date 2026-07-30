# Implementation Plan: Invoices, Seller Payouts, Commission Audit History & System Architecture Updates

This document outlines the detailed architecture, database design, user feedback integration, cost-benefit analysis, and implementation plan for adding **Buyer Invoices** and **Seller Payout Statements** (with printable PDF export), establishing a **non-exclusive seller/bidder user model**, tracking **historical commission rate configurations**, and updating system design architecture documentation.

---

## 1. User Decisions & Architectural Refinements

Based on user directives, the system architecture includes the following concrete rules:

1. **Configurable Commission Rates with Audit Tracking**:
   - Admins can modify global commission rates (Buyer Premium %, Seller Commission %, VAT %).
   - Rates are tracked via a dedicated audit history entity (`CommissionRateHistory`) to ensure all generated invoices and payouts maintain 100% financial consistency with the rates active when the lot expired.
   - Invoices and payout statements explicitly state the effective rate percentages on their line items (e.g., *"Buyer Premium @ 10.0%"*, *"Seller Fee @ 8.0%"*, *"VAT @ 15.0%"*).

2. **Automated Payout Settlement Flow**:
   - Settlement is **fully automated**: When a buyer pays their invoice (`buyer_invoice` status transitions to `"paid"`), the backend automatically transitions the associated seller payout statement (`seller_payout`) to `"settled"` / `"paid_out"`. This eliminates admin manual processing overhead.

3. **Non-Exclusive User Model**:
   - All registered users have dual capabilities (`IsBuyer = true`, `IsSeller = true`), allowing them to bid on lots and create auction listings seamlessly.
   - Self-bidding (shill bidding) is strictly blocked by backend validation (`Listing.SellerId != User.Id`).

---

## 2. Commission Rate Audit & Entity Schema

To preserve historical accuracy and support admin adjustments, we introduce the `CommissionRateHistory` entity and snapshot rate fields on `Invoice`.

```mermaid
erDiagram
    CommissionRateHistory {
        string Id PK
        decimal BuyerPremiumRate "e.g. 0.10 (10%)"
        decimal SellerCommissionRate "e.g. 0.08 (8%)"
        decimal VatRate "e.g. 0.15 (15%)"
        datetime EffectiveFrom
        string CreatedByAdminId
        string Note
    }

    Invoice {
        string Id PK
        string AuctionId FK
        string InvoiceType "buyer_invoice | seller_payout"
        string BuyerId FK
        string SellerId FK
        decimal HammerPrice
        decimal AppliedBuyerRate "Snapshot rate, e.g. 10.0%"
        decimal AppliedSellerRate "Snapshot rate, e.g. 8.0%"
        decimal AppliedVatRate "Snapshot rate, e.g. 15.0%"
        decimal FeeAmount
        decimal VatAmount
        decimal TotalAmount
        string Status "unpaid | paid | pending_buyer_payment | settled"
        datetime CreatedAt
        datetime PaidAt
    }

    CommissionRateHistory ||--o{ Invoice : "determines rates for"
```

### Invoice Data Schema & Rates

1. **Buyer Invoice (`InvoiceType = "buyer_invoice"`)**:
   - **Line Items**:
     - Hammer Price ($P$)
     - Buyer Premium ($P \times \text{AppliedBuyerRate}$) — *e.g., "Buyer Premium (10.0%)"*
     - VAT on Buyer Premium ($\text{Buyer Premium} \times \text{AppliedVatRate}$) — *e.g., "VAT (15.0%)"*
   - **Total Owed**: Hammer Price + Buyer Premium + VAT.
   - **Status Transition**: `unpaid` $\rightarrow$ `paid`

2. **Seller Payout Statement (`InvoiceType = "seller_payout"`)**:
   - **Line Items**:
     - Gross Hammer Price ($P$)
     - Less: Seller Commission ($P \times \text{AppliedSellerRate}$) — *e.g., "Seller Commission (8.0%)"*
     - Less: VAT on Seller Commission ($\text{Seller Commission} \times \text{AppliedVatRate}$) — *e.g., "VAT (15.0%)"*
   - **Net Payout**: $P - \text{Seller Commission} - \text{VAT}$.
   - **Automated Status Transition**:
     - Initial: `pending_buyer_payment`
     - Triggered automatically on Buyer Invoice Payment: $\rightarrow$ `settled` (`paid_out`)

---

## 3. Automated Dual Invoice & Settlement Flow

```mermaid
sequenceDiagram
    autonumber
    participant ExpirationWorker as Auction Expiration Worker
    participant DB as Relational Database
    participant Buyer as Buyer Client (UI)
    participant API as ASP.NET Core API
    participant Hub as SignalR Hub
    participant Seller as Seller Client (UI)

    Note over ExpirationWorker: Auction Expires with High Bidder
    ExpirationWorker->>DB: Fetch Active Commission Rate (CommissionRateHistory)
    ExpirationWorker->>DB: Create Buyer Invoice (Status: 'unpaid', Snapshot Rates)
    ExpirationWorker->>DB: Create Seller Payout Statement (Status: 'pending_buyer_payment', Snapshot Rates)
    ExpirationWorker->>Hub: Broadcast 'AuctionClosed' event

    Buyer->>API: POST /api/invoices/{buyerInvoiceId}/pay
    API->>DB: Mark Buyer Invoice Status = 'paid', PaidAt = Now
    Note over API,DB: AUTOMATED SETTLEMENT
    API->>DB: Find corresponding Seller Payout (AuctionId)
    API->>DB: Mark Seller Payout Status = 'settled', PaidAt = Now
    API->>Hub: Broadcast 'InvoicePaid' & 'PayoutSettled' events
    Hub-->>Seller: SignalR notification: "Funds settled for lot!"
```

---

## 4. PDF Generation & Clear Rate Presentation

### Design & Visibility Requirements:
- **Explicit Rate Display**:
  - The PDF invoice and in-app modal clearly state the rate percentages applied in prominent typography:
    - `Buyer Premium (10.0%): $100.00`
    - `VAT on Fee (15.0%): $15.00`
    - `Seller Commission (8.0%): -$80.00`
- **Printable Template**:
  - CSS `@media print` layout stripping web navigation, displaying corporate header, VAT registration details, item breakdown, snapshot rates, and timestamped settlement status.

---

## 5. Instructions for Updating System Design Documentation Files

### A. Updating [docs/system_design.md](file:///d:/antigravity/auction%20prototype/docs/system_design.md) & [SystemDesign.md](file:///d:/antigravity/auction%20prototype/SystemDesign.md)

1. **Section 2: Data Models & Database Schema**:
   - Update `User` class diagram: Add non-exclusive roles/capabilities (`IsBuyer`, `IsSeller`, `IsAdmin`).
   - Add `CommissionRateHistory` class diagram and schema text:
     ```mermaid
     classDiagram
         class CommissionRateHistory {
             +String id
             +Number buyerPremiumRate
             +Number sellerCommissionRate
             +Number vatRate
             +String effectiveFrom
             +String createdByAdminId
             +String note
         }
     ```
   - Update `Invoice` class diagram and ERD to include: `invoiceType`, `sellerId`, `buyerId`, `appliedBuyerRate`, `appliedSellerRate`, `appliedVatRate`, `hammerPrice`, `feeAmount`, `vatAmount`, `totalAmount`, `status`.

2. **Section 3: Core Workflows & Business Rules**:
   - **Auction Expiration Workflow**: Detail fetching current active commission rates from `CommissionRateHistory` and issuing dual invoices with rate snapshots.
   - **Automated Payout Settlement Workflow**: Detail auto-settling seller payouts upon payment of buyer invoices.
   - **Self-Bidding Prevention Rule**: Detail rejection logic (`Listing.SellerId == User.Id`).

3. **Section 4: API Endpoint Specifications**:
   - Add endpoints:
     - `GET /api/admin/commission-rates` & `POST /api/admin/commission-rates` (admin rate management & audit trail).
     - `GET /api/invoices` (with `type=buyer_invoice|seller_payout` filter).
     - `POST /api/invoices/{id}/pay` (auto-settles linked payout).

---

## 6. Proposed Code Changes

### Backend (ASP.NET Core Minimal API)

#### [NEW] [CommissionRateHistory.cs](file:///d:/antigravity/auction%20prototype/backend/Models/CommissionRateHistory.cs)
- Entity storing historical rate configurations (`BuyerPremiumRate`, `SellerCommissionRate`, `VatRate`, `EffectiveFrom`, `CreatedByAdminId`, `Note`).

#### [MODIFY] [Invoice.cs](file:///d:/antigravity/auction%20prototype/backend/Models/Invoice.cs)
- Add rate snapshot fields (`AppliedBuyerRate`, `AppliedSellerRate`, `AppliedVatRate`), `InvoiceType`, `SellerId`, `HammerPrice`, `FeeAmount`, `VatAmount`.

#### [MODIFY] [User.cs](file:///d:/antigravity/auction%20prototype/backend/Models/User.cs)
- Add non-exclusive capabilities (`IsBuyer`, `IsSeller`, `IsAdmin`, `Roles`).

#### [MODIFY] [AuctionDbContext.cs](file:///d:/antigravity/auction%20prototype/backend/Data/AuctionDbContext.cs)
- Add `DbSet<CommissionRateHistory> CommissionRateHistories`. Seed initial rate record (10% buyer, 8% seller, 15% VAT).

#### [MODIFY] [BiddingService.cs](file:///d:/antigravity/auction%20prototype/backend/Services/BiddingService.cs)
- Enforce self-bidding rejection (`lot.SellerId == userId`).

#### [MODIFY] [AuctionExpirationWorker.cs](file:///d:/antigravity/auction%20prototype/backend/Services/AuctionExpirationWorker.cs)
- Fetch active rate from `CommissionRateHistories`.
- Create both `buyer_invoice` and `seller_payout` with snapshot rates on auction close.

#### [MODIFY] [Program.cs](file:///d:/antigravity/auction%20prototype/backend/Program.cs)
- Add `GET/POST /api/admin/commission-rates`.
- Update `POST /api/invoices` payment endpoint: when a buyer invoice is paid, automatically find linked seller payout and update status to `"settled"`.

#### [MODIFY] [backend.tests/BiddingServiceTests.cs](file:///d:/antigravity/auction%20prototype/backend.tests/BiddingServiceTests.cs)
- Add tests for self-bidding rejection and rate calculation consistency.

---

### Frontend (Next.js & React)

#### [NEW] [src/components/InvoicePDFModal.js](file:///d:/antigravity/auction%20prototype/src/components/InvoicePDFModal.js)
- Modal and printable template displaying explicit line items with rate percentages (e.g. "Buyer Premium (10.0%)") and print button.

#### [NEW] [src/components/AdminCommissionRatesModal.js](file:///d:/antigravity/auction%20prototype/src/components/AdminCommissionRatesModal.js)
- Admin control panel to adjust current commission rates and view rate change history log.

#### [MODIFY] [src/app/dashboard/page.js](file:///d:/antigravity/auction%20prototype/src/app/dashboard/page.js)
- Tabbed dashboard for "My Purchases & Buyer Invoices" vs "My Sales & Payout Statements".

---

## 7. Verification Plan

### Automated Tests
1. Run backend unit tests:
   ```powershell
   dotnet test backend.tests/backend.tests.csproj
   ```
2. Verify:
   - Self-bidding blocked.
   - Dual invoice generation using active `CommissionRateHistory` snapshot.
   - Auto-settlement of seller payout upon buyer payment.

### Manual Verification
1. Log in as Admin $\rightarrow$ Adjust commission rates $\rightarrow$ Verify record in audit history.
2. Log in as Seller $\rightarrow$ List lot. Attempt to bid on own lot $\rightarrow$ Verify rejection message.
3. Log in as Buyer $\rightarrow$ Win lot $\rightarrow$ Check Buyer Invoice displays explicit rate percentages (e.g. `10.0%`).
4. Pay Buyer Invoice $\rightarrow$ Verify linked Seller Payout Statement automatically transitions to `settled`.
5. Open PDF view for both invoice types $\rightarrow$ Test `window.print()` rendering.
6. Verify updated documentation in `docs/system_design.md` and `SystemDesign.md`.
