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
const MINIMUM_HUM_RMS = .0005;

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

type PianoLine = { frequencyHz: number; power: number; sine?: number; cosine?: number };

function coherentTone(samples: Float32Array, rate: number, frequency: number) {
  const step = 2 * Math.PI * frequency / rate;
  const sinStep = Math.sin(step), cosStep = Math.cos(step);
  let sine = 0, cosine = 1;
  let ss = 0, cc = 0, sc = 0, ys = 0, yc = 0;
  for (let index = 0; index < samples.length; index += 1) {
    const value = samples[index];
    ss += sine * sine; cc += cosine * cosine; sc += sine * cosine;
    ys += value * sine; yc += value * cosine;
    const nextSine = sine * cosStep + cosine * sinStep;
    cosine = cosine * cosStep - sine * sinStep;
    sine = nextSine;
  }
  const determinant = ss * cc - sc * sc;
  if (determinant <= 1e-12) return { sine: 0, cosine: 0, power: 0 };
  const sinAmplitude = (ys * cc - yc * sc) / determinant;
  const cosAmplitude = (yc * ss - ys * sc) / determinant;
  return { sine: sinAmplitude, cosine: cosAmplitude, power: Math.max(0, (sinAmplitude * ys + cosAmplitude * yc) / samples.length) };
}

function solveSmallSystem(matrix: number[][], values: number[]) {
  const rows = matrix.map((row, index) => [...row, values[index]]);
  for (let column = 0; column < rows.length; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < rows.length; row += 1) if (Math.abs(rows[row][column]) > Math.abs(rows[pivot][column])) pivot = row;
    [rows[column], rows[pivot]] = [rows[pivot], rows[column]];
    if (Math.abs(rows[column][column]) < 1e-12) return null;
    const divisor = rows[column][column];
    for (let index = column; index <= rows.length; index += 1) rows[column][index] /= divisor;
    for (let row = 0; row < rows.length; row += 1) {
      if (row === column) continue;
      const factor = rows[row][column];
      for (let index = column; index <= rows.length; index += 1) rows[row][index] -= factor * rows[column][index];
    }
  }
  return rows.map((row) => row[rows.length]);
}

function subtractPianoLine(samples: Float32Array, rate: number, line: PianoLine & { sine: number; cosine: number }) {
  const magnitude = Math.hypot(line.sine, line.cosine);
  if (!(magnitude > 0)) return;
  const step = 2 * Math.PI * line.frequencyHz / rate;
  const sinStep = Math.sin(step), cosStep = Math.cos(step);
  const basis = new Float32Array(samples.length);
  const matrix = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  const values = [0, 0, 0, 0];
  let sine = 0, cosine = 1;
  for (let index = 0; index < samples.length; index += 1) {
    const carrier = (line.sine * sine + line.cosine * cosine) / magnitude;
    basis[index] = carrier;
    const t = 2 * index / (samples.length - 1) - 1;
    const powers = [1, t, t * t, t * t * t];
    for (let row = 0; row < 4; row += 1) {
      values[row] += samples[index] * carrier * powers[row];
      for (let column = 0; column < 4; column += 1) matrix[row][column] += carrier * carrier * powers[row] * powers[column];
    }
    const nextSine = sine * cosStep + cosine * sinStep;
    cosine = cosine * cosStep - sine * sinStep;
    sine = nextSine;
  }
  const envelope = solveSmallSystem(matrix, values);
  if (!envelope) return;
  for (let index = 0; index < samples.length; index += 1) {
    const t = 2 * index / (samples.length - 1) - 1;
    samples[index] -= basis[index] * (envelope[0] + t * (envelope[1] + t * (envelope[2] + t * envelope[3])));
  }
}

function subtractJointPiano(samples: Float32Array, rate: number, frequencies: readonly number[]) {
  const basis = frequencies.flatMap((frequency) => {
    const sine = new Float32Array(samples.length), cosine = new Float32Array(samples.length);
    const step = 2 * Math.PI * frequency / rate;
    const sinStep = Math.sin(step), cosStep = Math.cos(step);
    let s = 0, c = 1;
    for (let index = 0; index < samples.length; index += 1) {
      sine[index] = s; cosine[index] = c;
      const nextSine = s * cosStep + c * sinStep;
      c = c * cosStep - s * sinStep; s = nextSine;
    }
    return [sine, cosine];
  });
  const matrix = Array.from({ length: basis.length }, () => Array<number>(basis.length).fill(0));
  const values = Array<number>(basis.length).fill(0);
  for (let row = 0; row < basis.length; row += 1) {
    const left = basis[row];
    for (let index = 0; index < samples.length; index += 1) values[row] += samples[index] * left[index];
    for (let column = row; column < basis.length; column += 1) {
      const right = basis[column];
      let sum = 0;
      for (let index = 0; index < samples.length; index += 1) sum += left[index] * right[index];
      matrix[row][column] = sum; matrix[column][row] = sum;
    }
  }
  const coefficients = solveSmallSystem(matrix, values);
  if (!coefficients) return null;
  for (let index = 0; index < samples.length; index += 1) {
    let fitted = 0;
    for (let component = 0; component < basis.length; component += 1) fitted += coefficients[component] * basis[component][index];
    samples[index] -= fitted;
  }
  return frequencies.map((frequencyHz, index) => ({ frequencyHz, sine: coefficients[index * 2], cosine: coefficients[index * 2 + 1], power: (coefficients[index * 2] ** 2 + coefficients[index * 2 + 1] ** 2) / 2 }));
}

function withoutKnownPiano(samples: Float32Array, rate: number, midiNotes: readonly number[]) {
  const residual = new Float32Array(samples);
  const frequencies: number[] = [];
  const lines: PianoLine[] = [];
  // The capture low-pass is not a brick wall; upper piano partials can remain
  // audible and disrupt a quiet hum's periodicity even above its F0 range.
  const upperHz = Math.min(5_500, rate * .45);
  // Recent/held MIDI is only a prior: an absent partial is never fabricated.
  // Deduplication also avoids repeatedly removing shared octave harmonics.
  for (const midi of [...new Set(midiNotes)].slice(-8)) {
    const fundamental = 440 * 2 ** ((midi - 69) / 12);
    for (let partial = 1; partial <= 8; partial += 1) {
      const frequency = fundamental * partial;
      if (frequency < 40 || frequency > upperHz) continue;
      if (frequencies.some((other) => Math.abs(1200 * Math.log2(frequency / other)) < .01)) continue;
      frequencies.push(frequency);
    }
  }
  // Strong partials are fitted first, reducing leakage into quieter neighbors.
  const ranked = frequencies.map((frequencyHz) => ({ frequencyHz, ...coherentTone(samples, rate, frequencyHz) })).sort((left, right) => right.power - left.power);
  lines.push(...ranked);
  // Fit near-coincident partials together: their predictable beating must not
  // be mistaken for vocal vibrato. The 24-line cap bounds the matrix at 48².
  const selected = ranked.filter((line) => line.power >= MINIMUM_HUM_RMS ** 2 * .04).slice(0, 24);
  const fitted = subtractJointPiano(residual, rate, selected.map((line) => line.frequencyHz));
  if (fitted) {
    for (const fit of fitted) {
      const line = lines.find((entry) => entry.frequencyHz === fit.frequencyHz);
      if (line) { line.sine = fit.sine; line.cosine = fit.cosine; }
    }
    // A scalar amplitude envelope models piano decay but leaves independent
    // phase/frequency movement available as evidence for a nearby voice.
    for (let pass = 0; pass < 2; pass += 1) for (const line of fitted) subtractPianoLine(residual, rate, line);
  } else {
    for (const line of selected) subtractPianoLine(residual, rate, line);
  }
  return { residual, lines };
}

function independentlyModulated(samples: Float32Array, rate: number, frequency: number, piano: PianoLine, windowOffset: number) {
  const half = Math.floor(samples.length / 2);
  if (half < rate / frequency * 4) return false;
  const first = detectVocalFundamental(samples.subarray(0, half), rate, { minimumHz: Math.max(MINIMUM_HUM_HZ, frequency * .9), maximumHz: Math.min(MAXIMUM_HUM_HZ, frequency * 1.1), minimumRms: MINIMUM_HUM_RMS * .6, threshold: .3 });
  const second = detectVocalFundamental(samples.subarray(half), rate, { minimumHz: Math.max(MINIMUM_HUM_HZ, frequency * .9), maximumHz: Math.min(MAXIMUM_HUM_HZ, frequency * 1.1), minimumRms: MINIMUM_HUM_RMS * .6, threshold: .3 });
  if (!first || !second || first.clarity < .75 || second.clarity < .75) return false;
  const change = Math.abs(1200 * Math.log2(second.frequencyHz / first.frequencyHz));
  if (change < 7 || change > 100) return false;
  // A piano attack can change amplitude fast enough to perturb a period fit.
  // Independent voice evidence also needs phase movement off the piano axis.
  const magnitude = Math.hypot(piano.sine ?? 0, piano.cosine ?? 0);
  if (!(magnitude > 0)) return false;
  let phasePower = 0, totalPower = 0;
  const block = Math.floor(samples.length / 4);
  for (let start = 0; start + block <= samples.length; start += block) {
    const fit = coherentTone(samples.subarray(start, start + block), rate, piano.frequencyHz);
    const phase = 2 * Math.PI * piano.frequencyHz * (start + windowOffset) / rate;
    const sine = fit.sine * Math.cos(phase) + fit.cosine * Math.sin(phase);
    const cosine = -fit.sine * Math.sin(phase) + fit.cosine * Math.cos(phase);
    const quadrature = (-sine * (piano.cosine ?? 0) + cosine * (piano.sine ?? 0)) / magnitude;
    phasePower += quadrature ** 2;
    totalPower += sine ** 2 + cosine ** 2;
  }
  return totalPower > 0 && phasePower / totalPower > .12;
}

/**
 * Quiet hum analysis. With MIDI background, a bounded coherent-piano subtraction
 * is applied first. It cannot classify a perfectly steady voice in exact unison
 * with the instrument; that window remains ambiguous instead of claiming voice.
 */
export function analyzeAnchorHum(samples: Float32Array, sampleRate: number, backgroundMidi: readonly number[] = []): HumPitchReading | null {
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
    for (let offset = 0; offset < factor; offset += 1) sum += samples[start + index * factor + offset];
    reduced[index] = sum / factor;
  }
  const rate = sampleRate / factor;
  const pianoNotes = backgroundMidi.filter((note) => Number.isInteger(note) && note >= 0 && note <= 127);
  if (pianoNotes.length) {
    const { residual, lines } = withoutKnownPiano(reduced, rate, pianoNotes);
    const residualRms = humInputRms(residual);
    if (residualRms < MINIMUM_HUM_RMS) return null;
    // A fresh piano attack can dominate a short edge of the window. Two
    // overlapping subwindows let a sustained hum survive that transient.
    const trim = Math.floor(residual.length / 4);
    for (const [window, offset] of [[residual, 0], [residual.subarray(trim), trim], [residual.subarray(0, residual.length - trim), 0]] as const) {
      const windowRms = humInputRms(window);
      if (windowRms < MINIMUM_HUM_RMS) continue;
      const candidate = analyzeAnchorHum(window, rate);
      if (!candidate) continue;
      const fundamentalPower = coherentTone(window, rate, candidate.frequencyHz).power;
      if (fundamentalPower < windowRms ** 2 * .015) continue;
      const coincidentLine = lines.find((line) => Math.abs(1200 * Math.log2(candidate.frequencyHz / line.frequencyHz)) < 12);
      if (coincidentLine && !independentlyModulated(window, rate, candidate.frequencyHz, coincidentLine, offset)) continue;
      return { ...candidate, rms };
    }
    return null;
  }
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
