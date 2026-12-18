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

	if (manifest.reel !== undefined) {
		if (typeof manifest.reel !== "object" || manifest.reel === null) {
			throw new Error(`${expectedSlug}: reel must be an object`);
		}
		if (
			manifest.reel.preferredLook !== undefined &&
			manifest.reel.preferredLook !== null &&
			typeof manifest.reel.preferredLook !== "string"
		) {
			throw new Error(`${expectedSlug}: reel.preferredLook must be a string or null`);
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
			console.log(
				`${manifest.slug}\t(${manifest.polarity}, transition=${manifest.cards.defaultTransition}, look=${manifest.reel?.preferredLook || "-"})\t${manifest.summary}`,
			);
		}
	} else {
		console.log(`Verified ${results.length} art directions: ${results.map((r) => r.manifest.slug).join(", ")}`);
	}
}
