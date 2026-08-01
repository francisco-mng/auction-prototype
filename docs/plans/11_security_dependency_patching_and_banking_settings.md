# Implementation Plan 11: Security Dependency Patching (NU1903), Standalone PDF Print Engine & Dynamic Admin Banking Settings

This plan addresses high-severity NuGet dependency advisories (NU1903), implements a Standalone Isolated PDF Print Engine, and adds Dynamic Admin Banking Settings Management.

---

## Technical Specifications

1. **Security Vulnerability Remediation (NU1903)**:
   - Package `Microsoft.OpenApi`: Upgrade / Pin to `2.3.0` (resolves `GHSA-v5pm-xwqc-g5wc`).
   - Package `SQLitePCLRaw.bundle_e_sqlite3`: Upgrade / Pin to `2.1.13` (resolves `GHSA-2m69-gcr7-jv3q`).
   - ZERO breaking API changes to backend endpoints or model schemas.
2. **SystemSettings Model (`backend/Models/SystemSettings.cs`)**:
   - Stores `BankName`, `AccountName`, `AccountNumber`, `BranchCode`, `SwiftCode`, `SupportEmail`, `SupportPhone`.
3. **Endpoints (`backend/Program.cs`)**:
   - `GET /api/settings/banking`: Public/authenticated endpoint returning system trust bank details.
   - `PUT /api/admin/settings/banking`: Admin endpoint to update system trust banking details.
4. **Admin Banking Management Modal (`src/components/AdminBankingSettingsModal.jsx`)**:
   - Interactive modal in Admin Dashboard allowing platform admins to manage trust account settings.
5. **Standalone PDF Print Engine (`src/components/InvoicePDFModal.jsx`)**:
   - Creates a temporary hidden `<iframe>`.
   - Injects pure self-contained HTML with dynamic system banking details.
   - Calls `contentWindow.print()` for a perfect 1-page A4 PDF output.
