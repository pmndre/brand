#!/usr/bin/env node
/**
 * Generate and validate canonical Pine brand one-shot WAV sound cues
 * from the single source of truth `tokens/pine.json` ("sound").
 *
 * Outputs:
 *   - sound/wav/<cue>.wav  (48 kHz 16-bit PCM stereo, -22 dBFS peak, 4th-order LPF <= 850 Hz)
 *
 * Usage:
 *   node scripts/build-sound.mjs          # regenerate all WAVs and validate acoustics
 *   node scripts/build-sound.mjs --check  # verify WAVs match tokens/pine.json byte-for-byte
 */

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
	encodeWav,
	listCues,
	loadSoundSpec,
	measureBandPower,
	synthesizeCue,
} from "../sound/pine-sound.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const WAV_DIR = resolve(ROOT, "sound/wav");
const CHECK_ONLY = process.argv.includes("--check");

const spec = loadSoundSpec();
const cues = listCues();
const [minPeak, maxPeak] = spec.master.peakRangeDbfs;

if (cues.length === 0) {
	throw new Error("No cues defined in tokens/pine.json under sound.cues");
}

mkdirSync(WAV_DIR, { recursive: true });

let drifted = false;
const expectedFiles = new Set();

for (const name of cues) {
	const relPath = `sound/wav/${name}.wav`;
	const fullPath = resolve(ROOT, relPath);
	expectedFiles.add(`${name}.wav`);

	const rendered = synthesizeCue(name);
	if (rendered.peakDbfs < minPeak - 0.1 || rendered.peakDbfs > maxPeak + 0.1) {
		throw new Error(
			`${name}: peak ${rendered.peakDbfs.toFixed(2)} dBFS outside brand window [${minPeak}, ${maxPeak}]`,
		);
	}

	// Verify spectral rolloff: high-frequency band (1.2-8 kHz) must sit at least 25 dB below fundamentals (100-600 Hz).
	const bodyPower = measureBandPower(rendered.left, rendered.sampleRate, 100, 600, 20);
	const brightPower = measureBandPower(rendered.left, rendered.sampleRate, 1200, 8000, 100);
	const rolloffDb = brightPower > 0 ? 10 * Math.log10(brightPower / Math.max(bodyPower, 1e-18)) : -120;
	if (rolloffDb > -25) {
		throw new Error(
			`${name}: high-frequency energy too bright (${rolloffDb.toFixed(1)} dB vs fundamentals; must be <= -25 dB)`,
		);
	}

	const expectedBuf = encodeWav(rendered.left, rendered.right, rendered.sampleRate);

	if (CHECK_ONLY) {
		let actualBuf;
		try {
			actualBuf = readFileSync(fullPath);
		} catch {
			console.error(`MISSING: ${relPath}`);
			drifted = true;
			continue;
		}
		if (!actualBuf.equals(expectedBuf)) {
			console.error(`OUT OF SYNC: ${relPath} (run: node scripts/build-sound.mjs)`);
			drifted = true;
		}
	} else {
		writeFileSync(fullPath, expectedBuf);
	}
}

// Detect orphan WAVs not backed by tokens/pine.json
for (const entry of readdirSync(WAV_DIR)) {
	if (entry.endsWith(".wav") && !expectedFiles.has(entry)) {
		console.error(`ORPHAN WAV: sound/wav/${entry} (not in tokens/pine.json)`);
		drifted = true;
	}
}

if (CHECK_ONLY && drifted) {
	process.exit(1);
}

console.log(
	`${CHECK_ONLY ? "OK" : "Generated"} ${cues.length} Pine brand sound cues in sound/wav/ (48 kHz stereo, ${spec.master.targetPeakDbfs} dBFS peak, LPF ${spec.master.lowpassHz} Hz)`,
);
