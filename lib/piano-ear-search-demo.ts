import type { EarSearchLanding } from "./piano-ear-search-model.ts";

/** Simulated input for the first bar of the built-in Orbit Study only. */
export function orbitStudyDemoProbes([opening, second, third, last]: readonly EarSearchLanding[]) {
  return [
    { notes: opening.notes.slice(0, 2), caption: "Two keys are down. The compass asks for one more." },
    { notes: opening.notes.map((note) => note - 2), caption: "This chord has enough keys, but it’s too low. The arrow points up." },
    { notes: opening.notes, caption: "The first chord matches. Its chip lights up in violet." },
    { notes: last.notes, caption: "That note comes later. The gold arrow marks where it belongs." },
    { notes: second.notes, caption: "The second note matches. The search moves forward." },
    { notes: [third.notes[0] - 1], caption: "Close! The next step needs to go a little higher." },
    { notes: third.notes, caption: "Three matches. One more note to find." },
    { notes: last.notes, caption: "Phrase found. All four matches are lit." },
  ];
}
