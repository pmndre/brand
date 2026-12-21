/**
 * Canonical zero-dependency ESM API for `@pmndre/brand`.
 *
 * Exposes generic Poimandre brand primitives (logos, fonts, tokens, sound) and the
 * N:M Art Directions <-> Shared Looks resolver so product repos (`pmndre/pine`, etc.)
 * consume a single source of truth without duplicating manifests or parsers.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const BRAND_ROOT = path.dirname(fileURLToPath(import.meta.url));
export const DIRECTIONS_DIR = path.join(BRAND_ROOT, "directions");
export const LOOKS_DIR = path.join(BRAND_ROOT, "looks");
export const FONTS_DIR = path.join(BRAND_ROOT, "fonts");
export const LOGOS_DIR = path.join(BRAND_ROOT, "logos");
export const ICONS_DIR = path.join(BRAND_ROOT, "icons");
export const TOKENS_DIR = path.join(BRAND_ROOT, "tokens");
export const SOUND_DIR = path.join(BRAND_ROOT, "sound");

const LEGACY_DIRECTION_ALIASES = {
	"sculptural-basalt": { direction: "sculptural", look: "basalt" },
	"sculptural-alabaster": { direction: "sculptural", look: "alabaster" },
};

function expandHome(p) {
	if (typeof p === "string" && p.startsWith("~/")) {
		return path.join(os.homedir(), p.slice(2));
	}
	return p;
}

/**
 * Splits a combined direction spec (`sculptural/alabaster`, `sculptural:alabaster`,
 * or legacy alias `sculptural-basalt`) into `{ direction, look }`.
 */
export function parseDirectionAndLookSpec(spec, lookOverride = null) {
	const rawLook = lookOverride && String(lookOverride).trim() ? String(lookOverride).trim() : null;
	if (!spec || !String(spec).trim()) {
		return { direction: null, look: rawLook };
	}
	const raw = String(spec).trim();
	const expanded = expandHome(raw);
	const isLocalPath =
		raw.startsWith(".") ||
		raw.startsWith("/") ||
		raw.startsWith("~/") ||
		raw.endsWith(".css") ||
		fs.existsSync(expanded);
	if (isLocalPath) {
		return { direction: raw, look: rawLook };
	}
	if (raw in LEGACY_DIRECTION_ALIASES) {
		const mapped = LEGACY_DIRECTION_ALIASES[raw];
		return { direction: mapped.direction, look: rawLook || mapped.look };
	}
	const sepMatch = /^([a-z0-9-]+)[/:]([a-z0-9-]+)$/i.exec(raw);
	if (sepMatch) {
		return { direction: sepMatch[1], look: rawLook || sepMatch[2] };
	}
	return { direction: raw, look: rawLook };
}

function normalizeLighting(lighting) {
	if (!lighting || typeof lighting !== "object" || Array.isArray(lighting)) return null;
	const allowedProfiles = Array.isArray(lighting.allowedProfiles)
		? lighting.allowedProfiles.map((p) => String(p).trim()).filter(Boolean)
		: [];
	const defaultProfile =
		typeof lighting.defaultProfile === "string" && lighting.defaultProfile.trim()
			? lighting.defaultProfile.trim()
			: allowedProfiles[0] || null;
	if (!defaultProfile && allowedProfiles.length === 0) return null;
	return {
		defaultProfile,
		allowedProfiles,
	};
}

function readLookDir(dirPath, source, fallbackSlug = null) {
	const resolvedDir = path.resolve(dirPath);
	const manifestPath = path.join(resolvedDir, "look.json");
	if (!fs.existsSync(manifestPath)) {
		throw new Error(`Look "${fallbackSlug || path.basename(resolvedDir)}" is missing look.json in ${resolvedDir}`);
	}
	const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
	const slug = manifest.slug || fallbackSlug || path.basename(resolvedDir);
	const lookFileName = manifest.lookFile || (fs.existsSync(path.join(resolvedDir, `${slug}.md`)) ? `${slug}.md` : null);
	const lookFile =
		lookFileName && !lookFileName.includes("..") && !path.isAbsolute(lookFileName) && fs.existsSync(path.join(resolvedDir, lookFileName))
			? path.join(resolvedDir, lookFileName)
			: null;
	return {
		slug,
		name: manifest.name || slug,
		summary: manifest.summary || "",
		source,
		dir: resolvedDir,
		manifestPath,
		polarity: manifest.polarity || "dark",
		lookFile,
		palette: manifest.palette || null,
		material: manifest.material || null,
		light: manifest.light || null,
		lighting: normalizeLighting(manifest.lighting),
		wallpaper: manifest.wallpaper || null,
		manifest,
	};
}

/**
 * Lists all shared looks from `rootDir/looks` (defaults to `BRAND_ROOT/looks`).
 */
export function listLooks({ rootDir = BRAND_ROOT } = {}) {
	const looksRoot = path.join(path.resolve(expandHome(rootDir)), "looks");
	if (!fs.existsSync(looksRoot) || !fs.statSync(looksRoot).isDirectory()) return [];
	const out = [];
	for (const entry of fs.readdirSync(looksRoot).sort()) {
		if (entry.startsWith(".")) continue;
		const full = path.join(looksRoot, entry);
		if (!fs.statSync(full).isDirectory()) continue;
		if (!fs.existsSync(path.join(full, "look.json"))) continue;
		out.push(readLookDir(full, "brand", entry));
	}
	return out;
}

/**
 * Resolves a shared look by slug or local directory path.
 * Returns `null` when omitted or unknown unless `strict: true`.
 */
export function resolveLook(lookSpec, { rootDir = BRAND_ROOT, strict = false } = {}) {
	if (!lookSpec || !String(lookSpec).trim()) return null;
	const raw = String(lookSpec).trim();
	const expanded = expandHome(raw);
	if (raw.startsWith(".") || raw.startsWith("/") || raw.startsWith("~/")) {
		const target = path.resolve(expanded);
		if (fs.existsSync(target) && fs.statSync(target).isDirectory() && fs.existsSync(path.join(target, "look.json"))) {
			return readLookDir(target, "local-dir");
		}
		if (strict) throw new Error(`Look path not found: ${raw}`);
		return null;
	}
	const candidate = path.join(path.resolve(expandHome(rootDir)), "looks", raw);
	if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory() && fs.existsSync(path.join(candidate, "look.json"))) {
		return readLookDir(candidate, "brand", raw);
	}
	if (strict) {
		const available = listLooks({ rootDir }).map((l) => l.slug);
		const hint = available.length > 0 ? ` Available: ${available.join(", ")}.` : "";
		throw new Error(`Unknown look "${raw}".${hint}`);
	}
	return null;
}

/**
 * Returns the allowed lighting profile slugs for a shared look (`slug`, resolved look object, or path).
 * Returns `[]` when omitted, unknown (unless `strict: true`), or when the look declares no lighting metadata.
 */
export function getAllowedLightingProfiles(lookSpec, { rootDir = BRAND_ROOT, strict = false } = {}) {
	if (!lookSpec) return [];
	const resolved =
		typeof lookSpec === "object" && lookSpec !== null && "lighting" in lookSpec
			? lookSpec
			: resolveLook(lookSpec, { rootDir, strict });
	return resolved?.lighting?.allowedProfiles ? [...resolved.lighting.allowedProfiles] : [];
}

/**
 * Returns the default lighting profile slug for a shared look (`slug`, resolved look object, or path),
 * or `null` when unavailable.
 */
export function getDefaultLightingProfile(lookSpec, { rootDir = BRAND_ROOT, strict = false } = {}) {
	if (!lookSpec) return null;
	const resolved =
		typeof lookSpec === "object" && lookSpec !== null && "lighting" in lookSpec
			? lookSpec
			: resolveLook(lookSpec, { rootDir, strict });
	return resolved?.lighting?.defaultProfile || null;
}

function readDirectionDir(dirPath, source, fallbackSlug = null, { rootDir = BRAND_ROOT, lookOverride = null } = {}) {
	const resolvedDir = path.resolve(dirPath);
	const manifestPath = path.join(resolvedDir, "direction.json");
	const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : null;
	const slug = manifest?.slug || fallbackSlug || path.basename(resolvedDir);
	const stylesheet = manifest?.cards?.stylesheet || "cards.css";
	if (stylesheet.includes("..") || path.isAbsolute(stylesheet)) {
		throw new Error(`Art direction "${slug}" has an invalid cards.stylesheet path: ${stylesheet}`);
	}
	const cssPath = path.join(resolvedDir, stylesheet);
	if (!fs.existsSync(cssPath) || !fs.statSync(cssPath).isFile()) {
		throw new Error(`Art direction "${slug}" is missing stylesheet "${stylesheet}" in ${resolvedDir}`);
	}

	const rendererName = manifest?.cards?.renderer || null;
	let rendererPath = null;
	if (rendererName) {
		if (rendererName.includes("..") || path.isAbsolute(rendererName)) {
			throw new Error(`Art direction "${slug}" has an invalid cards.renderer path: ${rendererName}`);
		}
		const candidate = path.join(resolvedDir, rendererName);
		if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) {
			throw new Error(`Art direction "${slug}" is missing card renderer "${rendererName}" in ${resolvedDir}`);
		}
		rendererPath = candidate;
	}

	const reel = manifest?.reel || {};
	const compatibleLooks = Array.isArray(manifest?.looks) ? [...manifest.looks] : null;
	const defaultLook = manifest?.defaultLook || reel.look || (compatibleLooks ? compatibleLooks[0] : null);
	const selectedLookSlug = lookOverride || defaultLook || null;
	if (lookOverride && compatibleLooks && !compatibleLooks.includes(lookOverride)) {
		throw new Error(
			`Look "${lookOverride}" is not compatible with art direction "${slug}". Supported looks: ${compatibleLooks.join(", ")}.`,
		);
	}

	const resolvedLook = selectedLookSlug ? resolveLook(selectedLookSlug, { rootDir }) : null;
	let lookFile = resolvedLook?.lookFile || null;
	let lookDir = resolvedLook?.dir || null;
	let lookJsonPath = resolvedLook?.manifestPath || null;
	if (!lookFile) {
		const lookFileName =
			reel.lookFile ||
			(selectedLookSlug && fs.existsSync(path.join(resolvedDir, `${selectedLookSlug}.md`)) ? `${selectedLookSlug}.md` : null);
		if (lookFileName && !lookFileName.includes("..") && !path.isAbsolute(lookFileName)) {
			const candidate = path.join(resolvedDir, lookFileName);
			if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
				lookFile = candidate;
				lookDir = resolvedDir;
			}
		}
	}

	const studioModuleName = reel.studioModule || null;
	const studioModule =
		studioModuleName && !studioModuleName.includes("..") && fs.existsSync(path.join(resolvedDir, studioModuleName))
			? path.join(resolvedDir, studioModuleName)
			: null;

	const effectivePolarity =
		resolvedLook?.polarity || (manifest?.polarity === "dark" || manifest?.polarity === "light" ? manifest.polarity : "dual");
	const lookBg = resolvedLook?.palette?.bg || null;
	const bgDark = (resolvedLook?.polarity === "dark" ? lookBg : null) || manifest?.cards?.bgDark || null;
	const bgLight = (resolvedLook?.polarity === "light" ? lookBg : null) || manifest?.cards?.bgLight || null;

	let wallpaper = null;
	if (reel.wallpaper || resolvedLook?.wallpaper) {
		const daWp = reel.wallpaper && typeof reel.wallpaper === "object" ? reel.wallpaper : {};
		const lkWp = resolvedLook?.wallpaper && typeof resolvedLook.wallpaper === "object" ? resolvedLook.wallpaper : {};
		const wpRendererName = daWp.renderer || null;
		const wpRendererPath =
			wpRendererName && !wpRendererName.includes("..") && !path.isAbsolute(wpRendererName) && fs.existsSync(path.join(resolvedDir, wpRendererName))
				? path.join(resolvedDir, wpRendererName)
				: null;
		wallpaper = {
			description: lkWp.description || daWp.description || null,
			source: daWp.source || "auto",
			color: lkWp.color || daWp.color || lookBg || null,
			renderer: wpRendererName,
			rendererPath: wpRendererPath,
		};
	}

	return {
		slug,
		name: manifest?.name || slug,
		summary: manifest?.summary || "",
		source,
		dir: resolvedDir,
		stylesheet,
		cssPath,
		renderer: rendererName,
		rendererPath,
		manifestPath: manifest ? manifestPath : null,
		polarity: effectivePolarity,
		directionPolarity: manifest?.polarity || "dual",
		looks: compatibleLooks || (selectedLookSlug ? [selectedLookSlug] : []),
		defaultLook,
		defaultTheme: resolvedLook?.polarity || manifest?.cards?.defaultTheme || null,
		defaultTransition: reel.transition || manifest?.cards?.defaultTransition || null,
		bgDark,
		bgLight,
		look: selectedLookSlug,
		lookDir,
		lookFile,
		lookJsonPath,
		lookManifest: resolvedLook?.manifest || null,
		lighting: resolvedLook?.lighting || null,
		studioModule,
		wallpaper,
		preferredLook: selectedLookSlug,
		engine: reel.engine || null,
		samples: reel.samples || null,
		palette: reel.palette ?? null,
		preferredPalette: reel.palette ?? null,
		harmony: reel.harmony || null,
		brandMode: reel.brandMode || null,
		soundKit: reel.soundKit || null,
		manifest,
	};
}

/**
 * Lists all canonical art directions from `rootDir/directions`.
 */
export function listDirections({ rootDir = BRAND_ROOT } = {}) {
	const dirsRoot = path.join(path.resolve(expandHome(rootDir)), "directions");
	if (!fs.existsSync(dirsRoot) || !fs.statSync(dirsRoot).isDirectory()) return [];
	const out = [];
	for (const entry of fs.readdirSync(dirsRoot).sort()) {
		if (entry.startsWith(".")) continue;
		const full = path.join(dirsRoot, entry);
		if (!fs.statSync(full).isDirectory()) continue;
		if (!fs.existsSync(path.join(full, "direction.json")) && !fs.existsSync(path.join(full, "cards.css"))) continue;
		out.push(readDirectionDir(full, "brand", entry, { rootDir }));
	}
	return out;
}

/**
 * Resolves an art direction (`slug`, `slug/look`, local directory, or `.css` file)
 * plus optional `look` override against the N:M registry.
 */
export function resolveDirection(spec, { look = null, rootDir = BRAND_ROOT } = {}) {
	if (!spec || !String(spec).trim()) return null;
	const parsed = parseDirectionAndLookSpec(spec, look);
	const raw = parsed.direction;
	const lookOverride = parsed.look;
	const expanded = expandHome(raw);
	const looksLikePath =
		raw.startsWith(".") ||
		raw.startsWith("/") ||
		raw.startsWith("~/") ||
		raw.includes(path.sep) ||
		raw.endsWith(".css");

	if (looksLikePath || fs.existsSync(expanded)) {
		const target = path.resolve(expanded);
		if (!fs.existsSync(target)) {
			throw new Error(`Art direction path not found: ${raw}`);
		}
		const stat = fs.statSync(target);
		if (stat.isFile()) {
			if (!target.toLowerCase().endsWith(".css")) {
				throw new Error(`Art direction file must be a .css stylesheet or a directory: ${raw}`);
			}
			const slug = path.basename(target, path.extname(target));
			const resolvedLook = lookOverride ? resolveLook(lookOverride, { rootDir }) : null;
			return {
				slug,
				name: slug,
				summary: "",
				source: "local-css",
				dir: path.dirname(target),
				stylesheet: path.basename(target),
				cssPath: target,
				renderer: null,
				rendererPath: null,
				manifestPath: null,
				polarity: resolvedLook?.polarity || "dual",
				directionPolarity: "dual",
				looks: resolvedLook ? [resolvedLook.slug] : [],
				defaultLook: resolvedLook?.slug || null,
				defaultTheme: resolvedLook?.polarity || null,
				defaultTransition: null,
				bgDark: resolvedLook?.polarity === "dark" ? resolvedLook.palette?.bg || null : null,
				bgLight: resolvedLook?.polarity === "light" ? resolvedLook.palette?.bg || null : null,
				look: lookOverride || null,
				lookDir: resolvedLook?.dir || null,
				lookFile: resolvedLook?.lookFile || null,
				lookJsonPath: resolvedLook?.manifestPath || null,
				lookManifest: resolvedLook?.manifest || null,
				lighting: resolvedLook?.lighting || null,
				studioModule: null,
				wallpaper: resolvedLook?.wallpaper ? { ...resolvedLook.wallpaper, source: "auto", renderer: null, rendererPath: null } : null,
				preferredLook: lookOverride || null,
				engine: null,
				samples: null,
				palette: null,
				preferredPalette: null,
				harmony: null,
				brandMode: null,
				soundKit: null,
				manifest: null,
			};
		}
		return readDirectionDir(target, "local-dir", null, { rootDir, lookOverride });
	}

	const candidate = path.join(path.resolve(expandHome(rootDir)), "directions", raw);
	if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
		return readDirectionDir(candidate, "brand", raw, { rootDir, lookOverride });
	}

	const available = listDirections({ rootDir }).map((d) => d.slug);
	const hint = available.length > 0 ? ` Available: ${available.join(", ")}.` : "";
	throw new Error(`Unknown art direction "${raw}".${hint} Or pass a local directory / .css path.`);
}
