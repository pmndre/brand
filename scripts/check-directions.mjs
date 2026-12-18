#!/usr/bin/env node
/**
 * Validate Poimandre (`pmndre/brand`) shared looks (`looks/<slug>/`) and
 * art directions (`directions/<slug>/`) under the N:M directions <-> looks model.
 *
 * Usage:
 *   node scripts/check-directions.mjs [--check] [--list] [--list-looks]
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIRECTIONS_DIR = join(ROOT, "directions");
const LOOKS_DIR = join(ROOT, "looks");

const VALID_POLARITIES = new Set(["dark", "light", "dual"]);
const VALID_LOOK_POLARITIES = new Set(["dark", "light"]);
const VALID_THEMES = new Set(["dark", "light"]);
const VALID_TRANSITIONS = new Set(["fade", "dip", "pixel", "wipe", "cover", "cut"]);
const VALID_ENGINES = new Set(["eevee", "cycles"]);
const VALID_HARMONIES = new Set([
	"auto",
	"aligned",
	"analogous",
	"expressive",
	"split-complementary",
	"complementary",
	"complementary-full",
	"triadic",
]);
const VALID_BRAND_MODES = new Set(["harmonized", "locked"]);
const VALID_WALLPAPER_SOURCES = new Set(["auto", "generate", "system", "library", "solid"]);
export const VALID_LIGHTING_PROFILES = new Set([
	"layered-gradient-scrim",
	"darkfield-rim-hero",
	"architectural-chiaroscuro",
	"north-window-editorial",
	"swiss-industrial-tabletop",
]);
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isRgbTriple(val) {
	return Array.isArray(val) && val.length === 3 && val.every((n) => typeof n === "number" && n >= 0 && n <= 1);
}

/**
 * Validate a single shared look directory (`looks/<slug>/`) and return `{ dir, manifest }`.
 */
export function validateLookDir(dirPath) {
	const resolved = resolve(dirPath);
	const expectedSlug = basename(resolved);
	const manifestPath = join(resolved, "look.json");

	if (!existsSync(manifestPath)) {
		throw new Error(`Missing look.json in ${resolved}`);
	}

	let manifest;
	try {
		manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
	} catch (err) {
		throw new Error(`Invalid JSON in ${manifestPath}: ${err.message}`);
	}

	if (manifest.schemaVersion !== 1) {
		throw new Error(`look ${expectedSlug}: schemaVersion must be 1`);
	}
	if (typeof manifest.slug !== "string" || !SLUG_RE.test(manifest.slug)) {
		throw new Error(`look ${expectedSlug}: slug must be kebab-case`);
	}
	if (manifest.slug !== expectedSlug) {
		throw new Error(`look ${expectedSlug}: slug "${manifest.slug}" does not match folder name`);
	}
	if (typeof manifest.name !== "string" || manifest.name.trim().length === 0) {
		throw new Error(`look ${expectedSlug}: name is required`);
	}
	if (typeof manifest.summary !== "string" || manifest.summary.trim().length === 0) {
		throw new Error(`look ${expectedSlug}: summary is required`);
	}
	if (!VALID_LOOK_POLARITIES.has(manifest.polarity)) {
		throw new Error(`look ${expectedSlug}: polarity must be dark or light`);
	}
	if (typeof manifest.lookFile !== "string" || manifest.lookFile !== `${expectedSlug}.md`) {
		throw new Error(`look ${expectedSlug}: lookFile must be "${expectedSlug}.md" for REEL_LOOKS discovery`);
	}
	const mdPath = join(resolved, manifest.lookFile);
	if (!existsSync(mdPath) || !statSync(mdPath).isFile()) {
		throw new Error(`look ${expectedSlug}: lookFile not found at ${mdPath}`);
	}

	const palette = manifest.palette;
	if (!palette || typeof palette !== "object") {
		throw new Error(`look ${expectedSlug}: palette object is required`);
	}
	for (const key of ["bg", "raised", "ink", "dim", "accent"]) {
		if (!HEX_RE.test(String(palette[key] || ""))) {
			throw new Error(`look ${expectedSlug}: palette.${key} must be a 6-digit hex color`);
		}
	}

	if (manifest.material !== undefined && manifest.material !== null) {
		const mat = manifest.material;
		if (!isRgbTriple(mat.rgb)) {
			throw new Error(`look ${expectedSlug}: material.rgb must be a 3-number [0..1] array`);
		}
		if (!isRgbTriple(mat.inkRgb) || !isRgbTriple(mat.dimRgb)) {
			throw new Error(`look ${expectedSlug}: material.inkRgb and dimRgb must be 3-number [0..1] arrays`);
		}
	}

	if (manifest.light !== undefined && manifest.light !== null) {
		const light = manifest.light;
		if (typeof light.elevationDeg !== "number" || typeof light.azimuthDeg !== "number") {
			throw new Error(`look ${expectedSlug}: light.elevationDeg and azimuthDeg must be numbers`);
		}
	}

	if (manifest.lighting !== undefined && manifest.lighting !== null) {
		const lighting = manifest.lighting;
		if (typeof lighting !== "object" || Array.isArray(lighting)) {
			throw new Error(`look ${expectedSlug}: lighting must be an object or null`);
		}
		if (!Array.isArray(lighting.allowedProfiles) || lighting.allowedProfiles.length === 0) {
			throw new Error(`look ${expectedSlug}: lighting.allowedProfiles must be a non-empty array of profile slugs`);
		}
		const seenProfiles = new Set();
		for (const profileSlug of lighting.allowedProfiles) {
			if (typeof profileSlug !== "string" || !SLUG_RE.test(profileSlug)) {
				throw new Error(`look ${expectedSlug}: invalid lighting profile slug "${profileSlug}" in lighting.allowedProfiles`);
			}
			if (!VALID_LIGHTING_PROFILES.has(profileSlug)) {
				throw new Error(
					`look ${expectedSlug}: unknown lighting profile "${profileSlug}" in lighting.allowedProfiles (valid: ${[...VALID_LIGHTING_PROFILES].join(", ")})`,
				);
			}
			if (seenProfiles.has(profileSlug)) {
				throw new Error(`look ${expectedSlug}: duplicate lighting profile "${profileSlug}" in lighting.allowedProfiles`);
			}
			seenProfiles.add(profileSlug);
		}
		if (typeof lighting.defaultProfile !== "string" || !SLUG_RE.test(lighting.defaultProfile)) {
			throw new Error(`look ${expectedSlug}: lighting.defaultProfile must be a kebab-case profile slug`);
		}
		if (!seenProfiles.has(lighting.defaultProfile)) {
			throw new Error(
				`look ${expectedSlug}: lighting.defaultProfile "${lighting.defaultProfile}" must be listed in lighting.allowedProfiles`,
			);
		}
	}

	if (manifest.wallpaper !== undefined && manifest.wallpaper !== null) {
		if (typeof manifest.wallpaper.description !== "string" || manifest.wallpaper.description.trim().length === 0) {
			throw new Error(`look ${expectedSlug}: wallpaper.description must be a non-empty string`);
		}
		if (!HEX_RE.test(String(manifest.wallpaper.color || ""))) {
			throw new Error(`look ${expectedSlug}: wallpaper.color must be a 6-digit hex color`);
		}
	}

	return { dir: resolved, manifest };
}

/**
 * List and validate all shared looks under `looksDir`.
 */
export function loadAllLooks(looksDir = LOOKS_DIR) {
	if (!existsSync(looksDir)) {
		throw new Error(`Looks directory not found: ${looksDir}`);
	}
	const entries = readdirSync(looksDir)
		.filter((name) => !name.startsWith("."))
		.map((name) => join(looksDir, name))
		.filter((p) => statSync(p).isDirectory())
		.sort();

	if (entries.length === 0) {
		throw new Error(`No looks found under ${looksDir}`);
	}
	return entries.map((dir) => validateLookDir(dir));
}

/**
 * Validate a single direction directory (`directions/<slug>/`) against an optional
 * `knownLooks` Map (`slug -> look entry`) for N:M referential integrity.
 */
export function validateDirectionDir(dirPath, { knownLooks = null } = {}) {
	const resolved = resolve(dirPath);
	const expectedSlug = basename(resolved);
	const manifestPath = join(resolved, "direction.json");

	if (!existsSync(manifestPath)) {
		throw new Error(`Missing direction.json in ${resolved}`);
	}

	let manifest;
	try {
		manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
	} catch (err) {
		throw new Error(`Invalid JSON in ${manifestPath}: ${err.message}`);
	}

	if (manifest.schemaVersion !== 1) {
		throw new Error(`${expectedSlug}: schemaVersion must be 1`);
	}
	if (typeof manifest.slug !== "string" || !SLUG_RE.test(manifest.slug)) {
		throw new Error(`${expectedSlug}: slug must be kebab-case`);
	}
	if (manifest.slug !== expectedSlug) {
		throw new Error(`${expectedSlug}: slug "${manifest.slug}" does not match folder name`);
	}
	if (typeof manifest.name !== "string" || manifest.name.trim().length === 0) {
		throw new Error(`${expectedSlug}: name is required`);
	}
	if (typeof manifest.summary !== "string" || manifest.summary.trim().length === 0) {
		throw new Error(`${expectedSlug}: summary is required`);
	}
	if (!VALID_POLARITIES.has(manifest.polarity)) {
		throw new Error(`${expectedSlug}: polarity must be one of dark, light, dual`);
	}

	if (!Array.isArray(manifest.looks) || manifest.looks.length === 0) {
		throw new Error(`${expectedSlug}: looks must be a non-empty array of look slugs`);
	}
	const seenLooks = new Set();
	for (const lookSlug of manifest.looks) {
		if (typeof lookSlug !== "string" || !SLUG_RE.test(lookSlug)) {
			throw new Error(`${expectedSlug}: invalid look slug "${lookSlug}" in looks`);
		}
		if (seenLooks.has(lookSlug)) {
			throw new Error(`${expectedSlug}: duplicate look slug "${lookSlug}" in looks`);
		}
		seenLooks.add(lookSlug);
		if (knownLooks && !knownLooks.has(lookSlug)) {
			throw new Error(`${expectedSlug}: references unknown look "${lookSlug}" (not found in looks/)`);
		}
	}
	if (typeof manifest.defaultLook !== "string" || !seenLooks.has(manifest.defaultLook)) {
		throw new Error(`${expectedSlug}: defaultLook "${manifest.defaultLook}" must be listed in looks`);
	}

	const cards = manifest.cards;
	if (!cards || typeof cards !== "object") {
		throw new Error(`${expectedSlug}: cards object is required`);
	}
	if (typeof cards.stylesheet !== "string" || cards.stylesheet.includes("..")) {
		throw new Error(`${expectedSlug}: cards.stylesheet must be a relative filename`);
	}
	const cssPath = join(resolved, cards.stylesheet);
	if (!existsSync(cssPath) || !statSync(cssPath).isFile()) {
		throw new Error(`${expectedSlug}: cards.stylesheet not found at ${cssPath}`);
	}
	if (cards.renderer !== undefined && cards.renderer !== null) {
		if (typeof cards.renderer !== "string" || cards.renderer.includes("..")) {
			throw new Error(`${expectedSlug}: cards.renderer must be a relative filename`);
		}
		const rendererPath = join(resolved, cards.renderer);
		if (!existsSync(rendererPath) || !statSync(rendererPath).isFile()) {
			throw new Error(`${expectedSlug}: cards.renderer not found at ${rendererPath}`);
		}
	}
	if (!VALID_THEMES.has(cards.defaultTheme)) {
		throw new Error(`${expectedSlug}: cards.defaultTheme must be dark or light`);
	}
	if (manifest.polarity !== "dual" && cards.defaultTheme !== manifest.polarity) {
		throw new Error(
			`${expectedSlug}: cards.defaultTheme "${cards.defaultTheme}" must match fixed polarity "${manifest.polarity}"`,
		);
	}
	if (!VALID_TRANSITIONS.has(cards.defaultTransition)) {
		throw new Error(
			`${expectedSlug}: cards.defaultTransition must be one of ${[...VALID_TRANSITIONS].join(", ")}`,
		);
	}
	for (const key of ["bgDark", "bgLight"]) {
		if (cards[key] !== undefined && cards[key] !== null && !HEX_RE.test(String(cards[key]))) {
			throw new Error(`${expectedSlug}: cards.${key} must be a 6-digit hex color`);
		}
	}

	const reel = manifest.reel;
	if (!reel || typeof reel !== "object") {
		throw new Error(`${expectedSlug}: reel object is required`);
	}
	if (reel.studioModule !== undefined && reel.studioModule !== null) {
		if (typeof reel.studioModule !== "string" || reel.studioModule.includes("..")) {
			throw new Error(`${expectedSlug}: reel.studioModule must be a relative filename`);
		}
		const studioPath = join(resolved, reel.studioModule);
		if (!existsSync(studioPath) || !statSync(studioPath).isFile()) {
			throw new Error(`${expectedSlug}: reel.studioModule not found at ${studioPath}`);
		}
	}
	if (!reel.engine || typeof reel.engine !== "object") {
		throw new Error(`${expectedSlug}: reel.engine { draft, final } is required`);
	}
	for (const stage of ["draft", "final"]) {
		if (!VALID_ENGINES.has(reel.engine[stage])) {
			throw new Error(`${expectedSlug}: reel.engine.${stage} must be eevee or cycles`);
		}
	}
	if (!reel.samples || typeof reel.samples !== "object") {
		throw new Error(`${expectedSlug}: reel.samples { draft, test, final } is required`);
	}
	for (const stage of ["draft", "test", "final"]) {
		const n = reel.samples[stage];
		if (!Number.isInteger(n) || n <= 0) {
			throw new Error(`${expectedSlug}: reel.samples.${stage} must be a positive integer`);
		}
	}
	if (reel.palette !== undefined && reel.palette !== null && typeof reel.palette !== "string") {
		throw new Error(`${expectedSlug}: reel.palette must be a string or null`);
	}
	if (reel.harmony !== undefined && reel.harmony !== null && !VALID_HARMONIES.has(reel.harmony)) {
		throw new Error(`${expectedSlug}: reel.harmony must be one of ${[...VALID_HARMONIES].join(", ")}`);
	}
	if (reel.brandMode !== undefined && reel.brandMode !== null && !VALID_BRAND_MODES.has(reel.brandMode)) {
		throw new Error(`${expectedSlug}: reel.brandMode must be harmonized or locked`);
	}
	if (reel.transition !== undefined && reel.transition !== null && !VALID_TRANSITIONS.has(reel.transition)) {
		throw new Error(`${expectedSlug}: reel.transition must be one of ${[...VALID_TRANSITIONS].join(", ")}`);
	}
	if (reel.wallpaper !== undefined && reel.wallpaper !== null) {
		if (typeof reel.wallpaper !== "object") {
			throw new Error(`${expectedSlug}: reel.wallpaper must be an object or null`);
		}
		if (
			reel.wallpaper.source !== undefined &&
			reel.wallpaper.source !== null &&
			!VALID_WALLPAPER_SOURCES.has(reel.wallpaper.source)
		) {
			throw new Error(
				`${expectedSlug}: reel.wallpaper.source must be one of ${[...VALID_WALLPAPER_SOURCES].join(", ")}`,
			);
		}
		if (
			reel.wallpaper.color !== undefined &&
			reel.wallpaper.color !== null &&
			!HEX_RE.test(String(reel.wallpaper.color))
		) {
			throw new Error(`${expectedSlug}: reel.wallpaper.color must be a 6-digit hex color`);
		}
		if (reel.wallpaper.renderer !== undefined && reel.wallpaper.renderer !== null) {
			if (typeof reel.wallpaper.renderer !== "string" || reel.wallpaper.renderer.includes("..")) {
				throw new Error(`${expectedSlug}: reel.wallpaper.renderer must be a relative filename`);
			}
			const wpRendererPath = join(resolved, reel.wallpaper.renderer);
			if (!existsSync(wpRendererPath) || !statSync(wpRendererPath).isFile()) {
				throw new Error(`${expectedSlug}: reel.wallpaper.renderer not found at ${wpRendererPath}`);
			}
		}
	}

	return { dir: resolved, manifest };
}

/**
 * List and validate all directions under `directionsDir`, checking references against `looksDir`.
 */
export function loadAllDirections(directionsDir = DIRECTIONS_DIR, looksDir = LOOKS_DIR) {
	const looks = loadAllLooks(looksDir);
	const knownLooks = new Map(looks.map((entry) => [entry.manifest.slug, entry]));

	if (!existsSync(directionsDir)) {
		throw new Error(`Directions directory not found: ${directionsDir}`);
	}
	const entries = readdirSync(directionsDir)
		.filter((name) => !name.startsWith("."))
		.map((name) => join(directionsDir, name))
		.filter((p) => statSync(p).isDirectory())
		.sort();

	if (entries.length === 0) {
		throw new Error(`No art directions found under ${directionsDir}`);
	}
	return entries.map((dir) => validateDirectionDir(dir, { knownLooks }));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const looks = loadAllLooks();
	const directions = loadAllDirections();
	if (process.argv.includes("--list-looks")) {
		for (const { manifest } of looks) {
			const usedBy = directions
				.filter((d) => d.manifest.looks.includes(manifest.slug))
				.map((d) => d.manifest.slug)
				.join(",");
			const lightingTag = manifest.lighting?.defaultProfile ? `, lighting=${manifest.lighting.defaultProfile}` : "";
			console.log(
				`${manifest.slug}\t(${manifest.polarity}, bg=${manifest.palette.bg}${lightingTag}, directions=${usedBy || "-"})\t${manifest.summary}`,
			);
		}
	} else if (process.argv.includes("--list")) {
		for (const { manifest } of directions) {
			const eng = `${manifest.reel.engine.draft}/${manifest.reel.engine.final}`;
			console.log(
				`${manifest.slug}\t(${manifest.polarity}, engine=${eng}, looks=${manifest.looks.join(",")}, default=${manifest.defaultLook}, transition=${manifest.cards.defaultTransition})\t${manifest.summary}`,
			);
		}
	} else {
		console.log(
			`Verified ${directions.length} art directions (${directions.map((r) => r.manifest.slug).join(", ")}) and ${looks.length} looks (${looks.map((l) => l.manifest.slug).join(", ")})`,
		);
	}
}
