import assert from "node:assert/strict";
import test from "node:test";
import { ORBIT_STUDY_MUSICXML, normalizeImportedMusicXmlScore, parseMusicXml } from "../lib/musicxml-import.ts";
import { buildEarSearchChunks, earSearchLandingsForChunk, earSearchProbeFeedback, type EarSearchLanding } from "../lib/piano-ear-search-model.ts";
import { chordHint, directionHint, intervalHint, octaveHint, scaleHint } from "../lib/sound-finder-hints.ts";

const landing = (id: string, notes: number[]): EarSearchLanding => ({ id, notes, measureIndex: 0, measureNumber: "1" });
const feedback = (played: number[], target: number[], previous: number[] | null = null) => earSearchProbeFeedback(
  { id: 1, notes: played, onsetMs: 0 }, landing("t", target), previous ? landing("p", previous) : null,
  { pitchClasses: [0, 2, 4, 5, 7, 9, 11] } as never, false);

test("Sound Finder hints say plainly what to try next", () => {
  assert.equal(directionHint(feedback([62], [60])).title, "Step down");
  assert.equal(directionHint(feedback([60], [65])).title, "Go up a few keys");
  assert.equal(directionHint(feedback([48], [72])).title, "Go much higher");
  assert.equal(octaveHint(feedback([48], [62])).title, "Go up an octave");
  assert.equal(octaveHint(feedback([40], [72])).title, "Go up two octaves or more");
  assert.equal(octaveHint(feedback([72], [60])).title, "Go down an octave");
  assert.equal(octaveHint(feedback([61], [60])).title, "Right octave");
  // Moving from 60 to 64 when the score moves 60 to 67.
  assert.equal(intervalHint(feedback([64], [67], [60]), 1).title, "Wider");
  assert.equal(intervalHint(feedback([69], [67], [60]), 1).title, "Narrower");
  assert.equal(intervalHint(feedback([57], [67], [60]), 1).title, "Go the other way");
  assert.equal(intervalHint(feedback([62], [60]), 0).title, "Not yet");
  assert.equal(chordHint(feedback([60, 76], [60, 64, 67])).title, "Add a note");
  assert.equal(chordHint(feedback([60, 64, 67, 72], [60, 64, 67])).title, "Use fewer notes");
  assert.equal(chordHint(feedback([60, 67, 76], [60, 64, 67])).title, "Right family, move notes");
  assert.equal(chordHint(feedback([60, 62, 64], [60, 64, 67])).title, "Spread wider");
  assert.equal(scaleHint(feedback([61], [60])).title, "Outside the key");
  assert.equal(scaleHint(feedback([62], [60])).title, "In the key");
});

test("every card's first-screen instruction is Play a note to start, and nothing more", () => {
  for (const hint of [octaveHint(null), directionHint(null), intervalHint(null, 0), chordHint(null), scaleHint(null)]) {
    assert.deepEqual({ ...hint }, { title: "Play a note to start", body: "" });
  }
});

test("Sound Finder hints never mention the optional reference or the clock", () => {
  const all = [
    octaveHint(null), directionHint(null), intervalHint(null, 0), intervalHint(null, 2), chordHint(null), scaleHint(null),
    octaveHint(feedback([48], [62])), directionHint(feedback([62], [60])), chordHint(feedback([60, 64], [60, 64, 67])),
  ];
  for (const hint of all) assert.doesNotMatch(`${hint.title} ${hint.body}`, /reference|optional|clock|probe/i);
});

test("whole-song chips share landing IDs with every window", () => {
  const score = normalizeImportedMusicXmlScore(parseMusicXml(ORBIT_STUDY_MUSICXML, "orbit-study.musicxml"));
  const song = new Set(buildEarSearchChunks(score, { span: "half-bar" }).flatMap((chunk) => earSearchLandingsForChunk(score, chunk, { voice: "full" }).map(({ id }) => id)));
  for (const span of ["one-bar", "two-bars"] as const) {
    for (const chunk of buildEarSearchChunks(score, { span })) {
      for (const { id } of earSearchLandingsForChunk(score, chunk, { voice: "full" })) assert.ok(song.has(id), `${span} window landing ${id} is on the song map`);
    }
  }
  assert.equal(song.size, 15);
});

test("song finds survive a window round trip and a target-notes round trip", async () => {
  const { recordSongFinds, songFindsKey } = await import("../lib/sound-finder-song.ts");
  const full = songFindsKey("both", "full");
  const top = songFindsKey("both", "upper");
  let finds = recordSongFinds({}, full, ["a"]);
  // A fresh pass in the same window reports nothing new; earlier credit stays.
  assert.equal(recordSongFinds(finds, full, []), finds);
  assert.deepEqual([...finds[full]], ["a"]);
  finds = recordSongFinds(finds, top, ["a", "b"]);
  assert.deepEqual([...finds[full]], ["a"]);
  assert.deepEqual([...finds[top]].sort(), ["a", "b"]);
  assert.equal(recordSongFinds(finds, full, ["a"]), finds);
});

test("Progress only: start prompt before the first try, hidden after a find or a miss, through Stop, full playback and Reset", async () => {
  const { advanceEarSearchTracker, createEarSearchTracker } = await import("../lib/piano-ear-search-model.ts");
  const { rearmEarSearchTracker } = await import("../lib/piano-ear-search-session.ts");
  const { visibleHintCard, PLAY_TO_START, PROGRESS_ONLY_HIDDEN } = await import("../lib/sound-finder-hints.ts");
  const target = [landing("a", [72]), landing("b", [74]), landing("c", [76])];
  // The card the kiosk renders from a tracker, as PianoEarSearchHud does.
  const card = (tracker: ReturnType<typeof createEarSearchTracker>) =>
    visibleHintCard(octaveHint(tracker.latest ?? null), true, tracker.probeCount);
  const play = (tracker: ReturnType<typeof createEarSearchTracker>, id: number, note: number) =>
    advanceEarSearchTracker(target, tracker, [{ id, note, onsetMs: id * 1_000 }], { chordWindowMs: 40, nowMs: id * 1_000 + 500 });

  let tracker = createEarSearchTracker(target, 0);
  assert.deepEqual(card(tracker), PLAY_TO_START);
  // A find (MIDI 72), then a miss (MIDI 90).
  for (const [id, note] of [[1, 72], [2, 90]] as const) {
    tracker = play(tracker, id, note);
    assert.deepEqual(card(tracker), PROGRESS_ONLY_HIDDEN, `after MIDI ${note}`);
    // Stop or a finished replay of an unfinished pass: feedback clears, the tries stay.
    for (const options of [{}, { restartCompleted: true }]) {
      const replayed = rearmEarSearchTracker(target, tracker, id + 10, options);
      assert.equal(replayed.latest, null);
      assert.deepEqual(card(replayed), PROGRESS_ONLY_HIDDEN, `replay after MIDI ${note} keeps hints hidden`);
    }
  }
  // Reset starts a fresh pass, so the start prompt returns.
  assert.deepEqual(card(rearmEarSearchTracker(target, tracker, 20, { resetProgress: true })), PLAY_TO_START);
  // With hints on, the real cue always shows.
  assert.deepEqual(visibleHintCard(PLAY_TO_START, false, 5), PLAY_TO_START);
});
