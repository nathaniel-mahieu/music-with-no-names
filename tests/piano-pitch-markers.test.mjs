import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const readSource = (path) => readFile(new URL(path, import.meta.url), "utf8");

function markerAnimator(source, reducedMotion, hold = 1) {
  const body = source.match(/const animateMarker = \(element:[^\n]+\) => \{([\s\S]*?)\n    \};/)?.[1];
  assert.ok(body, "staff markers need a dedicated, inspectable opacity envelope");
  const constant = (name) => Number(source.match(new RegExp(`export const ${name} = (\\d+);`))?.[1]);
  return new Function("reducedMotion", "NOTE_FLASH_MS", "NOTE_FLASH_REDUCED_MS", "hold", `return (element) => {${body}\n};`)(
    reducedMotion, constant("NOTE_FLASH_MS"), constant("NOTE_FLASH_REDUCED_MS"), hold);
}

function recordingElement(previous = []) {
  const calls = [];
  const order = [];
  const element = {
    getAnimations: () => previous.map((name) => ({ cancel: () => order.push(`cancel:${name}`) })),
    animate: (frames, options) => {
      order.push("animate");
      calls.push({ frames, options });
      return { frames, options };
    },
  };
  return { element, calls, order };
}

test("staff note markers stay fully opaque through the main flash before a short exit fade", async () => {
  const source = await readSource("../app/PitchVisuals.tsx");
  const animateMarker = markerAnimator(source, false);
  const { element, calls } = recordingElement();
  animateMarker(element);
  assert.deepEqual(calls, [{
    frames: [{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }],
    options: { duration: 820, easing: "linear" },
  }]);
  assert.equal(calls[0].options.duration * calls[0].frames[1].offset, 656,
    "the colored note and spike must remain solid for most of the cue, not dim with the background wash");
});

test("reduced-motion staff markers remain solid without an animated fade", async () => {
  const source = await readSource("../app/PitchVisuals.tsx");
  const animateMarker = markerAnimator(source, true);
  const { element, calls } = recordingElement();
  animateMarker(element);
  assert.deepEqual(calls, [{
    frames: [{ opacity: 1 }, { opacity: 1 }],
    options: { duration: 330, easing: "linear" },
  }]);
});

test("fresh marker attacks cancel old fades before restarting at full opacity", async () => {
  const source = await readSource("../app/PitchVisuals.tsx");
  const animateMarker = markerAnimator(source, false);
  const { element, calls, order } = recordingElement(["previous", "queued"]);
  animateMarker(element);
  assert.deepEqual(order, ["cancel:previous", "cancel:queued", "animate"]);
  assert.equal(calls[0].frames[0].opacity, 1);
  assert.doesNotThrow(() => animateMarker(null));
  assert.doesNotThrow(() => animateMarker(undefined));
  assert.doesNotThrow(() => animateMarker({}));
});

test("quarter notes and tapered spikes share the dedicated per-pitch marker animation", async () => {
  const source = await readSource("../app/PitchVisuals.tsx");
  assert.match(source, /if \(staffMode && current.noteFlash\) \{\s*valid.forEach\(\(note\) => animateMarker\(noteRef.current\?\.children.item\(note\)\)\);/);
  assert.doesNotMatch(source, /animate\(noteRef.current\?\.children.item\(note\),\s*\.86,\s*\.65\)/,
    "the old translucent marker envelope must not return");
  const layer = source.match(/<div ref=\{noteRef\}[\s\S]*?<\/div>/)?.[0] ?? "";
  assert.match(layer, /hidden=\{settings.mode !== "staff" \|\| !settings.noteFlash\}/);
  assert.match(layer, /STAFF_NOTES.map\(\(\{ midi, pitchClass, color, step, ledgerSteps \}\)/);
  assert.match(layer, /<span key=\{midi\} data-midi-note=\{midi\} data-staff-step=\{step\}/);
  assert.match(layer, /"--pitch-glow-color": color, "--pitch-staff-position": step/);
  assert.match(layer, /className=\{styles.quarterNote\} data-quarter-note=\{midi\}/);
  assert.match(layer, /className=\{styles.taperedNote\}[\s\S]*d=\{TAPERED_NOTE_PATH\}/);
  assert.match(layer, /className=\{styles.quarterLedger\}/);
  assert.match(layer, /className=\{styles.quarterAccidental\}/);
  assert.match(layer, /className=\{styles.notehead\}/);
});

test("the flashing staff holds at full strength for as long as the notes (STU-321)", async () => {
  const [source, css] = await Promise.all([
    readSource("../app/PitchVisuals.tsx"),
    readSource("../app/PitchVisuals.module.css"),
  ]);
  // Same envelope and hold scale as the note markers, not a 62% peak.
  assert.match(source, /animateMarker\(foregroundStaffRef.current\)/);
  assert.doesNotMatch(source, /animate\(foregroundStaffRef.current/);
  // Lines: at least 2 px or 0.12 of a step, in the clefs' ink; ledgers match.
  assert.match(css, /--pitch-flash-line-weight: max\(2px, calc\(\.12 \* var\(--pitch-staff-step-size\)\)\);/);
  assert.match(css, /\.foregroundStaff > i \{\s*height: var\(--pitch-flash-line-weight\);/);
  assert.match(css, /\.staff \{ z-index: 0; color: var\(--pitch-staff-ink, #c5ccd8\); \}/);
  assert.match(css, /\.ledger \{[^}]*height: var\(--pitch-flash-line-weight\); background: var\(--pitch-staff-ink\);/);
  // Quarter-note ledgers: the same px weight as the staff, not SVG units that shrink below 2 px.
  assert.match(css, /\.quarterLedger \{ stroke: var\(--pitch-staff-ink\); stroke-width: var\(--pitch-flash-line-weight\); vector-effect: non-scaling-stroke; \}/);
  // The faint baseline keeps 1 px lines.
  assert.match(css, /\.staff > i \{[^}]*height: 1px;/);
});

test("solid markers stay above the wash without changing the other visual envelopes", async () => {
  const [source, css] = await Promise.all([
    readSource("../app/PitchVisuals.tsx"),
    readSource("../app/PitchVisuals.module.css"),
  ]);
  assert.match(source, /animate\(glowRef.current\?\.children.item\(note\), \.42, \.31\)/);
  assert.match(source, /animateEdge\(halo\);\s*animateEdge\(rim\)/);
  assert.match(source, /const animation = animateEdge\(label\)/);
  assert.match(css, /\.glow \{ z-index: 8; \}/);
  assert.match(css, /\.edgeGlow \{ z-index: 8; \}/);
  assert.match(css, /\.notes \{ z-index: 9; \}/);
  for (const selector of ["taperedNote", "quarterNote", "quarterStem", "notehead"]) {
    const rule = css.match(new RegExp(`\\.${selector} \\{([^}]+)\\}`))?.[1] ?? "";
    assert.ok(rule, `${selector} needs a readable CSS rule`);
    assert.doesNotMatch(rule, /(?:fill-|stroke-)?opacity\s*:|filter\s*:/,
      "marker parts must inherit full opacity from their shared animated pitch layer");
  }
});

test("stronger marker flashes retain cancellation and hidden-reference protection", async () => {
  const [source, piano] = await Promise.all([
    readSource("../app/PitchVisuals.tsx"),
    readSource("../app/PianoLab.tsx"),
  ]);
  const clear = source.slice(source.indexOf("const clearFlashes ="), source.indexOf("const setSettings ="));
  assert.match(clear, /for \(const ref of \[[^\]]*noteRef[^\]]*\]\)/);
  assert.match(clear, /getAnimations\?\.\(\{ subtree: true \}\)\.forEach\(\(animation\) => animation.cancel\(\)\)/);
  assert.match(piano, /if \(!revealPitchColor\) clearFlashes\(\)/);
  assert.match(piano, /if \(played && revealPitchColor && token === toneVisualTokenRef.current\) showPitchAttacks\(\[note\]\)/);
});

test("a page can hold staff markers longer: the kiosk doubles 820 ms to 1640 ms", async () => {
  const source = await readSource("../app/PitchVisuals.tsx");
  for (const [reduced, expected] of [[false, 1640], [true, 660]]) {
    const { element, calls } = recordingElement();
    markerAnimator(source, reduced, 2)(element);
    assert.equal(calls[0].options.duration, expected);
  }
  const { element, calls } = recordingElement();
  markerAnimator(source, false)(element);
  assert.equal(calls[0].options.duration, 820, "the default hold is unchanged");
});
