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
	getAllowedLightingProfiles,
	getDefaultLightingProfile,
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
				"layered-gradient-scrim",
				"swiss-industrial-tabletop",
				"architectural-chiaroscuro",
				"north-window-editorial",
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
			allowedProfiles: ["swiss-industrial-tabletop", "layered-gradient-scrim", "north-window-editorial"],
		});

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
		assert.equal(resolved.lighting.defaultProfile, "layered-gradient-scrim");
		assert.deepEqual(getAllowedLightingProfiles("basalt"), [
			"layered-gradient-scrim",
			"darkfield-rim-hero",
			"architectural-chiaroscuro",
			"north-window-editorial",
		]);
		assert.deepEqual(getAllowedLightingProfiles(resolveLook("paper")), [
			"swiss-industrial-tabletop",
			"layered-gradient-scrim",
			"north-window-editorial",
		]);
		assert.equal(getDefaultLightingProfile("slate"), "darkfield-rim-hero");
		assert.equal(getDefaultLightingProfile("paper"), "swiss-industrial-tabletop");
		assert.deepEqual(getAllowedLightingProfiles("nonexistent"), []);
		assert.throws(() => getAllowedLightingProfiles("nonexistent", { strict: true }), /Unknown look/);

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

	it("delegates opt-in lighting profiles in studio.py to reel.lighting while preserving default grazing sun", () => {
		const pythonBin = ["/opt/homebrew/bin/python3", "/usr/bin/python3", "python3"].find((bin) => {
			try {
				execFileSync(bin, ["--version"], { stdio: "ignore" });
				return true;
			} catch {
				return false;
			}
		});
		assert.ok(pythonBin, "python3 binary required to verify studio.py lighting hook");
		const tmpRoot = mkdtempSync(join(tmpdir(), "pmndre-studio-lighting-"));
		const emptyDir = join(tmpRoot, "empty");
		const mockSkillDir = join(tmpRoot, "device-reel");
		mkdirSync(emptyDir);
		mkdirSync(mockSkillDir);
		writeFileSync(
			join(mockSkillDir, "reel.lighting.py"),
			[
				"_DEFAULT_SIDES = {",
				"    'layered-gradient-scrim': 'right',",
				"    'darkfield-rim-hero': 'right',",
				"    'swiss-industrial-tabletop': 'left',",
				"    'architectural-chiaroscuro': 'left',",
				"    'north-window-editorial': 'left',",
				"}",
				"",
				"def resolve_lighting_profile(profile_spec, *, polarity=None, side=None, exposure_bias=0.0):",
				"    slug = profile_spec['profile'] if isinstance(profile_spec, dict) else profile_spec",
				"    return {",
				"        'world_rgb': (0.012, 0.014, 0.018) if polarity == 'dark' else (0.30, 0.32, 0.36),",
				"        'side': side if side is not None else _DEFAULT_SIDES.get(slug, 'right'),",
				"    }",
				"",
				"def apply_lighting_profile(scene, profile_spec, *, polarity='dark', anchor=(0.0, 0.0, 0.0), camera=None, screen_objects=None, chassis_objects=None, set_objects=None, device_scale=1.0, world_tint=None, exposure_bias=0.0, side=None):",
				"    slug = profile_spec['profile'] if isinstance(profile_spec, dict) else profile_spec",
				"    return {",
				"        'profile': profile_spec,",
				"        'polarity': polarity,",
				"        'anchor': anchor,",
				"        'camera': camera,",
				"        'screen_objects': screen_objects,",
				"        'chassis_objects': chassis_objects,",
				"        'set_objects': set_objects,",
				"        'device_scale': device_scale,",
				"        'world_tint': list(world_tint) if world_tint is not None else None,",
				"        'exposure_bias': exposure_bias,",
				"        'side': side,",
				"        'effective_side': side if side is not None else _DEFAULT_SIDES.get(slug, 'right'),",
				"    }",
				"",
			].join("\n"),
		);
		try {
			const py = [
				"import json, os, sys, types",
				`sys.path.insert(0, ${JSON.stringify(join(DIRECTIONS_DIR, "sculptural"))})`,
				"import studio",
				// Mock minimal bpy for historical fallback check
				"class _Sock:",
				"    def __init__(self): self.default_value = None",
				"class _Node:",
				"    def __init__(self): self.inputs = {'Color': _Sock(), 'Strength': _Sock()}",
				"class _World:",
				"    def __init__(self, name):",
				"        self.name = name",
				"        self.use_nodes = False",
				"        self.node_tree = types.SimpleNamespace(nodes={'Background': _Node()})",
				"class _Light:",
				"    def __init__(self, name, type): self.name, self.type = name, type",
				"class _Obj:",
				"    def __init__(self, name, data): self.name, self.data = name, data",
				"created = {'worlds': [], 'lights': [], 'linked': []}",
				"studio.bpy = types.SimpleNamespace(",
				"    data=types.SimpleNamespace(",
				"        worlds=types.SimpleNamespace(new=lambda n: created['worlds'].append(_World(n)) or created['worlds'][-1]),",
				"        lights=types.SimpleNamespace(new=lambda n, type='SUN': created['lights'].append(_Light(n, type)) or created['lights'][-1]),",
				"        objects=types.SimpleNamespace(new=lambda n, d: _Obj(n, d)),",
				"    )",
				")",
				"scene = types.SimpleNamespace(world=None, collection=types.SimpleNamespace(objects=types.SimpleNamespace(link=lambda o: created['linked'].append(o))))",
				`basalt_look = studio.load_look_manifest("basalt", brand_dir=${JSON.stringify(BRAND_ROOT)})`,
				`alabaster_look = studio.load_look_manifest("alabaster", brand_dir=${JSON.stringify(BRAND_ROOT)})`,
				'basalt_cfg = studio.preset_from_look(basalt_look, palette_override={"bg": "#241913"})',
				"alabaster_cfg = studio.preset_from_look(alabaster_look)",
				// 1. Historical fallback (lighting_profile=None)
				"sun_obj = studio.setup_world_and_light(scene, basalt_cfg)",
				// 2. Opt-in lighting profile delegation
				`os.environ["DEVICE_REEL_DIR"] = ${JSON.stringify(mockSkillDir)}`,
				"basalt_res = studio.setup_world_and_light(scene, basalt_cfg, lighting_profile='layered-gradient-scrim', anchor='A', camera='C', screen_objects=['S'], chassis_objects=['CH'], set_objects=['SET'], device_scale=0.5, exposure_bias=0.15, side='west')",
				"basalt_east_res = studio.setup_world_and_light(scene, basalt_cfg, lighting_profile='architectural-chiaroscuro', side='east')",
				"chiaroscuro_default_res = studio.setup_world_and_light(scene, basalt_cfg, lighting_profile='architectural-chiaroscuro')",
				"alabaster_res = studio.setup_world_and_light(scene, alabaster_cfg, lighting_profile='swiss-industrial-tabletop')",
				// 3. Disallowed profile raises ValueError
				"disallowed_err = None",
				"try:",
				"    studio.setup_world_and_light(scene, basalt_cfg, lighting_profile='swiss-industrial-tabletop')",
				"except ValueError as exc:",
				"    disallowed_err = str(exc)",
				// 4. Missing reel.lighting.py raises FileNotFoundError
				`os.environ["DEVICE_REEL_DIR"] = ${JSON.stringify(emptyDir)}`,
				"missing_err = None",
				"try:",
				"    studio.setup_world_and_light(scene, basalt_cfg, lighting_profile='layered-gradient-scrim')",
				"except FileNotFoundError as exc:",
				"    missing_err = str(exc)",
				"print(json.dumps({",
				"    'world_name': scene.world.name,",
				"    'sun_name': sun_obj.name,",
				"    'basalt_world_rgb': list(basalt_cfg['world_rgb']),",
				"    'basalt_res': basalt_res,",
				"    'basalt_east_res': basalt_east_res,",
				"    'chiaroscuro_default_res': chiaroscuro_default_res,",
				"    'alabaster_res': alabaster_res,",
				"    'disallowed_err': disallowed_err,",
				"    'missing_err': missing_err,",
				"}))",
			].join("\n");
			const out = execFileSync(pythonBin, ["-c", py], { encoding: "utf8" });
			const res = JSON.parse(out);
			assert.equal(res.world_name, "SculpturalWorld");
			assert.equal(res.sun_name, "GrazingSun");
			assert.equal(res.basalt_res.profile, "layered-gradient-scrim");
			assert.equal(res.basalt_res.polarity, "dark");
			// Warm ochre MTB tint shifts red above blue while preserving dark profile ambient luma (~0.014)
			assert.ok(res.basalt_res.world_tint[0] > res.basalt_res.world_tint[2], `expected warm world_tint, got ${res.basalt_res.world_tint}`);
			const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
			assert.ok(Math.abs(luma(res.basalt_res.world_tint) - luma([0.012, 0.014, 0.018])) < 0.001, "profile world_tint luma drifted");
			assert.equal(res.basalt_res.exposure_bias, 0.15);
			assert.equal(res.basalt_res.side, "left");
			assert.equal(res.basalt_res.anchor, "A");
			assert.equal(res.basalt_res.camera, "C");
			assert.deepEqual(res.basalt_res.screen_objects, ["S"]);
			assert.deepEqual(res.basalt_res.chassis_objects, ["CH"]);
			assert.deepEqual(res.basalt_res.set_objects, ["SET"]);
			assert.equal(res.basalt_res.device_scale, 0.5);
			assert.equal(res.basalt_east_res.profile, "architectural-chiaroscuro");
			assert.equal(res.basalt_east_res.side, "right");
			assert.equal(res.chiaroscuro_default_res.profile, "architectural-chiaroscuro");
			assert.equal(res.chiaroscuro_default_res.side, null);
			assert.equal(res.chiaroscuro_default_res.effective_side, "left");
			assert.equal(res.alabaster_res.profile, "swiss-industrial-tabletop");
			assert.equal(res.alabaster_res.polarity, "light");
			assert.equal(res.alabaster_res.side, null);
			assert.equal(res.alabaster_res.effective_side, "left");
			assert.deepEqual(res.alabaster_res.anchor, [0, 0, 0]);
			assert.equal(res.alabaster_res.device_scale, 1.0);
			assert.match(res.disallowed_err, /not allowed/);
			assert.match(res.missing_err, /reel\.lighting\.py not found/);
		} finally {
			rmSync(tmpRoot, { recursive: true, force: true });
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
