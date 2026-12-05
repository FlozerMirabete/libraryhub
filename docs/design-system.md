# Design System (class standard)
Tokens live in `public/design-tokens.css`. Copy that file unchanged into every module.

| Token | Value | Use |
|---|---|---|
| Forest | `#1F3B2C` | titles, sidebar, table headers, primary buttons |
| Gold | `#C9A227` | highlights, stat accents, focus ring (never as text on white) |
| Cream | `#F2F1E7` | cards, notes, selected nav item |
| Green | `#2E7D4F` | completed / success |
| Dark gold | `#9A7B12` | in progress / warning |
| Brick | `#B5452F` | blocked / error / destructive |
| Fonts | Cambria (titles), Calibri (body), Consolas (IDs, amounts) | with Georgia / Carlito / monospace fallbacks |
| Radius / spacing | 10 px, 8 px grid | |

Rules: status = dot + word (not color alone); dates `Sep 25, 2026`; money `₱1,500.00`; wording Save / Cancel / Delete / Add / Sign in / Sign out;
every form has labels, helpful field messages, loading, empty, error and success states; destructive actions ask to confirm;
works at phone width without sideways scrolling (tables become cards); keyboard usable (native dialogs, visible focus).
**Compare with your Figma prototype** (`docs/figma-ready/`) before the UI/UX visit and fix any difference.
