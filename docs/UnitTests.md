# Unit Testing Overview & Functional Test Catalog

This document details the automated unit and integration test suite for the **Deals4Africa Auction System Prototype**. It outlines test categories, domain rationale, test case details, and test coverage gaps.

---

## 📊 Test Suite Summary

| Metric | Value |
|---|---|
| **Backend Test Cases (xUnit)** | **35 / 35 Passed** |
| **Frontend Test Cases (Vitest)** | **14 / 14 Passed** |
| **Test Framework** | `xUnit` with In-Memory SQLite (`Microsoft.Data.Sqlite`) & EF Core |
| **ESLint** | 0 Errors |

---

## 🗂️ Functional Test Groups

### Group 1: Bidding Engine & Increment Rules (`BiddingServiceTests.cs`)

> **Domain Rationale:** Bidding must follow deterministic tier-based minimum increment rules to prevent micro-penny bids and maintain healthy auction momentum.

| Test Case Name | Type | Rationale & Invariants Verified |
| :--- | :--- | :--- |
| `GetMinIncrement_ShouldReturnCorrectValue` | `Theory` (7 data cases) | Validates increment tiers: R50 increment for bids < R500; R100 for R500–1,999; R250 for R2,000–9,999; R500 for ≥ R10,000. |
| `PlaceBidAsync_ShouldWorkForValidManualBid` | `Fact` | Verifies that a valid manual bid updates `CurrentBid`, records high bidder ID, logs the bid record in DB history, and preserves lot active status. |
| `PlaceBidAsync_ShouldTriggerSniperProtection` | `Fact` | Validates sniper protection rule: if a bid is submitted within the last 2 minutes of an auction, `EndTime` is dynamically extended by 2 minutes to prevent sniping bots. |

---

### Group 2: Automatic Proxy Bidding Engine (`BiddingServiceTests.cs`)

> **Domain Rationale:** Proxy bidding allows buyers to enter a maximum budget. The system must automatically bid on their behalf up to their maximum using minimum increments, outbidding competing manual and proxy bids instantly.

| Test Case Name | Type | Rationale & Invariants Verified |
| :--- | :--- | :--- |
| `SetupAutoBidAsync_ShouldCompeteCorrectly` | `Fact` | Validates single auto-bid proxy competing against a manual bid. Verifies that when a manual bidder bids below the proxy max, the auto-bid engine instantly generates an automatic counter-bid (`IsAutoBid = true`) and keeps the proxy bidder on top. |
| `SetupAutoBidAsync_MultiUserProxyWar_ShouldAutomaticallyResolveToHighestMax` | `Fact` | Validates multi-user proxy bidding wars (e.g. Buyer 1 Max R5,000 vs Buyer 2 Max R7,000). Verifies that the loop auto-executes counter-bids until resolving to the highest max + minimum increment (R5,250), removing beaten auto-bids from the queue while logging complete audit history. |

---

### Group 3: Resource Locking & Concurrency Protection (`BiddingServiceTests.cs` & `ResourceLockTests.cs`)

> **Domain Rationale:** Under high-concurrency environments (e.g. simultaneous web/mobile bids or proxy execution), race conditions can allow illegal self-bidding or out-of-order state updates. Resource locks guarantee strict transactional isolation.

| Test Case Name | Type | Rationale & Invariants Verified |
| :--- | :--- | :--- |
| `PlaceBidAsync_ConcurrentBids_ShouldEnforceConcurrencyConflict` | `Fact` | Validates optimistic concurrency version checking. If two clients read `Version = 1` and client 1 submits first (incrementing version to 2), client 2's submission fails with `DbUpdateConcurrencyException`. |
| `PlaceBidAsync_ShouldThrowException_WhenSellerBidsOnOwnLot` | `Fact` | Enforces self-bidding prevention for manual bids (`SellerId != UserId`). |
| `SetupAutoBidAsync_ShouldThrowException_WhenSellerSetsAutoBidOnOwnLot` | `Fact` | Enforces self-bidding prevention for automatic proxy bids. |
| `LockAsync_SerializesConcurrentExecutions` | `Fact` | Tests `ResourceLockManager`: fires 10 parallel asynchronous operations against a single resource key (`listing:lot-101`) and asserts max active concurrency equals 1 with zero race conditions. |

---

### Group 4: Seller Qualification & Account Compliance (`SellerQualificationTests.cs`)

> **Domain Rationale:** Unified user accounts combine Buyer and Seller capabilities. Selling privileges require admin-approved certified documents, completed digital seller agreements, clean billing records (no late buyer payments), and compliance with physical lot drop-off hours.

| Test Case Name | Type | Rationale & Invariants Verified |
| :--- | :--- | :--- |
| `CheckQualification_UnqualifiedNewUser_ReturnsFalse` | `Fact` | Verifies that new users in `PendingDocumentSubmission` or unapproved states cannot create auction listings. |
| `CheckQualification_LatePaymentUser_BlocksSelling` | `Fact` | Verifies that users flagged with `HasLatePayments = true` are blocked from listing items, demonstrating cross-domain policy enforcement. |
| `CheckQualification_OverdueInvoiceInDb_AutoFlagsLatePayments` | `Fact` | Verifies that `SellerQualificationService` automatically detects unpaid buyer invoices older than 7 days, auto-flags `HasLatePayments = true`, and revokes selling privileges. |
| `CheckQualification_FullyQualifiedUser_AllowsSelling` | `Fact` | Asserts that admin-approved users with certified documents and digital seller forms receive full selling authorization. |
| `DropOffHours_Friday_IsInvalid` | `Fact` | Validates receiving business hours rule: drop-offs on Fridays are strictly rejected. |
| `DropOffHours_ThursdayAfter12_IsInvalid` | `Fact` | Validates receiving business hours rule: drop-offs on Thursday after 12h00 are rejected. |

---

### Group 5: Financials, Invoicing & Payout Mechanics (`FinancialAndInvoiceTests.cs`)

> **Domain Rationale:** Verifies mathematical accuracy for buyer invoices, seller payouts, and admin fee deductions for Auctions Trading SA.

| Test Case Name | Type | Rationale & Invariants Verified |
| :--- | :--- | :--- |
| `CalculateBuyerInvoice_ShouldApplyTenPercentPremiumAndVat` | `Fact` | Verifies buyer invoice calculation: Hammer price + 10% Buyer Premium + 15% VAT on premium. |
| `CalculateSellerPayout_ShouldDeductFifteenPercentCommissionAndVat` | `Fact` | Verifies seller payout calculation: Hammer price - 15% Seller Commission - 15% VAT on commission (settled on 7th working day). |
| `RefundWrongfulDescription_ShouldChargeFifteenPercentAdminFee` | `Fact` | Verifies seller refund penalty: 15% admin fee on selling amount + courier costs auto-deducted from seller's next payout. |
| `InvoiceModel_BuyerInvoice_ShouldCalculateTotalAmountCorrectly` | `Fact` | Verifies `Invoice` model formatting for Auctions Trading SA Buyer Tax Invoices, confirming reference numbers, total amount calculations, and status transitions without tax reg numbers. |
| `InvoiceModel_SellerPayoutStatement_ShouldCalculateNetPayoutCorrectly` | `Fact` | Verifies `Invoice` model formatting for Seller Payout Statements, confirming net payout deductions (Hammer Price - 15% Seller Fee - 15% VAT). |

---

## 🔍 Test Suite Gap Analysis

The following features were added after the initial test suite and currently have **no dedicated test coverage**:

### 1. Admin-Managed Consignment Listing Workflow
- **Gap**: No test validates `POST /api/auctions` enforces admin-only access (403 for traders) and validates the consignor `SellerId` is a qualified seller.
- **Proposed Test**: `AdminConsignmentTests.cs` — test admin creates lot successfully; test non-admin receives 403; test unqualified seller as consignor is rejected.

### 2. Commission Rate History Management
- **Gap**: No test validates `POST /api/admin/commission-rates` persists a new rate history entry and applies the correct rates to subsequently-generated invoices.
- **Proposed Test**: `CommissionRateTests.cs`.

### 3. RBAC Visual Lock Enforcement (Frontend)
- **Gap**: No Vitest tests validate that non-admin users see the 🔒 lock screen on the Admin Console tab or that admin users cannot see the bidding panel.
- **Proposed Test**: Add component render tests to `src/components/__tests__/` for the Dashboard and AuctionDetail RBAC lock conditions.

### 4. Background Auction Expiration Worker
- **Gap**: No test validates `AuctionExpirationWorker` end-to-end: that expired listings trigger buyer invoice and seller payout creation, and that the `UserBanned` sweep auto-bans buyers with invoices > 7 days old.
- **Proposed Test**: `ExpirationWorkerTests.cs` using in-memory SQLite.

### 5. SignalR Real-Time Push Events
- **Gap**: No test validates that `AuctionHub` broadcasts `ReceiveBid`, `AuctionClosed`, and `InvoicePaid` events to connected clients.
- **Proposed Test**: `SignalRBroadcastTests.cs` using `Microsoft.AspNetCore.SignalR.Client` mock.

### 6. User Registration, Approval & Promotion Flow
- **Gap**: Basic registration tests exist (`UserRegistrationTests.cs`), but admin approval → account promotion transition is not tested end-to-end.
- **Proposed Test**: Extend `UserRegistrationTests.cs` with promotion workflow assertions.

### 7. Digital Signature & Seller Agreement Validation
- **Gap**: No test validates rejection of empty/invalid Base64 signature canvas data on `POST /api/users/me/seller-agreement`.
- **Proposed Test**: `SellerAgreementValidationTests.cs`.
