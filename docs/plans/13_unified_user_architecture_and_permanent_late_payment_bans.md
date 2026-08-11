# Implementation Plan 13: Unified User Architecture & Permanent Late-Payment Bans

This plan documents the refactoring of user accounts into a Unified User Architecture with non-exclusive capabilities (Buyer, Seller, Admin), strict permanent ban enforcement for overdue late payments, updated seed data, and comprehensive test coverage.

---

## Technical Specifications

1. **Unified User Architecture (`backend/Models/User.cs`)**:
   - Every registered account is a Unified Trader Account.
   - Non-exclusive capability flags: `IsBuyer` (true for all active accounts), `IsSeller` (true for qualified seller accounts), `IsAdmin` (true for administrators).
   - Removed artificial single-role silos.

2. **Strict Permanent Ban Policy for Late Payments**:
   - Overdue buyer invoices (> 7 days unpaid) trigger an automatic, permanent ban: `HasLatePayments = true`, `AccountStatus = "Banned"`, and `DeactivationReason = "Permanent Ban: Unpaid buyer invoice past 7-day grace period."`.
   - **`SellerQualificationService.cs`**: Blocks selling with `Reason: "Account permanently banned due to overdue unpaid buyer invoices."`.
   - **`BiddingService.cs`**: Blocks manual bidding and proxy auto-bidding in `PlaceBidAsync` and `SetupAutoBidAsync` with `InvalidOperationException("Account permanently banned due to overdue unpaid buyer invoices.")`.

3. **Refactored Seed Accounts (`Program.cs` & `db.json`)**:
   - Updated seed accounts with realistic unified display names:
     - **John Doe**: `[BUYER / SELLER]`
     - **Jane Smith**: `[BUYER / SELLER]`
     - **Alice Vance**: `[BUYER / SELLER]`
     - **Bob Miller (Banned User)**: `[PERMANENTLY BANNED]` (Seeded with unpaid invoice `INV-9901` dated 14 days ago).
     - **Platform Administrator**: `[ADMIN • BUYER / SELLER]`

4. **Frontend UI & Visual Alerts**:
   - **Header User Switcher (`src/components/Header.js`)**: Updated label to `Account:` and formatted option tags (`[BUYER / SELLER]`, `[PERMANENTLY BANNED]`, `[ADMIN • BUYER / SELLER]`).
   - **Control Dashboard (`src/app/dashboard/page.js`)**: Added red permanent ban alert banner for banned users and enabled tab switching between Buyer Console and Seller Desk for active unified accounts.
   - **Auction Detail (`src/app/auction/[id]/page.js`)**: Updated bidding availability check for active unified accounts and rendered permanent ban fallback.

5. **Automated Test Coverage**:
   - **`SellerQualificationTests.cs`**: Verified transition to `"Banned"` `AccountStatus` when overdue invoices are detected.
   - **`BiddingServiceTests.cs`**: Verified manual bidding and proxy auto-bidding rejections for banned accounts.
   - Total backend tests passing: **29/29**.
