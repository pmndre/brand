#!/usr/bin/env node
/**
 * Generate and validate W3C Design Tokens (DTCG 2025.10) + CSS custom properties
 * from the single source of truth `tokens/pine.json`.
 *
 * Outputs:
 *   - tokens/pine.dark.tokens.json   (W3C DTCG 2025.10 + Figma Variables native import)
 *   - tokens/pine.light.tokens.json  (W3C DTCG 2025.10 + Figma Variables native import)
 *   - tokens/pine.css                (CSS custom properties for Pine Design live Tokens editor)
 *
 * Usage:
 *   node scripts/build-tokens.mjs          # regenerate all outputs and validate
 *   node scripts/build-tokens.mjs --check  # verify files are up-to-date and spec-valid
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK_ONLY = process.argv.includes("--check");

const COLOR_SPEC = [
	["bg", "bg", "--bg", "Primary canvas ground"],
	["sunk", "sunk", "--sunk", "Recessed surface below ground"],
	["surface", "surface", "--surface", "Default elevated card surface"],
	["raised", "raised", "--raised", "Raised control or header surface"],
	["text", "text", "--text", "Primary foreground ink"],
	["dim", "dim", "--dim", "Secondary muted ink"],
	["faint", "faint", "--faint", "Tertiary metadata and caption ink"],
	["line", "line", "--line", "1px hairline structural rule"],
	["guide", "guide", "--guide", "1px Swiss column grid guide"],
	["hatchLine", "hatch-line", "--hatch-line", "45-degree dry architectural hatch stroke"],
	["brand", "brand", "--brand", "Primary Pine mint accent"],
	["onBrand", "on-brand", "--on-brand", "Foreground ink on brand fill"],
	["info", "info", "--info", "Informational accent"],
	["plan", "plan", "--plan", "Plan / secondary cyan accent"],
	["warn", "warn", "--warn", "Warning accent"],
	["bad", "bad", "--bad", "Error / destructive accent"],
	["merged", "merged", "--merged", "Merged / violet accent"],
];

function roundChannel(n) {
	return Math.round(n * 1e6) / 1e6;
}

function toHexByte(v) {
	return Math.max(0, Math.min(255, Math.round(v)))
		.toString(16)
		.padStart(2, "0");
}

/**
 * Parse a CSS `#rrggbb` or `rgba(r, g, b, a)` color into a W3C DTCG 2025.10 color object.
 */
function parseColorToDtcg(raw) {
	const trimmed = String(raw).trim();
	const hexMatch = /^#([0-9a-fA-F]{6})$/.exec(trimmed);
	if (hexMatch) {
		const hex = `#${hexMatch[1].toLowerCase()}`;
		const r = parseInt(hexMatch[1].slice(0, 2), 16);
		const g = parseInt(hexMatch[1].slice(2, 4), 16);
		const b = parseInt(hexMatch[1].slice(4, 6), 16);
		return {
			colorSpace: "srgb",
			components: [roundChannel(r / 255), roundChannel(g / 255), roundChannel(b / 255)],
			alpha: 1,
			hex,
		};
	}
	const rgbaMatch =
		/^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*(?:,\s*(\d*(?:\.\d+)?)\s*)?\)$/.exec(
			trimmed,
		);
	if (rgbaMatch) {
		const r = Number(rgbaMatch[1]);
		const g = Number(rgbaMatch[2]);
		const b = Number(rgbaMatch[3]);
		const alpha = rgbaMatch[4] === undefined ? 1 : Number(rgbaMatch[4]);
		const hex = `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
		return {
			colorSpace: "srgb",
			components: [roundChannel(r / 255), roundChannel(g / 255), roundChannel(b / 255)],
			alpha,
			hex,
		};
	}
	throw new Error(`Unsupported color value in tokens/pine.json: ${raw}`);
}

function tokenLeaf(type, value, description, cssVar) {
	return {
		$type: type,
		$value: value,
		$description: description,
		$extensions: {
			"com.figma.codeSyntax": {
				WEB: `var(${cssVar})`,
			},
		},
	};
}

function buildDtcgMode(brand, mode) {
	const palette = brand.themes?.[mode];
	if (!palette) {
		throw new Error(`Missing themes.${mode} in tokens/pine.json`);
	}

	const color = {
		$description: `Pine brand palette (${mode} mode)`,
	};
	for (const [jsonKey, dtcgKey, cssVar, desc] of COLOR_SPEC) {
		const raw = palette[jsonKey];
		if (typeof raw !== "string") {
			throw new Error(`Missing themes.${mode}.${jsonKey} in tokens/pine.json`);
		}
		color[dtcgKey] = tokenLeaf("color", parseColorToDtcg(raw), desc, cssVar);
	}

	const grid = {
		$description: "Swiss 8px grid and landscape layout rhythm",
		unit: tokenLeaf("dimension", { value: brand.grid.unitPx, unit: "px" }, "Base 8px vertical rhythm unit", "--u"),
		padding: tokenLeaf(
			"dimension",
			{ value: brand.grid.landscape.paddingPx, unit: "px" },
			"Landscape outer frame margin",
			"--p",
		),
		gutter: tokenLeaf(
			"dimension",
			{ value: brand.grid.landscape.gutterPx, unit: "px" },
			"Landscape column gutter",
			"--g",
		),
		columns: tokenLeaf("number", brand.grid.landscape.columns, "Landscape Swiss column count", "--cols"),
	};

	const font = {
		$description: "Primary typography families (single font name for Figma Variables compatibility)",
		sans: tokenLeaf("fontFamily", brand.typography.sans.family, "Variable geometric sans-serif family", "--sans"),
		mono: tokenLeaf("fontFamily", brand.typography.mono.family, "Monospace metadata and code family", "--mono"),
	};

	const motion = {
		$description: "Pure optical cross-fade motion timing",
		fade: tokenLeaf(
			"duration",
			{ value: brand.motion.fadeSec, unit: "s" },
			"Default quiet optical cross-fade duration",
			"--motion-fade",
		),
	};

	return {
		$description: `Pine brand design tokens — ${mode} mode (W3C DTCG 2025.10, Figma Variables native compatible)`,
		color,
		grid,
		font,
		motion,
	};
}

function buildCss(brand) {
	const d = brand.themes.dark;
	const l = brand.themes.light;
	return `/* Pine Brand Tokens — Single Source of Truth (pmndre/brand)
 * - Typography, Swiss grid & 8px rhythm: pine.pmnd.re (Archivo variable + JetBrains Mono)
 * - Color architecture: official \`pmndre\` theme (pmndre/pine)
 * - Strictly zero gradients: flat fills, 1px column guides, hairline rules, dry 45° hatches
 * - Compatible with Pine Design pane live Tokens editor (:root custom properties)
 * - Generated from tokens/pine.json via scripts/build-tokens.mjs
 */

@font-face {
  font-family: "Archivo";
  src: url("../fonts/archivo.woff2") format("woff2-variations");
  font-weight: 100 900;
  font-stretch: 62% 125%;
  font-display: swap;
}

@font-face {
  font-family: "JetBrains Mono";
  src: url("../fonts/jetbrains-mono.woff2") format("woff2-variations");
  font-weight: 100 800;
  font-display: swap;
}

:root,
[data-theme="dark"] {
  /* Grid & vertical rhythm */
  --u: ${brand.grid.unitPx}px;
  --p: ${brand.grid.landscape.paddingPx}px;
  --g: ${brand.grid.landscape.gutterPx}px;
  --cols: ${brand.grid.landscape.columns};

  /* Official \`pmndre\` Dark surfaces & ink */
  --bg: ${d.bg};
  --sunk: ${d.sunk};
  --surface: ${d.surface};
  --raised: ${d.raised};
  --text: ${d.text};
  --dim: ${d.dim};
  --faint: ${d.faint};
  --line: ${d.line};
  --guide: ${d.guide};
  --hatch-line: ${d.hatchLine};

  /* Official \`pmndre\` accents (flat fills only, zero gradients) */
  --brand: ${d.brand};
  --on-brand: ${d.onBrand};
  --info: ${d.info};
  --plan: ${d.plan};
  --warn: ${d.warn};
  --bad: ${d.bad};
  --merged: ${d.merged};

  /* Typography */
  --sans: "${brand.typography.sans.family}", "Helvetica Neue", Arial, sans-serif;
  --mono: "${brand.typography.mono.family}", ui-monospace, "SF Mono", Menlo, monospace;

  /* Brand motion grammar */
  --motion-fade: ${brand.motion.fadeSec}s;
}

[data-theme="light"] {
  /* Paper surfaces + \`pmndre\` ink & high-contrast mint */
  --bg: ${l.bg};
  --sunk: ${l.sunk};
  --surface: ${l.surface};
  --raised: ${l.raised};
  --text: ${l.text};
  --dim: ${l.dim};
  --faint: ${l.faint};
  --line: ${l.line};
  --guide: ${l.guide};
  --hatch-line: ${l.hatchLine};

  --brand: ${l.brand};
  --on-brand: ${l.onBrand};
  --info: ${l.info};
  --plan: ${l.plan};
  --warn: ${l.warn};
  --bad: ${l.bad};
  --merged: ${l.merged};
}
`;
}

function collectTokens(node, prefix = [], out = new Map()) {
	if (!node || typeof node !== "object" || Array.isArray(node)) return out;
	if ("$value" in node) {
		out.set(prefix.join("."), node);
		return out;
	}
	for (const [key, val] of Object.entries(node)) {
		if (key.startsWith("$")) continue;
		collectTokens(val, [...prefix, key], out);
	}
	return out;
}

function validateDtcgDoc(doc, label) {
	const tokens = collectTokens(doc);
	if (tokens.size === 0) throw new Error(`${label}: no tokens found`);
	for (const [path, tok] of tokens) {
		const type = tok.$type;
		const val = tok.$value;
		if (!type) throw new Error(`${label}: ${path} missing $type`);
		if (type === "color") {
			if (!val || typeof val !== "object" || val.colorSpace !== "srgb") {
				throw new Error(`${label}: ${path} must use W3C DTCG 2025.10 srgb color object`);
			}
			if (
				!Array.isArray(val.components) ||
				val.components.length !== 3 ||
				val.components.some((c) => typeof c !== "number" || !Number.isFinite(c) || c < 0 || c > 1)
			) {
				throw new Error(`${label}: ${path} invalid srgb components`);
			}
			if (typeof val.alpha !== "number" || val.alpha < 0 || val.alpha > 1) {
				throw new Error(`${label}: ${path} invalid alpha`);
			}
			if (typeof val.hex !== "string" || !/^#[0-9a-f]{6}$/.test(val.hex)) {
				throw new Error(`${label}: ${path} hex fallback must be 6-digit lowercase #rrggbb`);
			}
		} else if (type === "dimension") {
			if (!val || typeof val !== "object" || typeof val.value !== "number" || val.unit !== "px") {
				throw new Error(`${label}: ${path} dimension must be { value: number, unit: "px" } for Figma compatibility`);
			}
		} else if (type === "duration") {
			if (!val || typeof val !== "object" || typeof val.value !== "number" || val.unit !== "s") {
				throw new Error(`${label}: ${path} duration must be { value: number, unit: "s" } for Figma compatibility`);
			}
		} else if (type === "fontFamily") {
			if (typeof val !== "string" || !val.trim()) {
				throw new Error(`${label}: ${path} fontFamily must be a single non-empty string for Figma compatibility`);
			}
		} else if (type === "number") {
			if (typeof val !== "number" || !Number.isFinite(val)) {
				throw new Error(`${label}: ${path} number must be finite`);
			}
		} else {
			throw new Error(`${label}: ${path} unsupported $type ${type}`);
		}
	}
	return tokens;
}

const brand = JSON.parse(readFileSync(resolve(ROOT, "tokens/pine.json"), "utf8"));
const darkDoc = buildDtcgMode(brand, "dark");
const lightDoc = buildDtcgMode(brand, "light");

const darkTokens = validateDtcgDoc(darkDoc, "pine.dark.tokens.json");
const lightTokens = validateDtcgDoc(lightDoc, "pine.light.tokens.json");

// Figma multi-mode requirement: identical token paths & $type across all mode files.
const darkKeys = [...darkTokens.keys()];
const lightKeys = [...lightTokens.keys()];
if (darkKeys.length !== lightKeys.length || darkKeys.some((k, i) => k !== lightKeys[i])) {
	throw new Error("Dark and light mode token paths do not match exactly");
}
for (const key of darkKeys) {
	if (darkTokens.get(key).$type !== lightTokens.get(key).$type) {
		throw new Error(`$type mismatch between dark and light for ${key}`);
	}
}

const outputs = [
	["tokens/pine.dark.tokens.json", `${JSON.stringify(darkDoc, null, 2)}\n`],
	["tokens/pine.light.tokens.json", `${JSON.stringify(lightDoc, null, 2)}\n`],
	["tokens/pine.css", buildCss(brand)],
];

let drifted = false;
for (const [relPath, expected] of outputs) {
	const fullPath = resolve(ROOT, relPath);
	if (CHECK_ONLY) {
		let actual = "";
		try {
			actual = readFileSync(fullPath, "utf8");
		} catch {
			console.error(`MISSING: ${relPath}`);
			drifted = true;
			continue;
		}
		if (actual !== expected) {
			console.error(`OUT OF SYNC: ${relPath} (run: node scripts/build-tokens.mjs)`);
			drifted = true;
		}
	} else {
		writeFileSync(fullPath, expected, "utf8");
	}
}

if (CHECK_ONLY && drifted) {
	process.exit(1);
}

console.log(
	`${CHECK_ONLY ? "OK" : "Generated"} ${darkTokens.size} W3C DTCG 2025.10 tokens × 2 modes (dark, light) + tokens/pine.css`,
);
