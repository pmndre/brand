import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { renderLookPaletteSvg } from "./build-look-palettes.mjs";
import { loadAllDirections, loadAllLooks, validateDirectionDir, validateLookDir } from "./check-directions.mjs";
import {
	BRAND_ROOT,
	DIRECTIONS_DIR,
	FONTS_DIR,
	LOOKS_DIR,
	listDirections,
	listLooks,
	parseDirectionAndLookSpec,
	resolveDirection,
	resolveLook,
} from "../index.mjs";

describe("pmndre/brand N:M art directions and shared looks", () => {
	it("loads and validates all canonical directions and shared looks", () => {
		const looks = loadAllLooks();
		const lookBySlug = new Map(looks.map((l) => [l.manifest.slug, l.manifest]));
		assert.deepEqual([...lookBySlug.keys()], ["alabaster", "basalt", "paper", "slate"]);
		assert.equal(lookBySlug.get("basalt").polarity, "dark");
		assert.equal(lookBySlug.get("basalt").palette.bg, "#14161b");
		assert.equal(lookBySlug.get("basalt").light.elevationDeg, 8.2);
		assert.equal(lookBySlug.get("alabaster").polarity, "light");
		assert.equal(lookBySlug.get("alabaster").palette.bg, "#f4f4f2");
		assert.equal(lookBySlug.get("alabaster").light.elevationDeg, 8.0);
		assert.equal(lookBySlug.get("slate").palette.bg, "#1b1e28");
		assert.equal(lookBySlug.get("paper").palette.bg, "#ededeb");

		const directions = loadAllDirections();
		const daBySlug = new Map(directions.map((d) => [d.manifest.slug, d.manifest]));
		assert.deepEqual([...daBySlug.keys()], ["sculptural", "swiss-flat"]);

		const sculptural = daBySlug.get("sculptural");
		assert.deepEqual(sculptural.looks, ["basalt", "alabaster"]);
		assert.equal(sculptural.defaultLook, "basalt");
		assert.deepEqual(sculptural.reel.engine, { draft: "eevee", final: "cycles" });
		assert.equal(sculptural.reel.studioModule, "studio.py");
		assert.equal(sculptural.cards.renderer, null);
		assert.equal(sculptural.reel.palette, null);
		assert.equal(sculptural.reel.harmony, "auto");
		assert.equal(sculptural.reel.wallpaper.source, "generate");
		assert.equal(sculptural.reel.wallpaper.renderer, "studio.py");

		const swiss = daBySlug.get("swiss-flat");
		assert.deepEqual(swiss.looks, ["slate", "paper", "basalt", "alabaster"]);
		assert.equal(swiss.defaultLook, "slate");
		assert.deepEqual(swiss.reel.engine, { draft: "eevee", final: "eevee" });
		assert.equal(swiss.reel.wallpaper.source, "auto");
		assert.equal(swiss.reel.wallpaper.renderer, null);
	});

	it("supports true N:M: one direction has multiple looks and one look belongs to multiple directions", () => {
		const directions = loadAllDirections();
		for (const sharedLook of ["basalt", "alabaster"]) {
			const owners = directions.filter((d) => d.manifest.looks.includes(sharedLook)).map((d) => d.manifest.slug);
			assert.deepEqual(owners, ["sculptural", "swiss-flat"]);
		}
		for (const { manifest } of directions) {
			assert.ok(manifest.looks.length >= 2, `${manifest.slug} should support multiple looks`);
		}
	});

	it("keeps sculptural direction pure 90-degree same-material without bevel", () => {
		const da = new Map(loadAllDirections().map((d) => [d.manifest.slug, d.manifest])).get("sculptural");
		assert.equal(da.surface.bevel, false);
		assert.equal(da.surface.sameMaterialRelief, true);
		assert.equal(da.surface.lightDirection, "E->W");
		assert.equal(da.surface.reliefScope, "centerpieces-only");
		assert.equal(da.surface.uniformMarkHeight, true);
		assert.equal(da.surface.secondaryTextLevel, 0);
		assert.equal(da.cards.guides, false);
		assert.equal(da.reel.samples.final, 64);
	});

	it("exposes a clean zero-dependency ESM API from index.mjs for product consumers", () => {
		assert.ok(existsSync(join(BRAND_ROOT, "index.mjs")));
		assert.ok(existsSync(join(BRAND_ROOT, "package.json")));
		assert.equal(DIRECTIONS_DIR, join(BRAND_ROOT, "directions"));
		assert.equal(LOOKS_DIR, join(BRAND_ROOT, "looks"));
		assert.equal(FONTS_DIR, join(BRAND_ROOT, "fonts"));

		assert.deepEqual(
			listDirections().map((d) => d.slug),
			["sculptural", "swiss-flat"],
		);
		assert.deepEqual(
			listLooks().map((l) => l.slug),
			["alabaster", "basalt", "paper", "slate"],
		);

		assert.deepEqual(parseDirectionAndLookSpec("sculptural/alabaster"), { direction: "sculptural", look: "alabaster" });
		assert.deepEqual(parseDirectionAndLookSpec("sculptural-basalt"), { direction: "sculptural", look: "basalt" });

		const resolved = resolveDirection("sculptural", { look: "alabaster" });
		assert.equal(resolved.slug, "sculptural");
		assert.equal(resolved.look, "alabaster");
		assert.equal(resolved.polarity, "light");
		assert.ok(resolved.studioModule.endsWith("studio.py"));
		assert.ok(resolved.lookFile.endsWith("alabaster.md"));
		assert.ok(resolved.lookJsonPath.endsWith("look.json"));
		assert.equal(resolved.wallpaper.color, "#f4f4f2");

		const shared = resolveDirection("swiss-flat", { look: "basalt" });
		assert.equal(shared.slug, "swiss-flat");
		assert.equal(shared.look, "basalt");
		assert.equal(resolveLook("basalt").palette.bg, "#14161b");

		assert.throws(() => resolveDirection("sculptural", { look: "slate" }), /not compatible/);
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

	it("allows studio.py to tint a mineral look with a consumer-derived palette while preserving material & luminance", () => {
		const pythonBin = ["/opt/homebrew/bin/python3", "/usr/bin/python3", "python3"].find((bin) => {
			try {
				execFileSync(bin, ["--version"], { stdio: "ignore" });
				return true;
			} catch {
				return false;
			}
		});
		assert.ok(pythonBin, "python3 binary required to verify studio.py");
		const py = [
			"import json, sys",
			`sys.path.insert(0, ${JSON.stringify(join(DIRECTIONS_DIR, "sculptural"))})`,
			"import studio",
			`look = studio.load_look_manifest("basalt", brand_dir=${JSON.stringify(BRAND_ROOT)})`,
			"base = studio.preset_from_look(look)",
			'tinted = studio.preset_from_look(look, palette_override={"bg": "#241913", "ink": "#f0dfd2", "dim": "#a89282"})',
			"print(json.dumps({'base': base, 'tinted': tinted}))",
		].join("\n");
		const out = execFileSync(pythonBin, ["-c", py], { encoding: "utf8" });
		const { base, tinted } = JSON.parse(out);
		assert.equal(tinted.roughness, base.roughness);
		assert.equal(tinted.bump_strength, base.bump_strength);
		assert.equal(tinted.elevation_deg, base.elevation_deg);
		// Warm ochre tint shifts red channel above blue on both slab and world ambient
		assert.ok(tinted.rgb[0] > tinted.rgb[2], `expected warm slab tint, got ${tinted.rgb}`);
		assert.ok(tinted.world_rgb[0] > tinted.world_rgb[2], `expected warm world tint, got ${tinted.world_rgb}`);
		// Calibrated luminance is preserved within 5%
		const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
		assert.ok(Math.abs(luma(tinted.rgb) - luma(base.rgb)) < 0.002, "slab luminance drifted");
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
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});
});
