# pmndre/brand

Canonical brand book, design tokens, typography, and logos for Poimandre (`pmndre`) products, starting with **Pine**.

This repository holds **generic brand primitives only** (tokens, fonts, logos, grid rules, and motion grammar). Product-specific or media-specific templates (website layouts, PR-reel video cards, app components) live in their respective repositories and consume these tokens.

## Visual principles

- **Zero gradients**: strictly flat architectural fills, 1px column guides, 1px hairline rules, 2px `--brand` indicator bars, and dry 45° hatches (`.hatch`). No linear/radial color gradients, glows, or drop shadows.
- **Swiss grid & 8px vertical rhythm**: 12 columns on desktop/landscape (`--p: 32px`, `--g: 24px`), 6 columns on tablet (`--p: 24px`, `--g: 16px`), 4 columns on mobile (`--p: 16px`, `--g: 16px`), with vertical dimensions expressed as multiples of `--u: 8px`.
- **Dual polarity (Dark & Light)**:
  - **Dark (`[data-theme="dark"]`)**: official `pmndre` surfaces (`--bg #1b1e28`, `--sunk #171922`, `--surface #1e212c`, `--raised #232633`, `--line #2b2e3c`), ink (`--text #d4e0ec`, `--dim #9ca2c2`, `--faint #707695`), and mint accent (`--brand #5de4c7`).
  - **Light (`[data-theme="light"]`)**: editorial paper surfaces (`--bg #ededeb`, `--sunk #e2e2df`, `--raised #d7d7d3`), dark slate ink (`--text #171922`, `--dim #50566b`, `--faint #707695`), and contrast-checked mint (`--brand #14967c`).
- **Typography**:
  - **Archivo** variable (`fonts/archivo.woff2`, weight `100–900`, stretch `62%–125%`):
    - Wide display: `820`, `125%`, `-0.045em`, uppercase, line-height `0.86`
    - Primary heading: `800`, `112%`, `-0.03em`, uppercase, line-height `0.92`
    - Condensed display: `900`, `62%`, `-0.02em`, line-height `0.74`
    - Body: `400`, `100%`, line-height `1.45`
  - **JetBrains Mono** variable (`fonts/jetbrains-mono.woff2`, weight `100–800`): metadata, kickers, indices, uppercase `0.06em` tracking.
- **Motion grammar**: quiet, pure cross-fade (`fade`, `0.42s`). Avoid zooms, bounces, wipes, or synthetic glow effects.

## Repository layout

- `tokens/pine.css` — CSS custom properties (`:root` / `[data-theme="dark"]` & `[data-theme="light"]`), compatible with Pine Design's live **Tokens** editor.
- `tokens/pine.json` — machine-readable token registry (grid, typography, dark/light palettes, motion grammar).
- `fonts/` — local variable `.woff2` files (`archivo.woff2`, `jetbrains-mono.woff2`) for offline use.
- `logos/` — official Pine modular wordmarks (`3280×800`, 100%/33% opacity blocks) and chevron marks (`800×800`) for dark and light grounds.
- `design-system/pine-brand.html` — standalone Pine Design artboard (`<meta name="pine-artboard">`) previewing the full generic brand sheet (Dark & Light).
