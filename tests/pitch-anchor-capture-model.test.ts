import assert from "node:assert/strict";
import test from "node:test";
import { analyzeAnchorHum, humAnalysisFftSize, humInputRms, stableHumFrequency } from "../lib/pitch-anchor-capture-model.ts";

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

test("RMS centers input and analysis buffers stay bounded", () => {
  assert.equal(humInputRms(new Float32Array(4096).fill(.2)), 0);
  assert(Math.abs(humInputRms(signal(220)) - .015 / Math.SQRT2) < .0001);
  for (const rate of [8_000, 44_100, 48_000, 96_000, 192_000]) {
    const size = humAnalysisFftSize(rate);
    assert(size >= 2048 && size <= 32768);
    assert.equal(Math.log2(size) % 1, 0);
  }
});

function withNoise(samples: Float32Array, amplitude: number, seedInput = 27) {
  let seed = seedInput;
  return Float32Array.from(samples, (sample) => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return sample + (seed / 2 ** 32 - .5) * amplitude;
  });
}

test("very quiet periodic hum below the old RMS floor is detected on its first window", () => {
  for (const rate of [8_000, 44_100, 48_000, 96_000]) {
    for (const hz of [55, 82.4069, 130.8128, 220, 440, 880]) {
      const samples = signal(hz, rate, .0003, [1, .35, .15]);
      const rms = humInputRms(samples);
      assert(rms > .00018 && rms < .0005, `fixture RMS ${rms}`);
      const detected = analyzeAnchorHum(samples, rate);
      assert(detected, `${hz} Hz quiet hum at ${rate} Hz sample rate`);
      assert(Math.abs(1200 * Math.log2(detected.frequencyHz / hz)) < 25);
    }
  }
});

test("quiet harmonic hum remains detectable with modest microphone noise", () => {
  for (const rate of [8_000, 44_100, 48_000, 96_000]) {
    for (const hz of [82.4069, 130.8128, 220, 440]) {
      const samples = withNoise(signal(hz, rate, .00033, [1, .35, .15], 18), .0004);
      assert(humInputRms(samples) < .0005);
      const detected = analyzeAnchorHum(samples, rate);
      assert(detected, `${hz} Hz noisy quiet hum at ${rate} Hz sample rate`);
      assert(Math.abs(1200 * Math.log2(detected.frequencyHz / hz)) < 40);
    }
  }
});

test("lowering the RMS floor does not turn quiet nonperiodic noise into pitch", () => {
  for (const rate of [8_000, 44_100, 48_000, 96_000]) {
    for (const amplitude of [.0005, .002, .05]) {
      for (const seed of [27, 117, 805]) {
        const samples = withNoise(new Float32Array(humAnalysisFftSize(rate)), amplitude, seed);
        assert.equal(analyzeAnchorHum(samples, rate), null, `noise at ${rate} Hz, amplitude ${amplitude}, seed ${seed}`);
      }
    }
  }
  assert.equal(analyzeAnchorHum(signal(220, 48_000, .0001), 48_000), null);
});
