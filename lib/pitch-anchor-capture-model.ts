import { detectVocalFundamental } from "./vocal-pitch-model.ts";

export type HumPitchReading = {
  frequencyHz: number;
  midi: number;
  nearestMidi: number;
  cents: number;
  clarity: number;
  rms: number;
};

const MINIMUM_HUM_HZ = 45;
const MAXIMUM_HUM_HZ = 1_400;
const MINIMUM_HUM_RMS = .00018;

/** About 170–250 ms, long enough for a low hum without an unbounded YIN cost. */
export function humAnalysisFftSize(sampleRate: number) {
  const rate = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 48_000;
  return Math.max(2_048, Math.min(32_768, 2 ** Math.ceil(Math.log2(rate * .17))));
}

export function humInputRms(samples: Float32Array) {
  if (!samples.length) return 0;
  let mean = 0;
  for (const sample of samples) mean += Number.isFinite(sample) ? sample : 0;
  mean /= samples.length;
  let squares = 0;
  for (const sample of samples) {
    const centered = (Number.isFinite(sample) ? sample : 0) - mean;
    squares += centered * centered;
  }
  return Math.sqrt(squares / samples.length);
}

function normalizedPeriodError(samples: Float32Array, lag: number) {
  const length = samples.length - Math.ceil(lag) - 1;
  if (length < 64) return 1;
  let difference = 0;
  let power = 0;
  for (let index = 0; index < length; index += 1) {
    const shifted = index + lag;
    const lower = Math.floor(shifted);
    const fraction = shifted - lower;
    const delayed = samples[lower] * (1 - fraction) + samples[lower + 1] * fraction;
    difference += (samples[index] - delayed) ** 2;
    power += samples[index] ** 2 + delayed ** 2;
  }
  return power > 0 ? difference / power : 1;
}

/**
 * Immediate monophonic microphone pitch. Quiet periodic input is usable without
 * a MIDI prior or a steady-hold gate; this does not classify the sound's source.
 */
export function analyzeAnchorHum(samples: Float32Array, sampleRate: number): HumPitchReading | null {
  if (!(samples instanceof Float32Array) || samples.length < 256 || !(sampleRate > 0) || !Number.isFinite(sampleRate)) return null;
  const rms = humInputRms(samples);
  if (rms < MINIMUM_HUM_RMS) return null;
  // The browser capture graph low-passes first. Averaging then reduces the YIN
  // workload at 44.1–192 kHz without throwing away the low-hum analysis window.
  const factor = Math.max(1, Math.round(sampleRate / 12_000));
  const reduced = new Float32Array(Math.min(4_096, Math.floor(samples.length / factor)));
  const start = Math.max(0, samples.length - reduced.length * factor);
  for (let index = 0; index < reduced.length; index += 1) {
    let sum = 0;
    for (let offset = 0; offset < factor; offset += 1) {
      const value = samples[start + index * factor + offset];
      sum += Number.isFinite(value) ? value : 0;
    }
    reduced[index] = sum / factor;
  }
  const rate = sampleRate / factor;
  const pitch = detectVocalFundamental(reduced, rate, {
    minimumHz: MINIMUM_HUM_HZ,
    maximumHz: MAXIMUM_HUM_HZ,
    minimumRms: MINIMUM_HUM_RMS * .8,
    threshold: .24,
  });
  if (!pitch || pitch.clarity < .6) return null;
  let frequencyHz = pitch.frequencyHz;
  let clarity = pitch.clarity;
  const firstError = normalizedPeriodError(reduced, pitch.periodSamples);
  // A strong second/third partial can form an early approximate YIN dip.
  // Prefer a lower fundamental only when its full period fits substantially
  // better. A pure sine has equally good multiples and is not shifted down.
  if (firstError > .012) {
    let bestError = firstError;
    let divisor = 1;
    for (const candidate of [2, 3]) {
      if (pitch.frequencyHz / candidate < MINIMUM_HUM_HZ) continue;
      const error = normalizedPeriodError(reduced, pitch.periodSamples * candidate);
      if (error < firstError * .32 && firstError - error > .012 && error < bestError) {
        bestError = error;
        divisor = candidate;
      }
    }
    if (divisor !== 1) {
      frequencyHz /= divisor;
      clarity = Math.max(clarity, Math.min(1, 1 - bestError));
    }
  }
  const midi = 69 + 12 * Math.log2(frequencyHz / 440);
  const nearestMidi = Math.round(midi);
  return { frequencyHz, midi, nearestMidi, cents: (midi - nearestMidi) * 100, clarity, rms };
}

/** A brief steady window is independent of the immediate, continuous staff. */
export function stableHumFrequency(frequencies: readonly number[]) {
  const recent = frequencies.filter((value) => Number.isFinite(value) && value > 0).slice(-5);
  if (recent.length < 3) return null;
  const sorted = [...recent].sort((left, right) => left - right);
  const median = sorted[Math.floor(sorted.length / 2)];
  const inliers = sorted.filter((value) => Math.abs(1200 * Math.log2(value / median)) <= 70);
  if (inliers.length < 3) return null;
  if (1200 * Math.log2(inliers.at(-1)! / inliers[0]) > 110) return null;
  return inliers[Math.floor(inliers.length / 2)];
}
