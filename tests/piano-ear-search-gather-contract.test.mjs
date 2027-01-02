import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { advanceEarSearchTracker, createEarSearchTracker } from "../lib/piano-ear-search-model.ts";
import { rearmEarSearchTracker } from "../lib/piano-ear-search-session.ts";
import { EAR_SEARCH_GATHER_STORAGE_KEY } from "../lib/piano-ear-search-preferences.ts";

const readHud = () => readFile(new URL("../app/PianoEarSearchHud.tsx", import.meta.url), "utf8");

function gatherChangeBody(source) {
  const start = source.indexOf("const changeGatherWindow = (value: EarSearchChordWindow) => {");
  const end = source.indexOf("\n  };", start);
  assert.ok(start >= 0 && end > start, "the gather preference needs one inspectable change boundary");
  return source.slice(source.indexOf("{", start) + 1, end);
}

test("Sound Finder starts with Full texture and a one-bar window while retaining reductions", async () => {
  const source = await readHud();
  assert.match(source, /useState<EarSearchTimeSpan>\(!isDemo && \(isStandalone \|\| kiosk\) \? "two-bars" : "one-bar"\)/,
    "the main lab and the visual demo start with one bar; the kiosk and phone views start with two bars");
  assert.match(source, /useState<EarSearchVoice>\(isStandalone && !isDemo \? "upper" : "full"\)/,
    "only the dedicated touch view starts with the top note. The full HUD and demo keep full texture");
  for (const value of ["half-bar", "one-bar", "two-bars", "upper", "bass", "staff-anchors", "full"]) {
    assert.match(source, new RegExp(`<option value="${value}">`),
      `the ${value} choice must remain available after changing the defaults`);
  }
  assert.match(source, /<option value="full">Full texture<\/option>/);
});

test("Sound Finder uses its own forgiving gather preference rather than the live MIDI analysis window", async () => {
  const source = await readHud();
  assert.match(source, /useState<EarSearchChordWindow>\(DEFAULT_EAR_SEARCH_CHORD_WINDOW\)/);
  const signature = source.match(/export function PianoEarSearchHud\(([^\n]+)\)/)?.[1] ?? "";
  assert.doesNotMatch(signature, /chordWindowMs/,
    "the untimed gather window must not inherit the live HUD's much tighter grouping choice");
  assert.doesNotMatch(source, /useState<140 \| 240 \| 480>|chordWindowMs <= 80/);
  assert.match(source, /chordWindowMs: gathersTexture \? clusterWindow : 40/,
    "single-note reductions retain their immediate input path");
  assert.match(source, /<span>Chord gather<\/span><select value=\{clusterWindow\}/);
  assert.match(source, /changeGatherWindow\(parseEarSearchChordWindow\(event.target.value\)\)/);
  assert.match(source, /EAR_SEARCH_CHORD_WINDOWS.map\(\(windowMs\) => <option key=\{windowMs\} value=\{windowMs\}/);
  assert.match(source, /windowMs === 300 \? "Close" : windowMs === 600 \? "Forgiving" : "Slow build"/);
  assert.match(source, /Time from the first played key, separate from live HUD grouping\. Saved for this tab; rhythm is not graded\./);
});

test("gather choices load from tab storage and are written only after an explicit selection", async () => {
  const source = await readHud();
  assert.match(source, /setClusterWindow\(parseEarSearchChordWindow\(window.sessionStorage.getItem\(EAR_SEARCH_GATHER_STORAGE_KEY\)\)\)/);
  const change = gatherChangeBody(source);
  assert.match(change, /window.sessionStorage.setItem\(EAR_SEARCH_GATHER_STORAGE_KEY, String\(value\)\)/);
  assert.equal((source.match(/sessionStorage.setItem\(EAR_SEARCH_GATHER_STORAGE_KEY/g) ?? []).length, 1,
    "mounting the HUD must not overwrite a stored choice with the initial default");
  assert.doesNotMatch(source, /localStorage/,
    "Sound Finder score and gather preferences remain scoped to this browser tab");
});

test("changing tolerance clears only unfinished input without resetting finds, resuming capture, or stopping reference audio", async () => {
  const change = gatherChangeBody(await readHud());
  assert.match(change, /captureProbeBoundary\(\)/);
  assert.match(change, /clearFutureEchoes\(\)/);
  assert.match(change, /rearmEarSearchTracker\(searchLandings, current, boundaryId\)/);
  assert.match(change, /setClusterClockMs\(0\)/);
  assert.match(change, /setClusterWindow\(value\)/);
  assert.match(change, /if \(phase !== "playing"\) setAudioNotice/,
    "reference playback must retain its current playback message");
  assert.doesNotMatch(change, /onResumeCapture|setFrozen|setPhase|beginProbeSearch|prepareTargetChange|resetProgress|stopAudio|disposeAudio|setTracker\(null\)/,
    "preference changes must preserve paused capture, completed progress, and explicit listening");
});

test("the tolerance-change handler preserves an accepted prefix and drops only the partial chord", async () => {
  const body = gatherChangeBody(await readHud());
  const change = new Function(
    "captureProbeBoundary", "clearFutureEchoes", "probeBoundaryRef", "setTracker", "searchLandings",
    "rearmEarSearchTracker", "setClusterClockMs", "setClusterWindow", "phase", "setAudioNotice",
    "window", "EAR_SEARCH_GATHER_STORAGE_KEY", "value", body,
  );
  const target = [
    { id: "first", notes: [60], measureIndex: 0, measureNumber: "1" },
    { id: "chord", notes: [64, 67], measureIndex: 0, measureNumber: "1" },
  ];
  for (const phase of ["searching", "playing"]) {
    let tracker = advanceEarSearchTracker(target, createEarSearchTracker(target, 0), [
      { id: 1, note: 60, onsetMs: 100 },
      { id: 2, note: 64, onsetMs: 1000 },
    ], { chordWindowMs: 600, nowMs: 1000 });
    assert.equal(tracker.matchedLandings, 1);
    assert.equal(tracker.pendingAttacks.length, 1);
    const boundary = { current: { eventId: -1 } };
    let captured = 0;
    let cleared = 0;
    let clock = 1000;
    let chosen = 600;
    let notice = "Reference is playing";
    const writes = [];
    change(
      () => { captured += 1; boundary.current.eventId = 2; },
      () => { cleared += 1; }, boundary, (update) => { tracker = update(tracker); }, target,
      rearmEarSearchTracker, (value) => { clock = value; }, (value) => { chosen = value; }, phase,
      (value) => { notice = value; }, { sessionStorage: { setItem: (...args) => writes.push(args) } },
      EAR_SEARCH_GATHER_STORAGE_KEY, 1000,
    );
    assert.equal(captured, 1);
    assert.equal(cleared, 1);
    assert.equal(tracker.matchedLandings, 1);
    assert.deepEqual(tracker.acceptedProbeIds, [1]);
    assert.deepEqual(tracker.pendingAttacks, []);
    assert.equal(tracker.latest, null);
    assert.equal(tracker.processedThroughEventId, 2);
    assert.equal(clock, 0);
    assert.equal(chosen, 1000);
    assert.deepEqual(writes, [[EAR_SEARCH_GATHER_STORAGE_KEY, "1000"]]);
    assert.equal(phase === "playing" ? notice === "Reference is playing" : notice.includes("Your finds are kept"), true);
  }
});

test("pending chord feedback acknowledges distinct played keys without leaking the hidden target", async () => {
  const source = await readHud();
  assert.match(source, /const canProbe = visiblePhase === "searching" && !frozen/);
  assert.match(source, /const gatheringKeys = canProbe \? new Set\(tracker\?\.pendingAttacks.map\(\(attack\) => attack.note\) \?\? \[\]\).size : 0/);
  assert.match(source, /const feedback = !frozen && !gathering &&/,
    "a stale wrong-direction cue must not masquerade as feedback on an unfinished chord");
  const summary = source.match(/const gatherSummary = ([^\n]+)/)?.[1] ?? "";
  assert.match(summary, /distinct played key/);
  assert.match(summary, /from the first key; rhythm is not graded/);
  assert.doesNotMatch(summary, /expected|searchLandings|targetLandings|midiLabel|pitchClass|noteLabel|\.notes|total|matched/,
    "the receipt may count the player's input, never name or count the hidden chord");
  for (const channel of ["place", "direction", "interval", "collectionCue", "texture"]) {
    assert.match(source, new RegExp(`const ${channel} = hintsPaused \\? pausedCue : gathering \\? gatheringCue`));
  }
  assert.match(source, /gathering \? `Gathering chord · \$\{gatheringKeys\} played key/);
  assert.match(source, /gathering \? `\$\{gatherSummary\} Repeating a key does not add another chord member\.`/);
  assert.match(source, /data-gathering=\{gathering \|\| undefined\}/);
  assert.match(source, /gathering \? `\$\{gatheringKeys\} played key\$\{gatheringKeys === 1 \? "" : "s"\} gathering · not yet judged`/);
  assert.match(source, /className="sr-only" role="status" aria-live="polite" aria-atomic="true">\{hintsPaused \?[\s\S]*? : gathering \? gatherSummary/);
});

test("an unfinished chord cannot revive a historical future echo", async () => {
  const source = await readHud();
  const start = source.indexOf("const latest = tracker?.recentProbes.at(-1)");
  const end = source.indexOf("if (tracker.latest.probeId", start);
  assert.ok(start >= 0 && end > start);
  const gate = source.slice(start, end);
  assert.match(gate, /frozen \|\| phase !== "searching"/);
  assert.match(gate, /tracker.pendingAttacks.length > 0/);
  assert.match(gate, /clearFutureEchoes\(\);\s*return/);
});

test("kiosk Sound Finder keeps every setting in one closed Settings panel and hides the demo's working title", async () => {
  const source = await readHud();
  assert.match(source, /const \[open, setOpen\] = useState\(false\);/, "the Settings panel starts closed");
  assert.match(source, /<FinderSettings>\{searchControls\}<div className=\{styles\.controls\}>\{soundControls\}<\/div>/,
    "the kiosk panel holds both the search and the sound controls");
  assert.match(source, /\{kiosk \? null : searchControls\}/, "the kiosk deck does not also show the search controls");
  assert.match(source, /\{!isDemo && !kiosk && <footer className=\{styles\.footerDeck\}>/, "the kiosk has no footer of sound controls");
  assert.match(source, /compact && builtInScore \? "Demo piece"/, "kiosk and phone call the built-in score Demo piece");
});

test("kiosk Sound Finder: title once, Play phrase to find at the top centre, demo beside Settings, bars picked from the rail", async () => {
  const source = await readHud();
  assert.match(source, /kiosk \? <div className=\{styles\.identity\}><h3 id="ear-search-title"/,
    "the kiosk heading is the music's title, with no second Sound Finder label");
  assert.match(source, /<div className=\{styles\.kioskPlay\}>[\s\S]*?Play phrase to find<\/button>/,
    "the main action is its own centred block");
  assert.match(source, /\{revealButton\}\s*\{demoButton\}\s*<FinderSettings>/, "the demo starts from the header, next to Settings");
  const rail = source.slice(source.indexOf("const songRail ="), source.indexOf("const kioskStatus ="));
  assert.doesNotMatch(rail, /demoButton/, "the song rail's bottom strip no longer holds the demo");
  assert.match(rail, /const canJump = start >= 0 && start !== safeChunkIndex && !isDemo;/,
    "every bar but the current start is a tap target, inside or outside the box");
  assert.match(rail, /onClick=\{\(\) => chooseChunk\(start\)\}/);
  assert.match(rail, /\{framePicker\}/, "a compact dropdown stays as a fallback");
  assert.match(source, /kiosk \? <>[\s\S]*?<div className=\{styles\.transport\}>(?:(?!frameStepper)[\s\S])*?<\/FinderSettings>/,
    "the kiosk header drops the old arrow stepper");
});

test("kiosk staff lines flash in the same layer and colour as the clefs", async () => {
  const [layer, css, kiosk] = await Promise.all([
    readFile(new URL("../app/sound-finder/kiosk/KioskStaffLayer.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/sound-finder/kiosk/KioskStaffLayer.module.css", import.meta.url), "utf8"),
    readFile(new URL("../app/sound-finder/kiosk/kiosk.css", import.meta.url), "utf8"),
  ]);
  assert.match(layer, /GRAND_STAFF_LINES\.map[\s\S]*?className=\{styles\.line\}[\s\S]*?<StaffClefs \/>/, "lines and clefs render together");
  assert.match(layer, /<div ref=\{flashRef\} className=\{styles\.flash\}[\s\S]*?\{clefs\}/, "both share the flash envelope");
  assert.match(css, /\.baseline, \.flash \{ color: #f1f3f6; \}/);
  assert.match(css, /\.line \{[\s\S]*?background: currentColor;/);
  assert.match(css, /\.clefs \{[\s\S]*?fill: currentColor;/);
  assert.match(kiosk, /\[data-pitch-staff\] > :is\(i, span\) \{ visibility: hidden; \}/, "the page's dimmer lines step aside");
});

test("kiosk header keeps every tool clear of the centred Play button at any width", async () => {
  const css = await readFile(new URL("../app/PianoEarSearchHud.module.css", import.meta.url), "utf8");
  // A browser sweep (640–1920 px, during practice and after completion) found
  // Reset / Practice again over Play at 901–1100 px with a 900 px breakpoint.
  assert.match(css, /@media \(min-width: 1151px\) \{\s*:global\(\[data-piano-kiosk\]\) \.kioskDeck \{ grid-template-columns: minmax\(0, 1fr\) auto minmax\(max-content, 1fr\); \}/,
    "one row only from 1151 px, and the tools column never shrinks under its content");
  assert.match(css, /@media \(min-width: 640px\) and \(max-width: 1150px\) \{\s*:global\(\[data-piano-kiosk\]\) \.kioskDeck \{ grid-template-columns: minmax\(0, 1fr\) auto; \}[\s\S]*?\.kioskDeck \.kioskPlay \{ grid-column: 1 \/ -1; grid-row: 2; \}/,
    "narrower kiosks put Play on its own row");
  assert.doesNotMatch(css, /\.kioskDeck \{ grid-template-columns: minmax\(0, 1fr\) auto minmax\(0, 1fr\); \}/);
  const hud = await readHud();
  assert.match(hud, /choose \$\{kiosk \? "Reset" : "Reset probes"\} for a fresh search/, "kiosk copy names the button it shows");
});
