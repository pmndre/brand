# pmndre/brand

Canonical brand book, design tokens, typography, and logos for Poimandre (`pmndre`) products, starting with **Pine**.

This repository holds **generic brand primitives only** (tokens, fonts, logos, grid rules, and motion grammar). Product-specific or media-specific templates (website layouts, PR-reel video cards, app components) live in their respective repositories and consume these tokens.

## Visual principles

- **Zero gradients**: strictly flat architectural fills, 1px column guides, 1px hairline rules, 2px `--brand` indicator bars, and dry 45° hatches (`.hatch`). No linear/radial color gradients, glows, or drop shadows.
- **Swiss grid & 8px vertical rhythm**: 12 columns on desktop/landscape (`--p: 32px`, `--g: 24px`), 6 columns on tablet (`--p: 24px`, `--g: 16px`), 4 columns on mobile (`--p: 16px`, `--g: 16px`), with vertical dimensions expressed as multiples of `--u: 8px`.
- **Logo geometry (`pine` vs `pmndre`)**:
  - **Pine mark (`pine-mark-{dark,light}.svg`, `800×800`, and optically centered `pine-mark-centered-{dark,light}.svg`, `520×520`)**: the **canonical Pine brand mark** — the solid top-right `┓` chevron (`M560 0H280V240H560V520H800V0H560Z`, matching `pmndre/pine`'s `scripts/icons.mjs`, macOS/iOS/Android app icons, tray, and notification badges). Use this mark whenever Pine appears as a standalone compact or centered emblem (e.g. video outros, avatars, badges, app icons).
  - **Pine wordmark (`pine-wordmark-{dark,light}.svg`, `3280×800`, 15 shapes)**: constructed strictly from sharp `240×240` square pixel blocks on a `280` unit pitch (`40` unit negative-space channels), pairing `100%` solid structural strokes with `33%` opacity pixel blocks. Never drop pixel blocks or clip off a row of pixels on static frames/cards.
  - **`pmndre` (Poimandre) mark (`pmndre-mark-{dark,light}.svg`, `800×800`, 4 shapes)**: the Poimandre studio mark — the 4-shape pixel `P` combining the solid `100%` chevron with three `33%` `240×240` pixel blocks. Do not confuse it with the Pine product mark.
  - Across all logos: never round corners, add borders/shadows/glows, or redraw approximations — always use the verbatim SVGs in `logos/`.
- **Dual polarity (Dark & Light)**:
  - **Dark (`[data-theme="dark"]`)**: official `pmndre` surfaces (`--bg #1b1e28`, `--sunk #171922`, `--surface #1e212c`, `--raised #232633`, `--line #2b2e3c`), ink (`--text #d4e0ec`, `--dim #9ca2c2`, `--faint #707695`), and mint accent (`--brand #5de4c7`).
  - **Light (`[data-theme="light"]`)**: editorial paper surfaces (`--bg #ededeb`, `--sunk #e2e2df`, `--raised #d7d7d3`), dark slate ink (`--text #171922`, `--dim #50566b`, `--faint #707695`), and contrast-checked mint (`--brand #14967c`).
- **Adaptive palette declination (`material-theme-builder` & Google MCU)**: when declining the `pmndre` identity around an external dominant hue seed (e.g. an exhibition theme, campaign environment, or multi-image visual backdrop), derive balanced Dark & Light palettes via [`abernier/material-theme-builder`](https://github.com/abernier/material-theme-builder) following Pine's canonical Material 3 setup:
  - **Core MTB parameters**: `scheme: "tonalSpot"` (or `"expressive"` for editorial counterpoint; `"neutral"` for achromatic seeds), **`colorMatch: false`** (explicitly off so `tonalSpot` preserves neutral chroma rather than switching to M3 `content` which divides neutral chroma by 8), explicit `neutral` (MUST stay within `<= 12°` HCT hue of the dominant backdrop `source` — never pair a contrasting warm/cool secondary material as `neutral`, which produces muddy surface clashes) + `neutralVariant` (`#767c9d` baseline, keeping muted text and outlines softly tinted), `contrast: 0.25` for video/editorial legibility (`0` for desktop UI), and `blend: false` custom semantic colors (`warn #c48814`, `info #2a6fc0`, `plan #7c4fd0`) so semantic hues stay true across Dark and Light.
  - **Perceptual HCT color-harmony modes (`--harmony`)**: rotate hue strictly in Google MCU perceptual HCT space (preserving chroma & tone, never naive HSL) while keeping surfaces anchored to the backdrop neutral (60-30-10 discipline): `aligned` (`0°`), `analogous` (`±30°`), `expressive` (M3 `SchemeExpressive` `H+240°` counterpoint accent on studio ground), `split-complementary` (`+150°/+210°`), `complementary` (`+180°` accent on studio ground), `complementary-full` (`+180°` ground + accent), and `triadic` (`+120°/+240°`). Autonomous `auto` arbitration by backdrop HCT chroma `C`: `C < 10` (achromatic concrete/limestone) -> `aligned`; `10 <= C < 42` (mineral/plaster backdrops where ton-sur-ton washes out) -> `expressive`; `C >= 42` (vivid saturated backdrops where opposites vibrate) -> `analogous`.
  - **Polarity contrast / double-inversion rule (`--theme auto`)**: when pairing title cards with 3D studio product footage (where bright studios frame dark UI and dark studios frame light UI), invert the card polarity relative to the measured peripheral studio backdrop luminance (`Y >= 128` -> **Dark** cards; `Y < 128` -> **Light** cards; static baseline -> **Dark**). By double inversion, card polarity matches the dominant 75–90% product UI on screen — preventing muddy grey-taupe mid-frames during cross-fades and bright flashes while keeping crisp contrast against the studio backdrop.
  - **SOTA image-to-seed extraction (Google MCU)**: when inferring seeds from one or multiple images, pool pixels equally across images with tone gating (`Y ∈ [110, 235]`), quantize via **`QuantizerCelebi.quantize(pixels, 128)`** (Wu + WSMeans), and score via two-pass **`Score.score`** (retrying with `filter: false` when low-chroma architectural surfaces `C < 5` would otherwise trigger MCU's `#4285f4` fallback). Map `source` (`ranked[0]` if `C >= 10`, else `Blend.harmonize(#5de4c7, ranked[0])`), `neutral` (highest-population backdrop cluster in `tone ∈ [45, 92]` within `<= 25°` HCT hue of `source` or `C < 10`), and `neutralVariant` (distinct secondary cluster `>= 25°` away or `Blend.harmonize(#767c9d, source)`).
  - **Surface & hairline tonal mapping**:
    - **Dark**: `--sunk = surface (T6)`, `--bg = surfaceContainerLow (T10)`, `--surface = surfaceContainer (T12)`, `--raised = surfaceContainerHigh (T17)`, `--line = surfaceContainerHigh`, `--text = onSurface`, `--dim = onSurfaceVariant`, `--faint = outline`.
    - **Light**: `--bg = surfaceContainer (T94)`, `--surface = surfaceContainerHigh (T92)`, `--sunk = surfaceContainerHighest (T90)`, `--raised = surfaceDim (T87)`, `--line = surfaceContainerHighest` (never `outlineVariant`, which is too dark for a hairline), `--text = onSurface`, `--dim = onSurfaceVariant`, `--faint = outline`.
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

- `tokens/pine.css` — CSS custom properties (`:root` / `[data-theme="dark"]` & `[data-theme="light"]`), compatible with Pine Design's live **Tokens** editor (generated from `tokens/pine.json`).
- `tokens/pine.dark.tokens.json` & `tokens/pine.light.tokens.json` — **W3C Design Tokens (DTCG 2025.10)** mode files, directly importable into **Figma Variables** (drag both files into a new Variables collection to create `dark` + `light` modes with `com.figma.codeSyntax` Web CSS variables), **Tokens Studio**, **Style Dictionary**, and **Pine Design**.
- `tokens/pine.json` — single source of truth for brand tokens and algorithmic specs (grid, typography, dark/light palettes, `material-theme-builder` declination, motion grammar, video typography).
- `scripts/build-tokens.mjs` — zero-dependency generator & W3C DTCG 2025.10 validator (`node scripts/build-tokens.mjs --check` to verify sync).
- `fonts/` — local variable `.woff2` files (`archivo.woff2`, `jetbrains-mono.woff2`) for offline use.
- `logos/` — canonical **Pine** marks (`pine-mark-{dark,light}.svg` `800×800`, optically centered `pine-mark-centered-{dark,light}.svg` `520×520`), official **PINE** pixel wordmarks (`pine-wordmark-{dark,light}.svg`, `3280×800`, all 15 shapes), and **`pmndre`** (Poimandre) 4-shape pixel `P` marks (`pmndre-mark-{dark,light}.svg`, `800×800`) for dark and light grounds.
- `design-system/pine-brand.html` — standalone Pine Design artboard (`<meta name="pine-artboard">`) previewing the full generic brand sheet (Dark & Light).
