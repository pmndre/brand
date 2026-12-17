# pmndre/brand

Generic brand primitives for Poimandre (`pmndre`) products, starting with **Pine**. Product- and media-specific templates live in their own repos.

## Logos

| Mark | File | Use |
| :---: | --- | --- |
| <picture><source media="(prefers-color-scheme: dark)" srcset="logos/pine-mark-centered-dark.svg"><source media="(prefers-color-scheme: light)" srcset="logos/pine-mark-centered-light.svg"><img alt="Pine mark" src="logos/pine-mark-centered-light.svg" height="28"></picture> | `logos/pine-mark-*.svg` | Standalone Pine emblem (icons, badges, avatars, outros) |
| <picture><source media="(prefers-color-scheme: dark)" srcset="logos/pine-wordmark-dark.svg"><source media="(prefers-color-scheme: light)" srcset="logos/pine-wordmark-light.svg"><img alt="PINE wordmark" src="logos/pine-wordmark-light.svg" height="28"></picture> | `logos/pine-wordmark-*.svg` | Pine hero & display |
| <picture><source media="(prefers-color-scheme: dark)" srcset="logos/pmndre-mark-dark.svg"><source media="(prefers-color-scheme: light)" srcset="logos/pmndre-mark-light.svg"><img alt="pmndre mark" src="logos/pmndre-mark-light.svg" height="28"></picture> | `logos/pmndre-mark-*.svg` | Poimandre (`pmndre`) org mark only |

Use the verbatim SVGs — no rounding, effects, redraws, or clipped pixel blocks.

## Principles

- **Flat** — zero gradients, glows, or drop shadows.
- **Dual polarity** — Dark (`pmndre`) and Light (paper).
- **Swiss grid** — columnar layout, uniform vertical rhythm.
- **Typography** — variable `Archivo` + `JetBrains Mono`.
- **Adaptive palettes** — [material-theme-builder](https://github.com/abernier/material-theme-builder) + Google MCU.
- **Quiet motion** — cross-fade default, subtractive title cards.

## Files

| Path | Role |
| --- | --- |
| `tokens/pine.json` | Source of truth (tokens + algorithmic specs) |
| `tokens/pine.css` | Generated CSS custom properties (`dark` / `light`) |
| `tokens/pine.{dark,light}.tokens.json` | Generated W3C DTCG 2025.10 files (Figma Variables, Style Dictionary, Pine Design) |
| `scripts/build-tokens.mjs` | Generator & DTCG validator |
| `fonts/` | Local variable `.woff2` (`archivo`, `jetbrains-mono`) |
| `logos/` | Verbatim Dark / Light SVGs |
| `design-system/pine-brand.html` | Standalone Pine Design brand sheet |

## Usage

Edit `tokens/pine.json`, then rebuild and verify:

```sh
node scripts/build-tokens.mjs
node scripts/build-tokens.mjs --check
```

- **CSS / Pine Design** — load `tokens/pine.css`.
- **Figma Variables** — drag `tokens/pine.dark.tokens.json` and `tokens/pine.light.tokens.json` into a collection for native `dark` / `light` modes.
