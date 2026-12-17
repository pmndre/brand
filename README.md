# pmndre/brand

Canonical brand book, design tokens, typography, and logos for Poimandre (`pmndre`) products, starting with **Pine**.

This repository holds **generic brand primitives only** (tokens, fonts, logos, grid rules, and motion grammar). Product-specific or media-specific templates (website layouts, PR-reel video cards, app components) live in their respective repositories and consume these tokens.

## Visual principles

- **Zero gradients**: strictly flat architectural fills, 1px column guides, 1px hairline rules, 2px `--brand` indicator bars, and dry 45° hatches (`.hatch`). No linear/radial color gradients, glows, or drop shadows.
- **Swiss grid & 8px vertical rhythm**: 12 columns on desktop/landscape (`--p: 32px`, `--g: 24px`), 6 columns on tablet (`--p: 24px`, `--g: 16px`), 4 columns on mobile (`--p: 16px`, `--g: 16px`), with vertical dimensions expressed as multiples of `--u: 8px`.
- **Logo geometry (pixel-square grid & negative space)**: the Pine wordmark (`3280×800`) and chevron mark (`800×800`) are constructed strictly from sharp `240×240` square pixel blocks on a `280` unit pitch (`40` unit negative-space channels), pairing `100%` solid structural strokes with `33%` opacity blocks. It deliberately plays with empty/negative space and clean architectural edge-cropping (straight cuts along the frame). Never round corners, add borders/shadows/glows, alter the `240/40` grid proportions, or redraw it with approximations — always use the verbatim SVGs in `logos/`.
- **Dual polarity (Dark & Light)**:
  - **Dark (`[data-theme="dark"]`)**: official `pmndre` surfaces (`--bg #1b1e28`, `--sunk #171922`, `--surface #1e212c`, `--raised #232633`, `--line #2b2e3c`), ink (`--text #d4e0ec`, `--dim #9ca2c2`, `--faint #707695`), and mint accent (`--brand #5de4c7`).
  - **Light (`[data-theme="light"]`)**: editorial paper surfaces (`--bg #ededeb`, `--sunk #e2e2df`, `--raised #d7d7d3`), dark slate ink (`--text #171922`, `--dim #50566b`, `--faint #707695`), and contrast-checked mint (`--brand #14967c`).
- **Adaptive palette declination (`material-theme-builder`)**: when declining the `pmndre` identity around an external dominant hue seed (e.g. an exhibition theme, campaign environment, or seasonal surface), derive balanced Dark & Light palettes via [`abernier/material-theme-builder`](https://github.com/abernier/material-theme-builder) using:
  - **Scheme**: `tonalSpot` for chromatic seeds (`neutral` for achromatic/concrete seeds), `contrast = 0.25` (guarantees WCAG AA/AAA readability across both polarities, including `--faint` on Light paper).
  - **1-step `surfaceContainer` tonal shift** so declined grounds match `pmndre`'s quiet low-glare luminance instead of pure black or pure white:
    - **Dark**: `--sunk = surface (T6)`, `--bg = surfaceContainerLow (T10)`, `--surface = surfaceContainer (T12)`, `--raised = surfaceContainerHigh (T17)`, `--line = surfaceContainerHighest (T22)`, `--text = onSurface`, `--dim = onSurfaceVariant`, `--faint = outline`.
    - **Light**: `--bg = surfaceContainer (T94)`, `--surface = surfaceContainerHigh (T92)`, `--sunk = surfaceContainerHighest (T90)`, `--raised = surfaceDim (T87)`, `--line = outlineVariant`, `--text = onSurface`, `--dim = onSurfaceVariant`, `--faint = outline`.
  - **Brand accent polarity (`brandMode`)**: `harmonized` (default — uses the derived `primary` accent tuned to the seed) or `locked` (keeps canonical Pine mint `#5de4c7` on Dark / AA-safe `#00765e` on Light).
- **Typography**:
  - **Archivo** variable (`fonts/archivo.woff2`, weight `100–900`, stretch `62%–125%`):
    - Wide display: `820`, `125%`, `-0.045em`, uppercase, line-height `0.86`
    - Primary heading: `800`, `112%`, `-0.03em`, uppercase, line-height `0.92`
    - Condensed display: `900`, `62%`, `-0.02em`, line-height `0.74`
    - Body: `400`, `100%`, line-height `1.45`
  - **JetBrains Mono** variable (`fonts/jetbrains-mono.woff2`, weight `100–800`): metadata, kickers, indices, uppercase `0.06em` tracking.
- **Motion grammar**: quiet, zero-gimmick transitions aligned with flat architectural geometry (no synthetic glows, blurs, zooms, or elastic bounces):
  - `fade` (`0.42s`, **default**): pure optical cross-fade
  - `dip` (`0.42s`): dip through dark/light ground (eliminates cross-dissolve ghosting over high-contrast imagery)
  - `pixel` (`0.42s`): square-block pixel dissolve echoing the `240×240` pixel-square logo grid
  - `wipe` (`0.36s`): razor-straight horizontal Swiss rule wipe
  - `cover` (`0.36s`): flat editorial plate slide
  - `cut` (`0s`): dry brutalist hard cut
- **Video & motion typography (SOTA broadcast & mobile-feed readability)**:
  - Anchor all type sizes to the **short side** `S = min(width, height)` (`720px` at 720p, `1080px` at 1080p / 1:1 / 4:5 / 9:16) — never reuse web `11–15px` sizes in video:
    - `T0` Monumental index: `0.34 × S` (`Archivo 900`, `62%`)
    - `T1` Impact / version display: `0.142 × S` (`Archivo 820`, `125%`)
    - `T2` Headline: `0.102 × S` (`Archivo 800`, `112%`, max 2 lines)
    - `T3` Supporting copy: `0.044 × S` (`Archivo 400`, `1.32` lh, max 2 lines)
    - `T4` Kicker / metadata floor: `>= 0.035 × S` (`>= 25px` at 720p, `>= 38px` at 1080p — `JetBrains Mono 500`, max 2 metadata slots per strip so text stays legible on phones at arm's length)
  - Respect **title-safe areas**: `90%` box (`5%` inline / `5.5%` block) in `16:9` landscape; `6%` uniform margins in `1:1` and `4:5`; universal vertical organic box (`top 11.5%`, `bottom 22%`, `left 6%`, `right 12%`) in `9:16` to clear mobile social UI overlays.
  - **Subtractive avant-garde minimalism**: omit headers, footers, decorative icons, and redundant paragraphs on motion title cards — let generous negative space, crisp typography, one hairline rule, and the pixel-square logo carry the frame.
  - Budget card copy at `~3 words/second` (`0.6s` eye acquisition + `0.33s/word`).

## Repository layout

- `tokens/pine.css` — CSS custom properties (`:root` / `[data-theme="dark"]` & `[data-theme="light"]`), compatible with Pine Design's live **Tokens** editor.
- `tokens/pine.json` — machine-readable token registry (grid, typography, dark/light palettes, motion grammar).
- `fonts/` — local variable `.woff2` files (`archivo.woff2`, `jetbrains-mono.woff2`) for offline use.
- `logos/` — official Pine modular wordmarks (`3280×800`, 100%/33% opacity blocks) and chevron marks (`800×800`) for dark and light grounds.
- `design-system/pine-brand.html` — standalone Pine Design artboard (`<meta name="pine-artboard">`) previewing the full generic brand sheet (Dark & Light).
