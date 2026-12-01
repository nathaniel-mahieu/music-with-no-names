import assert from "node:assert/strict";
import test from "node:test";
import { analyzeAnchorHum, humAnalysisFftSize, humInputMeterLevel, humInputRms, stableHumFrequency } from "../lib/pitch-anchor-capture-model.ts";

function signal(frequency: number, sampleRate = 48_000, amplitude = .015, partials = [1], vibratoCents = 0) {
  const samples = new Float32Array(humAnalysisFftSize(sampleRate));
  let phase = 0;
  for (let index = 0; index < samples.length; index += 1) {
    const hz = frequency * 2 ** (vibratoCents * Math.sin(2 * Math.PI * 5 * index / sampleRate) / 1200);
    phase += 2 * Math.PI * hz / sampleRate;
    samples[index] = amplitude * partials.reduce((sum, partial, harmonic) => sum + partial * Math.sin((harmonic + 1) * phase), 0);
  }
  return samples;
}

test("hum analysis tracks quiet low and high notes from common webcam sample rates", () => {
  for (const rate of [44_100, 48_000, 96_000]) {
    for (const hz of [55, 82.4069, 130.8128, 220, 440, 880]) {
      const detected = analyzeAnchorHum(signal(hz, rate, .0009), rate);
      assert(detected, `${hz} Hz at ${rate} Hz sample rate is detected`);
      assert(Math.abs(1200 * Math.log2(detected.frequencyHz / hz)) < 20, `detected ${detected.frequencyHz} for ${hz} Hz`);
    }
  }
});

test("a weak fundamental with strong harmonics retains its fundamental octave", () => {
  for (const hz of [98, 130.8128, 220]) {
    const detected = analyzeAnchorHum(signal(hz, 48_000, .012, [.16, 1, .2]), 48_000);
    assert(detected);
    assert(Math.abs(1200 * Math.log2(detected.frequencyHz / hz)) < 25, `detected ${detected.frequencyHz} for ${hz} Hz`);
  }
});

test("normal vibrato produces a pitch instead of requiring a rigid one-second hold", () => {
  const detected = analyzeAnchorHum(signal(196, 48_000, .008, [1, .4, .2], 35), 48_000);
  assert(detected);
  assert(Math.abs(1200 * Math.log2(detected.frequencyHz / 196)) < 50);
  assert(stableHumFrequency([195, 198, 194, 197, 196]));
  assert.equal(stableHumFrequency([180, 220, 270]), null);
});

test("silence, DC offset, and nonperiodic noise do not invent a humming note", () => {
  assert.equal(analyzeAnchorHum(new Float32Array(8192), 48_000), null);
  assert.equal(analyzeAnchorHum(new Float32Array(8192).fill(.1), 48_000), null);
  let seed = 27;
  const noise = Float32Array.from({ length: 8192 }, () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 2 ** 32 - .5) * .05;
  });
  assert.equal(analyzeAnchorHum(noise, 48_000), null);
});

test("the microphone meter shows quiet usable input and analysis buffers stay bounded", () => {
  assert.equal(humInputMeterLevel(0), 0);
  assert(humInputMeterLevel(.0009) > .15);
  assert(humInputMeterLevel(.1) > humInputMeterLevel(.001));
  assert.equal(humInputMeterLevel(2), 1);
  assert.equal(humInputRms(new Float32Array(4096).fill(.2)), 0);
  for (const rate of [8_000, 44_100, 48_000, 96_000, 192_000]) {
    const size = humAnalysisFftSize(rate);
    assert(size >= 2048 && size <= 32768);
    assert.equal(Math.log2(size) % 1, 0);
  }
});
