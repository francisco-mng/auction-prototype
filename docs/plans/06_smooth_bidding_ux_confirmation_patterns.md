# Implementation Plan: Cross-Platform Mobile Bidding UX (100% Android & iOS Compatible)

This plan outlines smooth, modern UX design patterns for bidding on **Auctions Trading SA**, eliminating accidental bids and financial surprises without long-press mobile conflicts or pop-up confirmation modals.

---

## Cross-Platform Mobile Architecture

1. **Two-Stage Inline Button Expansion (`TwoStageInlineBidButton.jsx`)**:
   - **Tap 1**: Transforms button in-place to `"Tap Again to Confirm R1,100 (Total R1,226.50)"` in an amber highlighted state.
   - **Tap 2 (within 4 seconds)**: Submits the bid cleanly.
   - **Auto-Reset**: Reverts back if not confirmed within 4 seconds.
   - Works 100% reliably on Android (Chrome, Webview), iOS (Safari), and Desktop browsers.

2. **Preset Quick-Increment Chips (`+R50`, `+R100`, `+R250`, `+R500`)**:
   - One-tap preset pills for instant amount selection, eliminating typing typos.

3. **Inline Outlier Large Jump Warning**:
   - Highlights bids > 25% above minimum directly inside the card with fee breakdown.

4. **Real-Time Out-of-Pocket Financial Card**:
   - Displays Hammer Price, Buyer Premium (10%), VAT (15%), and Total Out-of-Pocket Cost in bold gold accent.
