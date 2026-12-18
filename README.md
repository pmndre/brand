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

| Slug | Polarity | Engine (`draft/final`) | 3D Look | Transition | Summary |
| --- | --- | --- | --- | --- | --- |
| `swiss-flat` | `dual` | `eevee/eevee` | `swiss-flat.md` | `fade` | Baseline flat 12-column Swiss grid (`#1b1e28` / `#ededeb`) |
| `sculptural-basalt` | `dark` | `eevee/cycles` | `sculptural-basalt.md` | `dip` | Monolithic matte basalt slab, pure 90-degree relief (zero bevel), E->W grazing light |
| `sculptural-alabaster` | `light` | `eevee/cycles` | `sculptural-alabaster.md` | `dip` | Monolithic matte alabaster plaster twin (`pmnd.re`), zero bevel, E->W grazing light |

Each direction under `directions/<slug>/` is a complete end-to-end pack: a validated `direction.json` manifest (2D cards + 3D `engine`/`samples`/`palette`/`transition`/`wallpaper`), a fast CSS fallback (`cards.css`), an optional shared Blender Cycles studio (`studio.py`) + dynamic card/wallpaper renderer (`render-card.py`), and a `device-reel`-compatible `<slug>.md` studio look consumable via `REEL_LOOKS` and `pr-reel` (`resolve-da.mjs` + `compile-release.mjs --direction <slug> [--direction-mode full|soft]`).

```mermaid
block-beta
  columns 3

  block:ideation:3
    columns 3
    i1["1. Ideation (dotagents/visual-ideation)"]
    i2["Diverge in real-world context"]
    i3["Converge 2+1 + Pine Design pins"]
  end

  space down1<["lock direction"]>(down) space

  block:brand:3
    columns 4
    b0["2. Brand Pack (pmndre/brand/directions/<slug>/)"]
    b1["direction.json\npolarity, engine, samples, wallpaper"]
    b2["studio.py + <slug>.md\nCycles shader, lighting, REEL_LOOKS"]
    b3["render-card.py + cards.css\nDynamic 3D/2D cards + wallpaper"]
  end

  down2<["resolve-da.mjs"]>(down) space down3<["--direction / --direction-mode"]>(down)

  block:scene3d:2
    columns 2
    s1["3a. 3D Shots (device-reel + Blender)"]
    s2["brief.json engine/look + studio.py\n+ harmonized wallpaper (generate/system/library/solid)"]
  end

  block:cards2d:1
    columns 1
    c1["3b. Release Compile\ncompile-release.mjs\nCycles full or CSS soft + xfade"]
  end

  space down4<["ffmpeg + chapters + SFX"]>(down) space

  block:publish:3
    columns 3
    p1["4. Delivery (social-post.mjs)"]
    p2["X / LinkedIn / YouTube"]
    p3["PR reel + Release compilation"]
  end
```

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
