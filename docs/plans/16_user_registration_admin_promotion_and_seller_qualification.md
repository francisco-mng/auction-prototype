# Implementation Plan 16: User Account Registration, Admin Promotion & Seller Qualification Pipeline

This plan documents the 3-stage User Lifecycle Pipeline—public Unified Account registration (`POST /api/auth/register`), Seller Qualification Upgrade, and Admin Role Promotion (`POST /api/admin/users/{userId}/promote-admin`).

---

## Technical Specifications

1. **Stage 1: Public User Registration (`POST /api/auth/register`)**:
   - Accepts registration payload (`RegisterUserRequest`): Name, Email, SA ID Number, Cellphone Number, Address, optional Banking Details.
   - Validates email uniqueness in SQLite database.
   - Hardcodes default flags: `Role = "trader"`, `IsBuyer = true`, `IsSeller = false`, `IsAdmin = false`, `AccountStatus = "Approved"`.
   - Prevents mass-assignment admin parameter tampering.
   - Automatically logs in the newly registered user.

2. **Stage 2: Seller Qualification Upgrade (`SellerQualificationService.cs`)**:
   - Unified Traders upgrade to active seller status (`IsSeller = true`) upon fulfilling the 4 Qualification Pillars:
     1. **Account Approval**: `AccountApproved == true` (0 overdue invoices).
     2. **FICA / ID Verification**: Certified document uploaded & approved (`POST /api/users/me/documents`).
     3. **Digital Seller Agreement**: Signed with digital canvas signature (`POST /api/users/me/seller-agreement`).
     4. **Verified Payout Banking Details**: Bank name, account holder, and account number provided.
   - Automatically sets `user.IsSeller = true` in `SellerQualificationService.cs` when qualified, unlocking the lot creation form (`POST /api/auctions`).

3. **Stage 3: Admin Role Promotion (`POST /api/admin/users/{userId}/promote-admin`)**:
   - Requires Administrator privileges (`user.Role == "admin"`).
   - Promotes approved trader account: `Role = "admin"`, `IsAdmin = true`, `IsSeller = true`, `IsBuyer = false` *(enforcing conflict-of-interest bidding protection)*.

4. **Frontend UI Components**:
   - **`RegisterUserModal.jsx`**: Glassmorphism step-by-step registration dialog with backdrop click dismissal, `Escape` key handler, and WAI-ARIA `role="dialog"`.
   - **Header (`Header.js`)**: Includes **`➕ Register`** button that opens `RegisterUserModal.jsx`.
   - **Admin Console (`dashboard/page.js`)**: Includes **`⭐ Promote to Admin`** action button next to approved trader accounts.

5. **Automated Test Suite**:
   - **`UserRegistrationTests.cs`**: 3 xUnit backend tests covering valid registration, duplicate email rejection, seller qualification upgrade, and admin promotion. Total backend unit tests: **35/35 passed**.
   - **`RegisterUserModal.test.jsx`**: 4 Vitest component tests. Total frontend tests: **11/11 passed**.
   - **ESLint**: **0 errors**.
