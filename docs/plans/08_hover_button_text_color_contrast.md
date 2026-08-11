# Implementation Plan 08: Bid Button Hover Text Color Contrast

This plan implements theme-aware hover text color animations for `.btn-primary`.

---

## Key Rules
- **Light Mode (`[data-theme="light"]`)**: On hover, background turns dark obsidian (`#121212`) and text color **animates to White (`#FFFFFF`)**.
- **Dark Mode (`:root`)**: On hover, background turns bright white (`#FFFFFF`) and text color **animates to Black (`#000000`)**.
