#!/usr/bin/env node
/**
 * Pine Brand Sound Design — Zero-dependency procedural SFX synthesizer & CLI.
 *
 * Reads canonical tokens and cue presets from `tokens/pine.json` ("sound") so
 * every product UI and demo shares the exact same muted, damped, low-pitched,
 * discreet tactile identity.
 *
 * Library usage:
 *   import { synthesizeCue, renderTimeline, writeWav, listCues } from "./sound/pine-sound.mjs";
 *
 * CLI usage:
 *   node sound/pine-sound.mjs --list
 *   node sound/pine-sound.mjs --cue tap --out tap.wav
 *   node sound/pine-sound.mjs --timeline events.json --out sfx.wav [--duration 12] [--peak-dbfs -22]
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
export const BRAND_ROOT = resolve(THIS_DIR, "..");
export const TOKENS_PATH = resolve(BRAND_ROOT, "tokens/pine.json");

const BUTTERWORTH_4_Q1 = 1 / (2 * Math.cos(Math.PI / 8)); // 0.5411961
const BUTTERWORTH_4_Q2 = 1 / (2 * Math.cos((3 * Math.PI) / 8)); // 1.3065630

let cachedSpec = null;

export function loadSoundSpec() {
	if (!cachedSpec) {
		const raw = JSON.parse(readFileSync(TOKENS_PATH, "utf8"));
		if (!raw?.sound?.cues || !raw?.sound?.master || !raw?.sound?.format) {
			throw new Error(`Invalid or missing "sound" section in ${TOKENS_PATH}`);
		}
		cachedSpec = raw.sound;
	}
	return cachedSpec;
}

export function listCues() {
	return Object.keys(loadSoundSpec().cues);
}

export function hashSeed(text) {
	let h = 2166136261 >>> 0;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 16777619) >>> 0;
	}
	return h >>> 0;
}

export function createRng(seed = 0x50696e65) {
	let s = seed >>> 0;
	return () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function clamp(v, lo, hi) {
	return Math.max(lo, Math.min(hi, v));
}

function applyBiquad(samples, b0, b1, b2, a0, a1, a2) {
	const nb0 = b0 / a0;
	const nb1 = b1 / a0;
	const nb2 = b2 / a0;
	const na1 = a1 / a0;
	const na2 = a2 / a0;
	let x1 = 0;
	let x2 = 0;
	let y1 = 0;
	let y2 = 0;
	for (let i = 0; i < samples.length; i++) {
		const x0 = samples[i];
		const y0 = nb0 * x0 + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
		x2 = x1;
		x1 = x0;
		y2 = y1;
		y1 = y0;
		samples[i] = y0;
	}
}

export function biquadLowpass(samples, sampleRate, cutoffHz, q = Math.SQRT1_2) {
	const w0 = (2 * Math.PI * cutoffHz) / sampleRate;
	const cosW0 = Math.cos(w0);
	const alpha = Math.sin(w0) / (2 * q);
	applyBiquad(
		samples,
		(1 - cosW0) / 2,
		1 - cosW0,
		(1 - cosW0) / 2,
		1 + alpha,
		-2 * cosW0,
		1 - alpha,
	);
}

export function biquadHighpass(samples, sampleRate, cutoffHz, q = Math.SQRT1_2) {
	const w0 = (2 * Math.PI * cutoffHz) / sampleRate;
	const cosW0 = Math.cos(w0);
	const alpha = Math.sin(w0) / (2 * q);
	applyBiquad(
		samples,
		(1 + cosW0) / 2,
		-(1 + cosW0),
		(1 + cosW0) / 2,
		1 + alpha,
		-2 * cosW0,
		1 - alpha,
	);
}

function applyMasterFilters(left, right, sampleRate, { highpassHz, lowpassHz }) {
	for (const ch of [left, right]) {
		if (highpassHz > 0) {
			biquadHighpass(ch, sampleRate, highpassHz, Math.SQRT1_2);
		}
		if (lowpassHz > 0) {
			// True 4th-order Butterworth low-pass (-24 dB/oct, maximally flat passband)
			biquadLowpass(ch, sampleRate, lowpassHz, BUTTERWORTH_4_Q1);
			biquadLowpass(ch, sampleRate, lowpassHz, BUTTERWORTH_4_Q2);
		}
	}
}

function applyBoundaryFades(left, right, sampleRate, fadeMs = 2) {
	const fadeSamples = Math.min(Math.floor((fadeMs / 1000) * sampleRate), Math.floor(left.length / 4));
	if (fadeSamples <= 1) return;
	for (let i = 0; i < fadeSamples; i++) {
		const g = 0.5 * (1 - Math.cos((Math.PI * i) / fadeSamples));
		left[i] *= g;
		right[i] *= g;
		const tail = left.length - 1 - i;
		left[tail] *= g;
		right[tail] *= g;
	}
}

export function measurePeakLinear(left, right) {
	let peak = 0;
	for (let i = 0; i < left.length; i++) {
		const a = Math.abs(left[i]);
		if (a > peak) peak = a;
	}
	if (right && right !== left) {
		for (let i = 0; i < right.length; i++) {
			const a = Math.abs(right[i]);
			if (a > peak) peak = a;
		}
	}
	return peak;
}

export function measurePeakDbfs(left, right) {
	const peak = measurePeakLinear(left, right);
	return peak > 1e-12 ? 20 * Math.log10(peak) : -Infinity;
}

/**
 * Measure total DFT power in a frequency band [minHz, maxHz] over a mono buffer.
 * Used by tests and QA to prove high-frequency energy stays strictly damped.
 */
export function measureBandPower(samples, sampleRate, minHz, maxHz, stepHz = 25) {
	const n = samples.length;
	if (n === 0) return 0;
	let total = 0;
	let bins = 0;
	for (let freq = minHz; freq <= maxHz; freq += stepHz) {
		const omega = (2 * Math.PI * freq) / sampleRate;
		const coeff = 2 * Math.cos(omega);
		let s0 = 0;
		let s1 = 0;
		let s2 = 0;
		for (let i = 0; i < n; i++) {
			// Hann window suppresses spectral leakage from finite cue edges
			const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1 || 1)));
			s0 = samples[i] * w + coeff * s1 - s2;
			s2 = s1;
			s1 = s0;
		}
		const power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
		total += Math.max(0, power);
		bins++;
	}
	return bins > 0 ? total / (n * n) : 0;
}

function addThudLayer(left, right, sampleRate, startSample, layer, opts, rng, minAttackMs) {
	const durationSec = layer.durationMs / 1000;
	const attackSec = Math.max(minAttackMs, layer.attackMs ?? minAttackMs) / 1000;
	const n = Math.max(1, Math.round(durationSec * sampleRate));
	const attackSamples = Math.max(1, Math.round(attackSec * sampleRate));
	const pitchScale = opts.pitchScale ?? 1;
	const fStart = layer.fStartHz * pitchScale;
	const fEnd = layer.fEndHz * pitchScale;
	const decayRate = layer.decayRate ?? 9.0;
	const harm2 = layer.harmonic2 ?? 0.1;
	const bodyNoise = layer.bodyNoise ?? 0.12;
	const noiseLpHz = layer.noiseLpHz ?? 360;
	const gain = (layer.gain ?? 0.8) * (opts.gain ?? 1);

	const pan = clamp(opts.pan ?? 0, -1, 1);
	const theta = ((pan + 1) * Math.PI) / 4;
	const gainL = Math.cos(theta) * gain;
	const gainR = Math.sin(theta) * gain;

	const dt = 1 / sampleRate;
	const rc = 1 / (2 * Math.PI * noiseLpHz);
	const lpAlpha = dt / (rc + dt);

	let phase = 0;
	let noiseLp = 0;

	for (let i = 0; i < n; i++) {
		const idx = startSample + i;
		if (idx < 0 || idx >= left.length) continue;

		const u = i / n;
		const attack = i < attackSamples ? 0.5 * (1 - Math.cos((Math.PI * i) / attackSamples)) : 1;
		const decay = Math.exp(-u * decayRate);
		const tailFade = u > 0.85 ? 0.5 * (1 + Math.cos((Math.PI * (u - 0.85)) / 0.15)) : 1;
		const env = attack * decay * tailFade;

		const freq = fEnd + (fStart - fEnd) * Math.exp(-u * 6.0);
		phase += 2 * Math.PI * freq * dt;

		const tone = Math.sin(phase) + harm2 * Math.sin(phase * 2);
		const white = rng() * 2 - 1;
		noiseLp += lpAlpha * (white - noiseLp);
		const felt = noiseLp * bodyNoise * Math.exp(-u * 5.0);

		const sample = (tone + felt) * env;
		left[idx] += sample * gainL;
		right[idx] += sample * gainR;
	}
}

function addSwellLayer(left, right, sampleRate, startSample, layer, opts, minAttackMs) {
	const durationSec = Math.max(layer.durationMs / 1000, (minAttackMs * 2) / 1000);
	const n = Math.max(1, Math.round(durationSec * sampleRate));
	const pitchScale = opts.pitchScale ?? 1;
	const fStart = layer.fStartHz * pitchScale;
	const fEnd = layer.fEndHz * pitchScale;
	const harm2 = layer.harmonic2 ?? 0.1;
	const gain = (layer.gain ?? 0.75) * (opts.gain ?? 1);

	const pan = clamp(opts.pan ?? 0, -1, 1);
	const theta = ((pan + 1) * Math.PI) / 4;
	const gainL = Math.cos(theta) * gain;
	const gainR = Math.sin(theta) * gain;

	const dt = 1 / sampleRate;
	let phase = 0;

	for (let i = 0; i < n; i++) {
		const idx = startSample + i;
		if (idx < 0 || idx >= left.length) continue;

		const u = i / n;
		const env = Math.pow(0.5 * (1 - Math.cos(2 * Math.PI * u)), 1.35);
		const eased = 0.5 * (1 - Math.cos(Math.PI * u));
		const freq = fStart + (fEnd - fStart) * eased;
		phase += 2 * Math.PI * freq * dt;

		const sample = (Math.sin(phase) + harm2 * Math.sin(phase * 2)) * env;
		left[idx] += sample * gainL;
		right[idx] += sample * gainR;
	}
}

function renderCueInto(left, right, sampleRate, cueName, startSec, opts, rng, spec) {
	const cue = spec.cues[cueName];
	if (!cue) {
		throw new Error(`Unknown Pine sound cue "${cueName}". Valid cues: ${Object.keys(spec.cues).join(", ")}`);
	}
	const jitter = cue.jitter;
	let pitchScale = opts.pitchScale ?? 1;
	let gain = opts.gain ?? 1;
	if (opts.applyJitter && jitter) {
		if (jitter.pitchPct) {
			pitchScale *= 1 + (rng() * 2 - 1) * jitter.pitchPct;
		}
		if (jitter.gainPct) {
			gain *= 1 + (rng() * 2 - 1) * jitter.gainPct;
		}
	}
	const layerOpts = { ...opts, pitchScale, gain };
	for (const layer of cue.layers) {
		const startSample = Math.round((startSec + (layer.offsetMs ?? 0) / 1000) * sampleRate);
		if (layer.kind === "thud") {
			addThudLayer(left, right, sampleRate, startSample, layer, layerOpts, rng, spec.master.minAttackMs);
		} else if (layer.kind === "swell") {
			addSwellLayer(left, right, sampleRate, startSample, layer, layerOpts, spec.master.minAttackMs);
		} else {
			throw new Error(`Unsupported layer kind "${layer.kind}" in cue "${cueName}"`);
		}
	}
}

function validateMasterParams(spec, { targetPeakDbfs, lowpassHz, allowOutOfRange = false }) {
	const [minPeak, maxPeak] = spec.master.peakRangeDbfs;
	if (!allowOutOfRange && (targetPeakDbfs < minPeak || targetPeakDbfs > maxPeak)) {
		throw new Error(
			`targetPeakDbfs (${targetPeakDbfs}) outside Pine brand window [${minPeak}, ${maxPeak}] dBFS`,
		);
	}
	if (!allowOutOfRange && (lowpassHz <= 0 || lowpassHz > spec.master.lowpassMaxHz)) {
		throw new Error(
			`lowpassHz (${lowpassHz}) exceeds Pine brand ceiling (<= ${spec.master.lowpassMaxHz} Hz)`,
		);
	}
}

function finalizeMix(left, right, sampleRate, { highpassHz, lowpassHz, targetPeakDbfs }) {
	applyMasterFilters(left, right, sampleRate, { highpassHz, lowpassHz });
	applyBoundaryFades(left, right, sampleRate, 2);

	const peak = measurePeakLinear(left, right);
	if (peak > 1e-12) {
		const scale = Math.pow(10, targetPeakDbfs / 20) / peak;
		for (let i = 0; i < left.length; i++) {
			left[i] *= scale;
			right[i] *= scale;
		}
	}
	return measurePeakDbfs(left, right);
}

/**
 * Synthesize one canonical Pine sound cue as a calibrated 48 kHz stereo Float32 buffer pair.
 */
export function synthesizeCue(cueName, options = {}) {
	const spec = loadSoundSpec();
	const cue = spec.cues[cueName];
	if (!cue) {
		throw new Error(`Unknown Pine sound cue "${cueName}". Valid cues: ${Object.keys(spec.cues).join(", ")}`);
	}
	const sampleRate = options.sampleRate ?? spec.format.sampleRate;
	const targetPeakDbfs = options.peakDbfs ?? options.targetPeakDbfs ?? spec.master.targetPeakDbfs;
	const lowpassHz = options.lowpassHz ?? spec.master.lowpassHz;
	const highpassHz = options.highpassHz ?? spec.master.highpassHz;
	validateMasterParams(spec, { targetPeakDbfs, lowpassHz, allowOutOfRange: options.allowOutOfRange });

	// Include 16ms filter tail so the 4th-order Butterworth impulse rings out cleanly to silence.
	const durationSec = (cue.durationMs + 16) / 1000;
	const totalSamples = Math.max(1, Math.round(durationSec * sampleRate));
	const left = new Float32Array(totalSamples);
	const right = new Float32Array(totalSamples);
	const rng = createRng(options.seed ?? hashSeed(`pine-cue:${cueName}`));

	renderCueInto(
		left,
		right,
		sampleRate,
		cueName,
		0.002,
		{
			pan: options.pan ?? 0,
			pitchScale: options.pitchScale ?? options.pitch ?? 1,
			gain: options.gain ?? 1,
			applyJitter: false,
		},
		rng,
		spec,
	);

	const peakDbfs = finalizeMix(left, right, sampleRate, { highpassHz, lowpassHz, targetPeakDbfs });
	return { left, right, sampleRate, durationSec: totalSamples / sampleRate, peakDbfs };
}

function expandEvents(events, rng) {
	const expanded = [];
	for (const ev of events) {
		if (!ev || typeof ev.t !== "number" || !Number.isFinite(ev.t) || typeof ev.cue !== "string") {
			throw new Error(`Invalid timeline event: ${JSON.stringify(ev)}`);
		}
		if (ev.cue === "typing") {
			const count = Math.max(1, Math.round(ev.count ?? 8));
			const intervalSec = (ev.intervalMs ?? 68) / 1000;
			const jitterSec = (ev.jitterMs ?? 12) / 1000;
			let cursor = ev.t;
			for (let i = 0; i < count; i++) {
				expanded.push({
					t: cursor,
					cue: "key",
					gain: ev.gain ?? 0.72,
					pan: ev.pan ?? 0,
					pitch: ev.pitch ?? 1,
					applyJitter: true,
				});
				cursor += Math.max(0.025, intervalSec + (rng() * 2 - 1) * jitterSec);
			}
		} else if (ev.cue === "scroll") {
			const count = Math.max(1, Math.round(ev.count ?? 6));
			const intervalSec = (ev.intervalMs ?? 75) / 1000;
			const jitterSec = (ev.jitterMs ?? 6) / 1000;
			let cursor = ev.t;
			for (let i = 0; i < count; i++) {
				expanded.push({
					t: cursor,
					cue: "scroll-tick",
					gain: ev.gain ?? 0.58,
					pan: ev.pan ?? 0,
					pitch: ev.pitch ?? 1,
					applyJitter: true,
				});
				cursor += Math.max(0.025, intervalSec + (rng() * 2 - 1) * jitterSec);
			}
		} else {
			expanded.push({
				t: ev.t,
				cue: ev.cue,
				gain: ev.gain ?? 1,
				pan: ev.pan ?? 0,
				pitch: ev.pitch ?? 1,
				applyJitter: Boolean(ev.jitter),
			});
		}
	}
	return expanded;
}

/**
 * Render a synchronized timeline of Pine cues into a calibrated 48 kHz stereo mix.
 */
export function renderTimeline({
	durationSec,
	events = [],
	targetPeakDbfs,
	lowpassHz,
	highpassHz,
	sampleRate,
	seed = 0x50696e65,
	allowOutOfRange = false,
}) {
	const spec = loadSoundSpec();
	const sr = sampleRate ?? spec.format.sampleRate;
	const peakTarget = targetPeakDbfs ?? spec.master.targetPeakDbfs;
	const lpHz = lowpassHz ?? spec.master.lowpassHz;
	const hpHz = highpassHz ?? spec.master.highpassHz;
	validateMasterParams(spec, { targetPeakDbfs: peakTarget, lowpassHz: lpHz, allowOutOfRange });

	const rng = createRng(seed);
	const expanded = expandEvents(events, rng);

	let computedDuration = durationSec;
	if (!computedDuration || !Number.isFinite(computedDuration)) {
		const maxEnd = expanded.reduce((acc, ev) => {
			const cue = spec.cues[ev.cue];
			const cueDur = cue ? (cue.durationMs + 40) / 1000 : 0.3;
			return Math.max(acc, ev.t + cueDur);
		}, 0.5);
		computedDuration = maxEnd;
	}

	const totalSamples = Math.max(1, Math.round(computedDuration * sr));
	const left = new Float32Array(totalSamples);
	const right = new Float32Array(totalSamples);

	for (const ev of expanded) {
		renderCueInto(
			left,
			right,
			sr,
			ev.cue,
			ev.t,
			{
				gain: ev.gain,
				pan: ev.pan,
				pitchScale: ev.pitch,
				applyJitter: ev.applyJitter,
			},
			rng,
			spec,
		);
	}

	const peakDbfs = finalizeMix(left, right, sr, {
		highpassHz: hpHz,
		lowpassHz: lpHz,
		targetPeakDbfs: peakTarget,
	});

	return {
		left,
		right,
		sampleRate: sr,
		durationSec: totalSamples / sr,
		peakDbfs,
		eventCount: expanded.length,
	};
}

/**
 * Encode Float32 stereo channels as canonical 16-bit PCM RIFF/WAVE Buffer.
 */
export function encodeWav(left, right, sampleRate = 48000) {
	const frames = left.length;
	const channels = 2;
	const bytesPerSample = 2;
	const dataSize = frames * channels * bytesPerSample;
	const buf = Buffer.allocUnsafe(44 + dataSize);

	buf.write("RIFF", 0, "ascii");
	buf.writeUInt32LE(36 + dataSize, 4);
	buf.write("WAVE", 8, "ascii");
	buf.write("fmt ", 12, "ascii");
	buf.writeUInt32LE(16, 16); // PCM chunk size
	buf.writeUInt16LE(1, 20); // PCM format
	buf.writeUInt16LE(channels, 22);
	buf.writeUInt32LE(sampleRate, 24);
	buf.writeUInt32LE(sampleRate * channels * bytesPerSample, 28);
	buf.writeUInt16LE(channels * bytesPerSample, 32);
	buf.writeUInt16LE(16, 34);
	buf.write("data", 36, "ascii");
	buf.writeUInt32LE(dataSize, 40);

	let offset = 44;
	for (let i = 0; i < frames; i++) {
		const l = Math.round(clamp(left[i], -1, 1) * 32767);
		const r = Math.round(clamp(right[i], -1, 1) * 32767);
		buf.writeInt16LE(l, offset);
		buf.writeInt16LE(r, offset + 2);
		offset += 4;
	}
	return buf;
}

export function writeWav(outPath, left, right, sampleRate = 48000) {
	const full = resolve(outPath);
	mkdirSync(dirname(full), { recursive: true });
	const buf = encodeWav(left, right, sampleRate);
	writeFileSync(full, buf);
	return { path: full, bytes: buf.length };
}

function parseCliArgs(argv) {
	const opts = {};
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === "--list" || arg === "--help" || arg === "-h") {
			opts[arg.replace(/^-+/, "")] = true;
		} else if (arg.startsWith("--")) {
			const key = arg.slice(2);
			const next = argv[i + 1];
			if (next === undefined || next.startsWith("--")) {
				throw new Error(`Missing value for --${key}`);
			}
			opts[key] = next;
			i++;
		} else {
			throw new Error(`Unexpected positional argument: ${arg}`);
		}
	}
	return opts;
}

function printHelp() {
	console.log(`Pine Brand Sound Design CLI (pmndre/brand)

Usage:
  node sound/pine-sound.mjs --list
  node sound/pine-sound.mjs --cue <name> --out <file.wav> [--peak-dbfs -22] [--lowpass-hz 850] [--pan 0]
  node sound/pine-sound.mjs --timeline <events.json> --out <file.wav> [--duration <sec>] [--peak-dbfs -22] [--lowpass-hz 850]

Timeline JSON format:
  {
    "durationSec": 12.0,
    "targetPeakDbfs": -22,
    "events": [
      { "t": 0.8, "cue": "tap" },
      { "t": 1.6, "cue": "typing", "count": 14, "intervalMs": 65 },
      { "t": 3.4, "cue": "confirm" }
    ]
  }`);
}

function runCli() {
	const args = parseCliArgs(process.argv.slice(2));
	if (args.help || args.h || Object.keys(args).length === 0) {
		printHelp();
		return;
	}
	if (args.list) {
		const spec = loadSoundSpec();
		for (const [name, cue] of Object.entries(spec.cues)) {
			console.log(`${name.padEnd(14)} ${String(cue.durationMs).padStart(3)}ms  ${cue.role}`);
		}
		return;
	}
	if (!args.out) {
		throw new Error("--out <file.wav> is required");
	}
	const peakDbfs = args["peak-dbfs"] !== undefined ? Number(args["peak-dbfs"]) : undefined;
	const lowpassHz = args["lowpass-hz"] !== undefined ? Number(args["lowpass-hz"]) : undefined;

	if (args.cue) {
		const res = synthesizeCue(args.cue, {
			peakDbfs,
			lowpassHz,
			pan: args.pan !== undefined ? Number(args.pan) : 0,
		});
		const written = writeWav(args.out, res.left, res.right, res.sampleRate);
		console.log(
			`Wrote ${written.path} (${written.bytes} bytes, ${res.durationSec.toFixed(3)}s, peak ${res.peakDbfs.toFixed(2)} dBFS)`,
		);
		return;
	}

	if (args.timeline) {
		const raw = JSON.parse(readFileSync(resolve(args.timeline), "utf8"));
		const isArray = Array.isArray(raw);
		const res = renderTimeline({
			durationSec:
				args.duration !== undefined
					? Number(args.duration)
					: isArray
						? undefined
						: raw.durationSec,
			events: isArray ? raw : raw.events ?? [],
			targetPeakDbfs: peakDbfs ?? (isArray ? undefined : raw.targetPeakDbfs),
			lowpassHz: lowpassHz ?? (isArray ? undefined : raw.lowpassHz),
			seed: isArray ? undefined : raw.seed,
		});
		const written = writeWav(args.out, res.left, res.right, res.sampleRate);
		console.log(
			`Wrote ${written.path} (${written.bytes} bytes, ${res.durationSec.toFixed(3)}s, ${res.eventCount} cues, peak ${res.peakDbfs.toFixed(2)} dBFS)`,
		);
		return;
	}

	throw new Error("Specify either --list, --cue <name>, or --timeline <events.json>");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
	try {
		runCli();
	} catch (err) {
		console.error(`Error: ${err.message}`);
		process.exit(1);
	}
}
