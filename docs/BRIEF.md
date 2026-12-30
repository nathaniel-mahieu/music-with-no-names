# Music With No Names — Brief

_Written 2026-12-30 by Chief of Staff from the repository as it stands at `027c2d7`. Anything marked **(unconfirmed)** is inferred and appears as a board question at the end._

## What it is

An in-browser music-learning lab. It teaches music through sound itself (frequency ratios, spectra, timing, perception and expectation) instead of note names, piano geometry or theory labels. The original thesis, from `roadmap.md`:

> Musical goodness is not a property stored in a waveform. It is a changing relationship among sound, sequence, listener, context, and purpose.

- **Public site:** https://nathaniel-mahieu.github.io/music-with-no-names/ (GitHub Pages; deploys on every push to the default branch).
- **Stack:** TypeScript, React 19, Next-compatible routing built with `vinext` to a Cloudflare Worker-compatible bundle, Web Audio, Web Workers and Web MIDI. pnpm, Node ≥ 22.13. There is no backend, and all audio stays on the device (ADR 0001–0003).
- **Size:** 209 commits, every one by Nathaniel, from 2026-07-10 to 2026-12-01. There are about 50 model modules in `lib/`, about 50 components in `app/`, and 693 tests across 53 test files.

### Surfaces that exist today

| Area | What it does |
|---|---|
| Start / Guide | One-screen orientation and a guided learning path |
| Ratio, Ear, Harmony, Rhythm labs | Audible manipulation of ratios, psychoacoustics (roughness, harmonicity), multi-tone motion and pulse/phase |
| Journey, Acoustic Microscope, Recording Lab | Private local recording import, worker analysis and correctable hypotheses |
| Experience Atlas, Personal Lens | A versioned landmark atlas and a local, deletable personal response terrain |
| Voice | Microphone pitch coach (audio is not recorded or uploaded) |
| **Piano** (where most recent work happened) | Silent MIDI companion with many lenses: Immersion / Resonance Sky, Research HUD, Scale Gravity, Scale Quality, Sight Shapes, EchoKey, Score Flow (MusicXML import plus play-along), **Sound Finder** (untimed ear search over a hidden score, currently v2.34), **Absolute Pitch**, **Anchor Drill** (spaced pitch recall) and **Color & Texture** |
| Site-wide pitch visuals | Grand-staff glow, edge rim, note-name flash and live hum tracking |
| Technical Notes | Implementation and model reference, model cards and the pitch-colour appendix |

### Product principles in force (roadmap and ADRs)

Relations first and labels second. No "consonance meter" or goodness score. Uncertainty stays visible. Measured evidence, model output and listener reports stay separate. Audio is safe: no autoplay, conservative gain and a compressor. Accessibility is foundational, so every visual has a text equivalent and meaning never depends on colour alone. No backend, accounts or upload without a new consent decision.

## Who it is for

The roadmap says it is for "a curious listener … without needing prior music theory knowledge or a piano-shaped mental model."

**(unconfirmed)** Since mid-July 2026, almost all work has gone into the Piano + MIDI lenses: score reading, absolute pitch and sight reading. That suggests the active user is a piano learner with a MIDI keyboard, quite possibly Nathaniel himself. See board question Q1.

## What "done" means

The roadmap defines release candidate **v1.0 — Music With No Names** by the Q10 exit gate:

1. Core interactions meet accessibility requirements.
2. Audio is stable and safe across supported browsers.
3. Model limitations are visible at the point of interpretation.
4. Users demonstrate conceptual learning, not just successful button use.

Status at `027c2d7`: the roadmap states that "all locally authorized roadmap implementation packages are complete." What remains is outside the code:

- **Q10.3:** manual screen-reader (VoiceOver/NVDA) and real-device traversal
- **Q10.5:** physical device, browser and headphone matrix
- **Q10.8:** comprehension sessions with participants
- **Q10.9:** listening studies with participants
- **G9.8:** cohort comparison, which needs a backend the owner has deliberately not authorised

The protocols and matrices for these are already written in `docs/`.

## Current health (verified 2026-12-30)

- `pnpm build`: passes.
- `pnpm test`: 622/622 pass. `pnpm test:render`: 2/2 pass.
- **9 test files (69 tests) are not wired into any script.** They pass when run directly.
- **`pnpm lint`: fails with 7 errors**, all React-hooks rules (`set-state-in-effect`, refs read during render) in `PianoEarSearchHud.tsx`, `PianoLab.tsx`, `PitchVisuals.tsx`, `useColorTexturePlayback.ts` and `useHumMonitor.ts`.
- **CI does not run tests or lint.** The only workflow builds and deploys Pages on push. Every Pages run since 2026-11-25 succeeded.
- No GitHub issues or pull requests have ever been opened. All work was pushed directly to the default branch.
- **No commits since 2026-12-01** (29 days).

## Board questions (what I could not determine)

1. **Q1 — Who is the user now?** Is this still the general "curious listener with no theory" product, or has it become a personal piano and ear-training tool? Recent work (staff notation, note-name flash, absolute pitch, sight reading) moves directly against the "no names" principle. *Recommendation:* say which one is true. If it is the piano trainer, I will rewrite this brief and re-rank the backlog around it.
2. **Q2 — Is v1.0 still the goal?** The remaining v1.0 gates need real people and devices: AT testing, device testing and recruited study participants. *Recommendation:* either declare v1.0 a personal-use release and drop Q10.8/Q10.9 from the gate, or authorise a small recruiting plan, which Growth can draft.
3. **Q3 — Which branch is canonical?** The default branch is `codex/ratio-lab-v0-1`, and `main` points at the same commit. *Recommendation:* make `main` the default and point the Pages workflow at it. This is a board-only settings change.
4. **Q4 — Which host is canonical?** GitHub Pages is live, but `.openai/hosting.json` and ADR 0001 also describe "Sites" (Worker) hosting. *Recommendation:* keep GitHub Pages and record Sites as retired, unless Sites is still in use.
5. **Q5 — Cohort backend (G9.8).** It stays unauthorised. *Recommendation:* keep it parked; nothing else depends on it.
6. **Q6 — Is this project active or parked?** There has been no movement for four weeks. *Recommendation:* approve the three hygiene items at the top of the backlog (lint, CI and doc refresh), then decide direction via Q1. If neither happens by 2027-01-15, park the project.
