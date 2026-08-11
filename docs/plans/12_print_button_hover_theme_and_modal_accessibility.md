# Implementation Plan 12: Print Button Theme Hover Styling, Modal Accessibility & Backend Documentation

This plan documents the theme-aware text contrast adjustments for print buttons, modal backdrop click-outside dismissal, Escape key keyboard accessibility, and backend execution instructions in README.md.

---

## Technical Specifications

1. **Theme-Aware Hover Styling (`src/app/globals.css`)**:
   - **Dark Theme (`:root`)**: Defined `--btn-primary-hover-bg: #FFFFFF;` & `--btn-primary-hover-text: #000000;` so hovering over `.btn-primary` (including the Print button) sets text to **Black** over a light background.
   - **Light Theme (`[data-theme="light"]`)**: Defined `--btn-primary-hover-bg: #2B2B2B;` & `--btn-primary-hover-text: #ffffff;` so hovering over `.btn-primary` sets text to **White** over a dark background.
   - Updated `.btn-primary:hover` CSS rule to apply `color: var(--btn-primary-hover-text)` and `background: var(--btn-primary-hover-bg)`.

2. **Modal Backdrop Click-Outside & Keyboard Dismissal**:
   - **`InvoicePDFModal.jsx`**:
     - Added `onClick={handleBackdropClick}` checking `e.target === e.currentTarget` to close the modal when clicking outside on the backdrop overlay.
     - Added `useEffect` listening for `Escape` key press (`window.addEventListener('keydown')`).
     - Added WAI-ARIA attributes (`role="dialog"`, `aria-modal="true"`, `aria-label`).
   - **`AdminBankingSettingsModal.jsx`**: Added backdrop click handler, `Escape` key listener, and `role="dialog"` ARIA attributes.
   - **`AdminCommissionRatesModal.js`**: Added backdrop click handler, `Escape` key listener, and `role="dialog"` ARIA attributes.
   - **`SellerInformationSheetModal.jsx`**: Added backdrop click handler, `Escape` key listener, and `role="dialog"` ARIA attributes.

3. **Backend Execution Instructions (`README.md`)**:
   - Added `.NET 9.0 / 10.0 SDK` requirement to prerequisites.
   - Documented backend execution (`cd backend && dotnet run`).
   - Detailed REST API base URL (`http://localhost:5000`), SignalR Hub (`/hubs/auction`), OpenAPI spec endpoint, and automatic SQLite database creation (`auction.db`).
   - Added `dotnet test backend.tests` and `dotnet run --project backend` to the command reference table.

4. **Automated Unit Testing (`src/components/__tests__/InvoicePDFModal.test.jsx`)**:
   - Added unit test: `invokes onClose callback when clicking outside modal on backdrop overlay`.
   - Added unit test: `invokes onClose callback when pressing Escape key`.
