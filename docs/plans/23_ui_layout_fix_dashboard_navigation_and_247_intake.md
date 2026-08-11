# Implementation Plan 23: UI Layout Fix, Dashboard Navigation & 24/7 Consignment Intake

This plan documents the resolution of the **Seller Information Sheet Modal UI Rendering Defect**, **Dashboard Header Navigation Overhaul**, and **Admin 24/7 Consignment Intake & Seller Information Sheet Ref System**.

---

## 1. Executive Summary & Root Causes

```mermaid
graph TD
    UIBug["Broken Modal Rendering"] --> FixUI["Refactor to Native Vanilla CSS Tokens & Backdrop Overlay"]
    Nav404["Broken /buyer/* Navigation"] --> FixNav["Add DASHBOARD Link & Map Tabs to /dashboard?tab=*"]
    HoursLock["Drop-Off Hours Lock"] --> Unlock247["Allow 24/7 Admin Cataloging & Record ConsignmentFormRef"]
```

### Key Engineering Changes Delivered
1. **Modal Layout Refactoring (`SellerInformationSheetModal.jsx`)**:
   - Replaced uncompiled Tailwind CSS classes with native **Vanilla CSS glassmorphism styling** (`glass-panel`, `form-input`, `form-label`, `btn-primary`, fixed backdrop modal container).
   - Ensured high-contrast typography and clear layout across dark and light themes.
2. **Dashboard & Site Navigation Overhaul (`Header.jsx`)**:
   - Added primary **`DASHBOARD`** navigation link in [Header.jsx](file:///d:/antigravity/auction%20prototype/src/components/Header.jsx).
   - Mapped `WATCHLIST` and `INVOICES` to `/dashboard?tab=watchlist` and `/dashboard?tab=invoices`.
   - Created route redirect pages under `src/app/buyer/watchlist/page.js` and `src/app/buyer/invoices/page.js` to eliminate all 404 errors.
3. **Admin 24/7 Consignment Intake & Seller Sheet Policy (`Listing.cs`, `Program.cs`, `admin/lots/page.js`)**:
   - Decoupled admin consignment cataloging from physical drop-off hours validation (`POST /api/auctions` is enabled 24/7 for Admins).
   - Added `ConsignmentFormRef` field (e.g. `SIS-1042`) across backend models and frontend admin forms for paper-trail auditability.

---

## 2. Test Specifications & Documentation

### A. Frontend Vitest Unit Tests (`src/components/__tests__/`)
- **`SellerInformationSheetModal.test.jsx`**:
  - *End Goal*: Verifies that the refactored modal component renders all input fields, checkboxes, digital signature section, and title without styling errors when opened, and responds cleanly to close events.
- **`HeaderNav.test.jsx`**:
  - *End Goal*: Verifies that the main navigation bar includes the `DASHBOARD` link and routes users to `/dashboard` without 404 errors.

### B. Backend xUnit Unit Tests (`backend.tests/`)
- **`SellerQualificationTests.cs`**:
  - *End Goal*: Verifies that Admin consignment lot creation succeeds at any hour/day when assigned to a qualified consignor with a `ConsignmentFormRef` reference code.
