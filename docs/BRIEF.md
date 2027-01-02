# Music With No Names — Brief

_Written 2026-12-30 by Chief of Staff from the repository at `027c2d7`. Updated 2027-01-01 with the board's answers and the Sound Finder kiosk commit `7b8aa91`. Kiosk browser check added 2027-01-02._

## What it is

An in-browser music-learning lab. It teaches music through sound itself (frequency ratios, spectra, timing, perception and expectation) instead of note names, piano geometry or theory labels. The original thesis, from `roadmap.md`:

> Musical goodness is not a property stored in a waveform. It is a changing relationship among sound, sequence, listener, context, and purpose.

- **Public site:** https://nathaniel-mahieu.github.io/music-with-no-names/ (GitHub Pages; deploys on every push to the default branch).
- **Stack:** TypeScript, React 19, Next-compatible routing built with `vinext` to a Cloudflare Worker-compatible bundle, Web Audio, Web Workers and Web MIDI. pnpm, Node ≥ 22.13. There is no backend, and all audio stays on the device (ADR 0001–0003).
- **Size:** 210 commits, every one by Nathaniel, from 2026-07-10 to 2027-01-01. There are about 50 model modules in `lib/`, about 50 components in `app/`, and 629 distinct test cases across 54 test files (627 plus 2 render tests).

### Surfaces that exist today

| Area | What it does |
|---|---|
| Start / Guide | One-screen orientation and a guided learning path |
| Ratio, Ear, Harmony, Rhythm labs | Audible manipulation of ratios, psychoacoustics (roughness, harmonicity), multi-tone motion and pulse/phase |
| Journey, Acoustic Microscope, Recording Lab | Private local recording import, worker analysis and correctable hypotheses |
| Experience Atlas, Personal Lens | A versioned landmark atlas and a local, deletable personal response terrain |
| Voice | Microphone pitch coach (audio is not recorded or uploaded) |
| **Piano** (where most recent work happened) | Silent MIDI companion with many lenses: Immersion / Resonance Sky, Research HUD, Scale Gravity, Scale Quality, Sight Shapes, EchoKey, Score Flow (MusicXML import plus play-along), **Sound Finder** (untimed ear search over a hidden score, currently v2.34), **Absolute Pitch**, and **Anchor Drill** (spaced pitch recall) |
| Color & Texture | Its own lab under More → Pitch relationships, not a Piano lens: an authored demo of overlapping notes shown as colour and texture |
| **Sound Finder kiosk** (added 2027-01-01) | `sound-finder/kiosk/`: tablet view that opens in Interval Glow, with tabs for Sound Finder, Immersion and Absolute Pitch in the top bar, one shared MIDI connection, a **Sound Finder only** setting, manual Refresh, offline startup and a visual demo. `sound-finder/` is a separate phone view. Setup guide: `docs/sound-finder-tablet.md` |
| Site-wide pitch visuals | Grand-staff glow, edge rim, note-name flash and live hum tracking |
| Technical Notes | Implementation and model reference, model cards and the pitch-colour appendix |

### Product principles in force (roadmap and ADRs)

Relations first and labels second. No "consonance meter" or goodness score. Uncertainty stays visible. Measured evidence, model output and listener reports stay separate. Audio is safe: no autoplay, conservative gain and a compressor. Accessibility is foundational, so every visual has a text equivalent and meaning never depends on colour alone. No backend, accounts or upload without a new consent decision.

## Who it is for

**An exploratory project. The first user is Nathaniel, learning piano.** (Board, 2027-01-01.)

- **Priority: the piano trainer.** Piano Lab, Sound Finder, Immersion, Absolute Pitch and Interval Glow, driven by a MIDI keyboard.
- **Kept, not the focus:** the original ratio, ear, harmony, rhythm and recording labs for "a curious listener … without needing prior music theory knowledge."
- The piano work uses note names and staff notation on purpose. *Interpretation, not a board statement:* because Q1 kept both paths and put piano first, we read the "no names" principle as governing the original labs and not limiting the piano trainer. The board can correct this.

## What "done" means

There is no v1.0 release. The board dropped the goal on 2027-01-01, and with it the participant studies, the device matrix and the screen-reader release gate.

Being exploratory, the project is done when Nathaniel says so. The one concrete goal is secondary to his own learning:

**Sound Finder piano kiosk.** A Samsung Galaxy Tab A11+ in landscape becomes a permanent companion for a digital piano: turn it on, sit down and play, with almost no interaction or upkeep. It is met when, on the real tablet and piano:

1. The kiosk URL opens by itself at boot, in Interval Glow (Sound Finder when **Sound Finder only** is on), with no on-screen keyboard.
2. Sound Finder keeps its visuals, grand staff, live feedback, ear training, score import and reference playback, with touch-sized controls.
3. Sound Finder, Immersion and Absolute Pitch are one tap away, and the **Sound Finder only** setting persists.
4. USB MIDI and charging work together through one USB-C hub. MIDI survives tab switches and reconnects after an unplug where the browser allows it.
5. It starts offline after the first visit. Nothing reloads by itself; **Refresh** is manual.
6. Sound Finder progress survives switching tools.
7. The visual demo runs without a MIDI device.
8. The desktop Piano Lab and the phone Sound Finder still work on their own URLs.

**Local startup.** The owner wants the tablet to open only this site at boot, without enrollment, remote management or a subscription. [Fully Kiosk Browser & Lockdown](sound-finder-tablet.md#startup-and-recovery) is a candidate pending a real test. Only the owner operates the tablet or pays for a license. No device changes or purchases are approved.

**All eight checks remain open.** Pages serves the three views and the offline service worker shipped in `7b8aa91`. Only vendor instructions have been checked for the local setup. Test a real key while charging, let the first online visit finish caching in Fully, then check offline practice and restart with the piano attached. Android may still require an unlock.

## Kiosk browser check (2027-01-02)

After the [Pages deployment](https://github.com/nathaniel-mahieu/music-with-no-names/actions/runs/53256721898) of [PR #16](https://github.com/nathaniel-mahieu/music-with-no-names/pull/16) (`f7a53a7`), a Chromium test with simulated MIDI notes 84 and 88 showed both sets of ledger lines beneath the notes. Switching **Glow flash** off mid-chord cleared the notes, staff flash and ledgers together. The next chord showed its ledgers with Glow off. Offline **Refresh** and the visual demo also worked. All eight real-tablet checks remain open.

### Live kiosk after PR #18

After [PR #18](https://github.com/nathaniel-mahieu/music-with-no-names/pull/18) [deployed to Pages](https://github.com/nathaniel-mahieu/music-with-no-names/actions/runs/53322093145) (`1d486a4`), Chromium on the [live kiosk](https://nathaniel-mahieu.github.io/music-with-no-names/sound-finder/kiosk/) showed the **Interval Glow** staff at full brightness. At 1920 × 1200 with simulated MIDI 64, 400 ms into the flash, foreground opacity rose from 0.177 to 1 and all ten lines measured 2.30 px, up from 1 px. The note stayed at opacity 1 and the background at 0.1 with 1 px lines. At 1280 × 800 with MIDI 88, the staff and both ledger styles measured 2 px. Sound Finder draws its own staff. [STU-328, STU-338]

In **Sound Finder → Progress only**, all four cards read **Hidden** after a find and a miss. They kept that label through both **Stop** and full playback. The first chip stayed filled at 1 and 2 tries. A miss on the first try also kept the hints hidden. **Reset** restored four start prompts and 0 tries. **Play** fit its button at 320 px with MIDI connected and unavailable. See the [browser checks](BACKLOG.md#now) for the steps. The eight tablet checks remain open. [STU-333, STU-338]

### Live kiosk after PR #21

After [PR #21](https://github.com/nathaniel-mahieu/music-with-no-names/pull/21) [deployed to Pages](https://github.com/nathaniel-mahieu/music-with-no-names/actions/runs/53326907597) (`4720050`), all four tabs fit a 1280 × 800 Chromium viewport both online and after an offline reload. The Interval Glow ring measured 626 px high above all 88 keys. Both cold checks were available. The eight real-tablet checks remain open. [STU-353]

On the [live kiosk](https://nathaniel-mahieu.github.io/music-with-no-names/sound-finder/kiosk/) at 640 × 480, with **Sound Finder only** on after a reload, the toolbar ended at 60 px. The menu started at 61 px and the map at 66 px. With tabs visible the menu started at the toolbar’s bottom edge (113 px) and the map at 118 px. Both maps covered **Play**. At 320 × 568 and 360 × 640 both demo labels fit their buttons. Tapping “demo” in **Replay demo** restarted the demo and tapping it in **Exit demo** returned to practice. [STU-348, STU-353]

#### Earlier review builds

In local Chromium, [PR #21](https://github.com/nathaniel-mahieu/music-with-no-names/pull/21) at `3088599` fit Interval Glow on one 1024 × 600 screen. At 640 × 480 and 800 × 1280 the page still fit, but the ring measured 0 px high. At 640 × 480, **Play** started below the screen and **Hum** and **Connect MIDI** covered most of **Exit demo** after the last guess. Both 24-tone cold checks worked. Only the round without feedback added a history entry. These are [browser checks](BACKLOG.md#now) on a review build. [STU-340]

In local Chromium at `d2bb43c`, the ring measured 193 px high at 640 × 480 and 982 px at 800 × 1280. **Play** and bar 1 appeared before scrolling. With **Sound Finder only** on at 640 × 480, **Reveal** left a 58 px gap under the toolbar, exposing a **Play** button that ignored taps. At 320 × 568, tapping the end of **Replay demo** exited the demo on both this build and `main` at `224cc02`. [STU-348]

### Kiosk staff review (2027-01-02)

On [Pages at `894051b`](https://github.com/nathaniel-mahieu/music-with-no-names/actions/runs/53327606971), only Sound Finder used the kiosk staff. In local Chromium at 1280 × 800 on [PR #26](https://github.com/nathaniel-mahieu/music-with-no-names/pull/26) (`2a6c521`), all four tabs showed one bright staff with 2.3 px lines. Switching to Immersion or starting a no-feedback cold check during a MIDI 88 flash cleared the note but briefly left its ledger lines over the new screen. Desktop Piano Lab kept its 820 ms note flash. [STU-362]

### Interval Glow layout review (2027-01-02)

In Chromium at 1280 × 800 and 960 × 600, the [live kiosk](https://nathaniel-mahieu.github.io/music-with-no-names/sound-finder/kiosk/) still showed reading cards over both clefs and the played notes before the layout change. On the local build of [PR #28](https://github.com/nathaniel-mahieu/music-with-no-names/pull/28) (`83cc03c`), the cards moved to the right and both clefs and all five simulated notes were clear. All 12 ring positions fit above the keyboard, but the flashing **E** covered part of **12** at both sizes. [STU-374]

### Kiosk recheck (2027-01-02)

In local Chromium on [PR #26](https://github.com/nathaniel-mahieu/music-with-no-names/pull/26) (`cb02b0c`), all four tabs flashed at full opacity with 2.3 px staff lines at 1280 × 800. Switching tabs or starting a no-feedback cold check cleared MIDI 88, the staff flash and the ledger lines together. The next note lit all three again. [STU-382]

On [PR #28](https://github.com/nathaniel-mahieu/music-with-no-names/pull/28) (`924c02e`), **C E G** cleared the ring and cards at 960 × 600 and 1280 × 800. Five black keys produced a second row of names that covered **In time** and its first line at 960 × 600 and 1024 × 600. The same names fit at 1280 × 800. These checks used simulated MIDI. The eight tablet checks remain open. [STU-382]

## Earlier checks (2027-01-01)

- Pages deployed `cbe4650` (PR #3). The lab (`/music-with-no-names/`), phone (`sound-finder/`) and kiosk (`sound-finder/kiosk/`) URLs return HTTP 200 (checked 2027-01-01). The real-tablet check is still open.
- `pnpm test`: 627/627 passed at `7b8aa91`. Every non-render test file already ran. Nine files were missing from the script's list, but other test files import them (`accessibility-contract`, `piano-ear-search-model` and `piano-ear-search-session`), so none was skipped. An earlier version of this brief wrongly called them orphaned.
- **Since `6f0369a` (PR #2, STU-30):** `pnpm test` finds test files by filename, so the file list is complete. It still runs the same 627 distinct cases, but some run more than once: 59 twice and 7 keyboard cases three times. That makes 700 runs across 53 files, none skipped. `pnpm verify` builds and then adds the 2 render tests: 702 runs of 629 distinct cases across 54 files. Removing the duplicate runs is backlog item 3a.
- **`pnpm lint`: passes since PR #4 (STU-29).** At `7b8aa91` it failed with 4 errors (the kiosk commit fixed three). All are React-hooks rules: `app/PitchVisuals.tsx:93`, `app/useColorTexturePlayback.ts:249` and `:298`, `app/useHumMonitor.ts:56`.
- **CI (since PR #6, STU-31):** `ci.yml` runs `pnpm lint` and `pnpm verify` on every pull request. The Pages workflow reuses it, then builds and deploys on push to `main` (since STU-186; it deployed from `codex/ratio-lab-v0-1` before).
- Until PR #1, no GitHub issues or pull requests had been opened. Commits landed on the default branch, apart from the Sites source history merged in `7c63242` (2026-10-11).

## Board answers (2027-01-01)

1. **User:** both. Keep the labs; the piano trainer is the priority.
2. **v1.0:** dropped entirely.
3. **Default branch:** switch to `main`. The board changes the setting; an Engineer then retargets the Pages workflow.
4. **Host:** GitHub Pages only. Sites is retired.
5. **Cohort backend (G9.8):** stays parked.
6. **Active or parked:** active, as an exploratory project. Secondary goal: the Sound Finder kiosk above.
