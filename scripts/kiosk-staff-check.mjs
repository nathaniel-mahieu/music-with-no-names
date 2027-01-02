// Kiosk staff check (STU-33). Plays a chord on a fake Web MIDI keyboard on
// every kiosk tab and checks, in the real page, that the bright kiosk staff
// is on screen and flashing at full strength with the notes, and that the
// page staff's dim lines are hidden. Saves a screenshot of each tab mid-note.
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
await browser.close();
process.exit(failed ? 1 : 0);
