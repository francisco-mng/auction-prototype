# Implementation Plan 14: Admin Conflict of Interest Bidding Restriction & Governance

This plan documents the Admin Conflict of Interest Bidding Restriction, prohibiting Platform Administrator accounts from placing manual bids or setting up proxy auto-bids to guarantee market integrity, while preserving Admin selling capabilities for platform liquidation lots.

---

## Technical Specifications

1. **Backend Conflict of Interest Protection (`backend/Services/BiddingService.cs`)**:
   - In `PlaceBidAsync` and `SetupAutoBidAsync`, added validation check rejecting bids placed by Admin accounts (`user.IsAdmin || user.Role == "admin"`):
     > `InvalidOperationException("Conflict of Interest: Platform Administrators are prohibited from bidding on auction lots. Please use a separate personal trader account to participate as a buyer.")`

2. **Admin Account Capabilities (`backend/Models/User.cs` & `backend/Program.cs`)**:
   - `admin`: Configured with `IsAdmin = true`, `IsSeller = true`, `IsBuyer = false`.
   - **Selling Allowed**: Platform Administrators can list official platform liquidation inventory and consignment items on the Seller Desk.
   - **Governance Rule**: Administrators wishing to purchase items for personal use must use a separate personal trader account.

3. **Frontend UI Adaptations**:
   - **Header Account Switcher (`src/components/Header.js`)**: Displays Admin account tag as `Platform Administrator (ADMIN • SELLER)`.
   - **Lot Detail Page (`src/app/auction/[id]/page.js`)**: Displays a conflict of interest protection badge for logged-in Admin accounts:
     > *🛡️ Bidding Restricted (Admin Account): Platform Administrators are prohibited from bidding to prevent conflicts of interest and maintain market integrity. Please use a separate personal trader account to participate as a buyer.*
   - **Control Dashboard (`src/app/dashboard/page.js`)**: Displays Admin capability subtitle `Logged in as: Platform Administrator (Unified Account: Admin & Seller | Bidding Restricted)`.

4. **Automated Test Coverage (`backend.tests/BiddingServiceTests.cs`)**:
   - Added unit test `PlaceBidAsync_AdminUser_ThrowsConflictOfInterestException`.
   - Added unit test `SetupAutoBidAsync_AdminUser_ThrowsConflictOfInterestException`.
   - Total backend unit tests passing: **31/31**.
