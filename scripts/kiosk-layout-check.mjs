// Kiosk layout check (STU-332, STU-340). Source-pattern tests cannot see
// layout, so this drives the real page in Chromium and reports, per size and
// tab: the page's scroll height, the Interval Glow ring's rendered height,
// whether Sound Finder's Play button and first bar are on screen before any
// scrolling, overlapping or offscreen bar buttons (also after the visual demo
// finishes) and each tab's accessible name next to its visible text.
//
// Not part of `pnpm test`: it needs a running server and Playwright, which
// this repo does not depend on. Usage, with `pnpm dev` running:
//   NODE_PATH=<dir with playwright-core> node scripts/kiosk-layout-check.mjs [WxH,...]
//   KIOSK_URL=https://…/sound-finder/kiosk/ node scripts/kiosk-layout-check.mjs
// Exits 1 if any size reports a ring of 0 px, a hidden Play or first bar,
// an overlap or an offscreen button.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const KIOSK_URL = process.env.KIOSK_URL || "http://localhost:3000/sound-finder/kiosk";
let failed = false;
const sizes = (process.argv[2] || "390x844,640x480,800x600,800x1280,900x700,1024x600,1280x800").split(",").map(s => s.split("x").map(Number));
const browser = await chromium.launch();
const barCheck = () => {
  const bar = document.querySelector(".kiosk-toolbar");
  const els = [...bar.querySelectorAll(".kiosk-tabs button, #kiosk-bar-slot button, .kiosk-hum button, .kiosk-midi, .kiosk-menu-button")].filter(e => e.offsetParent);
  const r = els.map(e => ({ n: (e.getAttribute("aria-label") || e.innerText).trim().slice(0, 14), b: e.getBoundingClientRect() }));
  const issues = [];
  for (const a of r) { if (a.b.left < -0.5 || a.b.right > innerWidth + 0.5) issues.push(`${a.n} offscreen`); }
  for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
    const a = r[i].b, b = r[j].b; const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ox > 0.5 && oy > 0.5) issues.push(`${r[i].n}×${r[j].n} ${ox.toFixed(0)}px`);
  }
  return { barH: Math.round(bar.getBoundingClientRect().height), issues };
};
for (const [w, h] of sizes) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on("pageerror", e => console.log("PAGEERROR", e.message));
  await page.goto(KIOSK_URL, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  const out = [];
  for (const id of ["interval-glow", "ear-search", "immersion", "absolute-pitch"]) {
    await page.locator(`.kiosk-tabs button`).nth(["interval-glow", "ear-search", "immersion", "absolute-pitch"].indexOf(id)).click();
    await page.waitForTimeout(600);
    const m = await page.evaluate(barCheck);
    const sh = await page.evaluate(() => document.documentElement.scrollHeight);
    let extra = "";
    if (id === "interval-glow") extra = "ring " + await page.evaluate(() => Math.round(document.querySelector(".interval-glow-stage > svg")?.getBoundingClientRect().height ?? -1));
    if (id === "ear-search") extra = await page.evaluate(() => { const p = document.querySelector('[aria-label="Song progress"] button'); const li = document.querySelector('[aria-label="Song progress"] ol > li'); const pb = p.getBoundingClientRect(), lb = li.getBoundingClientRect(); return `play y${Math.round(pb.top)}-${Math.round(pb.bottom)} bar1 y${Math.round(lb.top)}-${Math.round(lb.bottom)} ${pb.bottom <= innerHeight && lb.bottom <= innerHeight ? "visible" : "BELOW"}`; });
    if (m.issues.length || /ring 0\b|ring -1|BELOW/.test(extra)) failed = true;
    out.push(`${id}: sh${sh} bar${m.barH} ${extra} ${m.issues.length ? "ISSUES " + m.issues.join("; ") : "ok"}`);
  }
  const names = await page.evaluate(() => [...document.querySelectorAll(".kiosk-tabs button")].map(b => b.getAttribute("aria-label") + "|" + b.innerText.trim()).join(", "));
  // demo to completion
  await page.locator(".kiosk-tabs button").nth(1).click(); await page.waitForTimeout(400);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.locator("#kiosk-menu").getByRole("button", { name: /^Demo/ }).first().click();
  let done = false;
  try { await page.getByRole("button", { name: "Exit demo" }).waitFor({ timeout: 60000 }); done = true; } catch {}
  await page.waitForTimeout(300);
  const d = await page.evaluate(barCheck);
  if (!done || d.issues.length) failed = true;
  console.log(`== ${w}x${h}\n  ` + out.join("\n  ") + `\n  names: ${names}\n  demo ${done ? "complete" : "NOT COMPLETE"}: ${d.issues.length ? "ISSUES " + d.issues.join("; ") : "ok"}`);
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
