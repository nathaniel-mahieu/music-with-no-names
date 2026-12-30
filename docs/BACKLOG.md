# Music With No Names — Backlog

_Ranked. Last updated 2026-12-30 by Chief of Staff. Owner key: **Eng** = an Engineer builds it and the other Engineer reviews; **Growth** = Growth drafts; **Board** = only Nathaniel can decide or do it._

## Ready to build (hygiene first)

1. **Make `pnpm lint` pass.** — Eng
   Fix 7 React-hooks errors in `app/PianoEarSearchHud.tsx` (341, 540), `app/PianoLab.tsx` (930), `app/PitchVisuals.tsx` (93), `app/useColorTexturePlayback.ts` (249, 298) and `app/useHumMonitor.ts` (56).
   *Done when:* `pnpm lint` exits 0 with no rules disabled, and `pnpm verify` still passes.
2. **Wire the orphaned tests.** — Eng
   Add these 9 files (69 tests, all currently passing) to `test` and `verify`: `piano-ear-search-{gather-contract,input,preferences,session}`, `piano-pitch-{markers,names,rim,visual-settings}`, `piano-screen-keyboard`. Prefer a glob over the 45-file hand-maintained list.
   *Done when:* `pnpm test` runs every `tests/*.test.*` file.
3. **Add a CI check on pull requests.** — Eng
   Add a workflow that runs `pnpm lint` and `pnpm verify` on `pull_request` and before the Pages deploy.
   *Done when:* a PR shows a required-able check, and a deliberately failing test fails it. Depends on 1 and 2.
4. **Refresh `roadmap.md`, README and docs drift.** — Eng (docs only)
   - The roadmap says "Last updated 2026-09-23". Its project state omits Absolute Pitch, Anchor Drill, Immersion v2, Color & Texture and hum tracking.
   - The README's "current milestone" is still Sound Finder v2.34, but later work shipped without a version.
   - Line references in `docs/anchor-drill-design.md` have drifted (the file says so itself).
   - ADR 0001 and the roadmap's "Working technology decisions" still say Vite/Vitest, but the repo uses vinext and `node --test`.
   *Done when:* each of these names the current state, and a new ADR records the test runner and host.

## Waiting on a board decision (see BRIEF board questions)

5. **Product direction (Q1).** — Board
   Decide whether this is the general listener lab or a piano and ear trainer. Everything below this line gets re-ranked after that answer.
6. **Default branch and host (Q3, Q4).** — Board
   Rename or switch the default branch to `main`, then retarget `deploy-pages.yml`. Retire or confirm Sites hosting. Eng can prepare the workflow PR once the board decides.
7. **v1.0 release gate (Q2).** — Board
   Either redefine the gate or authorise the work below.

## Release gates that need people or devices (blocked on 7)

8. **Q10.3 manual accessibility pass.** — Board runs it; Eng fixes what it finds
   VoiceOver and NVDA on the core flows, using `docs/accessibility-matrix.md`.
9. **Q10.5 device and browser audio matrix.** — Board runs it; Eng fixes what it finds
   Phone speakers, headphones and low-power devices.
10. **Q10.8 / Q10.9 comprehension and listening studies.** — Growth drafts a recruiting plan and consent copy from `docs/study-protocol.md`; Board approves before any outreach.

## Proposed features (not yet authorised)

11. **Anchor Drill Rework A: Immersion predict mode.** — Eng (`docs/anchor-drill-design.md` §2)
12. **Anchor Drill Rework B: Sound Finder single-landing frames.** — Eng (`docs/anchor-drill-design.md` §3)

## Parked

- **G9.8 cohort comparison backend.** Intentionally unauthorised. `docs/cohort-backend-proposal.md` lists the seven approvals it needs. Reopen only by board decision.
