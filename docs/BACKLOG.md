# Music With No Names — Backlog

_The Chief of Staff ranked these items on 2027-01-01 after the board answered STU-5. Kiosk test steps updated 2027-01-02. **Eng** means one Engineer builds and the other reviews. **Growth** drafts. **Board** means only Nathaniel can decide or act._

## Now

1. **Kiosk hardware test on the real tablet.** — Board
   The Galaxy Tab A11+ should open only this site at boot, with no remote management or subscription. The [local Fully trial](sound-finder-tablet.md#startup-and-recovery) is for the owner to run before any purchase. Check real MIDI while charging, unplug and reconnect, offline **Refresh** and the visual demo. Restart with the piano attached and check automatic launch, Home, Recents, a real key and PIN exit.

   In **Sound Finder**, open **Menu → Visuals**. Use **Staff-positioned** with all four flashes on. Play C6 and E6 together (MIDI 84 and 88). Switch **Glow flash** off while the notes are visible. The notes and their ledger lines should disappear together. Play the chord again with Glow off. Both notes should appear over their ledger lines. Restore the original settings. In **Interval Glow**, play a chord: the staff lines should stay as bright as the clefs until the notes fade (STU-321).

   *All eight [kiosk checks](BRIEF.md#what-done-means) are open.* Record pass or fail for each and file an Eng issue for every failure. No device changes or purchases are approved.

   **Companion browser checks for Eng (STU-321, STU-328).** Use Chromium with simulated MIDI on the Pages build and repeat the staff measurement after deployment. Keep these results separate from the eight tablet checks.

   - For the kiosk tabs, check that each visible label appears in its accessible name at 900 and 1024 px wide. At 640 × 480, 1024 × 600 and 800 × 1280, check that the **Interval Glow** ring has a positive height and fits above all 88 keys. In **Sound Finder**, check that **Play** is visible before scrolling. Let **Demo** finish with MIDI disconnected and check that **Replay demo** and **Exit demo** stay clear of **Hum** and **Connect MIDI**. [STU-340]
   - Run the [kiosk layout check](../scripts/kiosk-layout-check.mjs) against the running site with `320x568,360x640,640x480` as its size argument. At both phone widths, let **Demo** finish and check that each label fits inside its button. Tap “demo” in **Replay demo**, wait for the replay to finish, then tap “demo” in **Exit demo**. Verify that practice resumes. [STU-348, STU-353]
   - At 640 × 480, turn **Sound Finder only** on in **Menu → Kiosk settings** and reload. Open **Reveal** and check that the map covers **Play**. Close the map and open **Menu**. Measure from the bottom of the visible toolbar. The map should start 0–8 px below it and the menu within 2 px of it. Repeat with the setting off. [STU-353]
   - In desktop Piano Lab’s **Interval Glow** at 1920 × 1200 with normal motion, send MIDI 64. Pause the foreground staff animation at 400 ms. Check computed opacity 1 on `[data-pitch-staff="foreground-flash"]` and height about 2.30 px on its first `i`. At 1280 × 800, send MIDI 88 and check both the centre and quarter-note ledgers for a minimum weight of 2 CSS px.
   - On each kiosk tab at 1280 × 800, play a chord. Check that one staff flashes with white lines as bright as the clefs. Play MIDI 88 in **Interval Glow** and immediately switch to **Immersion**. Repeat in **Absolute Pitch** by starting **Cold check · no feedback** during the flash. In both cases, check within 400 ms that the note, staff flash and ledger lines have cleared together. [STU-362]
   - In **Interval Glow** at 1280 × 800, 1024 × 600 and 960 × 600, leave note names on and send MIDI 60, 64, 67, 79 and 43 together. Take a screenshot about 280 ms later. Check that the three cards and ring labels clear both clefs and the notes, all 12 positions fit above the keyboard and the flashing **E** leaves **12** readable. [STU-374]
   - Repeat in a fresh tab with MIDI 61, 63, 66, 68 and 70 together. Expect three distinct names for the first chord and five for the second. Check that every name and alternate spelling stays clear of the toolbar, ring and reading cards, especially **In time**. Repeat both chords on Pages after deployment. [STU-382]
   - In **Sound Finder** on the demo piece, select **Top notes** and send MIDI 90. The down arrow should stay inside its icon, clear of the hint.
   - Keep **Top notes**, select **Progress only** and press **Reset**. All four cards should say “Play a note to start”. Send MIDI 72 to find the first note. Check that all four cards say “Hidden” and the first chip stays filled at 1 try through **Play → Stop** and a full replay. Send MIDI 90 and repeat both replays. The cards should stay hidden and the first chip should stay filled at 2 tries. **Reset** should restore four start prompts and 0 tries. Repeat with MIDI 90 as the first try to check a miss with no finds. [STU-333, STU-338]
   - At 320 px, check that **Play** fits inside its button with MIDI connected and unavailable. Check that **Play** and **Reveal** have separate tap targets at 481 px with MIDI connected and 561 px with MIDI unavailable. In desktop Piano Lab at 1366 × 768, open **Sound Finder → Try original Orbit Study** and check that **Reveal exact map** shares the row with the playback controls.

2. ~~**Make `pnpm lint` pass.**~~ — Eng — **Done 2027-01-01** in PR #4 (`573140f`). Item 4 now depends only on CI setup.
   Fix 4 React-hooks errors: `app/PitchVisuals.tsx:93`, `app/useColorTexturePlayback.ts:249` and `:298`, `app/useHumMonitor.ts:56`.
   *Done when:* `pnpm lint` exits 0 with no rules disabled, and `pnpm verify` still passes.
3. ~~**Find tests by filename.**~~ — Eng — **Done 2027-01-01** in PR #2 (`6f0369a`). This unblocks item 4.
   *Correction:* the 9 files below were never orphaned. Other test files import them, so they already ran. The real gap was a hand-kept list that left them out. Original scope: add these 9 files to `test` and `verify`: `piano-ear-search-{gather-contract,input,preferences,session}`, `piano-pitch-{markers,names,rim,visual-settings}`, `piano-screen-keyboard`. Prefer a glob over the hand-maintained list. The glob must leave `tests/rendered-html.test.mjs` out of `test`, because it needs a finished build; it stays in `test:render`, which runs after the build.
   *Done when:* `pnpm test` runs every `tests/*.test.*` file except the render suite, and `pnpm verify` runs the render suite after building.
   *Result:* `pnpm test` finds all 53 non-render files. It makes 700 runs of 627 distinct cases, because the old imports now run some files twice. `pnpm verify` adds the 2 render tests after the build (702 runs of 629 cases).
3a. **Stop running tests twice.** — Eng
   Remove the test-to-test side-effect imports in `tests/accessibility-contract.test.mjs`, `tests/piano-ear-search-model.test.ts` and `tests/piano-ear-search-session.test.ts`, now that filename discovery finds those files.
   *Done when:* `pnpm test` reports 627 tests (each case once), `pnpm verify` reports 629 including render, and nothing fails.
4. ~~**Add a CI check on pull requests.**~~ — Eng — **Done 2027-01-01** in PR #6 (`750e9ee`). The first Pages run after the merge ran checks → build → deploy, and all three passed.
   A workflow that runs `pnpm lint` and `pnpm verify` on `pull_request` and before the Pages deploy.
   *Done when:* a PR shows the check, and a deliberately failing test fails it. Items 2 and 3 are done.

## Next

5. ~~**Switch the default branch to `main`.**~~ — Board, then Eng — **Done 2027-01-01.** The board switched the default branch (STU-33); STU-186 merged `codex/ratio-lab-v0-1` into `main` with a merge commit (PR #8, `067adea`) and retargeted the Pages trigger to `main`; the first deploy from `main` passed. Left: the old branch still carries its own workflow file with the old trigger, so a push to it would still deploy. Deleting `codex/ratio-lab-v0-1` and removing it from the `github-pages` environment policy closes that (follow-up).
   Board changes the repo setting. Eng then retargets `.github/workflows/deploy-pages.yml` from `codex/ratio-lab-v0-1` to `main`. Waits for the board because it changes what deploys.
   *Done when:* a push to `main` deploys Pages and the old branch no longer triggers it.
6. ~~**Retire Sites hosting.**~~ — Eng — **Docs done 2027-01-01** in PR #3 (`cbe4650`, ADR 0005). Left: the build still reads retired Sites metadata (`.openai/hosting.json` via `build/sites-vite-plugin.ts` in `vite.config.ts`, copied outside the published files). Removing that is item 7a. The local `sites` git remote is the board's to remove.
   Remove or mark retired `.openai/hosting.json`, `build/sites-vite-plugin.ts` (and its use in `vite.config.ts`, if the Pages build does not need it) and the Sites wording in `docs/architecture/0001-stack-and-rendering.md:16`. (The "render sites" in `docs/anchor-drill-design.md` are places in the UI, not the host, so leave them.) (The local `sites` git remote is the board's to remove.) Add an ADR: GitHub Pages is the only host.
   *Done when:* no doc describes Sites as live.
7. ~~**Refresh `roadmap.md` and README.**~~ — Eng (docs only) — **Done 2027-01-01** in PR #3 (`cbe4650`).
   - Mark v1.0 and the Q10 gates as dropped (2027-01-01) rather than pending.
   - Add Absolute Pitch, Anchor Drill, Immersion v2, Color & Texture, hum tracking and the kiosk to the project state.
   - `roadmap.md:212` says Vitest; tests use `node --test`. `roadmap.md:204` said "React with Vite"; the build is vinext running on Vite (`vite.config.ts`), so name vinext there (PR #3 did, now line 209). (ADR 0001 already says vinext.)
   - Fix drifted line references in `docs/anchor-drill-design.md`.
   *Done when:* `roadmap.md` marks v1.0 and each of Q10.3, Q10.5, Q10.8 and Q10.9 as dropped on 2027-01-01; `git grep -ni vitest -- roadmap.md README.md docs/architecture/` finds nothing; the "Working technology decisions" section of `roadmap.md` names vinext (at line 209 since PR #3); every project script the README runs as `pnpm <script>` exists in `package.json` `scripts` and runs (built-ins such as `pnpm install` excluded); every relative link in `README.md`, `roadmap.md` and `docs/` resolves; and every `file:line` reference in `docs/anchor-drill-design.md` points at the symbol it names.

7a. **Drop the build's dependency on Sites metadata.** — Eng
   Remove `build/sites-vite-plugin.ts`, its use in `vite.config.ts` and `.openai/hosting.json`, if nothing the Pages build needs depends on them.
   *Done when:* the repo has no Sites files and `pnpm verify` passes. If a field is still needed, it moves into Pages-only config and ADR 0005 says so.

## Proposed features (not yet authorised)

8. **Anchor Drill Rework A: Immersion predict mode.** — Eng (`docs/anchor-drill-design.md` §2)
   *Done when:* with the predict-mode setting on (default off), Immersion hides the interval label in all three UI spots and both spoken summaries until the learner answers on the thirteen-chip strip plus direction toggle; the answer reveals the label, and the next attack hides it again. With the setting off, nothing changes.
9. **Anchor Drill Rework B: Sound Finder single-landing frames.** — Eng (`docs/anchor-drill-design.md` §3)
   *Done when:* a `one-note` time span steps through the attacks inside the current half-bar one landing at a time, and reference playback for each landing plays that single cue plus its carries through the existing synthesis path.

## Parked

- **G9.8 cohort comparison backend.** Parked by board decision (2027-01-01). `docs/cohort-backend-proposal.md` lists the seven approvals it would need.

## Dropped (2027-01-01, with v1.0)

- Q10.3 manual screen-reader pass, Q10.5 device and browser audio matrix, Q10.8/Q10.9 comprehension and listening studies. The protocols stay in `docs/` in case they are wanted later.
