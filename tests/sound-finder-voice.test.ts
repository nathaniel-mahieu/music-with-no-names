import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_SOUND_FINDER_SOUND, parseSoundFinderSound, SOUND_FINDER_SOUNDS, soundFinderPartials } from "../lib/sound-finder-voice.ts";

test("Sound Finder defaults to the piano and keeps sine available", () => {
  assert.equal(DEFAULT_SOUND_FINDER_SOUND, "mellow-piano");
  assert.equal(SOUND_FINDER_SOUNDS[0].id, DEFAULT_SOUND_FINDER_SOUND);
  assert.ok(SOUND_FINDER_SOUNDS.some((sound) => sound.id === "sine"));
  assert.equal(parseSoundFinderSound("sine"), "sine");
  assert.equal(parseSoundFinderSound("bright-piano"), "bright-piano");
  for (const stored of [null, undefined, "", "triangle", "SINE"]) assert.equal(parseSoundFinderSound(stored), "mellow-piano");
});

test("sine is one steady partial, as before", () => {
  assert.deepEqual(soundFinderPartials("sine", 440), [{ frequency: 440, peak: 1, decaySeconds: Number.POSITIVE_INFINITY }]);
});

test("piano partials decay like a struck string", () => {
  const middleC = soundFinderPartials("mellow-piano", 261.63);
  assert.equal(middleC.length, 12);
  assert.ok(Math.abs(Math.hypot(...middleC.map((partial) => partial.peak)) - 1) < 1e-9, "each sound is as loud as one sine wave");
  for (let index = 1; index < middleC.length; index++) {
    assert.ok(middleC[index].decaySeconds < middleC[index - 1].decaySeconds, "upper partials die away first");
    assert.ok(middleC[index].peak < middleC[index - 1].peak, "upper partials are quieter");
  }
  const high = soundFinderPartials("mellow-piano", 1046.5);
  assert.ok(high[0].decaySeconds < middleC[0].decaySeconds, "high notes ring shorter than low ones");
  // Slight string stretch: partials sit a little above exact multiples.
  assert.ok(middleC[11].frequency > 12 * 261.63);
});

test("partials above the audible limit of the context are dropped", () => {
  const partials = soundFinderPartials("bright-piano", 4186, 44_100);
  assert.ok(partials.length < 16);
  assert.ok(partials.every((partial) => partial.frequency < 22_050));
  assert.deepEqual(soundFinderPartials("mellow-piano", 0), []);
});
