# pmndre/brand

Canonical brand primitives for Poimandre (`pmndre`) products, starting with **Pine**.

This repository holds **generic brand primitives only** (tokens, fonts, logos, and design sheet). Product- and media-specific templates live in their own repositories and consume these tokens.

## Principles

- **Zero gradients** — flat architectural fills, hairline rules, column guides, and 45° hatches only. No gradients, glows, or drop shadows.
- **Swiss grid** — columnar layout on a uniform vertical rhythm (`tokens/pine.json` → `grid`).
- **Logos (`pine` vs `pmndre`)** — use `pine-mark` (solid chevron) for standalone Pine emblems (app icons, badges, avatars, outros), `pine-wordmark` for display/hero, and `pmndre-mark` (pixel `P`) for the Poimandre organization only. Always use the verbatim SVGs in `logos/`: no rounded corners, effects, redraws, or clipped pixel blocks.
- **Dual polarity** — Dark (`pmndre`) and Light (editorial paper) themes, defined in `tokens/`.
- **Adaptive palettes** — external-hue declinations use [`abernier/material-theme-builder`](https://github.com/abernier/material-theme-builder) and Google MCU (perceptual HCT harmony, image seed extraction, auto polarity contrast); full contract in `tokens/pine.json` → `paletteDeclination`.
- **Typography** — variable `Archivo` + `JetBrains Mono` (`fonts/`); scales, roles, and video safe-area rules live in `tokens/pine.json`.
- **Motion** — quiet architectural transitions (default cross-fade; no glows, blurs, zooms, or bounces) and subtractive minimalism on title cards; presets and pacing live in `tokens/pine.json`.

## Repository layout

- `tokens/pine.json` — single source of truth for brand tokens and algorithmic specs.
- `tokens/pine.css` — generated CSS custom properties (`[data-theme="dark"]` / `[data-theme="light"]`), compatible with Pine Design's Tokens editor.
- `tokens/pine.dark.tokens.json` & `tokens/pine.light.tokens.json` — generated **W3C DTCG 2025.10** mode files (importable into Figma Variables, Tokens Studio, Style Dictionary, and Pine Design).
- `scripts/build-tokens.mjs` — zero-dependency generator and DTCG validator.
- `fonts/` — local variable `.woff2` fonts (`archivo.woff2`, `jetbrains-mono.woff2`).
- `logos/` — verbatim Dark and Light SVGs (`pine-mark`, `pine-mark-centered`, `pine-wordmark`, `pmndre-mark`).
- `design-system/pine-brand.html` — standalone Pine Design artboard previewing the generic brand sheet (Dark & Light).

## Usage

Edit `tokens/pine.json`, then regenerate and validate derived token files:

```sh
node scripts/build-tokens.mjs
node scripts/build-tokens.mjs --check
```

- **CSS / Pine Design**: load `tokens/pine.css`.
- **Figma Variables**: drag `tokens/pine.dark.tokens.json` and `tokens/pine.light.tokens.json` into a Variables collection for native `dark` and `light` modes.
