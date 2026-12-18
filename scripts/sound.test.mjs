import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
	encodeWav,
	listCues,
	loadSoundSpec,
	measureBandPower,
	measurePeakDbfs,
	renderTimeline,
	synthesizeCue,
} from "../sound/pine-sound.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("sound tokens obey Pine muted-damped invariants", () => {
	const spec = loadSoundSpec();
	assert.equal(spec.format.sampleRate, 48000);
	assert.equal(spec.format.channels, 2);
	assert.equal(spec.format.bitDepth, 16);
	assert.ok(spec.master.minAttackMs >= 4, "minimum raised-cosine attack must be >= 4 ms");
	assert.ok(spec.master.lowpassHz <= spec.master.lowpassMaxHz);
	assert.ok(spec.master.lowpassMaxHz <= 1000, "lowpass ceiling must stay <= 1000 Hz");
	const [minPeak, maxPeak] = spec.master.peakRangeDbfs;
	assert.ok(spec.master.targetPeakDbfs >= minPeak && spec.master.targetPeakDbfs <= maxPeak);

	for (const [name, cue] of Object.entries(spec.cues)) {
		assert.ok(cue.layers.length > 0, `${name} must declare at least one layer`);
		for (const layer of cue.layers) {
			if (layer.kind === "thud") {
				assert.ok(
					layer.attackMs >= spec.master.minAttackMs,
					`${name} attackMs (${layer.attackMs}) must be >= ${spec.master.minAttackMs} ms`,
				);
			}
			assert.ok(layer.fStartHz <= 600 && layer.fEndHz <= 600, `${name} fundamentals must stay <= 600 Hz`);
		}
	}
});

test("every canonical cue is deterministic, calibrated, and strictly damped above 1.2 kHz", () => {
	const spec = loadSoundSpec();
	const [minPeak, maxPeak] = spec.master.peakRangeDbfs;

	for (const name of listCues()) {
		const a = synthesizeCue(name);
		const b = synthesizeCue(name);
		assert.deepEqual(encodeWav(a.left, a.right, a.sampleRate), encodeWav(b.left, b.right, b.sampleRate));

		const peak = measurePeakDbfs(a.left, a.right);
		assert.ok(
			peak >= minPeak - 0.1 && peak <= maxPeak + 0.1,
			`${name} peak ${peak.toFixed(2)} dBFS outside [${minPeak}, ${maxPeak}]`,
		);

		const bodyPower = measureBandPower(a.left, a.sampleRate, 100, 600, 20);
		const brightPower = measureBandPower(a.left, a.sampleRate, 1200, 8000, 100);
		assert.ok(bodyPower > 0, `${name} must have audible fundamental energy`);
		const ratioDb = brightPower > 0 ? 10 * Math.log10(brightPower / bodyPower) : -120;
		assert.ok(ratioDb <= -25, `${name} bright energy ${ratioDb.toFixed(1)} dB must be <= -25 dB`);

		// Verify committed WAV file header & byte parity
		const wavPath = resolve(ROOT, "sound/wav", `${name}.wav`);
		const wav = readFileSync(wavPath);
		assert.equal(wav.subarray(0, 4).toString("ascii"), "RIFF");
		assert.equal(wav.subarray(8, 12).toString("ascii"), "WAVE");
		assert.equal(wav.readUInt16LE(22), 2); // stereo
		assert.equal(wav.readUInt32LE(24), 48000); // 48 kHz
		assert.equal(wav.readUInt16LE(34), 16); // 16-bit
		assert.ok(wav.equals(encodeWav(a.left, a.right, a.sampleRate)), `${name}.wav drifted from pine.json`);
	}
});

test("renderTimeline supports mixed cues, typing/scroll bursts, panning, and peak guardrails", () => {
	const mix = renderTimeline({
		durationSec: 4.0,
		events: [
			{ t: 0.2, cue: "tap", pan: -0.2 },
			{ t: 0.6, cue: "typing", count: 10, intervalMs: 65, pan: 0.1 },
			{ t: 1.8, cue: "toggle-on" },
			{ t: 2.3, cue: "scroll", count: 6, intervalMs: 70 },
			{ t: 3.1, cue: "morph-in" },
			{ t: 3.5, cue: "confirm" },
		],
	});

	assert.equal(mix.sampleRate, 48000);
	assert.equal(mix.left.length, 48000 * 4);
	assert.equal(mix.eventCount, 1 + 10 + 1 + 6 + 1 + 1);
	assert.ok(mix.peakDbfs >= -22.2 && mix.peakDbfs <= -21.8, `expected ~-22 dBFS, got ${mix.peakDbfs}`);

	assert.throws(
		() => renderTimeline({ durationSec: 1, events: [{ t: 0.1, cue: "tap" }], targetPeakDbfs: -6 }),
		/outside Pine brand window/,
	);
	assert.throws(
		() => renderTimeline({ durationSec: 1, events: [{ t: 0.1, cue: "tap" }], lowpassHz: 4000 }),
		/exceeds Pine brand ceiling/,
	);
});

test("CLI generates valid cue and timeline WAV files", () => {
	const dir = mkdtempSync(join(tmpdir(), "pine-sound-test-"));
	try {
		const cueOut = join(dir, "tap.wav");
		execFileSync(process.execPath, [resolve(ROOT, "sound/pine-sound.mjs"), "--cue", "tap", "--out", cueOut]);
		const cueWav = readFileSync(cueOut);
		assert.equal(cueWav.subarray(0, 4).toString("ascii"), "RIFF");

		const timelineJson = join(dir, "events.json");
		const timelineOut = join(dir, "mix.wav");
		writeFileSync(
			timelineJson,
			JSON.stringify({
				durationSec: 2.0,
				events: [
					{ t: 0.2, cue: "press" },
					{ t: 0.7, cue: "release" },
					{ t: 1.2, cue: "confirm" },
				],
			}),
		);
		execFileSync(process.execPath, [
			resolve(ROOT, "sound/pine-sound.mjs"),
			"--timeline",
			timelineJson,
			"--out",
			timelineOut,
		]);
		const mixWav = readFileSync(timelineOut);
		assert.equal(mixWav.subarray(0, 4).toString("ascii"), "RIFF");
		assert.equal(mixWav.length, 44 + 48000 * 2 * 2 * 2);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
