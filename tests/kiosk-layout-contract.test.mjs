import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../app/${path}`, import.meta.url), "utf8");

test("kiosk Interval Glow fits one screen: no intro or boundary text, bloom model in the menu (STU-332)", async () => {
  const [hud, lab, css] = await Promise.all([read("PianoIntervalGlowHud.tsx"), read("PianoLab.tsx"), read("sound-finder/kiosk/practice-tools.css")]);
  assert.match(lab, /onSoundModelChange=\{setSoundModelId\}\s*showConventions=\{showConventions\}\s*kiosk=\{kiosk\}/);
  assert.match(hud, /\{kiosk \? <>\s*<h3 className="sr-only" id="piano-interval-glow-title">Interval Glow<\/h3>\s*<KioskSlot slot=\{KIOSK_MENU_SLOT\}>\{soundModelSelect\}<\/KioskSlot>\s*<\/> : <header className="piano-interval-glow-intro">/,
    "the kiosk drops the intro and moves the bloom model to the menu");
  assert.match(hud, /\{kiosk \? null : <footer className="interval-glow-boundary">/, "the measurement notes stay in the main lab");
  assert.equal(hud.match(/\{kiosk \? null : <p>/g)?.length, 3, "each reading keeps its one-line summary only");
  assert.match(hud, /\{kiosk \? null : <small>Piano key width/);
  // One screen: the section is as tall as the space under the bar and the ring scales to it.
  assert.match(css, /\.piano-interval-glow\.is-kiosk \{[^}]*height: calc\(100dvh - var\(--kiosk-bar-h, 61px\) - 8px\);[^}]*background: transparent;/);
  assert.match(css, /\.is-kiosk \.interval-glow-stage > svg \{ position: absolute;/);
  // The keyboard comes first in the markup; the ring must still get the flexible row (STU-340).
  assert.match(css, /\.is-kiosk \.interval-glow-stage \{ grid-row: 1; \}/);
  assert.match(css, /\.is-kiosk \.interval-keyboard-horizon \{ grid-row: 3; \}/);
});

test("kiosk bar: two rows at 900 px and below, tab names that contain the visible text, demo actions alone (STU-340)", async () => {
  const [toolbar, css, hud, hudCss] = await Promise.all([read("sound-finder/kiosk/KioskToolbar.tsx"), read("sound-finder/kiosk/kiosk.css"), read("PianoEarSearchHud.tsx"), read("PianoEarSearchHud.module.css")]);
  // Two rows only while the tabs show: Sound Finder only keeps the one-row height (STU-348).
  assert.match(css, /@media \(max-width: 900px\) \{[^}]*\[data-piano-kiosk\]:has\(\.kiosk-tabs\) \{ --kiosk-bar-h: 113px; \}\s*\.kiosk-toolbar \{ flex-wrap: wrap;/);
  assert.doesNotMatch(css, /\[data-piano-kiosk\] \{ --kiosk-bar-h: 113px; \}/);
  // Phone widths: demo labels wrap inside their own buttons (STU-348).
  assert.match(hudCss, /@media \(max-width: 390px\) \{\s*\.kioskBarDemo \.kioskPlay > button \{[^}]*white-space: normal;/);
  assert.match(css, /\.kiosk-menu \{\s*position: fixed;\s*top: var\(--kiosk-bar-h\);/);
  assert.match(toolbar, /aria-label=\{tabName\(tool\.id, tool\.label\)\}/);
  assert.match(toolbar, /return label\.includes\(SHORT_LABELS\[id\]\) \? label : `\$\{label\} \$\{SHORT_LABELS\[id\]\}`;/);
  assert.match(hud, /<div className=\{cx\(styles\.kioskBar, styles\.kioskBarDemo\)\}>\s*<h3 className="sr-only" id="ear-search-title">Visual demo · \{scoreTitle\}<\/h3>/);
  // 640–900 px: the rail sits above the hints, so Play and the first bar show without scrolling.
  assert.match(hudCss, /\.kioskStage \.songRail \{\s*grid-row: 1;\s*contain: none;/);
  assert.match(hudCss, /\.kioskStage \.compassField \{ grid-row: 2; \}/);
});

test("kiosk Absolute Pitch has a cold check without feedback and one with feedback; only the first is a baseline (STU-332)", async () => {
  const hud = await read("PianoAbsolutePitchHud.tsx");
  assert.match(hud, /\{ id: "cold", label: "Cold check · no feedback" \},\s*\{ id: "cold-feedback", label: "Cold check · feedback" \},/);
  // Desktop Piano Lab keeps its original choices and copy (STU-340).
  assert.match(hud, /const MODES: \{ id: Mode; label: string \}\[\] = \[\s*\{ id: "cold", label: "Cold check" \},\s*\{ id: "practice"/);
  assert.match(hud, /\(kiosk \? KIOSK_MODES : MODES\)\.map/);
  assert.match(hud, /kiosk \? "Name 24 tones, each heard once\. No color and no answers until the end\." : "Identify 24 tones across two sounds\. You hear each tone once, with no color or answer feedback\. Try the check before playing anything today\."/);
  assert.match(hud, /round\?\.mode === "practice" \|\| round\?\.mode === "cold-feedback" \? round\.answers\.at\(-1\)/,
    "the feedback check names each tone after the answer");
  assert.match(hud, /if \(round\.mode === "cold"\) writeStorage\(HISTORY_KEY/, "only the no-feedback check joins the history");
  assert.match(hud, /mode: mode === "cold-feedback" \? "cold-feedback" as const : "cold" as const,\s*trials: createAbsolutePitchColdCheck\(\)/,
    "both checks play the same 24 tones");
  assert.match(hud, /\{kiosk \? <h3 className="sr-only" id="piano-absolute-pitch-title">/, "the kiosk tab names the tool, so the big heading steps aside");
});

test("every kiosk tab draws the bright kiosk staff, not only Sound Finder (STU-33)", async () => {
  const [lab, hud, css] = await Promise.all([read("PianoLab.tsx"), read("PianoEarSearchHud.tsx"), read("sound-finder/kiosk/kiosk.css")]);
  // Sound Finder mounts its own layer (with found chords); it renders nothing while another tab shows.
  assert.match(hud, /\{kiosk \? <KioskStaffLayer slots=\{foundSlots\}/);
  // So the lab mounts the same layer for Interval Glow, Immersion and Absolute Pitch.
  assert.match(lab, /\{kiosk && !isEarSearchFocus \? <KioskStaffLayer slots=\{\[\]\} showFound=\{false\} \/> : null\}/);
  // With the layer on screen, the page staff's dim lines and font clefs step aside.
  assert.match(css, /body:has\(> \[data-kiosk-staff-layer\]\) \[data-pitch-staff\] > :is\(i, span\) \{ visibility: hidden; \}/);
});

test("kiosk Interval Glow in landscape keeps the staff's clefs and notes clear: gutter, ring, readings on the right (STU-33)", async () => {
  const css = await read("sound-finder/kiosk/practice-tools.css");
  assert.match(css, /--interval-staff-gutter: calc\(var\(--pitch-staff-note-x, 200px\) \+ 3 \* var\(--pitch-staff-step-size, 10px\)\);\s*grid-template-columns: var\(--interval-staff-gutter\) minmax\(0, 1fr\) minmax\(200px, 22%\);/);
  assert.match(css, /\.is-kiosk \.interval-glow-readings \{\s*grid-area: 1 \/ 3;/, "readings sit right of the ring");
  assert.match(css, /\.is-kiosk \.interval-glow-stage \{ grid-area: 1 \/ 2; \}/, "the ring sits right of the gutter");
  // The flashed note names sit over the readings column, clear of the ring's 12 (STU-374 review).
  assert.match(css, /body:has\(\[data-piano-kiosk\] \.piano-interval-glow\.is-kiosk\) \[data-pitch-visual="names"\] \{\s*right: 12px;\s*left: auto;/);
  assert.match(css, /\.is-kiosk \.interval-glow-readings \{\s*grid-area: 1 \/ 3;[^}]*align-content: end;/);
  // The full-width staff lines (z-index 8) and notes (9) stop at the cards: solid ground, drawn above them.
  assert.match(css, /\.is-kiosk \.interval-glow-readings article \{\s*position: relative;\s*z-index: 10;[^}]*background: rgb\(5 7 12\);/);
});

test("the kiosk staff clears whenever the page clears its flashes: tab change, hidden trial, settings (STU-33 review)", async () => {
  const [visuals, layer] = await Promise.all([read("PitchVisuals.tsx"), read("sound-finder/kiosk/KioskStaffLayer.tsx")]);
  assert.match(visuals, /const clearFlashes = useCallback\(\(\) => \{[\s\S]*?clearListenersRef\.current\.forEach\(\(listener\) => listener\(\)\);\s*\}, \[\]\);/);
  assert.match(layer, /const clear = \(\) => \{ for \(const ref of \[flashRef, ledgerRef\]\)[^\n]*animation\.cancel\(\)\); \};\s*clear\(\);\s*return subscribeClearFlashes\(clear\);/);
});
