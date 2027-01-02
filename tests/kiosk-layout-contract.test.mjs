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
  assert.match(css, /\.piano-interval-glow\.is-kiosk \{[^}]*height: calc\(100dvh - 69px\);[^}]*background: transparent;/);
  assert.match(css, /\.is-kiosk \.interval-glow-stage > svg \{ position: absolute;/);
});

test("Absolute Pitch has a cold check without feedback and one with feedback; only the first is a baseline (STU-332)", async () => {
  const hud = await read("PianoAbsolutePitchHud.tsx");
  assert.match(hud, /\{ id: "cold", label: "Cold check · no feedback" \},\s*\{ id: "cold-feedback", label: "Cold check · feedback" \},/);
  assert.match(hud, /round\?\.mode === "practice" \|\| round\?\.mode === "cold-feedback" \? round\.answers\.at\(-1\)/,
    "the feedback check names each tone after the answer");
  assert.match(hud, /if \(round\.mode === "cold"\) writeStorage\(HISTORY_KEY/, "only the no-feedback check joins the history");
  assert.match(hud, /mode: mode === "cold-feedback" \? "cold-feedback" as const : "cold" as const,\s*trials: createAbsolutePitchColdCheck\(\)/,
    "both checks play the same 24 tones");
  assert.match(hud, /\{kiosk \? <h3 className="sr-only" id="piano-absolute-pitch-title">/, "the kiosk tab names the tool, so the big heading steps aside");
});
