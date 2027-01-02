import type { EarSearchProbeFeedback } from "./piano-ear-search-model.ts";

export type Hint = { title: string; body: string };

/**
 * Sound Finder hints for the kiosk and phone views. Each title says plainly
 * what to try next and reads with its card label, as in "Direction: step
 * down". The main lab keeps its own compass wording in PianoEarSearchHud.
 */
/** The one first-screen instruction, the same on every card. */
export const PLAY_TO_START: Hint = Object.freeze({ title: "Play a note to start", body: "" });

export function octaveHint(feedback: EarSearchProbeFeedback | null): Hint {
  if (!feedback) return PLAY_TO_START;
  if (feedback.status === "caught") return { title: "Right octave", body: "Found." };
  if (feedback.pitchFamily === "same-family") return feedback.pitchDirection === "higher" ? { title: "Go up an octave", body: "Right note names, too low." }
    : feedback.pitchDirection === "lower" ? { title: "Go down an octave", body: "Right note names, too high." }
      : { title: "Right note names", body: "Move one or more notes to another octave." };
  if (feedback.register === "far-below") return { title: "Go up two octaves or more", body: "Much too low." };
  if (feedback.register === "below") return { title: "Go up an octave", body: "About an octave too low." };
  if (feedback.register === "far-above") return { title: "Go down two octaves or more", body: "Much too high." };
  if (feedback.register === "above") return { title: "Go down an octave", body: "About an octave too high." };
  return { title: "Right octave", body: feedback.proximity === "near" ? "Within 2 keys." : feedback.proximity === "nearby" ? "3 to 7 keys away." : "8 to 11 keys away." };
}

export function directionHint(feedback: EarSearchProbeFeedback | null): Hint {
  if (!feedback) return PLAY_TO_START;
  if (feedback.status === "caught") return { title: "Found", body: "Right pitch." };
  if (feedback.pitchDirection === "same-height") return { title: "Right height", body: "Keep the middle here and change the notes." };
  const up = feedback.pitchDirection === "higher";
  if (feedback.proximity === "near") return { title: up ? "Step up" : "Step down", body: `1 or 2 keys ${up ? "higher" : "lower"}.` };
  if (feedback.proximity === "nearby") return { title: up ? "Go up a few keys" : "Go down a few keys", body: `3 to 7 keys ${up ? "higher" : "lower"}.` };
  return { title: up ? "Go much higher" : "Go much lower", body: `More than 7 keys ${up ? "higher" : "lower"}.` };
}

export function intervalHint(feedback: EarSearchProbeFeedback | null, found: number): Hint {
  if (feedback?.status === "caught") return feedback.intervalDirection === "unavailable"
    ? { title: "First note found", body: "The next jump is measured from here." }
    : { title: "Right interval", body: "Found." };
  if (!feedback) return found ? { title: "Play the next note", body: "Compares your jump with the last note found." } : PLAY_TO_START;
  if (feedback.intervalDirection === "unavailable") return found
    ? { title: "Play the next note", body: "Compares your jump with the last note found." }
    : { title: "Not yet", body: "Shows the jump after your first find." };
  if (feedback.intervalDirection === "opposite") return { title: "Go the other way", body: "From the last note found, the next one moves the opposite way." };
  if (feedback.intervalDirection === "repeat-mismatch") return { title: "Repeat or move?", body: "The next note repeats the last one or moves. You did the other." };
  if (feedback.intervalWidth === "narrower") return { title: "Wider", body: "Right direction. Jump farther from the last note." };
  if (feedback.intervalWidth === "wider") return { title: "Narrower", body: "Right direction. Jump less far." };
  if (feedback.intervalWidth === "same-class-other-octave") return { title: "Right interval, wrong octave", body: "Same jump, but one or more octaves off." };
  return { title: "Right interval", body: "Direction and size match." };
}

export function chordHint(feedback: EarSearchProbeFeedback | null): Hint {
  if (!feedback) return PLAY_TO_START;
  if (feedback.texture === "caught") return { title: "Right chord", body: "Found." };
  if (feedback.texture === "fewer-keys") return { title: "Add a note", body: "The sound has more notes than you played." };
  if (feedback.texture === "more-keys") return { title: "Use fewer notes", body: "The sound has fewer notes than you played." };
  if (feedback.texture === "same-family") return { title: "Right family, move notes", body: "Same note names. Move some to another octave." };
  if (feedback.texture === "more-compact") return { title: "Spread wider", body: "Right number of notes. The outer notes are farther apart." };
  if (feedback.texture === "more-open") return { title: "Close it up", body: "Right number of notes. The outer notes are closer together." };
  return { title: "Change the notes", body: "Right number of notes, different note names." };
}

export function scaleHint(feedback: EarSearchProbeFeedback | null): Hint {
  if (!feedback) return PLAY_TO_START;
  if (feedback.collection === "caught") return { title: "Found", body: "Right note." };
  if (feedback.collection === "inside") return { title: "In the key", body: "Fits the notes around it. It can still be the wrong one." };
  if (feedback.collection === "outside") return { title: "Outside the key", body: "Try a note that fits the notes around it." };
  return { title: "No clear key here", body: "Too few notes to tell." };
}

/** What a Progress only card says when hints are off. */
export const PROGRESS_ONLY_HIDDEN: Hint = Object.freeze({ title: "Hidden", body: "Hints are off in Progress only." });

/**
 * The card a player sees. With Progress only on, the first screen still says
 * "Play a note to start"; after any try in this pass, hints stay hidden, even
 * when a replay has cleared the latest feedback. `attempts` is the pass's try
 * count, which listening keeps and Reset clears.
 */
export function visibleHintCard(cue: Hint, progressOnly: boolean, attempts: number): Hint {
  return progressOnly && attempts > 0 ? PROGRESS_ONLY_HIDDEN : cue;
}
