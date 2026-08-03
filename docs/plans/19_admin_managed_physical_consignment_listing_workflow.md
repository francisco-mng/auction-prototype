# Implementation Plan 19: Admin-Managed On-Site Physical Consignment Listing Workflow

This document records the architectural design for the **On-Site Physical Consignment Model**. Under this business workflow, all auction listings are created and published exclusively by Administrators on behalf of qualified sellers who bring physical items on-site to the central warehouse.

---

## 1. Domain & Business Model Overview

```mermaid
sequenceDiagram
    autonumber
    actor Seller as Seller (Trader)
    actor Admin as Platform Admin
    participant API as ASP.NET Core API
    participant DB as SQLite DB

    Seller->>Admin: Brings physical items to warehouse with specs during drop-off hours
    Admin->>Admin: Inspects physical items & verifies seller FICA/banking qualification
    Admin->>API: POST /api/auctions (Admin creates lot, selects SellerId as Consignor)
    API->>DB: Saves Listing record (SellerId = Consignor, Status = 'active')
    Seller->>API: GET /api/dashboard (Seller views live consignment tracking & payouts)
```

### Business Rules
1. **Physical Consignment Intake**:
   - Sellers (traders) bring physical liquidation items to the central warehouse during drop-off hours (*Mon-Wed 08h00-17h00, Thu 08h00-12h00, Sat 08h00-14h00, Closed Fridays & Sundays*).
   - Sellers provide full paper/digital item descriptions, specifications, provenance, and reserve/starting bid requests.
2. **Admin Listing Privilege**:
   - Creating/publishing auction listings (`POST /api/auctions`) is strictly restricted to Administrators (`user.Role == "admin" || user.IsAdmin`).
   - Direct publishing by non-admin users returns `403 Forbidden: "Auction lots can only be published by Administrators upon physical warehouse intake."`.
3. **Consignor Selection (`sellerId`)**:
   - When an Admin creates a lot, they select the **Consignor (Seller)** from a list of approved, qualified seller accounts.
   - The API validates that the assigned `sellerId` is a qualified trader account before persisting the listing.
4. **Seller Consignment Desk**:
   - On `/dashboard?tab=seller`, qualified sellers view their **Consignment Inventory & Payout Ledger** in read-only tracking mode.
   - Sellers monitor live bidding activity, current hammer prices, commission deductions, and net payout statements for items listed on their behalf by the Admin.

---

## 2. Technical Specifications

### A. Backend Modifications (`backend/Program.cs` & DTOs)
- **`CreateAuctionRequest.cs`**:
  - Add `public string SellerId { get; set; }` field for consignor selection.
- **`POST /api/auctions`**:
  - Validate Admin role (`user.Role == "admin"`).
  - Validate `SellerId`: verify user exists and satisfies `SellerQualificationService.CheckQualificationAsync`.
  - Set `Listing.SellerId = request.SellerId`.

### B. Frontend Modifications (`src/app/dashboard/page.js`)
- **Admin Console ("Admin Listing Manager")**:
  - House the Lot Creation Form under the Admin Console section.
  - Add a **Consignor (Seller) Selector** dropdown listing all approved seller accounts.
- **Seller Desk ("My Consigned Lots & Payout Statements")**:
  - Replace direct lot publishing form with a **Warehouse Consignment Intake Guide**.
  - Render read-only **Consignment Inventory & Payout Ledger** for tracking live lots listed on their behalf.

---

## 3. Verification Plan for Implementation Sprint

- **Backend Unit Tests**: Update `BiddingServiceTests.cs` and `SellerQualificationTests.cs` for Admin-managed lot creation with assigned `SellerId`. Run `dotnet test backend.tests`.
- **Frontend Component Tests**: Add test cases for Admin Consignor Selector in `dashboard/page.js`. Run `npm test`.
- **ESLint**: Run `npm run lint`.
