# Anchor Drill · ear-learning design

Phase 1 of Anchor Drill has shipped. Immersion predict mode and Sound Finder single-landing frames (sections 2 and 3) remain proposals. Source links with line numbers point to commit `7b8aa91`.

The drill runs on [GitHub Pages, the only host](architecture/0005-github-pages.md). Sites hosting was retired on 2027-01-01.

## What shipped in Phase 1, and where it differs from the proposal

- **Model, tests, lens, storage, model card** are in `lib/piano-anchor-drill-model.ts`, `tests/piano-anchor-drill-model.test.ts`, `app/PianoAnchorDrillHud.tsx`, and `docs/model-cards.md` under `mwno-anchor-1`.
- **Answer surfaces.** Silent MIDI keys, the twelve-cell pitch ring, and below/same/above. The shared on-screen keyboard is hidden in this lens, as it is in Absolute Pitch; the ring replaces it and still fills the heard-as grid. A ring answer has no octave, so it is placed on the key nearest the hidden tone.
- **No spacing chip.** `judgedSemitones` was dropped. Direction buttons are judged by the shorter way around the pitch-class circle.
- **Storage is one record per anchor**, keyed `piano-anchor-drill-v1:<pitch class>`, so changing anchor never discards another anchor's history.
- **Levels are learner-controlled.** The HUD highlights the add button when every pitch in play has four answers at an 80 percent recognised share. It does not add a pitch on its own.
- **Promotion gate.** Cold-check records hold only totals, so the gate cannot ask for the anchor's pitch class in both sounds. It asks instead for twelve anchor answers at 80 percent, three transfer-timbre answers at 80 percent, and any cold check recorded after the drill began. Phase 1 only shows a notice; two-anchor prompts are Phase 3.
- **Staff glow needed no change.** Pitch visuals became site-wide after this proposal was written.
- **ADR 0003** now names a device-local scheduling-state class, as section 4.5 asked.

## 1. What prompted the design

| Need | Starting point before Anchor Drill |
| --- | --- |
| Commit before you see | Immersion and Interval Glow label every attack as it lands. The learner never has to guess. |
| Tiny adaptive steps | Absolute Pitch adds targets on a fixed offset ladder in [`absolutePitchPracticeTargets`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/lib/piano-absolute-pitch-model.ts#L39). The ladder does not adapt to the learner’s substitutions. |
| Spacing across time | Every view is a session you open and close. Nothing revisits a weak item minutes or days later. |

Sound Finder is the exception. Its secure-prefix tracker, graded compass, and non-crediting ear hints are a real learning loop. The reworks below extend that loop downward to one note, and the new HUD extends it across time.

Design constraints inherited from the project, all honoured below:

- [Incoming MIDI stays silent](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoLab.tsx#L5881). The learner starts a prompt or chooses a cadence. [`playTrainerTone`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoLab.tsx#L4212-L4219) uses [`usePianoTrainerTone`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/usePianoTrainerTone.ts#L25) for playback.
- The piano trainer can use note names and staff notation. Labels remain optional in the original listening labs.
- No goodness, talent, or proficiency score. Counts describe recorded events (ADR 0003).
- Every visual has a textual interpretation and no colour-only meaning.

## 2. Rework A · Immersion predict mode

[`immersionLatestTransition`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/lib/piano-immersion-model.ts#L578-L616) compares the last two attacks. Immersion v2 exposes the interval through several cues.

- The [Latest interval cue](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoImmersion.tsx#L1258-L1261) in the sky.
- The Reference panel’s [transition and signed steps](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoImmersion.tsx#L1290-L1308) and [interval context and listening prompt](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoImmersion.tsx#L1324-L1330).
- The spoken summaries [`latestTransitionSummary`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoImmersion.tsx#L867) and [`liveSummary`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoImmersion.tsx#L888).

The proposal adds `predictMode: boolean` beside [`showConventions`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoImmersion.tsx#L134). When the learner enables it, the following would change.

1. The visual cues and both spoken summaries hide the transition until the learner answers. The sky still places the dot so the learner can read its register and fifths position.
2. A thirteen-chip answer strip appears under the interval context, one chip per [`IMMERSION_INTERVAL_CHARACTERS`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/lib/piano-immersion-model.ts#L174) entry. Chips carry the `spacingLabel`. A separate up/down/same toggle lets the learner judge width and direction independently, as `EarSearchProbeFeedback` already does.
3. On answer, the real transition fades in, the chosen chip is marked matched, narrower, or wider, and the listening prompt is shown as feedback copy.
4. The next attack re-blanks the panel. No tally is kept inside Immersion. Misses can be forwarded to the Anchor Drill confusion grid (section 4.4) if the drill is active, which is how Immersion becomes a source of spaced prompts.

Toggle placement: the existing Settings disclosure in the shared Piano input bar, next to the conventions toggle. Default off, so current behaviour is unchanged.

A second option would compare each attack with the drill’s **held anchor pitch**. The current transition uses the previous attack as its reference and Do for tonal context.

## 3. Rework B · Sound Finder single-landing frames

[`advanceEarSearchTracker`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/lib/piano-ear-search-model.ts#L500) accepts a list of [`EarSearchLanding`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/lib/piano-ear-search-model.ts#L24-L33) objects. [`buildEarSearchChunks`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/lib/piano-ear-search-model.ts#L691) prepares those targets from the score.

Add a fourth `EarSearchTimeSpan`, `"one-note"`, that produces a one-landing target drawn from the selected frame's attacks. The frame-start selector keeps its stable half-bar addresses; `one-note` steps through the attacks inside the current half-bar. The reference playback plan is the single cue plus its carries, so the existing shared synthesis path is reused.

The HUD tracks a [`PrimaryCue`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoEarSearchHud.tsx#L86) of texture, interval, place, direction or none. The proposal would store the tier needed before each catch in `recentProbes` so the next frame can default to one tier lower.

The shared [`earSearchProbeFeedback`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/lib/piano-ear-search-model.ts#L308) export already shipped. [`anchorDrillOutcome`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/lib/piano-anchor-drill-model.ts#L341-L387) reuses it and computes direction and width relative to the anchor with `reachCues`.

## 4. The Anchor Drill HUD

Sections 4.1–4.5, 4.7 and 4.8 preserve the original design and test plan. For the shipped behavior, see the [scheduling model card](model-cards.md#anchor-drill-scheduling-model), [model tests](../tests/piano-anchor-drill-model.test.ts) and integration points in section 4.6.

### 4.1 Concept

One anchor pitch is held in memory. Short hidden prompts arrive over time. The learner answers on the keyboard. A confusion grid, not a score, decides what comes next. A cold check, which already exists, decides when a second anchor is earned.

The learner's own instrument sounds their answer. The browser sounds only the prompt. That asymmetry is the lesson: the memory of the anchor is compared against a real key under the hand.

### 4.2 Learner flow

1. **Choose an anchor.** Reuses the `piano-absolute-pitch-anchor-v1` storage key so Absolute Pitch and the drill share one anchor.
2. **Hear it once.** `playTrainerTone(midi, "harmonic", true)` with the staff glow. After this the anchor is never replayed unless the learner asks, and asking resets that pitch class's spacing interval.
3. **Wait.** The HUD shows a quiet countdown to the next prompt, or a "Prompt now" button. Cadence is learner-chosen: manual, 1, 3, or 5 minutes.
4. **Prompt.** The browser plays one hidden tone. Sound and octave come from the schedule (4.4). No colour, no staff glow.
5. **Answer.** Either a silent MIDI or on-screen key press, or, with no keyboard, three buttons: same, above, below, plus an optional spacing chip from the Immersion character list.
6. **Feedback.** `earSearchProbeFeedback(probe, target, anchorLanding)` gives direction, proximity, pitch family, and interval width relative to the anchor. The HUD then plays the prompt tone and the learner's key in sequence, so the miss is heard as an interval, and fades in the pitch colour and Interval Glow cue for the target.
7. **Repeat.** The answer updates the confusion grid and the per-pitch-class due time.

### 4.3 Screen

Single column. Top: anchor swatch and name, next-prompt countdown, cadence control. Middle: the twelve-cell pitch-class ring from Absolute Pitch's colour wheel, with the anchor cell marked, cells dimmed by how far their due time is, and a faint link drawn from anchor to the last target after feedback. Bottom: the latest feedback line, the heard-versus-answered grid as a twelve-by-twelve heat table with row and column headers and a text summary of the three most confused pairs, and a visible "Clear this device's drill history" control.

Hidden prompts must leave the staff blank. [`playTrainerTone`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoLab.tsx#L4212-L4219) already checks `revealPitchColor` before flashing a note.

### 4.4 Model · `lib/piano-anchor-drill-model.ts`

Pure functions, seeded random, no DOM, following the Absolute Pitch model.

```ts
export const ANCHOR_DRILL_BASE_SPACING_MS = 90_000;
export const ANCHOR_DRILL_MAX_SPACING_MS = 7 * 24 * 60 * 60_000;
export const ANCHOR_DRILL_PROMPT_SOUNDS = ["harmonic", "mellow-piano"] as const;

export type AnchorDrillPrompt = {
  id: number;
  anchorPitchClass: number;
  targetMidi: number;
  sound: PianoSoundModelId;
  issuedAtMs: number;
};

export type AnchorDrillAnswer = {
  prompt: AnchorDrillPrompt;
  probeNotes: number[] | null;             // null when answered by buttons
  judgedDirection: "same" | "above" | "below" | null;
  judgedSemitones: number | null;          // spacing chip, folded to 0..12
  latencyMs: number;
};

export type AnchorDrillState = {
  version: 1;
  anchorPitchClass: number;
  confusion: number[][];                   // [heard][answered], 12 x 12 counts
  dueAtMs: number[];                       // per heard pitch class
  spacingMs: number[];                     // per heard pitch class
  answerCount: number;
};

export function createAnchorDrillState(anchorPitchClass: number, nowMs: number): AnchorDrillState;
export function anchorDrillCandidates(state: AnchorDrillState, level: number): number[];
export function nextAnchorDrillPrompt(state, level, nowMs, random): AnchorDrillPrompt;
export function anchorDrillFeedback(prompt, answer): EarSearchProbeFeedback;
export function recordAnchorDrillAnswer(state, answer, nowMs): AnchorDrillState;
export function anchorDrillWeakPairs(state, limit?): Array<{ heard: number; answered: number; count: number }>;
export function anchorDrillPromotionReady(state, latestColdCheck: ColdRecord | null): boolean;
export function parseAnchorDrillState(serialized: string | null): AnchorDrillState | null;
```

Rules:

- **Candidates.** Level 1 is the anchor alone versus distractors two or more semitones away, as `createAbsolutePitchPractice` does today. Each level adds the pitch class with the highest off-diagonal confusion count, not the next offset on a ladder. Ties fall back to the existing ladder.
- **Scheduling.** A pitch class is due when `nowMs >= dueAtMs[pc]`. Among due classes, pick the one with the largest confusion row sum, then random. If none is due, pick the soonest. A correct answer doubles that class's `spacingMs`, capped at the maximum. A miss resets it to the base and also halves the spacing of the class the learner answered, since confusion is symmetric.
- **Octave and sound.** Target octave is drawn from `ABSOLUTE_PITCH_OCTAVES`. Every fourth prompt uses the transfer sound so the memory is not tied to one timbre.
- **Feedback.** Build `target = { id, notes: [targetMidi] }` and `anchor = { id, notes: [anchorMidi at octave 4] }`, then call `earSearchProbeFeedback(probe, target, anchor, null, caught)`. A button answer synthesises a probe one semitone above or below the anchor so direction feedback still works; `intervalWidth` is `"unavailable"` for it.
- **Promotion.** A second anchor becomes available when the current anchor's row has at least twelve answers, its diagonal share is at or above the same 80 percent used by `absolutePitchPracticePassed`, and a cold check recorded after the drill started shows that anchor's pitch class correct in both sounds. The cold check stays in Absolute Pitch; the drill only reads `piano-absolute-pitch-cold-history-v1`.

### 4.5 Storage

The confusion grid and due times are the drill's whole state: 144 integers, 24 timestamps, one anchor. Store under `piano-anchor-drill-v1` in `localStorage` with the same `writeStorage`, `subscribeToStorage`, and `parseStorage` pattern as the Absolute Pitch HUD. Validate on read with `parseAnchorDrillState`, discard on any malformed field.

ADR 0003 reserves durable storage for learner-authored observations and keeps derived miss histories tab-scoped. Spaced scheduling cannot work tab-scoped. This proposal therefore asks for one ADR amendment: a bounded, device-local, deletable **scheduling state** class, defined as counts and timestamps that drive what is asked next and are never shown as a rate or ability. The Absolute Pitch cold-check history already lives in `localStorage` on the same reasoning, so this names an existing practice rather than opening a new one.

### 4.6 Phase 1 integration

| Where | Shipped behavior |
| --- | --- |
| [`FocusLens`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoLab.tsx#L203) and [`FOCUS_LENSES`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoLab.tsx#L375-L379) | Anchor Drill is a primary lens after Absolute Pitch. |
| [`PIANO_SESSION_LENSES`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/lib/piano-session.ts#L3-L11) and [`normalizeFocusLens`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoLab.tsx#L402-L405) | Session summaries recognise both pitch trainers. Piano Lab checks the saved lens against its navigation list. |
| [`selectFocusLens`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoLab.tsx#L5344-L5348) | Entering Anchor Drill releases latched screen keys. |
| [`isPitchTrainerFocus`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoLab.tsx#L4147-L4149) | Both trainers hide [chord grouping](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoLab.tsx#L5854), the [frame bar](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoLab.tsx#L5901) and the [shared keyboard](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoLab.tsx#L6069). |
| [`showPitchAttacks`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoLab.tsx#L4204) | The drill shares site-wide pitch visuals. Hidden reference tones leave the answer concealed. |
| [`PianoAnchorDrillHud`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoLab.tsx#L5914-L5920) | Piano Lab passes phrase events, capture state, a resume action and the shared tone controls. |
| [Test scripts](../package.json) | Both `test` and `verify` run the [Anchor Drill model suite](../tests/piano-anchor-drill-model.test.ts). |

The drill takes [`id`, `note` and `onsetMs`](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoAnchorDrillHud.tsx#L39) from the same MIDI stream as [Sound Finder](https://github.com/nathaniel-mahieu/music-with-no-names/blob/7b8aa9180cc5664d8c2c661424d9d52ab4b18a10/app/PianoEarSearchHud.tsx#L64).

### 4.7 Model-card boundary

> **Anchor Drill · `mwno-anchor-1`.** Inputs: one learner-chosen anchor pitch class, silent MIDI or on-screen key attacks, button answers, and a device-local confusion grid. Outputs: the next prompt, direction and width cues relative to the anchor reusing the Sound Finder probe feedback, per-pitch-class spacing intervals, and a list of most-confused pairs. Spacing doubles on a correct answer and resets on a miss; these are scheduling choices, not a memory model. The grid counts recorded answers under one timbre set and three octaves. It is not a measure of absolute pitch, ability, talent, or progress, does not read acoustic pitch from the learner's instrument, and does not claim the learner hears the anchor internally. Promotion to a second anchor is gated by the existing cold check and is a practice-flow choice, not a certification.

### 4.8 Test plan · `tests/piano-anchor-drill-model.test.ts`

Seeded random throughout, as in `piano-absolute-pitch-model.test.ts`.

1. `createAnchorDrillState` yields a zero grid, all classes due now, base spacing.
2. Level 1 candidates are the anchor plus distractors at least two semitones away. Level 2 adds the most-confused class; with a zero grid it falls back to the offset ladder.
3. `nextAnchorDrillPrompt` prefers due classes, then highest confusion row, and never repeats the previous target pitch class when another is due.
4. A correct answer doubles spacing up to the cap; a miss resets the heard class and halves the answered class.
5. `anchorDrillFeedback` with a key two semitones above the target reports `pitchDirection: "lower"`, `proximity: "near"`, and width relative to the anchor; with a button answer, width is `"unavailable"`.
6. Every fourth prompt uses the transfer sound; octaves cycle through 3, 4, 5.
7. `anchorDrillPromotionReady` is false with fewer than twelve answers, false without a post-start cold check, true when both conditions and the 80 percent diagonal share hold.
8. `parseAnchorDrillState` rejects a grid with the wrong shape, negative counts, or non-finite timestamps, and accepts a round-tripped state.
9. Grid and timestamp arrays stay bounded regardless of answer count.

The original integration test plan also called for checking the drill’s pitch glow in `tests/accessibility-contract.test.mjs` and its navigation label in `tests/rendered-html.test.mjs`.

### 4.9 Phasing

- **Phase 1.** Model, tests, standalone lens, storage, model card. The reworks in sections 2 and 3 are independent and can land before or after.
- **Phase 2.** A persistent anchor bar in the shared MIDI input strip that can fire a prompt in any Piano lens. This is the actual accelerator, since prompts then interleave with Immersion and Sound Finder work. It needs the Immersion predict-mode miss forwarding from section 2.
- **Phase 3.** Two anchors, with the second chosen by promotion. Prompts then ask which anchor the target is nearest, which is the first step from one memorised pitch to a map.
