import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { renderLookPaletteSvg } from "./build-look-palettes.mjs";
import { loadAllDirections, loadAllLooks, validateDirectionDir, validateLookDir } from "./check-directions.mjs";
import {
	BRAND_ROOT,
	CARDS_DIR,
	DIRECTIONS_DIR,
	FONTS_DIR,
	ICONS_DIR,
	AVATARS_DIR,
	LOOKS_DIR,
	STORYBOARD_DIR,
	STORYBOARD_CSS,
	getAllowedLightingProfiles,
	getDefaultLightingProfile,
	listDirections,
	listLooks,
	parseDirectionAndLookSpec,
	resolveDirection,
	resolveLook,
} from "../index.mjs";

describe("pmndre/brand art directions and shared looks", () => {
	it("loads and validates all canonical directions and shared looks", () => {
		const looks = loadAllLooks();
		const lookBySlug = new Map(looks.map((l) => [l.manifest.slug, l.manifest]));
		assert.deepEqual([...lookBySlug.keys()], ["alabaster", "basalt", "paper", "slate"]);
		assert.equal(lookBySlug.get("basalt").polarity, "dark");
		assert.equal(lookBySlug.get("basalt").palette.bg, "#14161b");
		assert.equal(lookBySlug.get("basalt").light.elevationDeg, 8.2);
		assert.deepEqual(lookBySlug.get("basalt").lighting, {
			defaultProfile: "layered-gradient-scrim",
			allowedProfiles: [
				"layered-gradient-scrim",
				"darkfield-rim-hero",
				"architectural-chiaroscuro",
				"north-window-editorial",
			],
		});
		assert.equal(lookBySlug.get("alabaster").polarity, "light");
		assert.equal(lookBySlug.get("alabaster").palette.bg, "#f4f4f2");
		assert.equal(lookBySlug.get("alabaster").light.elevationDeg, 8.0);
		assert.deepEqual(lookBySlug.get("alabaster").lighting, {
			defaultProfile: "layered-gradient-scrim",
			allowedProfiles: [
				"swiss-industrial-tabletop",
				"layered-gradient-scrim",
			],
		});
		assert.equal(lookBySlug.get("slate").palette.bg, "#1b1e28");
		assert.deepEqual(lookBySlug.get("slate").lighting, {
			defaultProfile: "darkfield-rim-hero",
			allowedProfiles: [
				"darkfield-rim-hero",
				"layered-gradient-scrim",
				"architectural-chiaroscuro",
				"north-window-editorial",
			],
		});
		assert.equal(lookBySlug.get("paper").palette.bg, "#ededeb");
		assert.deepEqual(lookBySlug.get("paper").lighting, {
			defaultProfile: "swiss-industrial-tabletop",
			allowedProfiles: ["swiss-industrial-tabletop", "layered-gradient-scrim"],
		});

		const directions = loadAllDirections();
		const daBySlug = new Map(directions.map((d) => [d.manifest.slug, d.manifest]));
		assert.deepEqual([...daBySlug.keys()], ["swiss-flat"]);

		const swiss = daBySlug.get("swiss-flat");
		assert.deepEqual(swiss.looks, ["slate", "paper", "basalt", "alabaster"]);
		assert.equal(swiss.defaultLook, "slate");
		assert.deepEqual(swiss.reel.engine, { draft: "eevee", final: "eevee" });
		assert.equal(swiss.reel.wallpaper.source, "auto");
		assert.equal(swiss.reel.wallpaper.renderer, null);
	});

	it("exposes a clean zero-dependency ESM API from index.mjs for product consumers", () => {
		assert.ok(existsSync(join(BRAND_ROOT, "index.mjs")));
		assert.ok(existsSync(join(BRAND_ROOT, "package.json")));
		assert.equal(CARDS_DIR, join(BRAND_ROOT, "cards"));
		for (const cardFile of ["card-base.css", "intro.html", "feature.html", "outro.html"]) {
			assert.ok(existsSync(join(CARDS_DIR, cardFile)), `missing cards/${cardFile}`);
		}
		assert.match(readFileSync(join(CARDS_DIR, "card-base.css"), "utf8"), /\.\.\/tokens\/pine\.css/);
		assert.match(readFileSync(join(CARDS_DIR, "card-base.css"), "utf8"), /\.h1\.is-fitted/);
		assert.match(readFileSync(join(CARDS_DIR, "card-base.css"), "utf8"), /\.h1\.is-clamped/);
		assert.match(readFileSync(join(CARDS_DIR, "feature.html"), "utf8"), /__cardFitReady/);
		assert.match(readFileSync(join(CARDS_DIR, "intro.html"), "utf8"), /data-brand-logo="pine-mark"/);
		assert.match(readFileSync(join(CARDS_DIR, "outro.html"), "utf8"), /data-brand-logo="pine-mark"/);
		assert.equal(DIRECTIONS_DIR, join(BRAND_ROOT, "directions"));
		assert.equal(LOOKS_DIR, join(BRAND_ROOT, "looks"));
		assert.equal(FONTS_DIR, join(BRAND_ROOT, "fonts"));
		assert.equal(ICONS_DIR, join(BRAND_ROOT, "icons"));
		assert.equal(AVATARS_DIR, join(BRAND_ROOT, "avatars"));
		assert.equal(STORYBOARD_DIR, join(BRAND_ROOT, "storyboard"));
		assert.equal(STORYBOARD_CSS, join(STORYBOARD_DIR, "storyboard.css"));
		assert.ok(existsSync(STORYBOARD_CSS), "missing storyboard/storyboard.css");
		assert.match(readFileSync(STORYBOARD_CSS, "utf8"), /\.\.\/tokens\/pine\.css/);
		assert.match(readFileSync(STORYBOARD_CSS, "utf8"), /--sb-accent:\s*var\(--brand\)/);

		assert.deepEqual(
			listDirections().map((d) => d.slug),
			["swiss-flat"],
		);
		assert.deepEqual(
			listLooks().map((l) => l.slug),
			["alabaster", "basalt", "paper", "slate"],
		);

		assert.deepEqual(parseDirectionAndLookSpec("swiss-flat/paper"), { direction: "swiss-flat", look: "paper" });
		assert.deepEqual(parseDirectionAndLookSpec("swiss-flat:basalt"), { direction: "swiss-flat", look: "basalt" });

		const shared = resolveDirection("swiss-flat", { look: "basalt" });
		assert.equal(shared.slug, "swiss-flat");
		assert.equal(shared.look, "basalt");
		assert.equal(shared.polarity, "dark");
		assert.ok(shared.lookFile.endsWith("basalt.md"));
		assert.ok(shared.lookJsonPath.endsWith("look.json"));
		assert.equal(resolveLook("basalt").palette.bg, "#14161b");
		assert.equal(shared.lighting.defaultProfile, "layered-gradient-scrim");
		assert.deepEqual(getAllowedLightingProfiles("basalt"), [
			"layered-gradient-scrim",
			"darkfield-rim-hero",
			"architectural-chiaroscuro",
			"north-window-editorial",
		]);
		assert.deepEqual(getAllowedLightingProfiles(resolveLook("paper")), [
			"swiss-industrial-tabletop",
			"layered-gradient-scrim",
		]);
		assert.equal(getDefaultLightingProfile("slate"), "darkfield-rim-hero");
		assert.equal(getDefaultLightingProfile("paper"), "swiss-industrial-tabletop");
		assert.deepEqual(getAllowedLightingProfiles("nonexistent"), []);
		assert.throws(() => getAllowedLightingProfiles("nonexistent", { strict: true }), /Unknown look/);
	});

	it("keeps every shared look palette.svg present and in sync with look.json", () => {
		const looks = loadAllLooks();
		for (const { dir, manifest } of looks) {
			const palettePath = join(dir, "palette.svg");
			assert.ok(existsSync(palettePath), `missing ${palettePath}`);
			const actual = readFileSync(palettePath, "utf8");
			assert.equal(actual, renderLookPaletteSvg(manifest), `palette drift for ${manifest.slug}`);
		}
	});

	it("rejects broken direction and look manifests and dangling look references", () => {
		const root = mkdtempSync(join(tmpdir(), "pmndre-da-nm-test-"));
		const validReel = {
			engine: { draft: "eevee", final: "cycles" },
			samples: { draft: 8, test: 16, final: 64 },
		};
		const knownLooks = new Map([["basalt", { manifest: { slug: "basalt" } }]]);
		try {
			const badSlugDir = join(root, "alpha");
			mkdirSync(badSlugDir);
			writeFileSync(join(badSlugDir, "cards.css"), "/* empty */\n");
			writeFileSync(
				join(badSlugDir, "direction.json"),
				JSON.stringify({
					schemaVersion: 1,
					slug: "beta",
					name: "Beta",
					summary: "Mismatch",
					polarity: "dark",
					looks: ["basalt"],
					defaultLook: "basalt",
					cards: { stylesheet: "cards.css", defaultTheme: "dark", defaultTransition: "fade" },
					reel: validReel,
				}),
			);
			assert.throws(() => validateDirectionDir(badSlugDir, { knownLooks }), /does not match folder name/);

			const danglingLookDir = join(root, "gamma");
			mkdirSync(danglingLookDir);
			writeFileSync(join(danglingLookDir, "cards.css"), "/* empty */\n");
			writeFileSync(
				join(danglingLookDir, "direction.json"),
				JSON.stringify({
					schemaVersion: 1,
					slug: "gamma",
					name: "Gamma",
					summary: "Unknown look",
					polarity: "dark",
					looks: ["nonexistent"],
					defaultLook: "nonexistent",
					cards: { stylesheet: "cards.css", defaultTheme: "dark", defaultTransition: "fade" },
					reel: validReel,
				}),
			);
			assert.throws(() => validateDirectionDir(danglingLookDir, { knownLooks }), /references unknown look/);

			const badDefaultDir = join(root, "delta");
			mkdirSync(badDefaultDir);
			writeFileSync(join(badDefaultDir, "cards.css"), "/* empty */\n");
			writeFileSync(
				join(badDefaultDir, "direction.json"),
				JSON.stringify({
					schemaVersion: 1,
					slug: "delta",
					name: "Delta",
					summary: "Default not in looks",
					polarity: "dark",
					looks: ["basalt"],
					defaultLook: "alabaster",
					cards: { stylesheet: "cards.css", defaultTheme: "dark", defaultTransition: "fade" },
					reel: validReel,
				}),
			);
			assert.throws(() => validateDirectionDir(badDefaultDir, { knownLooks }), /defaultLook.*must be listed in looks/);

			const badLookDir = join(root, "bad-look");
			mkdirSync(badLookDir);
			writeFileSync(
				join(badLookDir, "look.json"),
				JSON.stringify({
					schemaVersion: 1,
					slug: "bad-look",
					name: "Bad",
					summary: "Missing md",
					polarity: "dark",
					lookFile: "bad-look.md",
					palette: { bg: "#111111", raised: "#222222", ink: "#eeeeee", dim: "#888888", accent: "#5de4c7" },
				}),
			);
			assert.throws(() => validateLookDir(badLookDir), /lookFile not found/);

			const badLightingDir = join(root, "bad-lighting");
			mkdirSync(badLightingDir);
			writeFileSync(join(badLightingDir, "bad-lighting.md"), "# bad\n");
			const baseLook = {
				schemaVersion: 1,
				slug: "bad-lighting",
				name: "Bad Lighting",
				summary: "Invalid lighting cases",
				polarity: "dark",
				lookFile: "bad-lighting.md",
				palette: { bg: "#111111", raised: "#222222", ink: "#eeeeee", dim: "#888888", accent: "#5de4c7" },
			};
			writeFileSync(
				join(badLightingDir, "look.json"),
				JSON.stringify({
					...baseLook,
					lighting: {
						defaultProfile: "darkfield-rim-hero",
						allowedProfiles: ["layered-gradient-scrim"],
					},
				}),
			);
			assert.throws(() => validateLookDir(badLightingDir), /defaultProfile.*must be listed in lighting\.allowedProfiles/);

			writeFileSync(
				join(badLightingDir, "look.json"),
				JSON.stringify({
					...baseLook,
					lighting: {
						defaultProfile: "Bad_Slug",
						allowedProfiles: ["Bad_Slug"],
					},
				}),
			);
			assert.throws(() => validateLookDir(badLightingDir), /invalid lighting profile slug/);

			writeFileSync(
				join(badLightingDir, "look.json"),
				JSON.stringify({
					...baseLook,
					lighting: {
						defaultProfile: "unknown-rig",
						allowedProfiles: ["unknown-rig"],
					},
				}),
			);
			assert.throws(() => validateLookDir(badLightingDir), /unknown lighting profile/);
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});
});
