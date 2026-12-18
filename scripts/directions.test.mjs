import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { loadAllDirections, validateDirectionDir } from "./check-directions.mjs";

describe("pmndre/brand art directions", () => {
	it("loads and validates all canonical directions with 2D cards + 3D reel specs", () => {
		const list = loadAllDirections();
		const bySlug = new Map(list.map((d) => [d.manifest.slug, d.manifest]));
		assert.ok(bySlug.has("swiss-flat"));
		assert.ok(bySlug.has("sculptural-basalt"));
		assert.ok(bySlug.has("sculptural-alabaster"));

		assert.deepEqual(bySlug.get("swiss-flat").reel.engine, { draft: "eevee", final: "eevee" });
		assert.deepEqual(bySlug.get("sculptural-basalt").reel.engine, { draft: "eevee", final: "cycles" });
		assert.deepEqual(bySlug.get("sculptural-alabaster").reel.engine, { draft: "eevee", final: "cycles" });
		assert.equal(bySlug.get("sculptural-basalt").reel.lookFile, "sculptural-basalt.md");
		assert.equal(bySlug.get("sculptural-basalt").reel.studioModule, "studio.py");
		assert.equal(bySlug.get("sculptural-basalt").cards.renderer, "render-card.py");
		assert.equal(bySlug.get("swiss-flat").reel.wallpaper.color, "#1b1e28");
		assert.equal(bySlug.get("swiss-flat").reel.wallpaper.source, "auto");
		assert.equal(bySlug.get("swiss-flat").reel.wallpaper.renderer, null);
		assert.equal(bySlug.get("sculptural-basalt").reel.wallpaper.color, "#14161b");
		assert.equal(bySlug.get("sculptural-basalt").reel.wallpaper.source, "generate");
		assert.equal(bySlug.get("sculptural-basalt").reel.wallpaper.renderer, "render-card.py");
		assert.equal(bySlug.get("sculptural-alabaster").reel.wallpaper.color, "#f4f4f2");
		assert.equal(bySlug.get("sculptural-alabaster").reel.wallpaper.source, "generate");
		assert.equal(bySlug.get("sculptural-alabaster").reel.wallpaper.renderer, "render-card.py");
	});

	it("keeps sculptural directions pure 90-degree same-material without bevel", () => {
		const bySlug = new Map(loadAllDirections().map((d) => [d.manifest.slug, d.manifest]));
		for (const slug of ["sculptural-basalt", "sculptural-alabaster"]) {
			const da = bySlug.get(slug);
			assert.equal(da.surface.bevel, false);
			assert.equal(da.surface.sameMaterialRelief, true);
			assert.equal(da.surface.light.direction, "E->W");
			assert.equal(da.cards.guides, false);
			assert.equal(da.reel.samples.final, 64);
		}
	});

	it("rejects mismatched slug, missing stylesheet, invalid engine, or missing lookFile", () => {
		const root = mkdtempSync(join(tmpdir(), "pmndre-da-test-"));
		const validReel = {
			look: "test-look",
			engine: { draft: "eevee", final: "cycles" },
			samples: { draft: 8, test: 16, final: 64 },
		};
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
					cards: { stylesheet: "cards.css", defaultTheme: "dark", defaultTransition: "fade" },
					reel: validReel,
				}),
			);
			assert.throws(() => validateDirectionDir(badSlugDir), /does not match folder name/);

			const missingCssDir = join(root, "gamma");
			mkdirSync(missingCssDir);
			writeFileSync(
				join(missingCssDir, "direction.json"),
				JSON.stringify({
					schemaVersion: 1,
					slug: "gamma",
					name: "Gamma",
					summary: "Missing CSS",
					polarity: "light",
					cards: { stylesheet: "missing.css", defaultTheme: "light", defaultTransition: "dip" },
					reel: validReel,
				}),
			);
			assert.throws(() => validateDirectionDir(missingCssDir), /cards\.stylesheet not found/);

			const badEngineDir = join(root, "delta");
			mkdirSync(badEngineDir);
			writeFileSync(join(badEngineDir, "cards.css"), "/* empty */\n");
			writeFileSync(
				join(badEngineDir, "direction.json"),
				JSON.stringify({
					schemaVersion: 1,
					slug: "delta",
					name: "Delta",
					summary: "Bad engine",
					polarity: "dark",
					cards: { stylesheet: "cards.css", defaultTheme: "dark", defaultTransition: "fade" },
					reel: { ...validReel, engine: { draft: "eevee", final: "octane" } },
				}),
			);
			assert.throws(() => validateDirectionDir(badEngineDir), /reel\.engine\.final/);

			const missingLookDir = join(root, "epsilon");
			mkdirSync(missingLookDir);
			writeFileSync(join(missingLookDir, "cards.css"), "/* empty */\n");
			writeFileSync(
				join(missingLookDir, "direction.json"),
				JSON.stringify({
					schemaVersion: 1,
					slug: "epsilon",
					name: "Epsilon",
					summary: "Missing lookFile",
					polarity: "dark",
					cards: { stylesheet: "cards.css", defaultTheme: "dark", defaultTransition: "fade" },
					reel: { ...validReel, look: "epsilon", lookFile: "epsilon.md" },
				}),
			);
			assert.throws(() => validateDirectionDir(missingLookDir), /reel\.lookFile not found/);

			const badWallpaperDir = join(root, "zeta");
			mkdirSync(badWallpaperDir);
			writeFileSync(join(badWallpaperDir, "cards.css"), "/* empty */\n");
			writeFileSync(
				join(badWallpaperDir, "direction.json"),
				JSON.stringify({
					schemaVersion: 1,
					slug: "zeta",
					name: "Zeta",
					summary: "Bad wallpaper",
					polarity: "dark",
					cards: { stylesheet: "cards.css", defaultTheme: "dark", defaultTransition: "fade" },
					reel: {
						...validReel,
						wallpaper: { description: "Basalt", color: "not-a-hex", renderer: null },
					},
				}),
			);
			assert.throws(() => validateDirectionDir(badWallpaperDir), /reel\.wallpaper\.color/);

			const badWallpaperSourceDir = join(root, "eta");
			mkdirSync(badWallpaperSourceDir);
			writeFileSync(join(badWallpaperSourceDir, "cards.css"), "/* empty */\n");
			writeFileSync(
				join(badWallpaperSourceDir, "direction.json"),
				JSON.stringify({
					schemaVersion: 1,
					slug: "eta",
					name: "Eta",
					summary: "Bad wallpaper source",
					polarity: "dark",
					cards: { stylesheet: "cards.css", defaultTheme: "dark", defaultTransition: "fade" },
					reel: {
						...validReel,
						wallpaper: { description: "Basalt", source: "unsplash", color: "#14161b", renderer: null },
					},
				}),
			);
			assert.throws(() => validateDirectionDir(badWallpaperSourceDir), /reel\.wallpaper\.source/);
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});
});
