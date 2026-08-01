# Implementation Plan: Streamlined Invoices & PDF Print Engine Fix

This plan details the streamlined invoice design for **Auctions Trading SA** (omitting Tax/VAT Registration numbers per instructions) and fixes the browser PDF print engine when clicking **Print / Download PDF**.

---

## Technical Specifications

1. **Brand Update**: Update header from `Gavel Force Auctions` to **`Auctions Trading SA`**, omitting dummy Tax & VAT Registration numbers.
2. **Payment & Trust Account Details**:
   - Add FNB Trust Banking details for Buyer Invoices.
   - Add Seller Payout destination details & 7th working day schedule notice for Seller Payout Statements.
3. **Print Execution Logic (`handlePrint`)**:
   - `handlePrint()` dynamically adds `.printing-invoice` class to `document.body`.
   - Global `@media print` CSS hides all outer page wrappers (`nav`, `main`, headers, background overlays) with `display: none !important`.
   - Enforces `@page { size: A4 portrait; margin: 10mm; }` for crisp 1-page PDF downloads.
