# Implementation Plan: Standalone Invoice PDF Print Engine & Dynamic Admin Banking Settings

This plan details the **Standalone Isolated Print Engine** and **Dynamic Admin Banking Settings Management** system.

---

## Technical Specifications

1. **SystemSettings Model (`backend/Models/SystemSettings.cs`)**:
   - Stores `BankName`, `AccountName`, `AccountNumber`, `BranchCode`, `SwiftCode`, `SupportEmail`, `SupportPhone`.
   - Seeded defaults for Auctions Trading SA.
2. **Endpoints (`backend/Program.cs`)**:
   - `GET /api/settings/banking`: Public/authenticated endpoint returning system trust bank details.
   - `PUT /api/admin/settings/banking`: Admin endpoint to update system trust banking details.
3. **Admin Banking Management Modal (`src/components/AdminBankingSettingsModal.jsx`)**:
   - Interactive modal in Admin Dashboard allowing platform admins to manage trust account settings.
4. **Standalone PDF Print Engine (`src/components/InvoicePDFModal.jsx`)**:
   - Creates a temporary hidden `<iframe>`.
   - Injects pure self-contained HTML with dynamic system banking details.
   - Calls `contentWindow.print()` for a perfect 1-page A4 PDF output.
