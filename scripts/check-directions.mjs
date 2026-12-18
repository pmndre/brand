#!/usr/bin/env node
/**
 * Validate Poimandre (`pmndre/brand`) art directions under `directions/<slug>/`.
 *
 * Usage:
 *   node scripts/check-directions.mjs [--check] [--list]
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIRECTIONS_DIR = join(ROOT, "directions");

const VALID_POLARITIES = new Set(["dark", "light", "dual"]);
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
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Validate a single direction directory and return `{ dir, manifest }` or throw.
 */
export function validateDirectionDir(dirPath) {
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
	if (typeof reel.look !== "string" || !SLUG_RE.test(reel.look)) {
		throw new Error(`${expectedSlug}: reel.look must be a kebab-case look name`);
	}
	if (reel.lookFile !== undefined && reel.lookFile !== null) {
		if (typeof reel.lookFile !== "string" || reel.lookFile.includes("..")) {
			throw new Error(`${expectedSlug}: reel.lookFile must be a relative filename`);
		}
		if (reel.lookFile !== `${reel.look}.md`) {
			throw new Error(`${expectedSlug}: reel.lookFile "${reel.lookFile}" must match "${reel.look}.md" for REEL_LOOKS discovery`);
		}
		const lookPath = join(resolved, reel.lookFile);
		if (!existsSync(lookPath) || !statSync(lookPath).isFile()) {
			throw new Error(`${expectedSlug}: reel.lookFile not found at ${lookPath}`);
		}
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
		if (typeof reel.wallpaper.description !== "string" || reel.wallpaper.description.trim().length === 0) {
			throw new Error(`${expectedSlug}: reel.wallpaper.description must be a non-empty string`);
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
 * List and validate all directions under `directionsDir`.
 */
export function loadAllDirections(directionsDir = DIRECTIONS_DIR) {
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
	return entries.map((dir) => validateDirectionDir(dir));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const results = loadAllDirections();
	if (process.argv.includes("--list")) {
		for (const { manifest } of results) {
			const eng = `${manifest.reel.engine.draft}/${manifest.reel.engine.final}`;
			console.log(
				`${manifest.slug}\t(${manifest.polarity}, engine=${eng}, look=${manifest.reel.look}, transition=${manifest.cards.defaultTransition})\t${manifest.summary}`,
			);
		}
	} else {
		console.log(`Verified ${results.length} art directions: ${results.map((r) => r.manifest.slug).join(", ")}`);
	}
}
