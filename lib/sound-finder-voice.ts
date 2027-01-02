import { pianoSoundPartialProfile, type PianoSoundModelId } from "./piano-sound-model.ts";

/** Sound Finder's own listening voice: the lab's piano models, plus plain sine. */
export const SOUND_FINDER_SOUNDS = Object.freeze([
  { id: "mellow-piano", label: "Piano" },
  { id: "bright-piano", label: "Bright piano" },
  { id: "harmonic", label: "Steady harmonics" },
  { id: "sine", label: "Sine" },
] as const satisfies readonly { id: PianoSoundModelId; label: string }[]);

export type SoundFinderSoundId = (typeof SOUND_FINDER_SOUNDS)[number]["id"];
/**
 * Mellow piano is the default: its 12 partials roll off like a real piano
 * and, with the decay below, it sounds closest to one. It is also what the
 * phone's touch keys already play.
 */
export const DEFAULT_SOUND_FINDER_SOUND: SoundFinderSoundId = "mellow-piano";
export const SOUND_FINDER_SOUND_STORAGE_KEY = "music-with-no-names:sound-finder-sound:v1";

export function parseSoundFinderSound(value: string | null | undefined): SoundFinderSoundId {
  return SOUND_FINDER_SOUNDS.find((sound) => sound.id === value)?.id ?? DEFAULT_SOUND_FINDER_SOUND;
}

export type SoundFinderPartial = {
  /** Frequency in Hz. */
  frequency: number;
  /** Gain of this partial. The squares sum to 1, so every sound is as loud as one sine wave. */
  peak: number;
  /** Exponential decay time constant in seconds. Infinity holds the level (sine). */
  decaySeconds: number;
};

/**
 * The partials one note sounds with. Piano models decay like a struck string:
 * low notes ring longer than high ones, and upper partials die away first, so
 * the tone darkens as it fades. Sine keeps one steady partial, like before.
 */
export function soundFinderPartials(sound: SoundFinderSoundId, frequency: number, sampleRate = 48_000): SoundFinderPartial[] {
  if (!(frequency > 0)) return [];
  if (sound === "sine") return [{ frequency, peak: 1, decaySeconds: Number.POSITIVE_INFINITY }];
  const partials = pianoSoundPartialProfile(sound)
    .map((partial) => ({ index: partial.partialIndex, frequency: frequency * partial.frequencyMultiple, amplitude: partial.amplitude }))
    .filter((partial) => partial.frequency < sampleRate / 2);
  // Loudness match, as in the lab's trainer tone: normalise by the root sum of squares.
  const total = Math.hypot(...partials.map((partial) => partial.amplitude));
  if (!total) return [];
  // About 2.4 s at middle C, shorter up high, longer down low.
  const noteDecay = Math.min(4, Math.max(.45, 2.4 * Math.sqrt(261.63 / frequency)));
  // A held organ-like stack should not sound plucked.
  const sustained = sound === "harmonic";
  return partials.map((partial) => ({
    frequency: partial.frequency,
    peak: partial.amplitude / total,
    decaySeconds: sustained ? Number.POSITIVE_INFINITY : noteDecay / (1 + .45 * (partial.index - 1)),
  }));
}

/**
 * Schedule one note. `gain` is the note's loudness; the note ends with a short
 * release at `start + duration`.
 */
export function scheduleSoundFinderNote(context: BaseAudioContext, destination: AudioNode, sound: SoundFinderSoundId, frequency: number, start: number, duration: number, gain: number) {
  const partials = soundFinderPartials(sound, frequency, context.sampleRate);
  if (!partials.length) return start;
  const release = sound === "sine" ? .08 : .12;
  const end = start + Math.max(.06, duration);
  const stop = end + release + .02;
  const level = gain;
  const attack = sound === "sine" ? .014 : .006;
  for (const partial of partials) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(partial.frequency, start);
    const peak = Math.max(.0002, level * partial.peak);
    envelope.gain.setValueAtTime(.0001, start);
    envelope.gain.exponentialRampToValueAtTime(peak, start + attack);
    if (Number.isFinite(partial.decaySeconds)) envelope.gain.setTargetAtTime(.0001, start + attack, partial.decaySeconds);
    else envelope.gain.setValueAtTime(peak, Math.max(start + attack, end - .08));
    // Release: hold whatever level the decay reached, then fade out.
    envelope.gain.setTargetAtTime(.0001, end, release / 4);
    oscillator.connect(envelope).connect(destination);
    oscillator.start(start);
    oscillator.stop(stop);
  }
  return stop;
}

/**
 * The main Piano Lab's original voice: one triangle wave with a flat hold.
 * Kept unchanged because the Sound setting is for the kiosk and phone only.
 * `tail` is how long before the end the fade starts.
 */
export function scheduleLegacyTriangleNote(context: BaseAudioContext, destination: AudioNode, frequency: number, start: number, duration: number, gain: number, tail: number) {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = "triangle";
  oscillator.frequency.setValueAtTime(frequency, start);
  envelope.gain.setValueAtTime(.0001, start);
  envelope.gain.exponentialRampToValueAtTime(gain, start + .014);
  envelope.gain.setValueAtTime(gain, start + Math.max(.04, duration - tail));
  envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
  oscillator.connect(envelope).connect(destination);
  oscillator.start(start);
  oscillator.stop(start + duration + .04);
  return start + duration + .04;
}
