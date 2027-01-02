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
  assert.doesNotMatch(source.slice(source.indexOf("<KioskSlot slot={KIOSK_BAR_SLOT}>"), source.indexOf("<KioskSlot slot={KIOSK_MENU_SLOT}>")), /searchControls/,
    "the kiosk bar does not also show the search controls");
  assert.match(source, /\{!isDemo && !kiosk && <footer className=\{styles\.footerDeck\}>/, "the kiosk has no footer of sound controls");
  assert.match(source, /compact && builtInScore \? "Demo piece"/, "kiosk and phone call the built-in score Demo piece");
});

test("kiosk Sound Finder: tool tabs, Reveal, Hum, MIDI and a menu in one bar; Play phrase to find heads the rail (STU-332)", async () => {
  const source = await readHud();
  const toolbar = await readFile(new URL("../app/sound-finder/kiosk/KioskToolbar.tsx", import.meta.url), "utf8");
  const bar = source.slice(source.indexOf("<KioskSlot slot={KIOSK_BAR_SLOT}><div className={cx(styles.kioskBar, styles.kioskBarReveal)}>"), source.indexOf("<KioskSlot slot={KIOSK_MENU_SLOT}>"));
  assert.match(bar, /<div className=\{cx\(styles\.kioskBar, styles\.kioskBarReveal\)\}>\{revealButton\}<\/div><\/KioskSlot>/, "the tool's part of the bar is Reveal alone");
  assert.doesNotMatch(bar, /listenButton|ear-search-title|demoButton|FinderSettings|resetSearch|frameStepper/, "Play and the title moved to the rail; the rest is in the menu");
  const menu = source.slice(source.indexOf("<KioskSlot slot={KIOSK_MENU_SLOT}>"), source.indexOf("</KioskSlot>", source.indexOf("<KioskSlot slot={KIOSK_MENU_SLOT}>")));
  assert.match(menu, /resetSearch[\s\S]*?\{demoButton\}[\s\S]*?<FinderSettings>/, "Reset, Demo and Settings move to the menu");
  // The bar holds the four tool tabs, Hum, MIDI status and the menu button;
  // Visuals, Kiosk settings and Refresh live in the slide-out panel.
  const menuPanel = toolbar.slice(toolbar.indexOf('<aside ref={menuRef} id="kiosk-menu"'), toolbar.indexOf("</aside>"));
  const barPart = toolbar.slice(toolbar.indexOf('<header className="kiosk-toolbar">'), toolbar.indexOf('<aside ref={menuRef}'));
  assert.match(barPart, /className="kiosk-midi"/);
  assert.match(barPart, /<div className="kiosk-hum"><HumMonitorToggle \/><\/div>\s*<button type="button" className="kiosk-midi"/, "Hum sits in the bar, beside MIDI");
  assert.doesNotMatch(menuPanel, /<HumMonitorToggle \/>/, "Hum is no longer in the slide-out");
  assert.match(barPart, /aria-label="Menu" aria-expanded=\{menuOpen\} aria-controls="kiosk-menu"/);
  assert.match(barPart, /\{finderOnly \? null : <nav className="kiosk-tabs" aria-label="Practice tools">/, "the four tools are tabs in the bar, hidden with Sound Finder only on");
  assert.doesNotMatch(menuPanel, /Practice tools/, "the tools are no longer in the menu");
  for (const part of [/<PitchVisualSettingsMenu \/>/, /Kiosk settings/, /Refresh/]) {
    assert.match(menuPanel, part);
    assert.doesNotMatch(barPart, part);
  }
  const rail = source.slice(source.indexOf("const kioskPlayButton ="), source.indexOf("const kioskStatus ="));
  assert.match(rail, /<aside className=\{styles\.songRail\} aria-label="Song progress">\s*\{isDemo \? null : <div className=\{styles\.kioskPlay\}>\{kioskPlayButton\}<\/div>\}/,
    "Play phrase to find is the first thing in the rail");
  assert.match(rail, /<span className=\{styles\.playLabel\}>Play<span className=\{styles\.playRest\}> phrase to find<\/span><\/span><\/button>/);
  assert.doesNotMatch(rail, /demoButton/, "the song rail's bottom strip no longer holds the demo");
  assert.match(rail, /const canJump = start >= 0 && start !== safeChunkIndex && !isDemo;/,
    "every bar but the current start is a tap target, inside or outside the box");
  assert.match(rail, /onClick=\{\(\) => chooseChunk\(start\)\}/);
  assert.match(rail, /\{isDemo \? <span>Song<\/span> : <h3 id="ear-search-title"[^>]*>\{scoreTitle\}<\/h3>\}\{isDemo \? null : framePicker\}/, "the music's title heads the bars, with a compact dropdown as a fallback");
});

test("kiosk exact map: Reveal turns into Close in the same place, with no explanatory text", async () => {
  const source = await readHud();
  const css = await readFile(new URL("../app/PianoEarSearchHud.module.css", import.meta.url), "utf8");
  assert.match(source, /\{revealed \? kiosk \? "Close" : "Hide exact map" : kiosk \? "Reveal" : "Reveal exact map"\}/);
  assert.match(source, /explain=\{!kiosk\}/, "the kiosk map drops the explanatory paragraph");
  assert.match(source, /\{explain \? <p>This exact map appears only because you chose Reveal/, "the main lab keeps it");
  assert.match(css, /\.kioskReveal \{[^}]*inset: calc\(var\(--kiosk-bar-h, 61px\) \+ 5px\) 10px 10px;/, "the map opens under the bar, so Close stays where Reveal was");
});

test("kiosk staff lines flash in the same layer and colour as the clefs", async () => {
  const [layer, css, kiosk] = await Promise.all([
    readFile(new URL("../app/sound-finder/kiosk/KioskStaffLayer.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/sound-finder/kiosk/KioskStaffLayer.module.css", import.meta.url), "utf8"),
    readFile(new URL("../app/sound-finder/kiosk/kiosk.css", import.meta.url), "utf8"),
  ]);
  assert.match(layer, /GRAND_STAFF_LINES\.map[\s\S]*?className=\{styles\.line\}[\s\S]*?<StaffClefs \/>/, "lines and clefs render together");
  assert.match(layer, /<div ref=\{flashRef\} className=\{styles\.flash\}[\s\S]*?\{clefs\}/, "both share the flash envelope");
  assert.match(css, /\.baseline, \.flash \{ --kiosk-staff-ink: #f1f3f6; color: var\(--kiosk-staff-ink\); \}/);
  assert.match(css, /\.flash \{ z-index: 8; opacity: 0; \}/, "the flash sits under the notes (z-index 9), so no line crosses a notehead");
  assert.match(css, /\.line \{[\s\S]*?background: currentColor;/);
  assert.match(css, /\.clefs \{[\s\S]*?fill: currentColor;/);
  assert.match(kiosk, /\[data-pitch-staff\] > :is\(i, span\) \{ visibility: hidden; \}/, "the page's dimmer lines step aside");
});

test("kiosk notes stay twice as long, and the colour covers 1.75 times the STU-298 area", async () => {
  const [layer, visuals, kiosk] = await Promise.all([
    readFile(new URL("../app/sound-finder/kiosk/KioskStaffLayer.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/PitchVisuals.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/sound-finder/kiosk/kiosk.css", import.meta.url), "utf8"),
  ]);
  assert.match(visuals, /export const NOTE_FLASH_MS = 820;/);
  assert.match(visuals, /duration: \(reducedMotion \? NOTE_FLASH_REDUCED_MS : NOTE_FLASH_MS\) \* hold/);
  assert.match(layer, /export const KIOSK_NOTE_HOLD_SCALE = 2;/);
  assert.match(layer, /setNoteHoldScale\(KIOSK_NOTE_HOLD_SCALE\);\s*return \(\) => setNoteHoldScale\(1\);/, "the main lab keeps 820 ms");
  assert.match(kiosk, /transparent 12\.25%, transparent 87\.75%/);
  assert.match(kiosk, /transparent 17\.5%, transparent 82\.5%/);
  assert.match(kiosk, /height: calc\(6\.125 \* var\(--pitch-staff-step-size\)\);/);
  assert.match(kiosk, /\[data-quarter-note\] > ellipse \{ rx: 1\.32px; ry: \.94px; transform: rotate\(-20deg\); \}/, "a notehead one staff space tall");
});

test("kiosk ledger lines draw under every note, never inside a later note's layer (STU-302 review)", async () => {
  const [layer, layerCss, kiosk] = await Promise.all([
    readFile(new URL("../app/sound-finder/kiosk/KioskStaffLayer.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/sound-finder/kiosk/KioskStaffLayer.module.css", import.meta.url), "utf8"),
    readFile(new URL("../app/sound-finder/kiosk/kiosk.css", import.meta.url), "utf8"),
  ]);
  // Each note sits in its own opacity layer, so a later note's ledgers (for
  // example E6 over C6) or a note's own centre ledger (over its taper) would
  // paint over a head. The kiosk hides both and draws them in the staff layer.
  assert.match(kiosk, /body:has\(> \[data-kiosk-ledgers\]\) \[data-quarter-note\] > line,\s*body:has\(> \[data-kiosk-ledgers\]\) \[data-pitch-visual="note"\] > span > i:not\(:last-of-type\) \{ display: none; \}/);
  assert.match(layer, /<div ref=\{ledgerRef\} className=\{styles\.ledgerLayer\} data-kiosk-ledgers=""[\s\S]*?\{ledgersVisible \? LEDGERED_NOTES\.map[\s\S]*?styles\.ledgerAtHead[\s\S]*?styles\.ledgerAtTaper/,
    "ledgers at both the note and its taper live in their own layer, under the notes");
  // All four Visuals combinations: the notes' own ledgers stay hidden whenever
  // kiosk Sound Finder is open (the marker renders before any settings check),
  // and the replacements follow the note markers, not the staff flash.
  assert.match(layer, /if \(!mounted\) return null;[\s\S]*?if \(!visible\) return createPortal\(ledgerLayer, document\.body\);/);
  assert.match(layer, /const ledgersVisible = staffMode && settings\.noteFlash;/);
  assert.match(layer, /subscribeNoteFlash\(\(notes\) => \{[\s\S]*?querySelector\(`\[data-ledger-note="\$\{note\}"\]`\)[\s\S]*?ledgers\.animate\(\.\.\.kioskNoteEnvelope\(\)\)/,
    "each note's ledgers share its envelope");
  assert.match(layerCss, /\.ledgerAtHead \{ left: var\(--pitch-staff-note-x\); \}/);
  assert.match(layerCss, /\.ledgerAtTaper \{ left: 50%; \}/);
  assert.match(layerCss, /\.ledgerLayer \{\s*position: fixed;\s*inset: 0;\s*z-index: 8;/);
  const visuals = await readFile(new URL("../app/PitchVisuals.tsx", import.meta.url), "utf8");
  assert.match(visuals, /if \(staffMode && current\.noteFlash\) \{[\s\S]*?noteFlashListenersRef\.current\.forEach/);
});

test("kiosk menu rows stay put until a tap lands, and the map keeps focus with Close (STU-302 review)", async () => {
  const [hud, visuals, toolbar, css] = await Promise.all([
    readHud(),
    readFile(new URL("../app/PitchVisualSettings.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/sound-finder/kiosk/KioskToolbar.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/PianoEarSearchHud.module.css", import.meta.url), "utf8"),
  ]);
  const settings = hud.slice(hud.indexOf("function FinderSettings("), hud.indexOf("return <div ref={rootRef} className={styles.finderSettings}>"));
  assert.match(settings, /document\.addEventListener\("click", closeOutside\)/, "Settings collapses after the tap, not on pointerdown");
  assert.doesNotMatch(settings, /addEventListener\("pointerdown"/);
  assert.match(visuals, /if \(\(event\.type === "click"\) !== inKioskMenu\(\)\) return;/,
    "Visuals waits for the click only inside the kiosk menu; elsewhere a press or swipe still closes it");
  assert.match(visuals, /document\.addEventListener\("pointerdown", closeOutside\);\s*document\.addEventListener\("click", closeOutside\);/);
  assert.match(toolbar, /\[menuRef, menuButtonRef, settings\]\.some\(\(ref\) => ref\.current\?\.contains\(target\)\)/,
    "a tap on the bar (Reveal, Play) closes the menu");
  assert.match(hud, /<div className=\{cx\(styles\.stage, kiosk && styles\.kioskStage\)\} inert=\{kiosk && revealed \? true : undefined\}>/,
    "controls under the kiosk map are inert");
  assert.match(hud, /if \(event\.key !== "Tab" \|\| event\.currentTarget\.getAttribute\("role"\) !== "dialog"\) return;/,
    "only the modal map traps Tab");
  assert.match(css, /@media \(max-width: 480px\) \{\s*\.kioskBar \{ grid-template-columns: minmax\(0, 1fr\) auto; gap: 6px; \}/,
    "a phone-width kiosk keeps Play and Reveal apart");
});

test("a Visuals change clears the kiosk ledger and staff flashes with the page's (STU-302 follow-up)", async () => {
  const layer = await readFile(new URL("../app/sound-finder/kiosk/KioskStaffLayer.tsx", import.meta.url), "utf8");
  // Cleared on every Visuals change, and on every page clear (STU-33 review).
  assert.match(layer, /for \(const ref of \[flashRef, ledgerRef\]\) ref\.current\?\.getAnimations\?\.\(\{ subtree: true \}\)\.forEach\(\(animation\) => animation\.cancel\(\)\); \};\s*clear\(\);\s*return subscribeClearFlashes\(clear\);\s*\}, \[settings, subscribeClearFlashes\]\);/);
});

test("STU-321 review fixes: arrow pivot, compact Play, Sound scoped to kiosk and phone, Progress only first screen", async () => {
  const source = await readHud();
  const css = await readFile(new URL("../app/PianoEarSearchHud.module.css", import.meta.url), "utf8");
  // One pivot for the direction arrow: the transform attribute names (24, 24); CSS adds none.
  assert.match(source, /transform=\{pointing === "down" \? "rotate\(180 24 24\)" : pointing === "neutral" \? "rotate\(45 24 24\)" : undefined\}/);
  assert.doesNotMatch(css, /\.hintIcon[^{]*\{[^}]*transform-origin/);
  // Hum shares the bar: "Play" alone below 900 px, with MIDI on or off.
  assert.match(css, /@media \(max-width: 900px\) \{\s*\.kioskBar \.playRest \{ display: none; \}/);
  // The Sound setting, its saved choice and the piano voice belong to the kiosk and phone only.
  assert.match(source, /const soundChoice = isStandalone \|\| kiosk \? sound : null;/);
  assert.match(source, /\{soundChoice \? <label><span>Sound<\/span>/);
  assert.match(source, /if \(isStandalone \|\| kiosk\) \{\s*try \{ setSound\(parseSoundFinderSound/);
  assert.equal(source.match(/scheduleLegacyTriangleNote\(/g)?.length, 2, "the main lab's phrase and hint keep the triangle voice");
  assert.doesNotMatch(source, /scheduleSoundFinderNote\(context!, master!, sound,/);
  // Progress only keys on the pass's try count, which survives a replay (tests/sound-finder-hints.test.ts).
  assert.match(source, /<strong>\{visibleHintCard\(cue, blind, attempts\)\.title\}<\/strong>/);
  assert.match(source, /const attempts = evaluation\?\.probeCount \?\? 0;/);
  assert.doesNotMatch(source, /blind && feedback/);
});
