# Implementation Plan 07: 2-Stage In-Place Tap-to-Confirm Bid Button UX

This plan replaces modals and long-press hold interactions with a 2-stage in-place button confirmation pattern.

---

## Key Rules
- 1st Press: Changes button text to `✓ Confirm Bid` with an amber background (`.btn-confirming`).
- 4-Second Auto-Reset: If not pressed a second time within 4 seconds, button resets to initial state.
- 2nd Press: Submits the bid to backend API.
