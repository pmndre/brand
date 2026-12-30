# pmndre/brand

Generic brand primitives for Poimandre (`pmndre`) products, starting with **Pine**. Product- and media-specific templates live in their own repos.

## Logos

| Mark | Files | Use |
| :---: | --- | --- |
| <picture><source media="(prefers-color-scheme: dark)" srcset="logos/pine-mark-dark.svg"><source media="(prefers-color-scheme: light)" srcset="logos/pine-mark-light.svg"><img alt="Pine mark" src="logos/pine-mark-light.svg" height="28"></picture> | Dark: [SVG](logos/pine-mark-dark.svg) · [PNG](logos/pine-mark-dark.png)<br>Light: [SVG](logos/pine-mark-light.svg) · [PNG](logos/pine-mark-light.png) | Pine product mark (top-right chevron on the 800×800 grid, matching the pmndre chevron) |
| <picture><source media="(prefers-color-scheme: dark)" srcset="logos/pinecone-mark-dark.svg"><source media="(prefers-color-scheme: light)" srcset="logos/pinecone-mark-light.svg"><img alt="Pinecone mark" src="logos/pinecone-mark-light.svg" height="28"></picture> | Dark: [SVG](logos/pinecone-mark-dark.svg) · [PNG](logos/pinecone-mark-dark.png)<br>Light: [SVG](logos/pinecone-mark-light.svg) · [PNG](logos/pinecone-mark-light.png) | Pinecone product mark (lower-left L chevron on the 800×800 grid) |
| <picture><source media="(prefers-color-scheme: dark)" srcset="logos/pmndre-mark-dark.svg"><source media="(prefers-color-scheme: light)" srcset="logos/pmndre-mark-light.svg"><img alt="pmndre mark" src="logos/pmndre-mark-light.svg" height="28"></picture> | Dark: [SVG](logos/pmndre-mark-dark.svg) · [PNG](logos/pmndre-mark-dark.png)<br>Light: [SVG](logos/pmndre-mark-light.svg) · [PNG](logos/pmndre-mark-light.png) | Poimandre (`pmndre`) solid org mark |

Use the verbatim `800×800` SVGs (or matching `800×800` PNGs) without recropping, rounding, effects, or redraws.

## App Icons

| Icon | Files | Geometry |
| :---: | --- | --- |
| <img alt="Pine app icon" src="icons/pine-app-icon.svg" width="56" height="56"> | [SVG](icons/pine-app-icon.svg) · [PNG](icons/pine-app-icon.png) | Light top-lit tile (`#ffffff` to `#ececec`, 8% dark hairline), black top-right chevron |
| <img alt="Pinecone app icon" src="icons/pinecone-app-icon.svg" width="56" height="56"> | [SVG](icons/pinecone-app-icon.svg) · [PNG](icons/pinecone-app-icon.png) | Dark top-lit tile (`#181818` to `#000000`, 10% light hairline), white lower-left L chevron |

Both icons ship as `1024×1024` SVGs and PNGs sharing the same macOS tile grid (`824×824` rounded square with `186px` corner radius, `464×464` mark span on the `800×800` grid).

## Avatars

| Avatar | Files | Geometry |
| :---: | --- | --- |
| <img alt="Pine avatar" src="avatars/pine-avatar.svg" width="56" height="56"> | [SVG](avatars/pine-avatar.svg) · [PNG](avatars/pine-avatar.png) | Light circle (`#ffffff` to `#ececec`, 8% dark hairline), black top-right chevron |
| <img alt="Pinecone avatar" src="avatars/pinecone-avatar.svg" width="56" height="56"> | [SVG](avatars/pinecone-avatar.svg) · [PNG](avatars/pinecone-avatar.png) | Dark circle (`#181818` to `#000000`, 10% light hairline), white lower-left L chevron |
| <img alt="pmndre avatar" src="avatars/pmndre-avatar.svg" width="56" height="56"> | [SVG](avatars/pmndre-avatar.svg) · [PNG](avatars/pmndre-avatar.png) | Light circle (`#ffffff` to `#ececec`, 8% dark hairline), solid black `pmndre` mark |

Round circle `1024×1024` SVGs and PNGs (`560×560` mark span on the `800×800` grid) for profile badges, social accounts, and org icons.

## Principles

- **Flat** — zero gradients, glows, or drop shadows on UI surfaces.
- **Dual polarity** — Dark (`pmndre`) and Light (paper / alabaster).
- **Swiss grid** — columnar layout, uniform vertical rhythm.
- **Typography** — variable `Archivo` + `JetBrains Mono`.
- **Adaptive palettes** — [material-theme-builder](https://github.com/abernier/material-theme-builder) + Google MCU.
- **Quiet motion** — cross-fade default, subtractive title cards.
- **Directions & Looks** — visual systems under `directions/` (`swiss-flat`) compose with shared material/palette finishes under `looks/` (`slate`, `paper`, `basalt`, `alabaster`).
- **Three-axis film separation** — `@pmndre/brand` exclusively owns the **Production Design / Lookdev** layer (set geometry, mineral materials, `mtb` palettes, sound, and per-look `lighting` compatibility allowlists), while generic **Lighting / Gaffer** and **Camera / Optics** primitives live in `device-reel`. This mirrors the cinema department split ([ASC](https://theasc.com/article/back-in-time-making-once-upon-a-time-in-hollywood)), isolated hardware-surface studio lighting ([Peter Belanger on Apple product photography](https://theverge.com/2013/5/8/4311868/the-illusion-of-simplicity-photographer-peter-belanger-on-shooting)), Pixar's separation of Lookdev, Layout, and reusable Lighting Kits ([Post Magazine](https://postmagazine.com/publications/2022/july-august-2022/disney-pixars-lightyear), [Production Designers Collective](https://productiondesignerscollective.org/how-do-you-define-production-design-for-animation)), and angle-of-incidence fundamentals (*Light: Science and Magic* by Hunter, Biver & Fuqua).
- **Drawn storyboard (pre-production shooting board)** — following the same separation, `@pmndre/brand` owns the Swiss-flat visual shooting-board skin (`storyboard/storyboard.css`: `Archivo` + `JetBrains Mono`, 3-value `pmndre` surface hierarchy + single `--brand` focal accent, 1px hairlines, zero gradients), while `device-reel` (`reel-storyboard`) owns the cinema/commercial schema and vector generator grounded in Pixar/Disney Beat-to-Continuity Boards (*The Illusion of Life*), Mark Simon's two-system arrow grammar (*Storyboards: Motion in Art*), Steven D. Katz's top-down blocking diagrams (*Film Directing Shot by Shot*), and AICP 6-field commercial shooting boards.
- **Muted sound** — low-pitched, damped, discreet felt cues (`<= 850 Hz` 4th-order LPF, `-22 dBFS` peak; never sharp, bright, clicky, or metallic).

## Art Directions

| Previews (click for 1080p) | Direction | Compatible looks (default first) | Engine (`draft/final`) | Transition |
| :---: | --- | --- | --- | --- |
| <a href="directions/swiss-flat/preview-slate.webp"><img alt="Swiss Flat · Slate" src="directions/swiss-flat/thumb-slate.webp" width="136"></a> <a href="directions/swiss-flat/preview-paper.webp"><img alt="Swiss Flat · Paper" src="directions/swiss-flat/thumb-paper.webp" width="136"></a> | `swiss-flat` | `slate`, `paper`, `basalt`, `alabaster` | `eevee/eevee` | `fade` |

## Shared Looks

Default material, lighting, and palette finishes — consumers (e.g. `material-theme-builder` release pipelines) can derive or tint the base palette while keeping the look's material and lighting intact. Each look declares `lighting.defaultProfile` and `lighting.allowedProfiles` (referencing optical rig slugs implemented in `device-reel`'s `reel.lighting.py`, with zero rig geometry duplicated here).

| Look | Polarity | Palette | Ground | Default lighting | Used by directions | Studio guide |
| --- | --- | :---: | --- | --- | --- | --- |
| `basalt` | `dark` | <img alt="Basalt palette" src="looks/basalt/palette.svg" width="120" height="20"> | `#14161b` | `layered-gradient-scrim` | `swiss-flat` | `looks/basalt/basalt.md` |
| `alabaster` | `light` | <img alt="Alabaster palette" src="looks/alabaster/palette.svg" width="120" height="20"> | `#f4f4f2` | `layered-gradient-scrim` | `swiss-flat` | `looks/alabaster/alabaster.md` |
| `slate` | `dark` | <img alt="Slate palette" src="looks/slate/palette.svg" width="120" height="20"> | `#1b1e28` | `darkfield-rim-hero` | `swiss-flat` | `looks/slate/slate.md` |
| `paper` | `light` | <img alt="Paper palette" src="looks/paper/palette.svg" width="120" height="20"> | `#ededeb` | `swiss-industrial-tabletop` | `swiss-flat` | `looks/paper/paper.md` |

## Files

```text
├── index.mjs       Zero-dependency ESM resolver (CARDS_DIR, STORYBOARD_CSS, listDirections, listLooks, resolveDirection, getAllowedLightingProfiles)
├── cards/          Generic multi-format title card templates (intro, feature, outro, card-base.css)
├── storyboard/     Swiss-flat pre-production shooting board skin (`storyboard.css`) for `device-reel`'s `reel-storyboard`
├── logos/          Verbatim 800×800 dark & light SVGs and PNGs (Pine, Pinecone, pmndre)
├── icons/          Canonical 1024×1024 SVG and PNG app icons (Pine, Pinecone)
├── avatars/        Round 1024×1024 SVG and PNG avatars (Pine, Pinecone, pmndre)
├── fonts/          Local variable .woff2 (Archivo, JetBrains Mono)
├── tokens/         Source of truth (pine.json), generated CSS & W3C DTCG 2025.10
├── directions/     Generic visual systems (swiss-flat)
├── looks/          Shared material, lighting & palette finishes (basalt, alabaster, slate, paper)
├── sound/          Procedural felt-cue synth (pine-sound.mjs) & wav/ one-shots
├── design-system/  Standalone Pine Design brand sheet
└── scripts/        Generators, validators, and tests
```

## Usage

Edit `tokens/pine.json`, then rebuild and verify:

```sh
node scripts/build-tokens.mjs
node scripts/build-tokens.mjs --check
node scripts/build-sound.mjs
node scripts/build-sound.mjs --check
node scripts/build-look-palettes.mjs
node scripts/build-look-palettes.mjs --check
node scripts/check-directions.mjs --check
node --test scripts/sound.test.mjs scripts/directions.test.mjs
```

- **CSS / Pine Design** — load `tokens/pine.css`.
- **Figma Variables** — drag `tokens/pine.dark.tokens.json` and `tokens/pine.light.tokens.json` into a collection for native `dark` / `light` modes.
- **Sound Design** — play static one-shots from `sound/wav/*.wav` (`tap`, `key`, `toggle-on`, `toggle-off`, `press`, `release`, `confirm`, `undo`, `redo`, `morph-in`, `morph-out`, `scroll-tick`), import `sound/pine-sound.mjs`, or render a synchronized timeline WAV via CLI:

```sh
node sound/pine-sound.mjs --timeline events.json --out sfx.wav
```
