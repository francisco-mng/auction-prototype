# Implementation Plan 25: Consignor Auto-Lookup & Master Consignment Agreement Model

This plan documents the implementation of the **Industrial Master Consignment Model** and **Admin Auto-Lookup Consignor Data Flow**.

---

## 1. Executive Summary

```mermaid
graph TD
    Master["One-Time Digital Master Agreement"] --> UserProfile["User.SellerAgreementSigned = true & MasterAgreementRef"]
    AdminLookup["Admin Consignor Selector (/admin/lots)"] --> API["GET /api/users/{id}/consignor-profile"]
    API --> Card["Auto-Filled Consignor Summary Badge Card"]
    Card --> Publish["24/7 Lot Intake & Publishing with Paper-Trail Ref"]
```

### Key Deliverables Completed
1. **Consignor Profile Auto-Lookup API (`Program.cs`)**:
   - `GET /api/users/{id}/consignor-profile`: Returns consignor details, FICA status, masked bank details (`•••• 1223`), Master Agreement status, and active lot count.
2. **Admin Intake Summary Badge Card (`admin/lots/page.js`)**:
   - Selecting a consignor auto-fetches their profile and displays a read-only verification card:
     - 👤 **Consignor Profile**: Name, Email, ID Number.
     - 🏦 **Verified Bank Account**: Bank Name, Masked Account Number (`•••• 1223`), Account Holder.
     - 🟢 **Master Agreement**: `🟢 Active Master Agreement (#SIS-2026-001)` or `🟡 Master Agreement Pending`.
3. **Dynamic Commission System Binding**:
   - `SellerInformationSheetModal.jsx`, `auction/[id]/page.js`, `InvoicePDFModal.jsx`, and `dashboard/page.js` dynamically consume `activeConfig` rates.
