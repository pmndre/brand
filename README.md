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
- **Art directions (`directions/`)** — named visual packs (`swiss-flat`, `sculptural-basalt`, `sculptural-alabaster`) shared across social, web, and video cards.
- **Muted sound** — low-pitched, damped, discreet felt cues (`<= 850 Hz` 4th-order LPF, `-22 dBFS` peak; never sharp, bright, clicky, or metallic).

## Art Directions

| Preview | Slug | Polarity | Engine (`draft/final`) | Look | Transition |
| :---: | --- | --- | --- | --- | --- |
| <a href="directions/swiss-flat/preview.webp"><img alt="Swiss Flat" src="directions/swiss-flat/thumb.webp" width="160"></a> | `swiss-flat` | `dual` | `eevee/eevee` | `swiss-flat.md` | `fade` |
| <a href="directions/sculptural-basalt/preview.webp"><img alt="Sculptural Basalt" src="directions/sculptural-basalt/thumb.webp" width="160"></a> | `sculptural-basalt` | `dark` | `eevee/cycles` | `sculptural-basalt.md` | `dip` |
| <a href="directions/sculptural-alabaster/preview.webp"><img alt="Sculptural Alabaster" src="directions/sculptural-alabaster/thumb.webp" width="160"></a> | `sculptural-alabaster` | `light` | `eevee/cycles` | `sculptural-alabaster.md` | `dip` |

Each folder under `directions/<slug>/` bundles `direction.json`, `cards.css`, a `device-reel` `<slug>.md` look, and optional shared Cycles scripts (`studio.py`, `render-card.py`).

## Files

| Path | Role |
| --- | --- |
| `tokens/pine.json` | Source of truth (tokens + algorithmic specs) |
| `tokens/pine.css` | Generated CSS custom properties (`dark` / `light`) |
| `tokens/pine.{dark,light}.tokens.json` | Generated W3C DTCG 2025.10 files (Figma Variables, Style Dictionary, Pine Design) |
| `scripts/build-tokens.mjs` | Generator & DTCG validator |
| `sound/pine-sound.mjs` | Zero-dependency procedural SFX synthesizer & timeline CLI |
| `sound/wav/*.wav` | Generated canonical one-shot UI cues (48 kHz 16-bit stereo) |
| `scripts/build-sound.mjs` | One-shot WAV kit generator & acoustic validator |
| `scripts/sound.test.mjs` | Sound-design unit & spectral-rolloff test suite |
| `directions/<slug>/` | Canonical art direction manifests (`direction.json`) and card stylesheets (`cards.css`) |
| `scripts/check-directions.mjs` | Art direction schema & asset validator (`--list`, `--check`) |
| `scripts/directions.test.mjs` | Art direction validation test suite |
| `fonts/` | Local variable `.woff2` (`archivo`, `jetbrains-mono`) |
| `logos/` | Verbatim Dark / Light SVGs |
| `design-system/pine-brand.html` | Standalone Pine Design brand sheet |

## Usage

Edit `tokens/pine.json`, then rebuild and verify:

```sh
node scripts/build-tokens.mjs
node scripts/build-tokens.mjs --check
node scripts/build-sound.mjs
node scripts/build-sound.mjs --check
node scripts/check-directions.mjs --check
node --test scripts/sound.test.mjs scripts/directions.test.mjs
```

- **CSS / Pine Design** — load `tokens/pine.css`.
- **Figma Variables** — drag `tokens/pine.dark.tokens.json` and `tokens/pine.light.tokens.json` into a collection for native `dark` / `light` modes.
- **Sound Design** — play static one-shots from `sound/wav/*.wav` (`tap`, `key`, `toggle-on`, `toggle-off`, `press`, `release`, `confirm`, `undo`, `redo`, `morph-in`, `morph-out`, `scroll-tick`), import `sound/pine-sound.mjs`, or render a synchronized timeline WAV via CLI:

```sh
node sound/pine-sound.mjs --timeline events.json --out sfx.wav
```
