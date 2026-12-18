import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { loadAllDirections, validateDirectionDir } from "./check-directions.mjs";

describe("pmndre/brand art directions", () => {
	it("loads and validates all canonical directions", () => {
		const list = loadAllDirections();
		const slugs = list.map((d) => d.manifest.slug);
		assert.ok(slugs.includes("swiss-flat"), "expected swiss-flat direction");
		assert.ok(slugs.includes("sculptural-basalt"), "expected sculptural-basalt direction");
		assert.ok(slugs.includes("sculptural-alabaster"), "expected sculptural-alabaster direction");
	});

	it("keeps sculptural directions pure 90-degree same-material without bevel", () => {
		const bySlug = new Map(loadAllDirections().map((d) => [d.manifest.slug, d.manifest]));
		for (const slug of ["sculptural-basalt", "sculptural-alabaster"]) {
			const da = bySlug.get(slug);
			assert.equal(da.surface.bevel, false);
			assert.equal(da.surface.sameMaterialRelief, true);
			assert.equal(da.surface.light.direction, "E->W");
			assert.equal(da.cards.guides, false);
		}
	});

	it("rejects mismatched slug or missing stylesheet", () => {
		const root = mkdtempSync(join(tmpdir(), "pmndre-da-test-"));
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
				}),
			);
			assert.throws(() => validateDirectionDir(missingCssDir), /cards\.stylesheet not found/);
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});
});
