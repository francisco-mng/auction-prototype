# Implementation Plan 17: Buyer-Organized Delivery & Collection Policy

This plan documents the Buyer-Organized Delivery & Collection Policy across the tax invoice templates, system design specifications, and buyer disclosures.

---

## Technical Specifications

1. **Buyer-Organized Delivery & Collection Policy**:
   - **No Native Shipping Dispatch**: The platform/seller does not provide native courier dispatch.
   - **Buyer Fulfillment Requirement**: Item collection or courier dispatch must be organized and paid directly by the buyer within 7 business days post invoice settlement.
   - **Collection Warehouse Hours**: Physical lot collection is hosted at the platform central warehouse during business drop-off hours (Mon-Wed 08h00-17h00, Thu 08h00-12h00, Sat 08h00-14h00).

2. **Component Updates**:
   - **`InvoicePDFModal.jsx`**: Updated printable HTML template and interactive modal preview with the explicit Delivery & Collection Disclosure:
     > `🚚 Delivery & Collection Policy: Item collection or courier dispatch is to be organized and paid directly by the buyer within 7 business days of invoice settlement. Physical collection is available at our central warehouse during business drop-off hours (Mon-Wed 08h00-17h00, Thu 08h00-12h00, Sat 08h00-14h00). All sales are non-reserve final auction transactions.`

3. **System Documentation**:
   - **`docs/system_design.md`**: Updated `INVOICES` entity section to document the Buyer-Organized Delivery & Collection Policy.

4. **Automated Test Coverage**:
   - **Backend Unit Tests**: **35/35 Passed** (`dotnet test backend.tests`).
   - **Frontend Component Tests**: **11/11 Passed** (`npm test`).
