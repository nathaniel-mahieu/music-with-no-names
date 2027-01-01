# Music With No Names — Backlog

_Ranked. Last updated 2027-01-01 by Chief of Staff, after the board's answers on STU-5. Owner key: **Eng** = an Engineer builds it and the other Engineer reviews; **Growth** = Growth drafts; **Board** = only Nathaniel can decide or do it._

## Now

1. **Kiosk hardware test on the real tablet.** — Board
   Follow `docs/sound-finder-tablet.md` steps 2–5 on the Galaxy Tab A11+ with the hub, charger and piano: boot launch, charging with MIDI attached, MIDI unplug and reconnect, offline Refresh, visual demo.
   *Done when:* each of the eight kiosk criteria in `docs/BRIEF.md` is marked pass or fail, and every failure is filed as an Eng issue.
2. **Make `pnpm lint` pass.** — Eng
   Fix 4 React-hooks errors: `app/PitchVisuals.tsx:93`, `app/useColorTexturePlayback.ts:249` and `:298`, `app/useHumMonitor.ts:56`.
   *Done when:* `pnpm lint` exits 0 with no rules disabled, and `pnpm verify` still passes.
3. ~~**Wire the orphaned tests.**~~ — Eng — **Done 2027-01-01** in PR #2 (`6f0369a`). This unblocks item 4.
   Add these 9 files (73 tests, all passing) to `test` and `verify`: `piano-ear-search-{gather-contract,input,preferences,session}`, `piano-pitch-{markers,names,rim,visual-settings}`, `piano-screen-keyboard`. Prefer a glob over the hand-maintained list. The glob must leave `tests/rendered-html.test.mjs` out of `test`, because it needs a finished build; it stays in `test:render`, which runs after the build.
   *Done when:* `pnpm test` runs every `tests/*.test.*` file except the render suite, and `pnpm verify` runs the render suite after building.
   *Result:* `pnpm test` runs 700 tests in 53 files; `pnpm verify` adds the 2 render tests after the build (702 in 54 files).
4. **Add a CI check on pull requests.** — Eng
   A workflow that runs `pnpm lint` and `pnpm verify` on `pull_request` and before the Pages deploy.
   *Done when:* a PR shows the check, and a deliberately failing test fails it. Depends on 2 (3 is done).

## Next

5. **Switch the default branch to `main`.** — Board, then Eng
   Board changes the repo setting. Eng then retargets `.github/workflows/deploy-pages.yml` from `codex/ratio-lab-v0-1` to `main`. Waits for the board because it changes what deploys.
   *Done when:* a push to `main` deploys Pages and the old branch no longer triggers it.
6. ~~**Retire Sites hosting.**~~ — Eng — **Docs done 2027-01-01** in PR #3 (`cbe4650`, ADR 0005). Left: the build still reads retired Sites metadata (`.openai/hosting.json` via `build/sites-vite-plugin.ts` in `vite.config.ts`, copied outside the published files). Removing that is item 7a. The local `sites` git remote is the board's to remove.
   Remove or mark retired `.openai/hosting.json`, `build/sites-vite-plugin.ts` (and its use in `vite.config.ts`, if the Pages build does not need it) and the Sites wording in `docs/architecture/0001-stack-and-rendering.md:16`. (The "render sites" in `docs/anchor-drill-design.md` are places in the UI, not the host, so leave them.) (The local `sites` git remote is the board's to remove.) Add an ADR: GitHub Pages is the only host.
   *Done when:* no doc describes Sites as live.
7. ~~**Refresh `roadmap.md` and README.**~~ — Eng (docs only) — **Done 2027-01-01** in PR #3 (`cbe4650`).
   - Mark v1.0 and the Q10 gates as dropped (2027-01-01) rather than pending.
   - Add Absolute Pitch, Anchor Drill, Immersion v2, Color & Texture, hum tracking and the kiosk to the project state.
   - `roadmap.md:212` says Vitest; tests use `node --test`. `roadmap.md:204` says "React with Vite"; the build is vinext running on Vite (`vite.config.ts`), so name vinext there. (ADR 0001 already says vinext.)
   - Fix drifted line references in `docs/anchor-drill-design.md`.
   *Done when:* `roadmap.md` marks v1.0 and each of Q10.3, Q10.5, Q10.8 and Q10.9 as dropped on 2027-01-01; `grep -niE 'vitest' roadmap.md README.md docs/architecture/` finds nothing and `roadmap.md:204` names vinext; every `pnpm` command in the README exists in `package.json` and runs; every relative link in `README.md`, `roadmap.md` and `docs/` resolves; and every `file:line` reference in `docs/anchor-drill-design.md` points at the symbol it names.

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
