# AMS 3D Printing — Design System (`DESIGN.md`)

**Studio**: AMS 3D Printing · **Engineered by**: RapidShift Labs  
**Visual World**: Warm Precision Maker Studio — calibrated daylight alabaster surfaces, tactile carbon obsidian contrast bands, molten extruder terracotta accent, and live 3D extrusion previews.

## Color Tokens

| Token | Value | Role |
|---|---|---|
| `--bg` | `#F6F4EF` | Warm alabaster studio canvas |
| `--surface` | `#FFFFFF` | Elevated product, checkout, and editor cards |
| `--surface-subtle` | `#EDE9E0` | Recessed workbench panels and swatch beds |
| `--surface-dark` | `#141413` | Obsidian filament showcase and footer ground |
| `--ink` | `#161513` | Primary high-contrast body and display ink |
| `--ink-muted` | `#5C5850` | Secondary descriptions and helper text (≥4.5:1) |
| `--border` | `#DCD6CA` | Crisp hairline borders and dividers |
| `--accent` | `#D94E1F` | Molten extruder terracotta — primary action & map pin |
| `--accent-hover` | `#BA3E14` | Pressed/hover accent state |
| `--ok` / `--warn` / `--danger` / `--info` | `#1B6B46` / `#9A5B13` / `#B42318` / `#1D4ED8` | Semantic order, pin code, and system telemetry |

## Typography

- **Display (`--font-display`)**: `Space Grotesk` (weights 500, 600, 700), tight negative tracking (`-0.025em`) on headlines.
- **Body & UI (`--font-sans`)**: `Plus Jakarta Sans` (weights 400, 500, 600, 700), `16px` minimum base, `65–75ch` reading measure.
- **Technical Data (`--font-mono`)**: `JetBrains Mono` (weights 400, 500) — used strictly for SKUs, millimeter dimensions, PIN codes, GPS coordinates, and `tabular-nums` currency/telemetry.

## Motion & Craft Guardrails

- **Curves**: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`, `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`.
- **Properties**: `transform`, `opacity`, and `clip-path` only; zero `transition: all`; zero `scale(0)`; zero `ease-in`.
- **Pointer & Motion Media**: Hover lifts/zooms gated under `@media (hover: hover) and (pointer: fine)`; `@media (prefers-reduced-motion: reduce)` disables continuous rotation and replaces movement with gentle opacity transitions.
- **Mobile Native**: `overflow-x: clip` on `html, body`; `dvh` shells; `>= 44px` tap targets; `16px` input font sizes; 1:1 pointer-tracked swipe-to-dismiss sheets.
