// Kiosk staff check (STU-33). Plays a chord on a fake Web MIDI keyboard on
// every kiosk tab and checks, in the real page, that the bright kiosk staff
// is on screen and flashing at full strength with the notes, and that the
// page staff's dim lines are hidden. Saves a screenshot of each tab mid-note.
// Then interrupts a flash the two ways the page clears its own flashes (a tab
// change, a no-feedback cold check) and checks the kiosk staff and ledger
// lines clear with the note, and that the next attack still flashes.
//
// Not part of `pnpm test`: it needs a running server and Playwright, which
// this repo does not depend on. Usage, with `pnpm dev` running:
//   NODE_PATH=<dir with playwright-core> node scripts/kiosk-staff-check.mjs
//   KIOSK_URL=https://…/sound-finder/kiosk/ SHOTS=/tmp/shots node scripts/kiosk-staff-check.mjs
// Exits 1 on any reported issue.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const KIOSK_URL = process.env.KIOSK_URL || "http://localhost:3000/sound-finder/kiosk/";
const SHOTS = process.env.SHOTS;
const browser = await chromium.launch();
// Galaxy Tab A11+ in landscape, in CSS pixels.
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
await page.addInitScript(() => {
  const listeners = new Set();
  const input = { id: "check", name: "Check piano", manufacturer: "", state: "connected", type: "input", onmidimessage: null,
    addEventListener: (_, l) => listeners.add(l), removeEventListener: (_, l) => listeners.delete(l) };
  window.__midi = (bytes) => { const event = { data: new Uint8Array(bytes), timeStamp: performance.now() }; input.onmidimessage?.(event); listeners.forEach((l) => l(event)); };
  navigator.requestMIDIAccess = async () => ({ inputs: new Map([["check", input]]), outputs: new Map(), onstatechange: null });
});
await page.goto(KIOSK_URL, { waitUntil: "networkidle" });
await page.waitForTimeout(700);
await page.getByRole("button", { name: /connect midi/i }).first().click().catch(() => {});
await page.waitForTimeout(300);
const tabs = await page.locator(".kiosk-tabs button").allInnerTexts();
let failed = false;
const EXPECTED_TABS = ["Interval Glow", "Sound Finder", "Immersion", "Absolute Pitch"];
if (EXPECTED_TABS.some((name, i) => !tabs[i]?.includes(name))) { console.log(`FAIL tabs ${JSON.stringify(tabs)}`); failed = true; }
const chord = [60, 64, 67, 79, 43];
for (let t = 0; t < tabs.length; t++) {
  await page.locator(".kiosk-tabs button").nth(t).click();
  await page.waitForTimeout(600);
  await page.evaluate((notes) => notes.forEach((n) => window.__midi([0x90, n, 90])), chord);
  await page.waitForTimeout(200);
  const r = await page.evaluate(() => {
    const layers = document.querySelectorAll("body > [data-kiosk-staff-layer]:not([hidden])");
    const flash = layers[0]?.nextElementSibling;
    const line = flash?.querySelector("i");
    const pageLine = document.querySelector("[data-pitch-staff] > i");
    return {
      layers: layers.length,
      flashOpacity: flash ? Number(getComputedStyle(flash).opacity) : 0,
      lineColor: line ? getComputedStyle(line).backgroundColor : null,
      lineHeight: line ? line.getBoundingClientRect().height : 0,
      pageLineVisible: pageLine ? getComputedStyle(pageLine).visibility !== "hidden" : false,
    };
  });
  const issues = [];
  if (r.layers !== 1) issues.push(`${r.layers} kiosk staff layers`);
  if (r.flashOpacity < .9) issues.push(`staff flash opacity ${r.flashOpacity.toFixed(2)} mid-note`);
  if (r.lineColor !== "rgb(241, 243, 246)") issues.push(`line colour ${r.lineColor}`);
  if (r.lineHeight < 2) issues.push(`line ${r.lineHeight.toFixed(1)} px thick`);
  if (r.pageLineVisible) issues.push("dim page staff lines still visible");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/staff-${t}-${tabs[t].replace(/\W+/g, "-")}.png` });
  console.log(`${tabs[t].padEnd(16)} ${issues.length ? "FAIL " + issues.join("; ") : `ok (flash ${r.flashOpacity.toFixed(2)}, ${r.lineHeight.toFixed(1)} px)`}`);
  if (issues.length) failed = true;
  await page.evaluate((notes) => notes.forEach((n) => window.__midi([0x80, n, 0])), chord);
  await page.waitForTimeout(1800);
}
// Interruptions: MIDI 88 (ledger lines above the treble staff), released
// after 110 ms, then the page clears its flashes about 300 ms in.
const flashState = () => page.evaluate(() => {
  const flash = document.querySelector("body > [data-kiosk-staff-layer]:not([hidden])")?.nextElementSibling;
  const ledgers = document.querySelector('[data-kiosk-ledgers] [data-ledger-note="88"]');
  return { flash: flash ? Number(getComputedStyle(flash).opacity) : -1, ledgers: ledgers ? Number(getComputedStyle(ledgers).opacity) : -1 };
});
const tap88 = async () => { await page.evaluate(() => window.__midi([0x90, 88, 90])); await page.waitForTimeout(110); await page.evaluate(() => window.__midi([0x80, 88, 0])); };
const interruptions = [
  ["tab change", async () => { await page.locator(".kiosk-tabs button").nth(0).click(); await page.waitForTimeout(500); },
    async () => { await page.locator(".kiosk-tabs button").nth(2).click(); }],
  ["no-feedback cold check", async () => { await page.locator(".kiosk-tabs button").nth(3).click(); await page.waitForTimeout(500); await page.getByRole("button", { name: /cold check · no feedback/i }).first().click(); await page.waitForTimeout(300); },
    async () => { await page.getByRole("button", { name: /start cold check/i }).first().click(); }],
];
for (const [name, setup, interrupt] of interruptions) {
  await setup();
  await tap88();
  await page.waitForTimeout(190);
  const before = await flashState();
  await interrupt();
  await page.waitForTimeout(60);
  const after = await flashState();
  const issues = [];
  if (before.flash < .9 || before.ledgers < .9) issues.push(`not flashing before the ${name} (staff ${before.flash}, ledgers ${before.ledgers})`);
  if (after.flash > .05) issues.push(`staff flash ${after.flash.toFixed(2)} after the ${name}`);
  if (after.ledgers > .05) issues.push(`ledger lines ${after.ledgers.toFixed(2)} after the ${name}`);
  console.log(`${name.padEnd(24)} ${issues.length ? "FAIL " + issues.join("; ") : "ok (cleared)"}`);
  if (issues.length) failed = true;
  await page.waitForTimeout(1800);
}
// The next attack after a clear still flashes.
await page.locator(".kiosk-tabs button").nth(0).click();
await page.waitForTimeout(500);
await tap88();
await page.waitForTimeout(150);
const next = await flashState();
const nextOk = next.flash >= .9 && next.ledgers >= .9;
console.log(`${"next attack".padEnd(24)} ${nextOk ? "ok" : `FAIL staff ${next.flash}, ledgers ${next.ledgers}`}`);
if (!nextOk) failed = true;

// Interval Glow: the flashed note names never cover the ring or the
// readings. A five-note chord at tablet sizes, read about 280 ms in.
for (const [w, h] of [[1280, 800], [960, 600]]) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  await p.addInitScript(() => {
    const listeners = new Set();
    const input = { id: "check", name: "Check piano", manufacturer: "", state: "connected", type: "input", onmidimessage: null,
      addEventListener: (_, l) => listeners.add(l), removeEventListener: (_, l) => listeners.delete(l) };
    window.__midi = (bytes) => { const event = { data: new Uint8Array(bytes), timeStamp: performance.now() }; input.onmidimessage?.(event); listeners.forEach((l) => l(event)); };
    navigator.requestMIDIAccess = async () => ({ inputs: new Map([["check", input]]), outputs: new Map(), onstatechange: null });
  });
  await p.goto(KIOSK_URL, { waitUntil: "networkidle" });
  await p.waitForTimeout(700);
  await p.getByRole("button", { name: /connect midi/i }).first().click().catch(() => {});
  await p.waitForTimeout(300);
  await p.evaluate((notes) => notes.forEach((n) => window.__midi([0x90, n, 90])), chord);
  await p.waitForTimeout(280);
  const overlaps = await p.evaluate(() => {
    const names = [...document.querySelectorAll('[data-pitch-visual="names"] > span')].filter((e) => !e.hidden && Number(getComputedStyle(e).opacity) > .05);
    const others = [...document.querySelectorAll(".interval-glow-stage text, .interval-glow-stage circle, .interval-glow-readings article")]
      .filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== "hidden");
    const hit = [];
    for (const n of names) for (const part of n.children) {
      const a = part.getBoundingClientRect();
      for (const o of others) {
        const b = o.getBoundingClientRect();
        const x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (x > .5 && y > .5) hit.push(`${part.textContent.trim()} × ${(o.textContent || o.tagName).trim().slice(0, 14)}`);
      }
    }
    return { shown: names.length, hit: [...new Set(hit)] };
  });
  const bad = overlaps.shown === 0 || overlaps.hit.length > 0;
  console.log(`${`names ${w}x${h}`.padEnd(24)} ${bad ? `FAIL ${overlaps.shown} names shown; ${overlaps.hit.join(", ")}` : `ok (${overlaps.shown} names clear)`}`);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/names-${w}x${h}.png` });
  if (bad) failed = true;
  await p.close();
}

await browser.close();
process.exit(failed ? 1 : 0);
