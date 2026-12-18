#!/usr/bin/env node
/**
 * Generate and validate compact inline SVG palette strips (`looks/<slug>/palette.svg`)
 * directly from each shared look's `looks/<slug>/look.json`.
 *
 * Layout (120x20, flush Swiss strip, zero gradients/shadows):
 *   bg (40px) | raised (20px) | dim (20px) | ink (20px) | accent (20px)
 *
 * Usage:
 *   node scripts/build-look-palettes.mjs          # regenerate all look palette strips
 *   node scripts/build-look-palettes.mjs --check  # verify palette strips are up-to-date
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadAllLooks } from "./check-directions.mjs";

const CHECK_ONLY = process.argv.includes("--check");

function escapeXml(str) {
	return String(str)
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&apos;");
}

/**
 * Render a deterministic 120x20 inline SVG palette strip for a validated look manifest.
 */
export function renderLookPaletteSvg(manifest) {
	const { name, polarity, palette } = manifest;
	const { bg, raised, dim, ink, accent } = palette;
	const borderOpacity = polarity === "dark" ? "0.24" : "0.18";
	const label = `${name} palette: bg ${bg}, raised ${raised}, dim ${dim}, ink ${ink}, accent ${accent}`;

	return [
		`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="20" viewBox="0 0 120 20" role="img" aria-label="${escapeXml(label)}">`,
		`  <rect x="0" y="0" width="40" height="20" fill="${bg}"><title>bg ${escapeXml(bg)}</title></rect>`,
		`  <rect x="40" y="0" width="20" height="20" fill="${raised}"><title>raised ${escapeXml(raised)}</title></rect>`,
		`  <rect x="60" y="0" width="20" height="20" fill="${dim}"><title>dim ${escapeXml(dim)}</title></rect>`,
		`  <rect x="80" y="0" width="20" height="20" fill="${ink}"><title>ink ${escapeXml(ink)}</title></rect>`,
		`  <rect x="100" y="0" width="20" height="20" fill="${accent}"><title>accent ${escapeXml(accent)}</title></rect>`,
		`  <rect x="0.5" y="0.5" width="119" height="19" fill="none" stroke="${ink}" stroke-opacity="${borderOpacity}" stroke-width="1"/>`,
		`</svg>`,
		"",
	].join("\n");
}

function main() {
	const looks = loadAllLooks();
	let drifted = 0;

	for (const { dir, manifest } of looks) {
		const outPath = join(dir, "palette.svg");
		const expected = renderLookPaletteSvg(manifest);

		if (CHECK_ONLY) {
			if (!existsSync(outPath)) {
				console.error(`Missing look palette: looks/${manifest.slug}/palette.svg`);
				drifted += 1;
				continue;
			}
			const actual = readFileSync(outPath, "utf8");
			if (actual !== expected) {
				console.error(`Out-of-date look palette: looks/${manifest.slug}/palette.svg (run node scripts/build-look-palettes.mjs)`);
				drifted += 1;
			}
		} else {
			writeFileSync(outPath, expected, "utf8");
		}
	}

	if (CHECK_ONLY) {
		if (drifted > 0) {
			process.exit(1);
		}
		console.log(`All ${looks.length} look palettes are up to date.`);
	} else {
		console.log(`Generated ${looks.length} look palettes (${looks.map((l) => l.manifest.slug).join(", ")}).`);
	}
}

if (import.meta.url === `file://${process.argv[1]}`) {
	main();
}
