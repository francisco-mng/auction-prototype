# Implementation Plan 18: Seller Inventory Delivery & Drop-Off Policy

This plan documents the Seller Inventory Delivery & Drop-Off Policy across statement templates, seller agreements, and system design specifications.

---

## Technical Specifications

1. **Seller Logistics & Drop-Off Policy**:
   - **No Platform Transport Dispatch**: Sellers organize and pay for the delivery/transport of listed inventory to the central warehouse.
   - **Drop-Off Business Hours**:
     - Monday – Wednesday: `08h00 – 17h00`
     - Thursday: `08h00 – 12h00` (Strictly no drop-offs after 12h00)
     - Friday: **CLOSED FOR DROP-OFFS** (No exceptions)
     - Saturday: `08h00 – 14h00`
     - Sunday: **CLOSED**

2. **Component & Template Updates**:
   - **`InvoicePDFModal.jsx`**: Updated printable HTML template and interactive modal preview with the Seller Delivery & Inventory Drop-Off Disclosure:
     > `🚚 Seller Inventory Delivery Policy: Item transport and drop-off to our central warehouse is to be organized and paid directly by the seller during drop-off hours (Mon-Wed 08h00-17h00, Thu 08h00-12h00, Sat 08h00-14h00, Closed Fridays & Sundays). Statement outlines deductions per the Seller Agreement.`

3. **System Documentation**:
   - **`docs/system_design.md`**: Updated `INVOICES` entity section to document both Buyer Collection and Seller Drop-Off Transport Policies.

4. **Automated Test Coverage**:
   - **Backend Unit Tests**: **35/35 Passed** (`dotnet test backend.tests`).
   - **Frontend Component Tests**: **11/11 Passed** (`npm test`).
