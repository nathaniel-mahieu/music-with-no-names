# Music With No Names — Decision log

_One line per decision, oldest first. Entries before 2026-12-30 are reconstructed from commits, ADRs and the roadmap. The source is in brackets._

- 2026-07-10 — Represent music as invariant ratios plus embodied realisation. Note names and theory labels are only an optional translation layer. [roadmap.md principles]
- 2026-07-10 — No acoustic metric may be presented as an objective measure of musical goodness, and there is no "consonance meter". [README, ADR 0004]
- 2026-07-10 — Stack: TypeScript, React, Next-compatible routing via vinext to a Worker-compatible bundle. Model logic stays in framework-free `lib/`. [ADR 0001]
- 2026-07-10 — Audio safety: no autoplay, low default gain, ramps, a shared compressor and about −28 dBFS RMS nominal synthesis. [ADR 0002]
- 2026-07-10 — Privacy: no backend, accounts or upload. Audio and microphone data are never persisted. localStorage holds only learner-authored, exportable and deletable data. [ADR 0003]
- 2026-07-10 — Every essential visual needs a text interpretation, and colour is never the only carrier of meaning. [ADR 0004]
- 2026-07-10 — Bundle only openly licensed audio (one CC0 fixture, checksum-pinned). No commercial recordings. [fixtures/README.md]
- 2026-07-11 — Publish publicly on GitHub Pages from the default branch on every push. [9dc387f]
- 2026-07-11 — The cohort comparison backend (G9.8) is specified but deliberately not authorised. Personal Lens stays local-only until the owner approves seven listed choices. [docs/cohort-backend-proposal.md]
- 2026-08-20 — Score Flow imports learner-supplied MusicXML locally and never uploads or redistributes the score. [roadmap K2.6]
- 2026-09-26 — Spotify is only an external reference embed. It never drives the score clock, disclosure or grading. [roadmap current state]
- 2026-11-03 — Navigation shows Start, Piano and Personal Lens directly. All other labs sit behind one disclosure. [e1d462f, accessibility-matrix]
- 2026-11-04 — Lead with Immersion. Move implementation and model detail into a separate Technical Notes page. [2438032, 2cf49f3]
- 2026-11-10 — Add absolute-pitch training with a fixed twelve-colour pitch-class palette shared across the trainer, glow and appendix. This is the first deliberate use of fixed note identity. [be7e398]
- 2026-11-13 — Device-local scheduling state is allowed only so that spaced prompts can outlive a tab. It is never shown as a score or ability. [8e38f2b, ADR 0003]
- 2026-11-17 — Immersion v2 becomes a single-window HUD. Detailed readings move to an opt-in Reference panel. [e11b388]
- 2026-12-01 — Hum tracking stays microphone-direct with a selectable input device. A MIDI-aware hum background was tried and removed the same night. [8fc4bfc → 027c2d7]
- 2026-12-30 — Adopt BRIEF, BACKLOG and DECISIONS as the project's memory. Six open questions go to the board. [STU-5]
