"""Shared Blender Cycles studio module for the Poimandre `sculptural` direction.

Calibrated verbatim to the approved Poimandre sculptural references
(`basalt` / "Basalte Pur" and `alabaster` / "Albâtre Pur"):
  - Pure 90-degree zero-bevel mathematical extrusion
  - Identical monolithic mineral shader on slab and relief
  - Low grazing E-NE -> W-SW sunlight (`elev ~8.0-8.2 deg`, `azim 106 deg`, `angle 15-16.5 deg`)
  - Cycles Metal GPU + `AgX - Medium High Contrast` + OIDN GPU (`RGB_ALBEDO_NORMAL`)

Pure generic primitives (no product-specific card layouts):
  1. Imported by product 3D scenes (`device-reel`) and product card renderers.
  2. Directly runnable via Blender CLI to render a clean logo-free architectural wallpaper:
       blender -b --python studio.py -- --wallpaper out.png --look basalt --width 2560 --height 1600 --samples 32
"""

import importlib.util
import inspect
import json
import math
import os
import re
import sys

try:
    import bpy
    import bmesh
except ImportError:  # pragma: no cover - allows pure-Python preset tests outside Blender
    bpy = None
    bmesh = None


_HEX_RE = re.compile(r"^#?([0-9a-fA-F]{6})$")


def _srgb_channel_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def srgb_hex_to_linear(value):
    """Convert a `#rrggbb` sRGB hex color (or 3-number linear RGB tuple) to linear `(r, g, b)`."""
    if isinstance(value, (list, tuple)) and len(value) == 3:
        return tuple(max(0.0, min(1.0, float(v))) for v in value)
    if not isinstance(value, str):
        return None
    m = _HEX_RE.match(value.strip())
    if not m:
        return None
    h = m.group(1)
    return (
        _srgb_channel_to_linear(int(h[0:2], 16) / 255.0),
        _srgb_channel_to_linear(int(h[2:4], 16) / 255.0),
        _srgb_channel_to_linear(int(h[4:6], 16) / 255.0),
    )


def _linear_luma(rgb):
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]


def _tint_preserving_luma(base_rgb, target_rgb):
    """Apply `target_rgb`'s linear chromaticity while preserving `base_rgb`'s AgX-calibrated luminance."""
    base_y = _linear_luma(base_rgb)
    target_y = _linear_luma(target_rgb)
    if target_y <= 1e-6 or base_y <= 1e-6:
        return base_rgb
    scale = base_y / target_y
    tinted = tuple(c * scale for c in target_rgb)
    peak = max(tinted)
    if peak > 1.0:
        tinted = tuple(c / peak for c in tinted)
    return tuple(round(max(0.0, min(1.0, c)), 6) for c in tinted)


def apply_palette_override(cfg, palette_override=None):
    """Tint a Cycles preset with a consumer-derived palette (`{ bg, ink, dim, accent }`).

    Preserves the look's mineral texture (grain, roughness, bump) and calibrated AgX luminance
    so `material-theme-builder` release palettes can tint `basalt`/`alabaster` without crushing
    blacks or clipping highlights.
    """
    if not isinstance(palette_override, dict) or not palette_override:
        return cfg
    out = dict(cfg)
    bg_lin = srgb_hex_to_linear(palette_override.get("bg"))
    if bg_lin is not None:
        out["rgb"] = _tint_preserving_luma(out["rgb"], bg_lin)
        out["world_rgb"] = _tint_preserving_luma(out["world_rgb"], bg_lin)
    ink_lin = srgb_hex_to_linear(palette_override.get("ink") or palette_override.get("text"))
    if ink_lin is not None:
        out["ink_rgb"] = _tint_preserving_luma(out["ink_rgb"], ink_lin)
    dim_lin = srgb_hex_to_linear(palette_override.get("dim"))
    if dim_lin is not None:
        out["dim_rgb"] = _tint_preserving_luma(out["dim_rgb"], dim_lin)
    accent_lin = srgb_hex_to_linear(palette_override.get("accent") or palette_override.get("brand"))
    if accent_lin is not None:
        out["accent_rgb"] = tuple(round(c, 6) for c in accent_lin)
    return out


PRESETS = {
    "dark": {
        "name": "BasaltMono",
        "polarity": "dark",
        "rgb": (0.032, 0.035, 0.044),
        "grain_var": 0.028,
        "roughness": 0.82,
        "specular": 0.20,
        "bump_strength": 0.026,
        "noise_scale": 180.0,
        "ink_rgb": (0.58, 0.61, 0.68),
        "dim_rgb": (0.28, 0.31, 0.37),
        "world_rgb": (0.11, 0.12, 0.15),
        "world_strength": 0.34,
        "sun_energy": 6.2,
        "sun_rgb": (0.95, 0.97, 1.0),
        "elevation_deg": 8.2,
        "azimuth_deg": 106.0,
        "spread_deg": 15.0,
        "exposure": 0.48,
    },
    "light": {
        "name": "AlabasterMono",
        "polarity": "light",
        "rgb": (0.87, 0.87, 0.855),
        "grain_var": 0.015,
        "roughness": 0.90,
        "specular": 0.09,
        "bump_strength": 0.018,
        "noise_scale": 180.0,
        "ink_rgb": (0.04, 0.045, 0.055),
        "dim_rgb": (0.26, 0.28, 0.32),
        "world_rgb": (0.90, 0.905, 0.92),
        "world_strength": 0.52,
        "sun_energy": 4.6,
        "sun_rgb": (1.0, 0.993, 0.982),
        "elevation_deg": 8.0,
        "azimuth_deg": 106.0,
        "spread_deg": 16.5,
        "exposure": 0.72,
    },
}


def load_direction_manifest(direction_dir):
    manifest_path = os.path.join(direction_dir, "direction.json")
    if os.path.isfile(manifest_path):
        with open(manifest_path, "r", encoding="utf-8") as fh:
            return json.load(fh)
    return {}


def load_look_manifest(look_spec=None, *, direction_dir=None, brand_dir=None):
    """Load a canonical `looks/<slug>/look.json` from a file path, slug, or env var."""
    spec = (
        look_spec
        or os.environ.get("BRAND_LOOK_JSON")
        or os.environ.get("BRAND_LOOK")
        or os.environ.get("PINE_DA_LOOK_JSON")
        or os.environ.get("PINE_DA_LOOK")
    )
    if not spec:
        return {}
    if os.path.isfile(spec):
        with open(spec, "r", encoding="utf-8") as fh:
            return json.load(fh)
    if os.path.isdir(spec):
        candidate = os.path.join(spec, "look.json")
        if os.path.isfile(candidate):
            with open(candidate, "r", encoding="utf-8") as fh:
                return json.load(fh)
    search_roots = []
    if brand_dir:
        search_roots.append(os.path.join(brand_dir, "looks"))
    if direction_dir:
        search_roots.append(os.path.normpath(os.path.join(direction_dir, "..", "..", "looks")))
    search_roots.append(os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "looks")))
    for root in search_roots:
        candidate = os.path.join(root, str(spec), "look.json")
        if os.path.isfile(candidate):
            with open(candidate, "r", encoding="utf-8") as fh:
                return json.load(fh)
    return {}


def preset_from_look(look_manifest=None, *, polarity_override=None, palette_override=None):
    """Build a Cycles studio preset from a canonical `look.json` manifest (N:M registry)."""
    look = look_manifest or {}
    pol = polarity_override or look.get("polarity") or "dark"
    if pol not in PRESETS:
        pol = "dark"
    cfg = dict(PRESETS[pol])
    cfg["polarity"] = pol
    if look.get("slug"):
        cfg["look_slug"] = str(look["slug"])
    if look.get("name"):
        cfg["name"] = f"{look['name']}Mono"
    lighting = look.get("lighting")
    if isinstance(lighting, dict):
        cfg["lighting"] = {
            "defaultProfile": lighting.get("defaultProfile"),
            "allowedProfiles": list(lighting.get("allowedProfiles") or []),
        }
    mat = look.get("material") or {}
    if isinstance(mat.get("rgb"), list) and len(mat["rgb"]) == 3:
        cfg["rgb"] = tuple(float(v) for v in mat["rgb"])
    if isinstance(mat.get("grainVar"), (int, float)):
        cfg["grain_var"] = float(mat["grainVar"])
    if isinstance(mat.get("roughness"), (int, float)):
        cfg["roughness"] = float(mat["roughness"])
    if isinstance(mat.get("specular"), (int, float)):
        cfg["specular"] = float(mat["specular"])
    if isinstance(mat.get("bumpStrength"), (int, float)):
        cfg["bump_strength"] = float(mat["bumpStrength"])
    if isinstance(mat.get("noiseScale"), (int, float)):
        cfg["noise_scale"] = float(mat["noiseScale"])
    if isinstance(mat.get("inkRgb"), list) and len(mat["inkRgb"]) == 3:
        cfg["ink_rgb"] = tuple(float(v) for v in mat["inkRgb"])
    if isinstance(mat.get("dimRgb"), list) and len(mat["dimRgb"]) == 3:
        cfg["dim_rgb"] = tuple(float(v) for v in mat["dimRgb"])
    light = look.get("light") or {}
    if isinstance(light.get("elevationDeg"), (int, float)):
        cfg["elevation_deg"] = float(light["elevationDeg"])
    if isinstance(light.get("azimuthDeg"), (int, float)):
        cfg["azimuth_deg"] = float(light["azimuthDeg"])
    if isinstance(light.get("angularSpreadDeg"), (int, float)):
        cfg["spread_deg"] = float(light["angularSpreadDeg"])
    if isinstance(light.get("sunEnergy"), (int, float)):
        cfg["sun_energy"] = float(light["sunEnergy"])
    if isinstance(light.get("sunColor"), list) and len(light["sunColor"]) == 3:
        cfg["sun_rgb"] = tuple(float(v) for v in light["sunColor"])
    if isinstance(light.get("worldRgb"), list) and len(light["worldRgb"]) == 3:
        cfg["world_rgb"] = tuple(float(v) for v in light["worldRgb"])
    if isinstance(light.get("worldStrength"), (int, float)):
        cfg["world_strength"] = float(light["worldStrength"])
    if isinstance(light.get("exposure"), (int, float)):
        cfg["exposure"] = float(light["exposure"])
    return apply_palette_override(cfg, palette_override)


def preset_from_manifest(manifest=None, polarity_override=None, *, look_manifest=None, palette_override=None):
    """Resolve a Cycles preset from a look manifest (preferred) or legacy direction manifest."""
    if look_manifest:
        return preset_from_look(
            look_manifest,
            polarity_override=polarity_override,
            palette_override=palette_override,
        )
    manifest = manifest or {}
    pol = polarity_override or manifest.get("polarity") or "dark"
    if pol not in PRESETS:
        pol = "dark"
    cfg = dict(PRESETS[pol])
    light = (manifest.get("surface") or {}).get("light") or {}
    if isinstance(light.get("elevationDeg"), (int, float)):
        cfg["elevation_deg"] = float(light["elevationDeg"])
    if isinstance(light.get("azimuthDeg"), (int, float)):
        cfg["azimuth_deg"] = float(light["azimuthDeg"])
    if isinstance(light.get("angularSpreadDeg"), (int, float)):
        cfg["spread_deg"] = float(light["angularSpreadDeg"])
    return apply_palette_override(cfg, palette_override)


def configure_cycles(scene, *, samples=32, width=1920, height=1080, engine="CYCLES", exposure=0.0):
    scene.render.engine = engine
    scene.render.resolution_x = int(width)
    scene.render.resolution_y = int(height)
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.image_settings.compression = 85

    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = float(exposure)

    if engine == "CYCLES":
        scene.cycles.samples = int(samples)
        scene.cycles.use_adaptive_sampling = True
        scene.cycles.adaptive_threshold = 0.02
        scene.cycles.use_denoising = True
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
        try:
            scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
        except Exception:
            pass
        scene.cycles.max_bounces = 8
        scene.cycles.diffuse_bounces = 6
        scene.cycles.glossy_bounces = 2
        scene.cycles.transparent_max_bounces = 2
        scene.render.use_persistent_data = True
        try:
            prefs = bpy.context.preferences.addons["cycles"].preferences
            prefs.compute_device_type = "METAL"
            prefs.get_devices()
            gpu_found = False
            for dev in prefs.devices:
                if dev.type == "METAL":
                    dev.use = True
                    gpu_found = True
                else:
                    dev.use = False
            scene.cycles.device = "GPU" if gpu_found else "CPU"
            if gpu_found and hasattr(scene.cycles, "denoising_use_gpu"):
                scene.cycles.denoising_use_gpu = True
        except Exception:
            scene.cycles.device = "CPU"


def make_mineral_material(cfg, *, name=None, base_override=None, roughness_override=None):
    """Unified monolithic honed volcanic basalt or mineral alabaster plaster shader."""
    mat_name = name or cfg["name"]
    mat = bpy.data.materials.new(mat_name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = cfg["noise_scale"]
    noise.inputs["Detail"].default_value = 10.0
    noise.inputs["Roughness"].default_value = 0.65
    nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])

    if base_override is not None:
        bsdf.inputs["Base Color"].default_value = (*base_override, 1.0)
    else:
        rgb = cfg["rgb"]
        gvar = cfg["grain_var"]
        lo = tuple(max(0.0, c * (1.0 - gvar)) for c in rgb)
        hi = tuple(min(1.0, c * (1.0 + gvar)) for c in rgb)
        mix_col = nt.nodes.new("ShaderNodeMix")
        mix_col.data_type = "RGBA"
        mix_col.inputs["A"].default_value = (*lo, 1.0)
        mix_col.inputs["B"].default_value = (*hi, 1.0)
        nt.links.new(noise.outputs["Fac"], mix_col.inputs["Factor"])
        nt.links.new(mix_col.outputs["Result"], bsdf.inputs["Base Color"])

    roughness = roughness_override if roughness_override is not None else cfg["roughness"]
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = 0.25
    mr.inputs["From Max"].default_value = 0.75
    mr.inputs["To Min"].default_value = max(0.10, roughness - 0.04)
    mr.inputs["To Max"].default_value = min(0.98, roughness + 0.04)
    nt.links.new(noise.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])

    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = cfg["specular"]

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = cfg["bump_strength"]
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


_SIDE_ALIASES = {
    "east": "right",
    "west": "left",
    "right": "right",
    "left": "left",
}


def _normalize_lighting_side(side):
    if side is None:
        return None
    key = str(side).strip().lower()
    return _SIDE_ALIASES.get(key, side)


def _infer_polarity(cfg):
    if isinstance(cfg, dict):
        pol = cfg.get("polarity")
        if pol in ("dark", "light"):
            return pol
        slug = str(cfg.get("look_slug") or "").strip().lower()
        if slug in ("alabaster", "paper"):
            return "light"
        if slug in ("basalt", "slate"):
            return "dark"
        rgb = cfg.get("rgb")
        if isinstance(rgb, (list, tuple)) and len(rgb) == 3:
            return "light" if _linear_luma(rgb) >= 0.3 else "dark"
    return "dark"


def _resolve_reel_lighting_path(device_reel_dir=None):
    env_dir = device_reel_dir or os.environ.get("DEVICE_REEL_DIR")
    if env_dir:
        expanded = os.path.expanduser(str(env_dir).strip())
        candidate = expanded if os.path.isfile(expanded) else os.path.join(expanded, "reel.lighting.py")
        if os.path.isfile(candidate):
            return candidate
        raise FileNotFoundError(
            f"reel.lighting.py not found at {candidate} (from DEVICE_REEL_DIR={env_dir!r})."
        )
    default_path = os.path.expanduser(
        os.path.join("~", ".agents", "skills", "device-reel", "reel.lighting.py")
    )
    if os.path.isfile(default_path):
        return default_path
    raise FileNotFoundError(
        f"reel.lighting.py not found at {default_path}. "
        "Install the device-reel skill or set DEVICE_REEL_DIR."
    )


def _load_reel_lighting_module(device_reel_dir=None):
    module_path = _resolve_reel_lighting_path(device_reel_dir=device_reel_dir)
    spec = importlib.util.spec_from_file_location("reel_lighting", module_path)
    if spec is None or spec.loader is None:
        raise ImportError(f"Could not load lighting module from {module_path}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    if not hasattr(mod, "apply_lighting_profile"):
        raise AttributeError(
            f"Lighting module {module_path} does not define apply_lighting_profile"
        )
    return mod


def setup_world_and_light(
    scene,
    cfg,
    *,
    lighting_profile=None,
    anchor=None,
    camera=None,
    screen_objects=None,
    chassis_objects=None,
    set_objects=None,
    device_scale=None,
    exposure_bias=0.0,
    side=None,
):
    """Configure studio world and lighting for the `sculptural` direction.

    When `lighting_profile` is `None` (or `"none"`/empty), preserves the historical
    `SculpturalWorld` + `GrazingSun` setup (used by `render_wallpaper` and title cards).
    When `lighting_profile` is provided, delegates rig construction to `device-reel`'s
    `reel.lighting.apply_lighting_profile(...)` without duplicating rig geometry here,
    leaving `side=None` when omitted so each profile's `defaultSide` is respected.
    """
    normalized_spec = None
    profile_slug = None
    if isinstance(lighting_profile, dict):
        raw_slug = str(lighting_profile.get("profile") or "").strip()
        if raw_slug and raw_slug.lower() != "none":
            profile_slug = raw_slug
            normalized_spec = lighting_profile
    elif lighting_profile is not None:
        raw_slug = str(lighting_profile).strip()
        if raw_slug and raw_slug.lower() != "none":
            profile_slug = raw_slug
            normalized_spec = raw_slug

    if profile_slug is None:
        world = bpy.data.worlds.new("SculpturalWorld")
        scene.world = world
        world.use_nodes = True
        bg = world.node_tree.nodes.get("Background")
        if bg:
            bg.inputs["Color"].default_value = (*cfg["world_rgb"], 1.0)
            bg.inputs["Strength"].default_value = cfg["world_strength"]

        # Low grazing E-NE -> W-SW sun matching approved render_final_basalt.py / render_r9.py
        sun_data = bpy.data.lights.new("GrazingSun", type="SUN")
        sun_data.energy = cfg["sun_energy"]
        sun_data.color = cfg["sun_rgb"]
        sun_data.angle = math.radians(cfg["spread_deg"])
        sun_obj = bpy.data.objects.new("GrazingSun", sun_data)
        sun_obj.location = (0.0, 0.0, 10.0)
        sun_obj.rotation_euler = (
            math.radians(90.0 - cfg["elevation_deg"]),
            0.0,
            math.radians(cfg["azimuth_deg"]),
        )
        scene.collection.objects.link(sun_obj)
        return sun_obj

    lighting_meta = cfg.get("lighting") if isinstance(cfg, dict) else None
    if isinstance(lighting_meta, dict) and lighting_meta.get("allowedProfiles"):
        allowed = [str(p) for p in lighting_meta["allowedProfiles"]]
        if profile_slug not in allowed:
            look_label = cfg.get("look_slug") or cfg.get("name") or "current look"
            raise ValueError(
                f"Lighting profile {profile_slug!r} is not allowed for {look_label}. "
                f"Allowed profiles: {', '.join(allowed)}."
            )

    reel_lighting = _load_reel_lighting_module()
    apply_fn = reel_lighting.apply_lighting_profile

    polarity = _infer_polarity(cfg)
    resolved_side = _normalize_lighting_side(side)
    raw_world_rgb = cfg.get("world_rgb") if isinstance(cfg, dict) else None
    world_tint = tuple(float(c) for c in raw_world_rgb) if isinstance(raw_world_rgb, (list, tuple)) and len(raw_world_rgb) == 3 else None
    if world_tint is not None and hasattr(reel_lighting, "resolve_lighting_profile"):
        try:
            base_resolved = reel_lighting.resolve_lighting_profile(
                normalized_spec,
                polarity=polarity,
                side=resolved_side,
                exposure_bias=exposure_bias,
            )
            if isinstance(base_resolved, dict) and isinstance(base_resolved.get("world_rgb"), (list, tuple)) and len(base_resolved["world_rgb"]) == 3:
                world_tint = _tint_preserving_luma(tuple(float(c) for c in base_resolved["world_rgb"]), world_tint)
        except Exception:
            pass

    call_kwargs = {
        "polarity": polarity,
        "anchor": (0.0, 0.0, 0.0) if anchor is None else anchor,
        "camera": camera,
        "screen_objects": screen_objects,
        "chassis_objects": chassis_objects,
        "set_objects": set_objects,
        "device_scale": 1.0 if device_scale is None else device_scale,
        "world_tint": world_tint,
        "world_rgb": world_tint,
        "exposure": cfg.get("exposure") if isinstance(cfg, dict) else None,
        "exposure_bias": exposure_bias,
        "side": resolved_side,
    }

    sig = inspect.signature(apply_fn)
    accepts_var_kw = any(
        p.kind == inspect.Parameter.VAR_KEYWORD for p in sig.parameters.values()
    )
    if not accepts_var_kw:
        call_kwargs = {k: v for k, v in call_kwargs.items() if k in sig.parameters}

    return apply_fn(scene, normalized_spec, **call_kwargs)


def add_slab(scene, material, *, width=20.0, height=20.0, z=0.0, thickness=0.2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= width
        v.co.y *= height
        v.co.z = (v.co.z - 0.5) * thickness + z
    mesh = bpy.data.meshes.new("MonolithSlab")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("MonolithSlab", mesh)
    obj.data.materials.append(material)
    scene.collection.objects.link(obj)
    return obj


def extrude_polygon_2d(scene, name, points_xy, *, z0=0.0, height=0.08, material=None):
    """Create a pure 90-degree sharp extrusion (zero bevel) from 2D CCW polygon points."""
    bm = bmesh.new()
    bottom_verts = [bm.verts.new((x, y, z0)) for (x, y) in points_xy]
    top_verts = [bm.verts.new((x, y, z0 + height)) for (x, y) in points_xy]
    bm.faces.new(list(reversed(bottom_verts)))
    bm.faces.new(top_verts)
    n = len(points_xy)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([bottom_verts[i], bottom_verts[j], top_verts[j], top_verts[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    if material is not None:
        obj.data.materials.append(material)
    scene.collection.objects.link(obj)
    return obj


def _add_rect_block(scene, name, x, y, w, h, *, z0=0.0, height=0.08, material=None):
    pts = [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]
    return extrude_polygon_2d(scene, name, pts, z0=z0, height=height, material=material)


def render_wallpaper(out_path, *, cfg, width=2560, height=1600, samples=32, engine="CYCLES"):
    """Render a quiet logo-free monolithic mineral desktop wallpaper with perimeter ledges."""
    clear_scene()
    scene = bpy.context.scene
    configure_cycles(scene, samples=samples, width=width, height=height, engine=engine, exposure=cfg["exposure"])
    setup_world_and_light(scene, cfg)

    aspect = float(width) / float(height)
    frame_h = 2.0 if aspect >= 1.0 else 2.0 / aspect
    frame_w = 2.0 * aspect if aspect >= 1.0 else 2.0
    S = min(frame_w, frame_h)

    cam_data = bpy.data.cameras.new("OrthoCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = max(frame_w, frame_h)
    cam_data.clip_start = 0.1
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new("OrthoCam", cam_data)
    cam_obj.location = (0.0, 0.0, 10.0)
    cam_obj.rotation_euler = (0.0, 0.0, 0.0)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    mat_slab = make_mineral_material(cfg, name="MineralSlab")
    add_slab(scene, mat_slab, width=frame_w * 2.4, height=frame_h * 2.4, z=0.0, thickness=0.3)

    _add_rect_block(scene, "WallTerraceEast", frame_w * 0.28, -frame_h * 0.60, frame_w * 0.45, frame_h * 1.20, z0=0.0, height=S * 0.022, material=mat_slab)
    _add_rect_block(scene, "WallTerraceSouthWest", -frame_w * 0.60, -frame_h * 0.60, frame_w * 0.66, frame_h * 0.34, z0=0.0, height=S * 0.014, material=mat_slab)
    _add_rect_block(scene, "WallPlinthNorth", -frame_w * 0.14, frame_h * 0.32, frame_w * 0.30, frame_h * 0.30, z0=0.0, height=S * 0.016, material=mat_slab)

    scene.render.filepath = os.path.abspath(out_path)
    bpy.ops.render.render(write_still=True)


def _cli_main(argv):
    args = argv[argv.index("--") + 1 :] if "--" in argv else []
    opts = {
        "wallpaper": None,
        "jobs": None,
        "look": None,
        "polarity": None,
        "brand_dir": None,
        "bg": None,
        "ink": None,
        "dim": None,
        "accent": None,
        "palette_json": None,
        "width": 2560,
        "height": 1600,
        "samples": 32,
        "engine": "CYCLES",
    }
    i = 0
    while i < len(args):
        k = args[i]
        v = args[i + 1] if i + 1 < len(args) else None
        if k == "--wallpaper":
            opts["wallpaper"] = v
            i += 2
        elif k == "--jobs":
            opts["jobs"] = v
            i += 2
        elif k == "--look":
            opts["look"] = v
            i += 2
        elif k == "--polarity":
            opts["polarity"] = v
            i += 2
        elif k == "--brand-dir":
            opts["brand_dir"] = v
            i += 2
        elif k == "--bg":
            opts["bg"] = v
            i += 2
        elif k == "--ink":
            opts["ink"] = v
            i += 2
        elif k == "--dim":
            opts["dim"] = v
            i += 2
        elif k == "--accent":
            opts["accent"] = v
            i += 2
        elif k == "--palette-json":
            opts["palette_json"] = v
            i += 2
        elif k == "--width":
            opts["width"] = int(v)
            i += 2
        elif k == "--height":
            opts["height"] = int(v)
            i += 2
        elif k == "--samples":
            opts["samples"] = int(v)
            i += 2
        elif k == "--engine":
            opts["engine"] = v.upper()
            i += 2
        else:
            i += 1

    cli_palette = {}
    if opts["palette_json"]:
        raw = opts["palette_json"]
        if os.path.isfile(raw):
            with open(raw, "r", encoding="utf-8") as fh:
                cli_palette = json.load(fh)
        else:
            cli_palette = json.loads(raw)
    for key in ("bg", "ink", "dim", "accent"):
        if opts[key]:
            cli_palette[key] = opts[key]

    this_dir = os.path.dirname(os.path.abspath(__file__))
    manifest = load_direction_manifest(this_dir)
    if opts["jobs"]:
        with open(opts["jobs"], "r", encoding="utf-8") as fh:
            payload = json.load(fh)
        width = int(payload.get("width") or opts["width"])
        height = int(payload.get("height") or opts["height"])
        samples = int(payload.get("samples") or opts["samples"])
        polarity = opts["polarity"] or payload.get("polarity")
        look_spec = opts["look"] or payload.get("lookJson") or payload.get("look") or ("alabaster" if polarity == "light" else manifest.get("defaultLook"))
        look_manifest = load_look_manifest(look_spec, direction_dir=this_dir, brand_dir=opts["brand_dir"] or payload.get("brandDir"))
        palette_override = dict(payload.get("palette") or {})
        palette_override.update(cli_palette)
        cfg = preset_from_manifest(
            manifest,
            polarity_override=polarity,
            look_manifest=look_manifest or None,
            palette_override=palette_override or None,
        )
        for job in payload.get("jobs", []):
            render_wallpaper(job["outPath"], cfg=cfg, width=width, height=height, samples=samples, engine=opts["engine"])
        return

    if not opts["wallpaper"]:
        raise SystemExit("studio.py: pass --wallpaper <out.png> or --jobs <jobs.json>")
    look_spec = opts["look"] or ("alabaster" if opts["polarity"] == "light" else manifest.get("defaultLook"))
    look_manifest = load_look_manifest(look_spec, direction_dir=this_dir, brand_dir=opts["brand_dir"])
    cfg = preset_from_manifest(
        manifest,
        polarity_override=opts["polarity"],
        look_manifest=look_manifest or None,
        palette_override=cli_palette or None,
    )
    render_wallpaper(opts["wallpaper"], cfg=cfg, width=opts["width"], height=opts["height"], samples=opts["samples"], engine=opts["engine"])


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


if __name__ == "__main__":
    _cli_main(sys.argv)
