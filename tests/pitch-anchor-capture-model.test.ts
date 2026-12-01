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

function pianoAndHum(notes: readonly number[], options: {
  sampleRate?: number;
  delay?: number;
  partials?: readonly number[];
  pianoAmplitude?: number;
  phaseSpread?: boolean;
  attack?: boolean;
  humHz?: number;
  humAmplitude?: number;
  vibratoCents?: number;
  detuneCents?: number;
} = {}) {
  const rate = options.sampleRate ?? 48_000;
  const samples = new Float32Array(humAnalysisFftSize(rate));
  const partials = options.partials ?? Array.from({ length: 8 }, (_, index) => 1 / (index + 1) ** 1.4);
  const amplitude = options.pianoAmplitude ?? .07;
  let voicePhase = 0;
  for (let index = 0; index < samples.length; index += 1) {
    const local = index / rate;
    const t = (options.delay ?? 0) + local;
    const envelope = options.attack ? (1 - Math.exp(-150 * t)) * Math.exp(-3 * t) : 1;
    notes.forEach((midi, noteIndex) => {
      const fundamental = 440 * 2 ** ((midi - 69) / 12);
      partials.forEach((partial, partialIndex) => {
        const phase = options.phaseSpread ? noteIndex * .43 + (partialIndex + 1) * .12 : 0;
        samples[index] += amplitude * partial * envelope * Math.sin(2 * Math.PI * fundamental * (partialIndex + 1) * t + phase);
      });
    });
    if (options.humHz) {
      const cents = (options.detuneCents ?? 0) + (options.vibratoCents ?? 0) * Math.sin(2 * Math.PI * 5 * local);
      voicePhase += 2 * Math.PI * options.humHz * 2 ** (cents / 1200) / rate;
      samples[index] += (options.humAmplitude ?? .004) * (Math.sin(voicePhase) + .35 * Math.sin(voicePhase * 2) + .15 * Math.sin(voicePhase * 3));
    }
  }
  return samples;
}

test("MIDI-informed analysis rejects piano chords and their near-coincident beating partials", () => {
  const notes = [60, 64, 67];
  for (const delay of [0, .11, .19, .23, 7.1]) {
    for (const phaseSpread of [false, true]) {
      const samples = pianoAndHum(notes, { delay, phaseSpread, partials: [.043, .018, .009], pianoAmplitude: 1 });
      assert.equal(analyzeAnchorHum(samples, 48_000, notes), null, `piano-only chord at phase ${delay}, mixed phases ${phaseSpread}`);
    }
  }
});

test("known piano attacks and decays remain unknown instead of becoming humming notes", () => {
  for (const notes of [[48], [60], [69], [60, 64, 67], [48, 55, 60], [48, 52, 55, 59, 62]]) {
    for (const delay of [0, .02, .09, .23]) {
      const samples = pianoAndHum(notes, { delay, attack: true, phaseSpread: true });
      assert.equal(analyzeAnchorHum(samples, 48_000, notes), null, `${notes} at ${delay}`);
    }
  }
});

test("a quiet different-pitch hum is recovered over a much louder known piano chord", () => {
  const notes = [60, 64, 67];
  for (const rate of [44_100, 48_000, 96_000]) {
    for (const hz of [82.4069, 130.8128, 196, 220, 440]) {
      const samples = pianoAndHum(notes, { sampleRate: rate, delay: .1, phaseSpread: true, humHz: hz, humAmplitude: .004 });
      const detected = analyzeAnchorHum(samples, rate, notes);
      assert(detected, `${hz} Hz hum over piano at ${rate} Hz`);
      assert(Math.abs(1200 * Math.log2(detected.frequencyHz / hz)) < 25, `${hz} Hz hum, found ${detected.frequencyHz}`);
    }
  }
});

test("the hum can survive a decaying piano attack after the initial transient", () => {
  const notes = [60, 64, 67];
  const samples = pianoAndHum(notes, { delay: .09, attack: true, phaseSpread: true, humHz: 220, humAmplitude: .006 });
  const detected = analyzeAnchorHum(samples, 48_000, notes);
  assert(detected);
  assert(Math.abs(1200 * Math.log2(detected.frequencyHz / 220)) < 25);
});

test("independent detuning or vibrato can preserve a voice near a known piano pitch", () => {
  const frequency = 440 * 2 ** ((60 - 69) / 12);
  for (const options of [{ vibratoCents: 35 }, { detuneCents: 30 }]) {
    const samples = pianoAndHum([60], { humHz: frequency, humAmplitude: .008, phaseSpread: true, ...options });
    const detected = analyzeAnchorHum(samples, 48_000, [60]);
    assert(detected, JSON.stringify(options));
    assert.equal(detected.nearestMidi, 60);
    const target = frequency * 2 ** ((options.detuneCents ?? 0) / 1200);
    assert(Math.abs(1200 * Math.log2(detected.frequencyHz / target)) < 50);
  }
});

test("a perfectly steady exact-unison mixture is ambiguous rather than claimed as voice", () => {
  const frequency = 440 * 2 ** ((60 - 69) / 12);
  const samples = pianoAndHum([60], { humHz: frequency, humAmplitude: .008, phaseSpread: true });
  assert.equal(analyzeAnchorHum(samples, 48_000, [60]), null);
});

test("silence and invalid MIDI priors do not change the ordinary hum path", () => {
  assert.equal(analyzeAnchorHum(new Float32Array(8192), 48_000, [60, 64, 67]), null);
  const samples = signal(196);
  assert.deepEqual(analyzeAnchorHum(samples, 48_000, []), analyzeAnchorHum(samples, 48_000));
  assert.deepEqual(analyzeAnchorHum(samples, 48_000, [NaN, -1, 300, 60.3]), analyzeAnchorHum(samples, 48_000));
});
