# Implementation Plan: Submit Direct Bid Button Hover Text Contrast

This plan outlines the exact **ON HOVER** text color animation for the **Submit Direct Bid** button (`.btn-primary`):

---

## On-Hover Contrast Behavior

1. **Light Mode (`[data-theme="light"]`)**:
   - Default: White background (`#FFFFFF`) with dark text (`#2B2B2B`).
   - **On Hover**: Background turns dark (`#121212`) and text **animates to White (`#FFFFFF`)**.

2. **Dark Mode (`:root` / default theme)**:
   - Default: Dark charcoal background (`#2B2B2B`) with white text (`#FFFFFF`).
   - **On Hover**: Background turns white (`#FFFFFF`) and text **animates to Black (`#000000`)**.
