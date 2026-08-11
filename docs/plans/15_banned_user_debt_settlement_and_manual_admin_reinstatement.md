# Implementation Plan 15: Banned User Debt Settlement & Manual Admin Reinstatement

This plan documents the workflow allowing banned users to settle outstanding buyer invoices while requiring explicit manual Administrator review (`POST /api/admin/users/{userId}/reinstate`) before account reinstatement is granted.

---

## Technical Specifications

1. **Financial Debt Settlement (`backend/Program.cs`)**:
   - `POST /api/invoices/{id}/pay`: Banned users are permitted to pay their outstanding buyer invoices.
   - When a banned user pays their invoice, their financial debt is cleared (`Status = "paid"`), and their account status transitions to **`PendingAdminReinstatement`** (*Debt Settled • Ban Pending Admin Review*).
   - Bidding and selling remain strictly blocked while in `PendingAdminReinstatement` status.

2. **Manual Admin Reinstatement Endpoint (`POST /api/admin/users/{userId}/reinstate`)**:
   - Requires Administrator role (`user.Role == "admin"`).
   - Validates that no unpaid overdue invoices (> 7 days) remain for the target user.
   - Updates `user.AccountStatus = "Approved"`, `user.HasLatePayments = false`, `user.IsAdminApproved = true`, and clears `user.DeactivationReason`.
   - Restores full bidding and selling capabilities for the user.

3. **Frontend UI Components**:
   - **Header Account Switcher (`src/components/Header.js`)**: Displays status tag `[DEBT PAID • PENDING REINSTATEMENT]`.
   - **Control Dashboard (`src/app/dashboard/page.js`)**:
     - Displays amber banner: `⏳ Account Status: DEBT SETTLED — PENDING ADMIN REINSTATEMENT`.
     - Displays **Account Moderation & Reinstatement Manager** panel in Admin Console with a **`🛡️ Reinstate Account`** action button.
   - **Lot Detail Page (`src/app/auction/[id]/page.js`)**: Displays fallback badge explaining that payment was received and account is queued for admin review.

4. **Automated Test Coverage**:
   - **`SellerQualificationTests.cs`**: Verified that `PendingAdminReinstatement` status blocks selling with reason `"Debt settled. Account pending manual admin reinstatement review."`.
   - Backend unit tests passing: **32/32**.
   - Frontend Vitest unit tests passing: **7/7**.
   - ESLint code quality check: **0 errors**.
