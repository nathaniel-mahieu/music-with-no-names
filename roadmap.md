# Music With No Names — Development Roadmap

Status: active, exploratory project

Last updated: 2027-01-01

Piano practice with a MIDI keyboard is the priority. The original listening labs remain available. The board dropped the v1.0 release goal on 2027-01-01, along with four [validation gates](#q10--validation-and-accessibility). See the [current project state](#current-project-state) for what’s available now.

## North star

Help a learner connect what they hear to what they play. The piano trainer uses note names and staff notation. The original labs start with sound and relationships and let listeners explore without conventional labels.

The project will represent music through:

- Physical sound: frequency, spectrum, amplitude, envelope, onset, duration, and space.
- Invariant relationships: frequency ratios, log-frequency distance, duration ratios, phase within a pulse, and transformations over time.
- Human auditory consequences: periodicity, harmonicity, fusion, beating, roughness, masking, pitch salience, and stream segregation.
- Musical organization: pulse, meter, motif, recurrence, voice motion, center formation, tension, surprise, and resolution.
- Listener-conditioned experience: familiarity, cultural learning, bodily entrainment, attention, memory, purpose, emotion, and pleasure.

The core thesis is:

> Musical goodness is not a property stored in a waveform. It is a changing relationship among sound, sequence, listener, context, and purpose.

Formally, the application should eventually model a response distribution:

```text
response(t) ~ P(
  response
  | sound-history,
    perceptual-history,
    listener,
    familiarity,
    goal,
    context
)
```

The response is a vector—such as tension, pleasure, arousal, groove, interest, recognition, and felt resolution—not a universal quality score.

## Success criteria

At the piano, the aim is to turn on the tablet and start playing. The [Sound Finder kiosk](docs/sound-finder-tablet.md) should open at boot, keep the piano connected across practice tabs and start offline after the first visit.

The original listening labs aim to help a curious listener do the following.

1. Hear and see why simple ratios can fuse without being told conventional interval names.
2. Understand why the same ratio changes character with timbre, register, voicing, loudness, and duration.
3. Build multi-tone relationships and inspect common periodicity, partial alignment, beating, and voice motion.
4. Experience rhythm as duration ratios and phase relationships rather than only conventional meter notation.
5. See how repetition, uncertainty, surprise, and resolution unfold over several timescales.
6. Load or select an existing recording and trace it through physical, perceptual, structural, and experiential views.
7. Compare pop, blues, classical, and other traditions as overlapping clouds of strategies—not rigid genre boxes.
8. Build a personal response map that explains preferences without claiming that preference is universal truth.
9. Use the application without needing prior music theory knowledge or a piano-shaped mental model.

## Product principles

1. **Relations first, labels second.** The original labs model continuous frequency, ratios and time. Conventional labels are optional there. Piano exercises can teach fixed pitch identities directly.
2. **Invariant plus embodied.** Preserve ratio-level invariants and absolute realization in hertz, seconds, loudness, and register. Human hearing is not scale-invariant.
3. **The spectrum is not the listener.** Raw signal analysis must pass through ear-relative representations such as auditory bands and temporal integration.
4. **No consonance meter.** Harmonicity, roughness, familiarity, stability, and liking remain distinct.
5. **Music is temporal.** A moment is interpreted using what preceded it and what it predicts.
6. **A song is a path, not a point.** Summaries may locate a recording, but its trajectory and section changes remain visible.
7. **A genre is a cloud, not a boundary.** Genre regions require a declared corpus, era, and recording set.
8. **A composition is not always the recording.** Composition, performance, and production get separate layers.
9. **Models expose uncertainty.** Inter-listener disagreement and model uncertainty must be shown separately.
10. **Learning is part of the product.** Controlled A/B transformations are more important than unexplained metrics.
11. **Audio stays safe.** Prevent clicks, runaway gain, clipping, and unexpected playback.
12. **Accessibility is foundational.** Every visual needs a textual interpretation; every interaction must work without color-only meaning.

## Non-goals

- Replacing staff notation for professional performers.
- Proving that one tuning system, genre, or theory is naturally superior.
- Assigning universal emotions to ratios, chords, modes, or genres.
- Automatically judging whether a song is objectively good.
- Perfectly transcribing arbitrary polyphonic recordings.
- Shipping copyrighted commercial recordings without explicit rights.
- Using an opaque machine-learning embedding as the primary explanation.
- Building a full digital audio workstation, streaming service, or social network.

## Conceptual architecture

### Representation layers

| Layer | Core quantities | Human relevance | Primary view |
|---|---|---|---|
| Physical | Hz, partial amplitudes, phase, envelope, SPL, onset time | What reaches the ear | Waveform and spectrum |
| Auditory | Auditory-band energy, modulation, masking, periodicity evidence | Roughness, fusion, pitch salience, timbre | Cochlear spectrum and periodicity view |
| Relational | Frequency ratios, log distances, prime exponents, duration ratios | Interval and rhythm invariants | Ratio field and harmonic lattice |
| Gestural | Pitch, timing, dynamics, and articulation residuals | Bend, swing, phrasing, expression | Continuous gesture trace |
| Structural | Pulse hypotheses, recurrence, motifs, center distribution, voice motion | Groove, coherence, tonality, form | Timeline and self-similarity view |
| Predictive | Entropy before events, surprise after events, expected alternatives | Tension, anticipation, learning | Probability fan and surprise trace |
| Experiential | Tension, arousal, groove, liking, recognition, meaning | Musicality as lived | Response braid and personal terrain |

### Required timescales

| Horizon | Typical phenomena |
|---|---|
| 1–50 ms | Attack shape, phase-sensitive transients, localization, fine modulation |
| 20–500 ms | Roughness, timbre, pitch evidence, onset grouping |
| 200 ms–3 s | Pulse, swing, syncopation, short gestures |
| 2–30 s | Motifs, phrases, local tension, call and response |
| 30 s–minutes | Section contrast, delayed return, buildup, formal payoff |
| Repeated listening–lifetime | Familiarity, style learning, identity, autobiographical meaning |

No single analysis window may be presented as a complete account of musicality.

### Core domain objects

The initial data contracts should support these concepts without committing the UI to conventional theory:

```text
SoundSource
  fundamentalHz?
  partials[]
  noiseProfile?
  envelope
  gain
  spatialPosition?

MusicalEvent
  onsetSeconds
  durationSeconds
  ratioToReference?
  absoluteFrequencyHz?
  sources[]
  gesture

PerceptualFrame
  timestamp
  roughness
  harmonicityCandidates[]
  periodicityCandidates[]
  pitchSalience
  brightness
  loudness
  spectralFlux

StructuralFrame
  pulseCandidates[]
  phaseWithinPulse
  centerDistribution[]
  recurrence
  expectedEvents[]
  entropy
  surprise

ResponseObservation
  listenerProfileId
  timestampOrRange
  goal
  context
  familiarity
  tension
  arousal
  urgeToMove
  interest
  pleasure
  feltResolution

Landmark
  workMetadata
  recordingMetadata
  provenance
  compositionLayer?
  performanceLayer?
  productionLayer?
  analysisVersion
  analysisSeries[]
  curatorialHypotheses[]
  listenerResponses[]
```

Measured features, model predictions, curatorial interpretations, and listener reports must have distinct types and visual treatments.

## Product surfaces

### 1. Ratio Lab

A continuous, audible workspace for one or more oscillators. It reveals wave repetition, partial coincidences, near-collisions, harmonicity, and register/timbre effects.

### 2. Rhythm Lab

A pulse-relative workspace for onset positions, duration ratios, phase, syncopation, swing, microtiming, and motor invitation.

### 3. Journey

An aligned timeline for a phrase or recording. It shows physical, perceptual, structural, predictive, and reported-experience lanes on one time axis.

### 4. Acoustic Microscope

A drill-down at a selected instant or gesture: auditory spectrum, partial interactions, periodicity, continuous ratios, pulse phase, and predicted alternatives.

### 5. Experience Atlas

Recordings appear as directed trajectories through interpretable experiential dimensions. Genre clouds, listener-response terrain, and uncertainty can be overlaid without turning genres or songs into fixed essences.

### 6. Personal Lens

Brief A/B experiments and ratings teach the system a listener’s preferences for sensory tension, surprise, groove, coherence, expression, and purpose.

## Working technology decisions

These are defaults for implementation, not irreversible commitments. Material changes should be captured in short architecture decision records.

- Language: TypeScript with strict type checking.
- React uses Next-compatible routing through [vinext](docs/architecture/0001-stack-and-rendering.md).
- Package manager: pnpm.
- Audio playback: Web Audio API.
- Low-latency synthesis: native audio nodes first; AudioWorklet when sample-level processing is required.
- Heavy analysis: Web Workers so audio and UI remain responsive.
- Visualization: SVG for explanatory plots and interaction; Canvas for dense real-time spectra or waveforms.
- Storage: local browser storage/IndexedDB for settings, analyses, and personal ratings.
- Audio stays on the device. The app has no backend.
- Node’s built-in test runner (`node --test`) covers models, state, accessibility contracts and rendered HTML.
- [GitHub Pages is the only host](docs/architecture/0005-github-pages.md). `pnpm build:pages` prepares the static export in `dist/client`.
- Performance rule: adopt WebAssembly only after profiling demonstrates a real need.

## Development phases

These phases preserve the original plan and its work-package IDs. Version labels identify milestones in that plan. The [current project state](#current-project-state) also covers later piano work.

### F0 — Foundation and scientific guardrails

Objective: create a reliable project skeleton and make the conceptual distinctions enforceable in code.

- [x] **F0.1** Scaffold the TypeScript application, linting, formatting, tests, and production build.
- [x] **F0.2** Create architecture decision records for the stack, audio lifecycle, storage, and visualization approach.
- [x] **F0.3** Define units and core domain types. Use explicit suffixes such as `Hz`, `Seconds`, and `Ratio` to prevent accidental mixing.
- [x] **F0.4** Implement shared math utilities for ratios, log-frequency distance, rational approximation, prime factorization, and safe normalization.
- [x] **F0.5** Establish audio safety: master limiter, conservative gain defaults, short attack/release ramps, and explicit user-started playback.
- [x] **F0.6** Add deterministic generated signal fixtures for unison, 2:1, 3:2, 5:4, close beating tones, harmonic spectra, and inharmonic spectra.
- [x] **F0.7** Create a glossary distinguishing frequency, pitch, interval, harmonicity, roughness, consonance, stability, tension, pleasure, and goodness.
- [x] **F0.8** Add a research ledger that ties empirical UI claims to sources and records known limitations.

Exit gate:

- The app builds and tests cleanly.
- Audio can be started and stopped without clicks or unexpected autoplay.
- All core quantities use explicit units.
- No core type requires a note name, key, chord label, or twelve-tone pitch class.

### R1 — Ratio Lab vertical slice

Objective: deliver the first complete learn-by-hearing experience.

- [x] **R1.1** Create a reference oscillator whose displayed identity is `1` plus its physical frequency in hertz.
- [x] **R1.2** Add a second oscillator controlled continuously from ratio 1:1 through 2:1.
- [x] **R1.3** Show optional small-integer landmarks without snapping by default.
- [x] **R1.4** Draw both component waveforms and their summed waveform.
- [x] **R1.5** Detect and show the combined repetition period for rational relationships.
- [x] **R1.6** Draw a spectrum with matching partials and near-collisions visibly distinguished.
- [x] **R1.7** Add sine and harmonic-complex timbres.
- [x] **R1.8** Support transposition of the absolute reference while preserving the ratio.
- [x] **R1.9** Add concise, accessible explanations of what changed physically and what stayed invariant.
- [x] **R1.10** Add shareable local presets for 1:1, 2:1, 3:2, 4:3, 5:4, 6:5, 16:15, and an equal-tempered half-octave.

Exit gate:

- A user can predict when a waveform will repeat and relate that to what they hear.
- Changing the reference frequency preserves ratio geometry but reveals audible register effects.
- The experience is useful with no conventional interval names visible.

Release candidate: **v0.1 — Ratio Lab**

### A2 — Human auditory reality

Objective: connect ideal frequency mathematics to the behavior of an actual auditory system.

- [x] **A2.1** Add editable partial spectra, harmonic rolloff, controlled inharmonicity, and noise components.
- [x] **A2.2** Add register, loudness, envelope, and spacing controls.
- [x] **A2.3** Implement an auditory-filterbank view rather than relying only on a raw Fourier spectrum.
- [x] **A2.4** Implement at least one documented roughness model and expose its assumptions.
- [x] **A2.5** Implement harmonicity/periodicity measures separately from roughness.
- [x] **A2.6** Show fusion as a model hypothesis, not as a synonym for liking.
- [x] **A2.7** Build controlled A/B experiments:
  - Same ratio, sine versus harmonic versus inharmonic timbre.
  - Same ratio, low versus middle versus high register.
  - Same fundamentals, different partial amplitudes.
  - Same spectrum, different envelope and duration.
- [x] **A2.8** Let users rate sensory smoothness, fusion, tension, and liking independently.
- [x] **A2.9** Store model predictions and human ratings separately for later comparison.

Exit gate:

- The app demonstrates that ratio alone does not determine roughness or preference.
- Roughness and harmonicity can visibly diverge.
- Every displayed psychoacoustic measure states its model and uncertainty.

### H3 — Multi-tone harmony and motion

Objective: move from dyads to global spectral organization and voice motion without reverting to chord names.

- [x] **H3.1** Support three to six simultaneous sources with independent spectra, register, and amplitude.
- [x] **H3.2** Represent a sonority as a normalized ratio set plus its absolute realization.
- [x] **H3.3** Detect candidate common subharmonics and visualize competing interpretations.
- [x] **H3.4** Add prime-exponent coordinates for 2-, 3-, 5-, and 7-based relationships.
- [x] **H3.5** Build an octave-optional harmonic lattice; octave folding must be a view choice, not an implicit truth.
- [x] **H3.6** Calculate voice-leading distance as continuous log-frequency motion.
- [x] **H3.7** Let users morph between just relationships and equal-tempered approximations while hearing the difference.
- [x] **H3.8** Add instructive fields such as 4:5:6, 10:12:15, 4:5:6:7, and deliberately inharmonic sets.
- [x] **H3.9** Create a sequence mode in which one or more voices move while others remain fixed.
- [x] **H3.10** Show why an internally smooth sonority can still feel contextually unstable.
- [x] **H3.11** Link physical realization → auditory evidence → structural reading → conditional emotional affordances, with inspectable drivers, comparison landmarks, and no universal emotion assignment.

Exit gate:

- Users can distinguish global common-period structure from a list of pairwise intervals.
- Chord changes are visible as voice trajectories and changing spectral relationships.
- The system never labels a sonority’s emotional meaning as universal.

### T4 — Rhythm, meter, and embodiment

Objective: give time the same first-principles treatment as frequency.

- [x] **T4.1** Create a pulse-relative timeline with continuous onset placement.
- [x] **T4.2** Represent durations as ratios to a chosen or inferred pulse.
- [x] **T4.3** Show multiple pulse hypotheses and their confidence rather than forcing one meter.
- [x] **T4.4** Visualize phase within nested cycles.
- [x] **T4.5** Add swing and microtiming as continuous deviations from an inferred grid.
- [x] **T4.6** Implement a transparent syncopation measure.
- [x] **T4.7** Keep pulse clarity and groove conceptually and computationally separate.
- [x] **T4.8** Build low-, medium-, and high-syncopation A/B experiments on the same pulse.
- [x] **T4.9** Test the same duration ratios across different absolute tempos.
- [x] **T4.10** Add optional tapping input to compare inferred pulse with the listener’s embodied pulse.

Exit gate:

- A rhythm can be created and understood without a `4/4` label.
- The user can hear that identical ratios at different tempos are not perceptually identical.
- The UI demonstrates that groove is structured conflict with a pulse, not timing perfection alone.

Release candidate: **v0.2 — Ratio and Rhythm Labs**

### P5 — Pattern, prediction, and musical form

Objective: explain tension, surprise, coherence, and payoff as temporal phenomena.

- [x] **P5.1** Define a generic event sequence combining frequency relationships, onsets, durations, amplitude, and timbre.
- [x] **P5.2** Detect exact recurrence and transformed recurrence.
- [x] **P5.3** Build a self-similarity view for motifs, loops, phrases, and sections.
- [x] **P5.4** Implement a simple, inspectable piece-local prediction model before considering learned neural models.
- [x] **P5.5** Display uncertainty before an event and surprise after it.
- [x] **P5.6** Support multiple prediction models: piece-local, synthetic-corpus, and listener-personalized.
- [x] **P5.7** Build a human-response braid with separate lanes for roughness, harmonicity, pulse confidence, repetition, uncertainty, surprise, tension, and ratings.
- [x] **P5.8** Mark buildup, expectation violation, return, and release as hypotheses that can be confirmed or rejected by the listener.
- [x] **P5.9** Demonstrate that local unpleasantness can contribute to a satisfying larger arc.
- [x] **P5.10** Add experiments for repetition, repetition-with-variation, expected versus unexpected context, and delayed resolution.

Exit gate:

- A selected musical moment can be explained using both local acoustics and preceding context.
- The system does not compute whole-piece quality by averaging momentary consonance or pleasure.
- Prediction models reveal their training context and alternatives.

### I6 — Recording import and analysis pipeline

Objective: connect the controlled labs to real recordings while preserving uncertainty and provenance.

- [x] **I6.1** Add explicit local-file audio import. Do not upload audio for the MVP.
- [x] **I6.2** Decode audio and compute versioned, multi-resolution analysis frames in a worker.
- [x] **I6.3** Extract loudness, spectral balance, spectral flux, onset strength, and auditory-band energy.
- [x] **I6.4** Estimate periodicity, harmonicity candidates, pitch salience, and roughness with confidence values.
- [x] **I6.5** Estimate pulse candidates, onset phase, tempo changes, and syncopation.
- [x] **I6.6** Detect recurrence and candidate section boundaries.
- [x] **I6.7** Preserve continuous frequency evidence; do not reduce the master representation immediately to twelve chroma bins.
- [x] **I6.8** Add user-correctable hypotheses for pulse, center, sections, and source events.
- [x] **I6.9** Export and re-import a portable analysis JSON file without the copyrighted audio.
- [x] **I6.10** Build test fixtures from generated mixtures and openly licensed recordings with known provenance.

Exit gate:

- Analysis never blocks playback or primary interaction.
- Every derived feature identifies its time window, model version, and confidence.
- A user can correct important analysis mistakes.
- The app distinguishes limitations of mixed-audio analysis from facts about the music.

### J7 — Journey and Acoustic Microscope

Objective: make a real recording inspectable from whole form down to partial interactions.

- [x] **J7.1** Create one aligned, zoomable timeline for audio, sections, physical features, perceptual features, prediction, and ratings.
- [x] **J7.2** Support timescales from milliseconds to the whole recording without changing the underlying event identity.
- [x] **J7.3** Selecting any time range opens the Acoustic Microscope.
- [x] **J7.4** Show auditory spectrum, partial collisions, periodicity candidates, continuous ratio evidence, onset phase, and expected alternatives for the selection.
- [x] **J7.5** Explain a model estimate through visible contributing evidence rather than a black-box number.
- [x] **J7.6** Add counterfactual A/B transforms that preserve the gesture while changing one factor such as roughness, register, timbre, syncopation, or repetition.
- [x] **J7.7** Allow annotations for perceived section, tension, release, surprise, and personal significance.

Exit gate:

- A pleasure or tension peak can be traced to concurrent evidence at several timescales.
- The interface makes correlation versus causal manipulation visibly distinct.
- Counterfactuals change only the declared factor within documented limits.

Release candidate: **v0.3 — Recording Journey**

### L8 — Landmark atlas and genre clouds

Objective: orient users with familiar music while avoiding genre essentialism and copyright problems.

- [x] **L8.1** Define a versioned landmark schema with work, performance, production, recording, provenance, and licensing metadata.
- [x] **L8.2** Represent every landmark as a trajectory with section markers, not just a centroid.
- [x] **L8.3** Keep measured features, curator hypotheses, and listener reports visually distinct.
- [x] **L8.4** Build an atlas with interpretable selectable axes such as sensory tension, predictive surprise, pulse clarity, activation, repetition, and long-form transformation.
- [x] **L8.5** Encode inter-listener variation separately from model uncertainty.
- [x] **L8.6** Construct genre regions from declared corpora and display porous overlapping density clouds.
- [x] **L8.7** Add a composition/performance/production layer switch.
- [x] **L8.8** Create the first landmark set:
  - A generated 4:5:6 harmonic field.
  - Bach, *Prelude in C major*, BWV 846.
  - Beethoven, Symphony No. 5, first movement.
  - Stravinsky, *The Rite of Spring*, “Augurs of Spring.”
  - B.B. King, “The Thrill Is Gone.”
  - Muddy Waters, “Mannish Boy.”
  - Billie Eilish, “bad guy.”
  - The Weeknd, “Blinding Lights.”
- [x] **L8.9** Use openly licensed recordings where available; otherwise provide metadata and analysis profiles while requiring the user to load audio they are entitled to use.
- [x] **L8.10** Add comparisons that expose where novelty tends to live:
  - Pop: stable pulse/loop with variation in production, voice, and sectional energy.
  - Blues: stable cyclic frame with continuous pitch, timing, interaction, and timbral variation.
  - Selected classical works: motif transformation, orchestration, center movement, and longer-range formal memory.

Exit gate:

- Genre clouds overlap and always declare their corpus.
- Different recordings of the same composition can trace different paths.
- Commercial audio is never bundled without rights.
- Curatorial placements are labeled as hypotheses until measured and tested.

Release candidate: **v0.4 — Music Atlas**

### G9 — Listener-conditioned goodness

Objective: visualize musical value honestly as personal, multidimensional, goal-relative, and uncertain.

- [x] **G9.1** Add separate continuous ratings for liking, tension, arousal, urge to move, interest, familiarity, and felt resolution.
- [x] **G9.2** Add optional listening goals such as dance, relaxation, focus, curiosity, comfort, and catharsis.
- [x] **G9.3** Build short calibration experiments using controlled transformations from the Labs.
- [x] **G9.4** Fit a transparent personal response surface with uncertainty.
- [x] **G9.5** Visualize a listener’s preferred region over the atlas without labeling the region objectively good.
- [x] **G9.6** Show a goal-relative fit profile containing:
  - Sensory fit.
  - Prediction reward.
  - Motor fit.
  - Expressive salience.
  - Coherence and transformation.
  - Narrative payoff.
  - Personal resonance.
- [x] **G9.7** When a scalar is necessary, label it `predicted fit for this listener and goal` and show its uncertainty and component breakdown.
- **G9.8 — Parked on 2027-01-01.** Personal Lens stays local. The [cohort comparison proposal](docs/cohort-backend-proposal.md) still requires explicit approval before implementation.
- [x] **G9.9** Show how familiarity and repeated listening alter predictions and responses over time.
- [x] **G9.10** Provide a delete/export flow for all personal ratings and learned preferences.

Exit gate:

- Two listeners can receive different maps without either being treated as wrong.
- Tense, sad, rough, or surprising music can still be represented as pleasurable.
- No screen silently converts consonance, popularity, familiarity, or model confidence into goodness.

### S2.5 — Transposable scales and inner hearing

Objective: teach scales as octave-closing relationship patterns, using movable syllables and physical geometry instead of absolute note letters.

- [x] **S2.5.1** Add a movable-Do Scale Lab whose relational structure survives changes of reference frequency.
- [x] **S2.5.2** Render scale steps as proportional logarithmic-frequency arcs and rails, including a 3 · 2 · 2 · 3 · 2 five-degree fingerprint.
- [x] **S2.5.3** Separate sensory interaction, context-dependent pull, and listener-dependent musical value at the selected-degree level.
- [x] **S2.5.4** Show equal-division ratios beside nearby small-integer landmarks without presenting the approximation as the scale’s identity.
- [x] **S2.5.5** Add a safe listen–imagine–reveal exercise for inner hearing.
- [x] **S2.5.6** Test octave closure, cyclic rotation, transposition invariance, responsive layout, keyboard semantics, and forced-color states.
- [x] **S2.5.7** Replace the explanatory dashboard with a progressive feel-home → walk-distance → predict-motion lesson.
- [x] **S2.5.8** Correct the five-step chromatic solfège overlay and distinguish true transposition from modal re-centering.
- [x] **S2.5.9** Make gap categories physically invariant across presets and disclose the 2:1 octave / twelve-equal-slice coordinate choice.
- [x] **S2.5.10** Match harmonic-complex playback to simultaneous-spectrum evidence and keep it separate from melodic-interval explanation.
- [x] **S2.5.11** Add context A/B listening with learner reports before interpretation.
- [x] **S2.5.12** Replace modulo-wrapped passive reveals with scale-specific retrieval-and-correction phrases.

Exit gate:

- A learner can move Do or its absolute frequency and explain what remains invariant.
- A learner can read small, medium, and large scale gaps without translating them into note letters.
- No physical metric is presented as a universal measure of stability, emotion, or goodness.

### K2.6 — Piano and MIDI relationship bridge

Use silent MIDI input to connect the ratio, interval, scale and auditory models to piano practice. Exercises can provide reference audio and use note names and staff notation.

- [x] **K2.6.1** Add a two-octave on-screen piano whose keys are labeled by movable-Do role relative to a changeable home.
- [x] **K2.6.2** Add local, analysis-only Web MIDI input with permission-aware connection, device selection, note-on/off, velocity, and sustain-pedal handling; never synthesize, record, or route audio from Piano Lab input.
- [x] **K2.6.3** Offer optional conventional names in the original relationship views.
- [x] **K2.6.4** Add bright seven-pitch, shadow seven-pitch, open five-pitch, and blues six-pitch routes with octave-closing physical gap fingerprints.
- [x] **K2.6.5** Restore a live ascending scale walk that accepts Do in any MIDI octave and follows note-on events with corrective feedback. Guided Scale Walk v1.38 freezes the selected relational frame, preserves progress after a wrong gap, and connects each next physical move to frequency, ratio, fifths position, and performed tonal context without sounding or entering an answer.
- [x] **K2.6.6** Represent each held field as a pairwise interval network plus separate harmonic-fit, spectral-friction, pitch-span, and selected-route-membership evidence.
- [x] **K2.6.7** Restore controlled sonority starting fields with conditional affordance language and no combined listenability, emotion, consonance, or quality score. Controlled Sonority Fields v1.39 restores four silent physical recipes plus a learner-supplied field inside the existing Chords focus.
- [x] **K2.6.8** Extend the current fifths compass into the full derivation from repeated 3:2 moves, octave folding, equal-key approximation, and the visible 23.5-cent pure closure mismatch.
- [x] **K2.6.9** Allow any fifths position to become the new movable Do while preserving the relationship-first representation.
- [x] **K2.6.10** Test MIDI parsing, transposition invariance, scale closure, interval landmarks, fifths geometry, semantic interaction, forced colors, and responsive layout contracts.
- [x] **K2.6.11** Add ranked scale-and-center compatibility, held-note fifths highlighting, modeled crunch, tonal pull, repose/arrival evidence, and a multi-state descriptor trace while keeping every output separate from musical quality.
- [x] **K2.6.12** Consolidate Piano Lab into one always-visible HUD: preserve the last seven note-on attacks (including repetitions), align staff and log-frequency plots, number visits on a fixed fifths compass, stabilize changing scale frames, distinguish exact chords from outlines, rank nearby chord moves by retained tones, visualize sustain, and coordinate separate crunch, pull, arrival, leap, and voice-motion traces.
- [x] **K2.6.13** Add an explicit temporal chord-gesture layer with adjustable attack-gap granularity and a hard maximum span; keep attacked membership separate from inherited held/pedal context, align selectable chord brackets across the seven-event HUD, and add chord-level crunch, pull, arrival, pitch-set novelty, voice motion, and exact-root fifths travel without combining them into a quality score.
- [x] **K2.6.14** Audit and polish the chord HUD: prevent incomplete outlines from implying exact identity or a known fifths root, hide neighbor suggestions until a source field exists, realize suggested chords with economical register-aware voice leading, enlarge essential labels, simplify copy, and verify narrow/wide interaction without horizontal clipping.
- [x] **K2.6.15** Establish Guided Live Phrase v1.29: preserve the seven-event specimen across lab changes in one tab; capture key release, sounding duration, velocity, and pedal extension; add Explore, Intervals, Scales, Chords, and Motion practice lenses; implement Interval Echo, causal chord deltas, correctable chord boundaries, active-lab URLs, and a prominent assumed-sound disclosure.
- [x] **K2.6.16** Expand Phrase Memory + Voice Leading v1.30: retain a bounded sixty-second phrase behind the seven-attack microscope; trace explicit nearest voice strands and parallel/contrary/oblique motion; replace answer-entering nearby chords with silent ghost targets the learner performs; persist the target and encode the selected Piano lens in the URL.
- [x] **K2.6.17** Add Scale Fingerprint + Tonal Gravity v1.31: expose cyclic scale-gap strings and view-only rotations before theory names; rank competing sounded centers from separately visible route, duration, recurrence, attack, low-register, and ending evidence; offer frozen silent resolution forks the learner performs; and derive the stable frame from phrase memory rather than the truncated microscope.
- [x] **K2.6.18** Add Gesture + Motif v1.32: separate finger contact, pedal extension, sounding overlap, and silence in a seven-attack articulation lane; classify local touch connections with tempo-relative timing evidence; detect exact, transposed, rhythmically varied, altered-ending, and returning three- or four-attack motifs across phrase memory; and turn each match into a one-property practice prompt inside the Motion focus.
- [x] **K2.6.19** Add Playable Landmark Paths v1.33: define generated, transposable pop-loop, blues-cycle, classical-cadence, and pedal-point archetypes; lock the current Do while practicing; create stable close-position ghost voicings; advance only after exact learner-performed pitch-class matches in any octave; and explain every transition through carried tones, nearest-voice motion, fifths travel, and separate modeled texture/tendency evidence without reproducing a recording or treating the archetype as a song-level universal.
- [x] **K2.6.20** Add Personal Character Map v1.34: freeze a live phrase for reflection; collect settledness, energy, surprise/familiarity, and liking one question at a time; map only explicit learner reports with sample count, spread, and uncertainty; compare transposition- and tempo-scale-invariant relationship signatures; keep measured MIDI facts, modeled proxies, and listener reports in separate evidence lanes; and connect local persistence, export, and deletion to the Personal Lens.
- [x] **K2.6.21** Add Assumed Sound Models v1.35: turn the hidden fixed timbre assumption into a persistent sine, harmonic, mellow-piano, or bright-piano choice; preview each spectral envelope as a partial comb; recompute only spectrum-dependent crunch, harmonic-fit, brightness, and spectral repose evidence; preserve MIDI positions, their derived reference frequencies, and all interval, scale, fifths, rhythm, tonal-pull, novelty, and listener-report evidence; and state explicitly that MIDI supplies no actual instrument audio.
- [x] **K2.6.22** Add First-Principles Fifths v1.36: build a thirteen-point repeated-3:2 spiral including the attempted return; step through octave folding; continuously morph each 701.955-cent pure fifth toward the 700-cent equal-key approximation; make the remaining 23.46-to-0-cent closure gap visible; let compass or spiral positions become movable Do without entering notes; and preserve the locked Do/scale frame in session state and the URL.
- [x] **K2.6.23** Add Chord Membership Correction v1.37: treat inherited held or pedal tones as visually distinct, correctable members of the automatic chord reading; let the learner exclude or restore each inherited MIDI note; propagate corrected membership through identity, tonal tendency, novelty, exact-root travel, nearby targets, causal comparison, and voice leading; preserve the correction in the tab; and keep the full physically sounding field, interval texture, and spectrum-dependent roughness invariant under the contextual correction.
- [x] **K2.6.24** Add Guided Scale Walk v1.38: arm a silent one-octave route from the current movable Do and scale; let Do in any MIDI octave establish or restart the register; require the exact ascending equal-key gaps through the upper Do; preserve completed progress after a wrong attack while explaining actual versus expected motion; mark one exact silent key target; expose next frequency, ratio from Do, interval landmark, fifths coordinate, and local center evidence; and persist the live exercise in the current tab.
- [x] **K2.6.25** Add Controlled Sonority Fields v1.39: choose one of four relation-defined starting fields or capture the learner's current exact MIDI notes; outline targets without producing sound or entering attacks; attribute an exact one-note addition or removal only to its gained or lost pairwise intervals; preserve separate physical, assumed-auditory, selected-context, and conditional-affordance lanes; expose assumed-spectrum sensitivity without changing interval or context facts; refuse the causal display when several notes change; and require the exact persisted baseline to be replayed before comparison resumes.
- [x] **K2.6.26** Add Live Pulse Mirror v1.40: reduce the Motion focus to one selected question—Pulse, Touch, Voices, or Motif—without changing the underlying phrase; let the learner declare a pulse by repeating one key four times; reject implausibly fast or slow anchors; group near-simultaneous attacks before timing analysis; place later onset clusters around an eight-pulse coordinate; compare phase and inter-onset gaps with simple fractional landmarks; persist the source-tap identity and selected question in the tab and URL; expire rather than silently replace a pulse whose source taps leave phrase memory; and never turn the coordinate into meter, notation, groove quality, timing accuracy, or musical goodness.
- [x] **K2.6.27** Add Performed Scale Fingerprints v1.41: let the learner author an unnamed strictly ascending route from any first MIDI key; close only at the exact twelve-key, 2:1 octave; render accepted positions and proportional ordered gaps as they are performed; preserve the valid prefix after descending, overshooting, or wrong replay attacks; test the same fingerprint from a new key; rotate which cyclic gap follows the starting point; delay conventional catalog translations until explicit reveal; persist the active exercise in the tab; mark only silent replay targets; and hide unrelated scale diagnostics while an exercise is active so the HUD answers one question at a time.
- [x] **K2.6.28** Add Tonal Gravity Counterfactuals v1.42: freeze the learner's performed phrase; select one sounded position and one contextual evidence lane; reassign only that complete lane while preserving route fit, every other component, and every MIDI event; compare all twelve center rankings before and after with shape-redundant marks; state the exact rank and component change; provide a corresponding hands-on replay invitation; persist the frozen experiment and locked frame in the tab and URL; hide unrelated scale diagnostics while active; and refuse key detection, listener simulation, tension, liking, or musical-quality claims.
- [x] **K2.6.29** Add Five-Lens Phrase A/B v1.43: freeze a recent learner-bounded phrase; capture a live replay after an explicit anchor; compare measured sound-coordinate, signed-interval, normalized-timing, and modeled-context evidence without averaging across units; reserve settledness, energy, and liking for three independent learner reports; identify transposition and proportional timing invariants; lock the movable-Do frame across A and B; persist specimens, reports, and active phase in the tab; hide unrelated Explore diagnostics while active; support replay-again and B-as-new-A iteration; and refuse similarity, musicality, causation, emotion, or goodness scores.
- [x] **K2.6.30** Add Companion-First Navigation v1.44: make Start, Piano, and Personal Lens the persistent top-level choices; group specialist labs by pitch relationships, time and listening, and music as evidence; keep every lab keyboard reachable through a native disclosure; detect a valid tab-scoped Piano phrase without hydrating the whole analysis model; show its attack count and active learning lens while another lab is open; return to the same silent phrase with URL, movable-Do frame, scale, and lens intact; and verify narrow and wide layouts without inventing a musicality score or new dashboard.
- [x] **K2.6.31** Add One-Change Phrase Experiments v1.45: replace an undirected whole-phrase replay with six learner-declared investigations—transposition, timing, touch, articulation, one interval, or ending; freeze the intention with phrase A; compare phrase B against a transparent target threshold and intention-specific control condition; identify other changed and invariant five-lens coordinates without averaging them; persist the intention with the tab-scoped specimen; keep the selected Do and route fixed; and refuse execution scores, causal claims, or any claim that isolating one performed property explains the learner's response.
- [x] **K2.6.32** Add the Live Partial Interaction Microscope v1.46: pair a focused sounding note with its nearest sounding neighbor; render their selected assumed spectra as two aligned partial combs on one logarithmic frequency coordinate; distinguish near-coincident partials from the strongest non-aligned interaction zones with line, shape, and text redundancy; expose exact cents gaps, beat-rate coordinates, aggregate roughness, and spectral overlap separately; keep fundamentals fixed while the assumed spectrum changes; and state that the display neither analyzes DAW audio nor scores consonance, emotion, listenability, or musical goodness.
- [x] **K2.6.33** Add Interval Echo Invariance v1.47: freeze the performed source pair rather than only its unsigned distance; partition later attacks into independent two-note attempts; compare source and replay on one keyboard-position coordinate; identify equal-key span and ratio as invariant only after a match; expose uniform transposition, hand-center shift, direction, fundamentals, hertz gap, assumed-spectrum roughness, and overlap as separate changing coordinates; preserve the source after a mismatch; and refuse claims about fingering, actual audio, identical hearing, correctness, or musical quality.
- [x] **K2.6.34** Add the Selected Attack Five-Lens Microscope v1.48: replace the undirected Explore footer with one selected-event question; move the reading when a learner selects any visible attack; separate measured Sound, attributable-or-snapshot Relationships, measured Motion, modeled Context, and unclaimed Experience; permit one-note attribution only when the selected MIDI member is the sole addition and no note left; guard repeats, missing history, removal, and multi-change snapshots; hand the preserved phrase directly to listener reflection; and refuse aggregate similarity, correctness, emotion, listenability, or goodness.
- [x] **K2.6.35** Add Landmark Path Transposition v1.49: after a learner performs a generated landmark route, move the complete path to the next fifths neighbor without entering or sounding notes; restart at field one; display the changed center and physical targets beside invariant field order, roles, root offsets, and pitch-class shapes while admitting compact revoicing; preserve the learner's judgment of experiential similarity; and reset progress safely whenever Paths changes Do through the compass.
- [x] **K2.6.36** Add the One-Tone Path Counterfactual v1.50: after a generated route is performed, replay it at the same Do with exactly one declared MIDI key changed in one field and every other target held physically fixed; trace the changed note's interval distances, assumed-spectrum roughness/repose deltas, selected-context pull/home deltas, and route-level invariants separately; require a fresh complete performance; collect one optional listener report without deriving it from a model; persist the experiment in the tab; and refuse a combined goodness, correctness, emotion, or learning score.
- [x] **K2.6.37** Add the Live Phrase Landmark Bridge v1.51: safely project a valid tab-scoped Piano phrase into the Atlas; compare relationship recurrence, piece-local transition surprise, and timing activity with one selected curator-authored song hypothesis on separate inspectable lanes; preserve the live measurements while landmark selection changes; mark the timing-to-embodied-drive construct mismatch; provide a direct return to the same silent phrase; collapse advanced Atlas configuration behind a native disclosure; and refuse nearest-song ranking, style or emotion classification, causal interpretation, and aggregate goodness.
- [x] **K2.6.38** Add the Pitchless Phrase Rhythm Bridge v1.52: carry the same bounded, tab-scoped Piano phrase into Rhythm; remove pitch identity; collapse attacks within 70 ms into one onset group; use the median inter-group gap as a local ruler rather than an inferred beat; expose normalized gap lengths, nearby ratio landmarks, close recurrence, MIDI attack range, and release-based overlap or silence separately; make replay on new keys the one primary action; move the authored cycle instrument behind a native disclosure; and refuse meter, groove, intention, timing-accuracy, or goodness claims.
- [x] **K2.6.39** Add the Live Phrase Expectation Trail v1.53: carry the same tab-scoped Piano phrase into Journey; collapse attacks within 70 ms into field events; represent each event by transposition-invariant pitch shape, signed bass motion, and median-normalized onset spacing; learn continuation evidence incrementally from earlier events only; distinguish opening, no precedent, new continuation, and seen continuation without inventing listener expectation; state exactly what changed at the latest group; keep the generated journey behind a native disclosure; and preserve MIDI, model, and listener provenance as separate lanes.
- [x] **K2.6.40** Add the Live Chord Change Bridge v1.54: carry the same tab-scoped Piano phrase and its learner-corrected 80, 160, or 320 ms chord boundaries into Harmony; compare the latest two compact attacked fields as bass-relative shapes; draw shape-redundant nearest-key voice strands; keep equal-key interval landmarks, motion, fixed nine-partial sensory proxies, four conditional musical affordances, and unclaimed listener experience in separate lenses; ignore isolated melody attacks rather than manufacturing harmony; state that velocity is not acoustic level and inherited held or pedaled notes are not reconstructed; keep the generated Harmony instrument behind a native disclosure; and refuse actual-audio, emotion, preference, tonal-function, or goodness claims.
- [x] **K2.6.41** Add the Live Interval Assumption Bridge v1.55: carry the latest two valid Piano attacks into Ear; preserve measured equal-key motion, onset spacing, and release-proven overlap alongside derived equal-tempered ratios and A4=440 reference frequencies; compare four declared spectra only when the attacks demonstrably overlapped; separate sensory-friction, harmonic-fit, and fusion hypotheses from invariant relationship facts and listener experience; refuse simultaneous spectral evidence for sequential or release-unknown intervals; expose model partials and interaction counts without pretending to analyze acoustic pitch, the keyboard, or the DAW; and keep the generated Ear instrument behind a native disclosure.
- [x] **K2.6.42** Add Interval Context Echo v1.56: make the Piano Interval focus begin with one replay question; compare a frozen source and one independent two-attack echo through Relationship, Sound, Motion, Context, and Experience; preserve equal-key span and ratio only after a match; expose register, hertz gap, direction, onset gap, release-proven overlap, surrounding field size, and movable-Do roles as separate changing coordinates; compute selected-spectrum roughness and overlap only when both pairs demonstrably overlapped; accept safely shifted restored-session time coordinates; and place the interval network and assumed-partial microscope behind a native disclosure.
- [x] **K2.6.43** Add Interval Experience Handoff v1.57: let a matched source-and-echo comparison enter the Personal Character Map as one exact four-attack specimen; retain the whole live phrase; keep measured MIDI, assumed-spectrum models, and listener report visibly separate; tailor reflection copy to the comparison; persist the report locally; surface it in Personal Lens export/deletion; and verify the complete handoff at desktop and 390-pixel widths without horizontal overflow.
- [x] **K2.6.44** Add Chord Change Experience Handoff v1.58: make Chords focus ask one five-lens before-and-after question; compare the latest two learner-corrected grouped gestures through measured Sound and Relationships, interpreted Motion, modeled Context, and listener-only Experience without aggregation; freeze the exact two gestures for a four-question personal report; preserve that bounded specimen across focus changes until the learner explicitly returns to the whole phrase; reset it safely on Clear; persist it locally; surface it in Personal Lens export/deletion; and verify the complete flow at desktop and 390-pixel widths without horizontal overflow.
- [x] **K2.6.45** Add Chord Voicing Echo v1.59: turn Chords into three one-question modes while retaining one live phrase; freeze a compact learner-corrected chord field with its performed source evidence; recognize exact pitch-class identity or one uniform transposition separately from register, inversion, bass role, spacing, doubling, nearest-key motion, assumed-spectrum roughness, selected-Do context, and listener experience; keep the source stable across independent mismatches, focus changes, phrase-window pruning, and reload; hand only a matched source-and-revoicing specimen to the Personal Character Map; and verify the complete flow at desktop and 390-pixel widths without horizontal overflow.
- [x] **K2.6.46** Add Chord Motion Echo v1.60: extend the existing Two chords lesson rather than adding another focus; freeze two corrected performed fields; require both replay endpoints to share one modulo-twelve transposition before calling the whole transformation invariant; diagnose separately matching endpoints under inconsistent shifts; keep physical register, voicing, bass and nearest-key motion, assumed-spectrum paths, selected-Do context, and listener experience outside the match rule; bound retries explicitly; preserve the source across focus changes and reload; hand only a matched four-field specimen to Personal Character reflection; and verify source continuity, mismatch recovery, desktop behavior, and 390-pixel layout without overflow.
- [x] **K2.6.47** Add Tonal Frame Echo v1.61 inside a matched Chord Motion Echo: ask whether the tonal job travels with the reference frame; compare fixed Do with replay Do shifted by the exact structural transposition; update only replay-relative syllables and selected-context models; prove the original pull and home-evidence path returns when the scale route and Do move together; leave MIDI, frequency, spectrum, voicing, relationship identity, and listener experience unchanged; reset the presentation choice at every explicit retry; and verify native pressed states, forced colors, and a no-overflow 390-pixel layout.
- [x] **K2.6.48** Add Octave Fold v1.62 inside a matched Chord Voicing Echo: replace note-name and physical-register coordinates with a closed twelve-step loop of adjacent gaps; remove pitch-class doubling explicitly; choose one canonical cyclic rotation only as a comparison anchor; prove inversion and uniform transposition preserve the loop while a changed third does not; toggle between physical and folded views without changing MIDI or any five-lens evidence; reset the reveal for every new performed attempt; and verify native pressed state, non-color shape distinctions, forced colors, and a no-overflow 390-pixel layout.
- [x] **K2.6.49** Add Gap Mutation v1.63 to the same Chord Voicing Echo: recognize only an equal-sized field with exactly one replaced unique octave position and at least two retained positions; align both closed loops at one retained pitch solely for comparison; show the source and replay gap words with signed per-gap deltas; explain that one changed position redistributes adjacent space while both loops still total twelve; preserve matched Octave Fold behavior; omit the reveal for complex mismatches; reset reveal state per performed attempt; and verify native pressed state, visible non-color delta labels, forced colors, five-lens continuity, browser silence, and 390-pixel no-overflow layout.
- [x] **K2.6.50** Add Scale Landing Mutation v1.64 to the performed Scale Fingerprint builder: let any completed octave route become a frozen control; accept a free ascending replay from any physical key without a ghost target; compare cumulative positions rather than note names; recognize exactly one moved internal landing only when the landing count, origin, octave closure, and every other landing remain fixed; show the source and new thirteen-position routes plus signed neighboring-gap deltas; explicitly refuse an unchanged route, a density change, or several moved landings; preserve the single-question exercise flow and optional theory-name boundary; and verify deterministic closure, native status text, non-color shapes, forced colors, browser silence, and 390-pixel no-overflow layout.
- [x] **K2.6.51** Add Interval Ripple v1.65 as the progressive second view of one successful Scale Landing Mutation: require the isolated landing to move exactly one equal-key step; enumerate every normalized source and new interval from that landing to each retained physical route position; show distance bars, 12-TET frequency multipliers, and shorter/wider text without note names; count changed spokes separately from invariant retained-to-retained relationships; keep absolute replay frequency, tuning scope, consonance, function, emotion, preference, and quality outside the result; refuse wider one-position moves without exposing the ripple; and verify native pressed state, live summary, solid/dashed non-color marks, forced colors, browser silence, and 390-pixel no-overflow layout.
- [x] **K2.6.52** Add Spectral Ripple v1.66 as a one-spoke progressive consequence of Interval Ripple: let the learner select exactly one changed source/new interval; preserve the original performed route register as a counterfactual control even when the mutation replay began elsewhere; compare both two-tone partial strips on one logarithmic frequency coordinate under the globally selected declared spectrum; mark near-alignment and strongest non-aligned interaction zones with shape and text; keep aligned-pair count, interaction-zone count, roughness, and overlap as separate deltas; make the MIDI-without-audio assumption prominent; preserve the broader ripple invariants; and refuse consonance, function, emotion, preference, quality, or actual-instrument claims.
- [x] **K2.6.53** Add Ending Ripple v1.67 inside the existing declared-change phrase experiment: reveal it only when equal attack counts and normalized earlier positions prove that one ending position changed; remove any whole-phrase transposition before comparison; expand the ending into every signed interval it forms with earlier attacks; show source/new interval bars, 12-TET multipliers, the changed final approach, and the invariant earlier-to-earlier count; keep the performed ending role, full gravity-model reranking, other changed performance lenses, and three learner reports separate; reset the reveal for each new replay; and refuse cadence-function, causation, emotion, preference, correctness, or quality claims.
- [x] **K2.6.54** Add Chord Gesture Echo v1.68 inside a structurally matched Chord Motion Echo: retain the exact attacked members of each source field separately from inherited chord membership; align source and replay gestures at their first attack on one shared millisecond scale; distinguish attack spread within each field, chord-anchor spacing, release-proven overlap, silence, pedal-ended duration, unknown release state, and MIDI attack velocity; keep the pitch-class transformation invariant while these performance coordinates change; reset the reveal for each explicit retry; and refuse meter, groove, intention, acoustic-loudness, feeling, preference, correctness, or quality claims.
- [x] **K2.6.55** Add Resolution Landing Lens v1.69 inside the existing silent fork experiment: freeze the exact source attack and first later attack that reaches the armed pitch class; distinguish the intended source-to-destination interval from the performed final approach; count intervening attacks so a detour cannot masquerade as an isolated one-note intervention; plot key height against elapsed time; expose measured MIDI key and velocity beside derived reference frequency and interval ratio, attack spacing, release-proven overlap or silence, and selected-frame tendency through five separate lenses; hand a bounded three-to-twelve-attack context to Personal reflection; disable stale fork coordinates after a match until the trial is cleared; and refuse detected-function, meter, groove, acoustic-pitch or loudness, causation, emotion, preference, correctness, or quality claims.
- [x] **K2.6.56** Add Phrase Breath Map v1.70 as one focused Motion question: collapse near-simultaneous attacks into onset groups so a chord does not masquerade as several beats; use the phrase-local median group gap as an adjustable ruler; mark a candidate break only when unusual spacing and release-proven silence agree; preserve unknown, touching, and overlapping bridges without inventing quiet; show pitch motion, the latest seven-attack microscope coordinates, candidate gates, timing islands, pitch spans, and signed step paths on one elapsed-time field; and refuse intended-phrase, breath, meter, form, expression, correctness, or goodness claims.
- [x] **K2.6.57** Add One-Pause Counterfactual v1.71 as progressive disclosure inside the existing whole-phrase timing experiment: require the same attack count and absolute key path; tolerate ordinary replay drift with a per-gap 12% or 45-millisecond floor; open the microscope only when exactly one inter-onset gap crosses that boundary; align source and replay on one millisecond axis; preserve all other gaps as visible controls; keep release-proven silence, touching, overlap, pedal extension, and unknown release evidence separate from onset spacing; refuse broad-retiming, changed-key, boundary, meter, intention, emotion, preference, quality, or causal claims.
- [x] **K2.6.58** Add Motif Invariance Lens v1.72 as progressive disclosure inside Motion → Motif: expose the detector’s source and return windows; normalize each statement to relative key position and proportional onset gaps; align relative pitch paths, signed moves, and timing shares; name retained starting key, pitch shape, opening, or rhythm separately from transposition, changed timing, or altered moves; keep the learner’s phrase and existing practice prompt intact; refuse intended-motif, formal-function, style, emotion, correctness, quality, or causal claims.
- [x] **K2.6.59** Add Learner-Bounded Motif Echo v1.73 inside Motion → Motif: let the learner freeze exactly the latest three or four attacks; compare the first equally sized replay in full rather than selecting a favorable sub-window; classify exact return, shared shape under transposition, shared pitch shape with changed timing, preserved opening with altered ending, or multiple changed properties; reuse the signed-step and proportional-gap invariance view; keep retry and source release native, silent, phrase-local, and session-persistent; refuse intended-form, style, emotion, correctness, quality, or learning-effect claims.
- [x] **K2.6.60** Add Motif Return Arc v1.74 inside the same learner-bounded Motif Echo: retain up to three completed full-boundary statements in order; distinguish relationship returns from timing, ending, and multi-property variations; guide the learner from source through one changed statement into an exact or transposed return; persist and migrate the local sequence; render variation and return with separate text and line styles; keep the current replay inspectable; and refuse section, theme, intention, style, recognition, emotion, correctness, quality, or formal-function claims.
- [x] **K2.6.61** Add Motif Experience Check v1.75 after the latest open variation receives an exact or transposed relationship return: ask one listener-only question about whether the last statement felt like a return; keep the modeled pitch-and-timing fingerprint beside but independent from the learner's not-return, uncertain, or felt-return report; persist and migrate only that bounded local report; reopen the cycle when a newer variation appears; reset the old report when that variation is kept; and refuse inferred recognition, form, emotion, correctness, quality, or universal experience.
- [x] **K2.6.62** Add Return Experience Contrast v1.76 inside the same one-question check: retain at most four event-addressed exact or transposed return observations; replace rather than duplicate a changed report for one performance; after two observations, align each same-start or shifted physical return with its particular listener response; preserve chronology and the current return without computing agreement, a rate, average, threshold, profile, or personal law; migrate the v1.75 single report on the learner's next choice; persist the contrast across reloads; and keep narrow, non-color, and forced-color evidence intact.
- [x] **K2.6.63** Add Motif Experience Handoff v1.77 from a completed learner-bounded source → variation → relationship-return arc into the existing Personal Character Map: select the latest completed cycle by exact event IDs; recover the original live MIDI events rather than joining normalized session copies; refuse the handoff when any event has aged out of the sixty-second phrase; preserve the whole live phrase; ask settledness, energy, familiarity, and liking one at a time with arc-specific copy; and keep those listener reports separate from relationship detection, the assumed spectrum, correctness, emotion inference, and musical quality.
- [x] **K2.6.64** Add Landmark Experience Handoff v1.78 from a completed generated pop-loop, blues-cycle, classical-cadence, or pedal-point path into the existing Personal Character Map: retain the exact source event IDs for every matched field, preserve common sustained attacks without duplicating them, bind the report to its original, transposed, or one-key-changed route, refuse incomplete, malformed, legacy, or expired captures, preserve the full live phrase, surface the landmark context in local Personal reports and export, and keep learner-reported settledness, energy, familiarity, and liking separate from path identity, modeled texture, stylistic convention, correctness, emotion inference, and musical quality.
- [x] **K2.6.65** Add Landmark Experience Contrast v1.79 inside Personal Lens: choose the latest report that has one immediately preceding report for the same generated path; retain the two particular performances instead of averaging, ranking, or searching for a favorable pair; state movable-center and one-key-mutation controls only when stored context supports them; plot settledness, energy, familiarity, and liking independently with non-color A/B shapes; align measured span and overlap beside but separately from modeled crunch and ending repose; preserve v1.78 observations with an honest missing-center statement; persist through the existing local report store and export; and refuse causal, preference-law, emotion, style, goodness, and learning-effect claims.
- [x] **K2.6.66** Add Landmark Route Fingerprint v1.80 after a learner completes any generated path: remove absolute Do and register; fold every field into ordered 0–11 equal-key offsets; distinguish field tones, root positions, carried positions, and the declared one-key source/target with non-color shapes and line styles; expose nearest-key motion, largest leap, and fifths travel for every adjacent transition; keep the whole route visible in one compact plot; preserve optional conventional labels without making them fundamental; keep incomplete paths focused on their current field; and refuse sound, tonal-function, stylistic-membership, emotional, correctness, quality, or learning-effect claims.
- [x] **K2.6.67** Add Performed Route Comparison v1.81 after any generated path completion: let the learner freeze that authored fingerprint as route A, choose and physically complete a different route B, and reveal both in one shared octave-folded coordinate; highlight exact shared field shapes without calling them song or style matches; compare recurrence, whole-route through-tones, carried-position counts, nearest-key motion, and fifths travel as independent sequences instead of a score; keep route A while trying another B; persist the bounded session locally; honor optional conventional labels; reflow to a readable two-column evidence table on narrow screens; and state that performed timing, articulation, register, actual sound, tonal hearing, listener emotion, familiarity, quality, and learning effects remain outside the authored structural comparison.
- [x] **K2.6.68** Add Landmark Transition Change Lens v1.82 inside a completed route fingerprint: make every adjacent transition an explicit native selection; isolate folded positions that stayed, entered, and left; align one stable compact before/after target on a physical-key axis with held, moved, added, and released strands; expose span, modeled crunch/repose deltas under the selected assumed spectrum, total and largest nearest-key motion, bass motion, modeled pull/home-evidence deltas under the selected Do frame, and root fifths travel through the common five-lens grammar; keep the learner's settledness judgment unclaimed; reset the reveal safely when path, variant, or center changes; preserve one-question progressive disclosure; support conventional labels, narrow one-column reflow, and forced colors; and refuse reconstructed performance audio, acoustic timbre, timing, pedal, fingering, intention, emotion, correctness, goodness, or learning-effect claims.
- [x] **K2.6.69** Add Shared Cycle Lens v1.83 inside live Interval practice: accept only two to six distinct physical MIDI positions; fit compact common-period candidates from A4=440 equal-tempered reference frequencies derived from those positions; retain the Pareto tradeoff between maximum harmonic number and RMS cents mismatch; phase-reset every wave only as an explicit display convention; plot actual cycles and endpoint drift across one candidate period; expose short, middle, and close templates without ranking musical value; reset the reveal when the specimen changes; support native controls, nonvisual summaries, narrow reflow, and forced colors; and refuse inferred acoustic pitch, phase, upper partials, root, chord identity, tonal function, consonance, emotion, quality, or learning-effect claims.
- [x] **K2.6.70** Clarify MIDI Reference-Frequency Provenance v1.84 across the live Piano and Ear experience: distinguish transmitted key numbers, timing, releases, pedal, and attack values from A4=440 12-TET reference frequencies derived by the app; rename the primary frequency plot and screen-reader summaries accordingly; disclose that pitch bend, instrument tuning, acoustic pitch, and audio spectrum are not captured; carry the same boundary through interval, chord, resolution, shared-cycle, assumed-spectrum, and documentation copy; correct the stale seven-event phrase-memory statement; preserve compact mobile layout and five-lens evidence separation; and refuse to label reference coordinates as measured acoustic fundamentals.
- [x] **K2.6.71** Add Resonance Sky v1.85 as a silent Piano Immersion focus: keep performed pitch directions stable on a fixed fifths orientation while a movable gold Do meridian and relational hues reinterpret the field; map equal-key/log-frequency register to radial depth; illuminate the current scale route without treating outside-route notes as wrong; retain a bounded twenty-eight-attack memory wake and seven bright attack stars; map MIDI attack to capped size rather than loudness; use all-notes release proof for broken trails, timing-group chord mist, nearest-key voice wakes, bounded register-spanning interval-reference filaments with cents mismatch and explicit integer-ratio versus geometric-midpoint provenance, pedal rings, selected-frame pull, matching-field assumed-spectrum crunch, and retained-phrase newness as separate non-evaluative channels; provide a delayed atomic text summary, optional silent hand horizon, compact assumed-spectrum control, narrow immersive crop, reduced-motion and forced-color fallbacks; and refuse acoustic-pitch, measured-spectrum, emotion, correctness, preference, consonance, goodness, style, or learning-effect claims.
- [x] **K2.6.72** Expand Resonance Sky v1.86 into a proximal learning field: replace the partial route halo with an all-twelve-position fifths crown that distinguishes selected membership, outside-route positions, visits, a leading catalog fit, and one honest alternative when several routes remain compatible; add three separately labeled attack-density tides for the trailing onset window ending at the latest attack, seven-attack microscope, and retained phrase while withholding a circular center for diffuse evidence; group chord membranes from the full retained phrase before bounding the four visible fields, separate interpreted from audible hulls, and distinguish exact, incomplete, together, and rolled evidence without implying function; add a twelve-attack elapsed-time/relative-height contour that preserves close-time bouquets rather than manufacturing melody; bridge one phrase-local relationship-window return without inferring motif intention or form; keep pitch-set route evidence separate from the performed contextual-center heuristic and its component cues; show at most two low-change in-route field possibilities after a short pause as non-predictive keep/move/add transformations; label live sounding fields separately from latest attack-time snapshots; bound collision-aware proximal annotations to five; preserve reference-frequency, assumed-spectrum, forced-color, reduced-motion, narrow-layout, and no-goodness guardrails.
- [x] **K2.6.73** Harden Resonance Sky v1.87 for dense live sessions: stop its clock-driven render loop when idle; update at a lower cadence only while notes remain held; measure only the five recent chord gestures needed to preserve four visible membranes plus transition context; pause the quadratic assumed-spectrum field model above eight positions with an explicit explanation; reduce dense chord-hull geometry to register extremes per pitch class; cap gradient stops; remove the large SVG blur allocation; add paint containment; and stress-test long attack sequences plus a ten-position held field without browser diagnostics or unbounded visual growth.
- [x] **K2.6.74** Add Semitone Horizon v1.88 across the learning path: expose exact adjacent, pairwise, compound, and octave-folded semitone spacing without turning it into tension or quality; prioritize the latest attack's nearest sounding relationship in Resonance Sky; combine sounding-pair counts, scale-gap sizes, and one concrete selected-Do move in a twelve-point non-color-redundant horizon; add a major/minor/diminished root-position atlas with A4=440 fundamentals, bounded assumed partial frequencies, and down/hold/up one-semitone neighboring routes; show the live chord's spacing beside selected-frame and assumed-spectrum evidence; translate Scale, Harmony, interval, voice-leading, mutation, and route copy into explicit semitone units; document that chord type does not choose a felt resolution; and regression-test transposition, inversion, register dependence, dense-field priority, accessibility, and invalid input.
- [x] **K2.6.75** Add Scale-Degree Harmonic Field v1.89 inside guided Interval learning: keep every degree's movable syllable, semitone address, incoming gap, and outgoing gap visible; build one upward three-note field through an explicit take–skip–take–skip–take rule; plot its bass-relative positions and exact adjacent gaps on a twelve-semitone ruler; distinguish major, minor, diminished, augmented, mixed third/fourth, and even fourth-stack geometry without turning labels into emotion or quality; expose root-position or inversion language only when a major, minor, diminished, or augmented pitch-class set matches exactly; make minor pentatonic and whole-tone geometry directly comparable; extend normalized listening across octave-wrapped scale degrees; and regression-test all preset fields, octave wrapping, narrow layout, forced colors, and nonvisual summaries.
- [x] **K2.6.76** Add Scale Generator Laboratory v1.90 inside guided Scale learning: separate the unchanged pitch-class collection, its movable-degree reinterpretation under a new Do, and the one-position repair that restores the major gap pattern; state precisely that old Sol becomes new Do while old Fa rises to Fi—new Te to Ti—rather than saying that the fifth is sharpened; reveal the sliding seven-stop fifth window and `7 × 7 = 49 ≡ 1 (mod 12)` replacement arithmetic; compare the same fifth shift across diatonic modes, natural minor, major pentatonic, harmonic minor, whole-tone, octatonic, and chromatic collections; let learners explore every `+1` through `+7` modular generator and two- through twelve-position windows; expose cycle length, disconnected components, generated collection, and cyclic gap fingerprint without treating any generator as a scale by itself; distinguish the closed 12-TET pitch-class orbit from the near-closing pure-`3:2` spiral; bound all claims away from detected tonic, unique spelling, historical inevitability, tonal function, emotion, preference, correctness, goodness, or required resolution; and regression-test generator arithmetic, accessible semantics, narrow layout, forced colors, and nonvisual summaries.
- [x] **K2.6.77** Add Resonance Sky Musical Edge Lenses v1.91 for active playing: use the open upper-left, upper-right, and lower-left sky corners for rhythm, harmony-field, and recent-five summaries; prefer an existing learner-declared four-tap pulse and otherwise label the median onset gap as a local ruler rather than a beat, meter, or accuracy score; expose exact gap ratios and deviation; keep chord identity, octave-folded intervals, adjacent gaps, assumed-spectrum roughness and fusion, nearest-key rise/fall, modeled-repose change, and selected-Do pull change independent rather than collapsing them into resolution or cohesion; use modeled fusion alone for chord-name emphasis and current-membrane weight; leave felt character explicitly listener-only; preserve five recent attacks as a line only when every onset group is a singleton and otherwise retain the bouquet boundary; show signed steps, landmarks, contour, selected-route fit, repeated interval sizes, and two compatible catalog frames without claiming scale origin, harmony, or goodness; reduce the center to one newest-attack annotation, a five-attack contour, and labels only on active semitone-horizon positions while preserving the established tonal geometry; collapse verbose evidence into disclosures; add one concise atomic live summary, forced-color distinctions, 900- and 620-pixel reflow, 320-pixel no-overflow support, and deterministic rhythm/recent-path tests.
- [x] **K2.6.78** Add the Resonance Sky Semitone-First Interval Lens v1.92: promote the latest exact signed MIDI-key subtraction above the recent-five path; retain direction, compound register travel, onset gap, pitch-class fold, and endpoint roles separately; classify singleton-to-singleton motion apart from attack order inside or after a close-time bouquet; derive directional and unordered A4=440 12-TET reference-frequency multipliers without calling them measured acoustic pitch; disclose nearby authored ratio landmarks and cents offset; gate pair roughness and fusion on release-time or attack-snapshot overlap under the declared spectrum; expose selected-route entry/exit and shortest selected-Do pitch-class distance without inferring function or resolution; offer bounded spacing and possible listening words while explicitly refusing emotion, consonance, preference, or meaning prediction; lead the existing atomic live summary with the newest interval; reduce the center's sole annotation back to pitch role; add forced-color direction redundancy, compound/bouquet/overlap tests, responsive browser checks, and provenance documentation.
- [x] **K2.6.79** Add Resonance Sky Legibility and Declared Meter v1.93: collapse the circle-of-fifths center to one route crown, consistent attack circles, and sounding-state outlines; remove unexplained density rings, seeds, stars, and satellite dots; keep a persistent three-mark visual key; add learner-set BPM and pulses-per-bar, downbeat lock/unlock, optional metronome click, and a grouped-attack two-bar rhythm view that refuses inferred meter or accuracy claims; promote exact chord identity; name compatible scale frames for a complete monophonic five-attack span; retain semitone-first interval language, responsive reflow, forced-color redundancy, and explicit evidence boundaries.
- [x] **K2.6.80** Add Voice Match and Interval Singing v1.94: request microphone access only from a labeled learner action; estimate one supported monophonic fundamental locally without recording, persistence, or upload; name its movable-Do or optional conventional nearest key; expose estimated hertz, nearest A4=440 piano reference, signed cents, and coarse semitone distance separately; anchor targets to the latest piano attack or selected Do; offer every −12 through +12 semitone interval and a quiet learner-triggered anchor-to-target sine preview; stop every media track, timer, and audio context; withhold low-level, weakly periodic, and polyphonic evidence; add deterministic YIN fixtures, privacy/provenance boundaries, forced-color and narrow-screen contracts, and real-device microphone validation as an explicit remaining limit.
- [x] **K2.6.81** Add Visible Route Selection v1.95: keep the selected scale route visible across every Piano focus mode; expose its ordered semitone gaps and octave positions from Do; provide a native direct-choice menu that retains Do and locks the chosen route; rename the frame lock control so it clearly governs both Do and route; list direct selection, performed-evidence discovery, and compatible-candidate adoption as distinct selection paths; state that the fifths compass changes Do while retaining the route; preserve URL/session route state; and add responsive, forced-color, accessibility, rendered-source, and browser interaction checks.
- [x] **K2.6.82** Add Inversion-Aware Chord Names v1.96: append first, second, or third inversion directly to exact chord names in the upper-right Immersion harmony HUD; name the realized bass and catalog root in the adjacent explanation; keep root-position names uncluttered while explicitly stating that root and bass coincide; compute inversion from the template's root-relative tone order rather than sorted absolute pitch classes; and add transposed triad and seventh-chord fixtures plus source and browser checks.
- [x] **K2.6.83** Add Compact Chord Fingering v1.97: place one small realized-keyboard graphic beneath exact chord names in the upper-right Immersion harmony HUD; mark a common right-hand fingering with digits 1–5; adapt common triad and four-note patterns to inversion; withhold the guide for non-exact, over-five-key, or wider-than-octave fields; state the hand-size, black-key, register, and next-chord boundary; and verify accessible naming, forced colors, 320-pixel fit, and source/model fixtures.
- [x] **K2.6.84** Add Play-to-Set Movable Do v1.98: expose one persistent native action across every Piano focus; arm the next MIDI note-on or new on-screen attack as movable Do; retain and lock the selected route; update the URL and all shared contextual views; operate even when the visual trace is frozen; cancel explicitly; reset frame-bound exercises that would otherwise retain a stale center; preserve direct fifths selection; and verify the Scales-to-Intervals handoff plus 320-pixel fit in production-browser review.
- [x] **K2.6.85** Add Register-Aware Chord Hands v1.99: choose the compact chord guide's suggested hand from the realized voicing midpoint around a middle-C split; use left-hand finger order below the split and right-hand finger order at or above it; name the register rule in visible and nonvisual copy; preserve inversion-sensitive triad and four-note suggestions; keep crossing, accompaniment, anatomy, and neighboring-chord caveats explicit; and verify low, high, and split-crossing fixtures.
- [x] **K2.6.86** Add Standalone Voice Pitch Lab v2.00: remove microphone analysis from the persistent Piano HUD; expose Voice as its own top-level page and shareable `lab=voice` state; supply an independent chromatic A4=440 anchor selector; retain the complete signed one-octave interval practice and local reference playback; add an input-activity meter that distinguishes arriving samples from accepted periodic pitch; state that the feature estimates sung pitch rather than words; and preserve local-only lifecycle, responsive, forced-color, and non-evaluative boundaries.
- [x] **K2.6.87** Add Immersion Scale Lens v2.01: place a semitone-first scale view in the lower-right HUD; render twelve equal keyboard cells with route degree, recent five-attack, latest-attack, and sounding-state distinctions; name the current route and exact latest position from Do; expose the cyclic semitone-gap loop and retained route coverage; keep the selected/locked state explicit; reflow into the fourth quadrant at tablet widths and a normal stacked region on phones; and state that the display is a learner-selected coordinate rather than detected key.
- [x] **K2.6.88** Add Quick HUD Scale Reset v2.02: put one native pressed-state next-note Do reset and one native fresh-evidence frame reset directly in the Immersion Scale Lens; make Do capture retain and lock the route; anchor frame discovery after the current event so earlier phrase evidence cannot dominate the replayed scale; expose zero-to-four distinct-note progress and one-click restart; cancel frame learning when Do capture arms; remove pinned Do/scale URL state during frame relearning; preserve the current frame provisionally until fresh evidence stabilizes; and verify synchronized main-HUD state plus 320-pixel fit.
- [x] **K2.6.89** Add Register-Aware Scale Fingering v2.03: derive the nearest selected-route octave from the recent played register; suggest left hand for an octave centered below middle C and right hand at or above it; display one compact ascending 1–5 strip with the crossing point for seven-, six-, and five-position routes; expose a complete text alternative; keep the heuristic visibly bounded by key layout, direction, hand size, and surrounding passage; and verify narrow and forced-color presentation.
- [x] **K2.6.90** Add Shared Short HUD History v2.04: reduce the Immersion note wake from twenty-eight to twelve attacks; derive note marks, pitch-class visits, local center evidence, motif evidence, and chord groups from the same newest-twelve-attack slice; keep the four-membrane rendering cap separate from the shared evidence boundary; show the shared count in the HUD state bar; preserve the longer phrase for non-Immersion learning focuses; and verify deterministic aging, accessible disclosure, and production deployment.
- [x] **K2.6.91** Add Research HUD v2.05 as a separate Piano focus over the same movable Do, selected route, live MIDI field, and newest-twelve-attack history: make the fixed chromatic clock primary so adjacent positions always mean one semitone; overlay repeated `+1` through `+7 (mod 12)` generator paths without moving nodes; compare a `+3`/`+4` thirds lattice and complete directed all-pairs interval matrix; state what each projection preserves and folds away; define fifths distance only as repeated `+7` steps rather than affinity, consonance, function, resolution, emotion, or value; retain the 12-TET/MIDI-reference boundary; and verify modular geometry, state continuity, accessibility, responsive layout, and production deployment.
- [x] **K2.6.92** Add practitioner-derived Scale Gravity HUD v2.06 as a separate Piano focus over the shared movable Do, live MIDI field, and newest-twelve-attack history: make a thirteen-slot semitone runway from Do through its octave copy primary; pin one major degree while IV, V, and I change its exact interval and triad role; keep exact 12-TET structure, style-bound common-practice tendencies, and subjective listening prompts visibly separate; show the newest five unfolded physical key moves; re-home the unchanged diatonic collection through all seven modes without changing the shared Do or claiming a heard tonic; state the cultural and mathematical limits of the major frame; preserve native keyboard controls, non-color state redundancy, responsive reflow, and forced-color support; and record the private practitioner elicitation as paraphrased design input rather than empirical validation or retained project data.
- [x] **K2.6.93** Harden local Voice input v2.07: lower the overly conservative RMS gate from 0.008 to 0.0015 for quiet but periodic built-in-microphone input; retain periodicity as an independent pitch gate; prefer browser automatic gain without recording or uploading audio; resume the analysis context after permission; support prefixed Safari audio contexts; expose the browser-selected input label; distinguish no input, too-quiet input, usable voice, and detected pitch in text; recover honestly from mute, disconnect, denial, and startup failure; and regression-test quiet periodic detection, weak-signal refusal, accessibility copy, type safety, responsive layout, and production export.
- [x] **K2.6.94** Add selectable Voice input v2.08: place a labeled native microphone-source menu beside the Voice controls; keep the system default available before permission; enumerate browser-authorized audio inputs only after the local stream opens; restart analysis immediately against an explicitly selected device; preserve the selection while stopping and starting within the tab; refresh safely when devices change; fall back to the system default when the chosen source disconnects; retain active-device, no-recording, and no-upload disclosures; and verify accessibility, forced colors, narrow reflow, type safety, deterministic tests, and production deployment.
- [x] **K2.6.95** Add Voice Spectrum + Tuner v2.09: draw a live 50–3000 Hz log-frequency microphone magnitude spectrum without retaining samples; overlay up to twelve ideal integer harmonics of the selected target; mark a reliable detected fundamental independently from the strongest spectrum band; explain formant and upper-harmonic dominance; replace the target rail's custom-property marker with a direct bounded position; widen low/high vocal search coverage; relax the periodicity gate while retaining silence, weak-input, malformed-window, and noise-like refusals; and verify spectrum arithmetic, accessibility, forced colors, 320-pixel reflow, type safety, deterministic tests, production export, and deployment.
- [x] **K2.6.96** Add Intuitive Voice Ear Map v2.10: replace the abstract distance rail with a vertical lower/target/higher pitch field; mark the exact ±50-cent nearest-key boundaries and a narrow ±5-cent centering lane; retain a bounded 3.2-second target-relative pitch trail; use trail dash pattern and a labeled native meter to expose detector periodicity without calling it vocal quality; derive recent steadiness from the middle 80% of about two seconds of pitch evidence; turn signed target distance into an immediate ease-up, ease-down, replay, or hold cue; present a hear, sing-from-memory, check-direction, repeat ear-training loop; and verify model arithmetic, accessible summaries, non-color distinctions, forced colors, responsive reflow, and deployment.
- [x] **K2.6.97** Add Interval Glow HUD v2.11 as a dedicated Piano focus: unroll the full 88-key range into equal semitone cells; map every newest signed attack interval onto a labeled 1–12 color ring without discarding its exact compound distance; keep same-key repetition distinct from positive octave multiples; decompose a voiced field into low-to-high adjacent gaps and every unordered pair; place added-octave pairs inward with smaller marks; retain a bounded twenty-four-attack center timeline with pitch height, attack order, signed interval links, and timing-window chord halos; supply interval-specific contrast prompts rather than emotion or quality verdicts; reuse the shared silent MIDI connection, movable Do, selected route, grouping window, and on-screen keyboard; and verify arithmetic, persistence, accessible descriptions, forced colors, responsive layout, and production deployment.
- [x] **K2.6.98** Add Felt Interval Gestures v2.12: distinguish sequential intervals from close-time chord membership instead of treating MIDI packet order inside one group as isolated melody; turn between-moment motion into a one-shot directional arc whose bend, weight, and pace follow signed semitone span and onset gap; turn simultaneously interpreted all-pairs spacing into a woven bloom whose spread, edge, and core separately encode modeled openness, roughness, and fusion under the selected equal-level teaching spectrum; retain stable 1–12 color and exact compound-distance markings; offer embodied motion and texture words only as learner-testable prompts; add a direct broken-then-together ear experiment; and verify timing classification, exact-spacing texture classification, non-color distinctions, reduced motion, forced colors, responsive layout, and production deployment.
- [x] **K2.6.99** Add Sight Shapes v2.13 as a silent score-to-keyboard relationship focus: provide eighteen curated exercises across Understand (intervals, lines, chords, fixed points, and transformations), Embody (groups, pre-movement, expansion/contraction, and coordination), Integrate (indications, musical ideas, and two learner-supplied words), and Practice Mindset (diagnose one relationship, then retry); retain explicit notated pitch spelling and keep written generic interval from line/space count separate from signed semitone distance; compare learner input in exact-position and uniformly transposable-shape modes; accept the shared MIDI or silent browser-key event stream; interpret intended vertical groups against the selected 80, 160, or 320 ms chord window; progressively fade staff, semitone, contour, territory, landing, group, chord-gap, anchor, and reflection scaffolds; state that MIDI cannot supply audio, fingering, gaze, physical tension, intention, emotion, correctness, or musical quality; and verify deterministic model and source contracts, minimum 44-pixel controls, forced-color and reduced-motion behavior, 1280/390/320-pixel no-overflow layouts, passing tests, and the production build.
- [x] **K2.6.100** Repair and harden Sight Shapes notation in v2.14: choose a low-complexity contextual tonic spelling for each complete authored shape; retain a target's exact staff spelling in matched MIDI overlays; implement conventional within-measure accidental carry and explicit natural cancellation; derive solfège and nearby labels from the same spelling; name fixed specimens that intentionally leave the selected route; freeze Do and route per attempt until explicit adoption; make chord assignment and transferable-shape inference independent of MIDI packet order; share the Piano HUD's adjacent-gap plus maximum-span grouping rule; separate pitch success from rhythm advice; restore preview-then-veil memory practice; derive folded sonorities from their actual pitch material; render shared chord stems, slurs, breath marks, and independent two-hand movement lanes; disable staff-colliding registers; auto-follow future score and keyboard destinations on narrow screens; and exhaustively verify every authored spacing across twelve Do positions and three registers without double accidentals.
- [x] **K2.6.101** Ship the first EchoKey ear-first lesson in v2.15: add a prominent Piano focus that sequences explicit reference listening, silent audiation, learner-reported singing, transposition-tolerant keyboard finding, first-divergence diagnosis, bounded repair with assisted continuation, delayed duration-aware notation, an exact chromatic semitone strip, and calculated-plus-auditory transfer; snapshot and restore the tab-local exercise frame while rebasing any resumed Find boundary; reject pre-existing held/sustained tones, chord-like clusters, and extra attacks rather than truncate them; keep incoming MIDI silent; separate contour, exact directed semitone width, and supplied-anchor evidence; veil bounded, deletable, miss-only tab-scoped confusion summaries during blind recall; keep contextual spelling consistent and extreme-register notation visible; and verify deterministic scoring, audio cancellation safety, delayed disclosure, phase focus/announcements, momentary on-screen melodic attacks, keyboard navigation, responsive layout, and production routing.
- [x] **K2.6.102** Add Score Flow · Local MusicXML Coach v2.16: import MXL and score-partwise MusicXML entirely on-device; preserve authored spelling, voices, staves, rests, ties, durations, tuplets, meter and tempo changes, explicit fingerings, and marked arpeggiation without resolving external XML resources; turn simultaneous cross-staff attacks into target-aware practice landings; retain a thirty-minute/4,096-attack score take; align silent MIDI through short selected measure-and-hand loops; freeze each completed attempt; expose exact semitone and approximate white-key-width corrections, real keyboard territory, advisory fingering, chord gaps, first-divergence repair loops, and separate pitch, chord, roll, contour, interval, bass, pulse, release, and progress evidence; provide open, fade, and pitch-veiled ear-first layers plus bounded explicit reference audio; bundle only an original demo; validate the supplied unlicensed commercial score locally without redistributing it; and verify parser security, deterministic evaluation, responsive/non-color/accessibility contracts, full tests, production builds, and deployment.
- [x] **K2.6.103** Recompose Score Flow as an Immersive Reading Field v2.17: replace the repeated equal-card horizon and metric wall with one coordinated Form → Chunk → Landing hierarchy; render a bounded success/repair/waiting journey; generate deterministic two- through eight-landing reading groups from bar, rest, silence, staff, contour, and chord-anchor evidence while calling them suggested chunks rather than authored phrases; expose landmark, top-note semitone path, vertical gaps, rhythm cell, and retained notation-edge cues; rank nearby major, natural-minor, and pentatonic pitch collections while leading with the current measure's authored signature/mode, suppressing thin-evidence candidates, and refusing detected-key or goodness claims; keep the ear-first veil closed over note, interval, signature, range, chord, and collection evidence; teach the selected chord-arrival time as a visible gathering window; unify correct, missing, extra, and physical-correction glyphs on the focused landing; distinguish authored `score` fingerings from dashed `~` suggestions; rename the hand filter as upper/lower staff focus; move deep metrics and evidence limits into disclosures; compact the surrounding Piano shell so the playing surface stays above the fold; and verify chunk/collection models, local-key context, non-color states, accessible announcements, forced colors, responsive reflow, complete tests, production builds, and deployment.
- [x] **K2.6.104** Add Adaptive Chunk Practice v2.18: turn every suggested reading chunk into a stable, keyboard-accessible exact-attack practice target; prevent surrounding measure attacks from becoming misses; anchor leading, middle, and trailing extra attacks to the nearest written repair location; retain up to twelve frozen repetitions as separate pitch, chord-membership, semitone-spacing, arpeggiation, fixed-pulse, and key-up evidence; describe only repeated repair or consecutive alignment without inventing mastery or an aggregate score; recommend one active Landmark, Motion, Vertical, or Rhythm reading lens while keeping the others one click away; align the visible chord-gathering deadline with the evaluator's first-attack window; separate physically pressed keys from pedal-sustained tones at take completion; constrain local collection evidence to one authored key context; remove stale failed upload persistence; index large MusicXML imports in linear time; bound the measure navigator; and verify stable chunk identity, exact-range evaluation, repetition bounds, importer complexity, accessibility, type safety, full tests, production builds, and deployment.
- [x] **K2.6.105** Add Score Flow Live Response v2.19: make provisional score following active without an Arm step; give every raw MIDI or silent-key attack an immediate veil-safe receipt; hold an incomplete written chord on its current landing through the selected non-transitive gathering window; repeat completed study loops without mutating frozen reviews; expose disconnected, ready, received, paused, recording, and frozen states in one command bar; reconnect authorized MIDI devices without duplicate handlers or a lost first event; retain exact chunk selection and bounded repetition evidence; and verify raw-input response, capture boundaries, accessibility, type safety, browser performance, and deployment.
- [x] **K2.6.106** Add Ear–Eye–Hands Play Along v2.20: replace the cursor-only audition with a meter-aware audible and visible count-in; derive synthesized audio, a moving form/playhead cursor, current heard-note staff reveal, and MIDI timing evaluation from one bounded cue plan and performance clock; reject uninitialized or cross-origin browser timestamps; keep Easy exact semitone/millisecond feedback, Memory decay, and Hard pitch-veiled categorical feedback distinct; freeze natural and manually stopped synchronized takes with explicit misses; separate full-loop play-along from upper and bass previews; correct the reference gain/compressor order, use a bounded user loudness control, and retain safe equal-power mixing; throttle animation state to protect long-score browser sessions; and verify cue arithmetic, first-note timing, disclosure boundaries, live browser synchronization, accessibility, type safety, lint, production builds, and deployment.
- [x] **K2.6.107** Add the Veiled Listening Staff v2.21: keep a crisp grand-staff scaffold visible through idle, count-in, playback gaps, Stop, and review; display a browser-bounded seven-landing window with onset-proportional, collision-adjusted space, measure boundaries, clef orientation, pitch-explicit accidentals, collision-aware chord noteheads, ledger lines, and explicit octave displacement; omit future pitch positions from the rendered staff instead of blurring them; retain the clock-reached prefix in Easy, briefly reveal then re-cover it in Memory, and expose pulse, centered attack cardinality, and categorical direction in Hard until review; preserve the audible plan's start and end indexes so mid-loop voice previews, early stops, and truncated references cannot reveal unscheduled material; keep upper/bass disclosure identical to the synthesized voice; add non-color success/repair marks, reduced-motion concealment, forced-color notation, narrow-screen reflow, source contracts, and live browser disclosure checks.
- [x] **K2.6.108** Add the Ear-First Recording Bridge v2.22: separate `Listen · notes locked` from `Play + compare`; keep pitch, note count, staff height, target keys, and grading hidden throughout an ear-only pass and after Stop or completion; make `Reveal heard passage` an explicit post-listen action limited to the clock-reached prefix; accept browser-local audio recordings; align score landings to media times with multiple drift/rubato anchors and whole-map nudging; use the recording clock for score position and MIDI attack-timing evidence; retain MusicXML as the source of pitch and structure; and embed Spotify only as an official, independent listen-only player that never drives the cursor, reveal, or grading because Spotify prohibits synchronizing its recordings with visual media.
- [x] **K2.6.109** Add the One-Screen Playing Deck v2.23: fix stopped blind-listening passes so their clock-reached prefix remains available for learner-requested reveal; make reveal-state titles and source readiness honest; place score identity, source choice, practice disclosure, MIDI readiness, and review actions in a two-row desktop command deck; keep transport, listening staff, and hand correction together below it inside a 1280×720 playing viewport; move local-recording, Spotify, loop, cue, timing, volume, and togetherness configuration into bounded overlay drawers rather than allowing setup to displace the staff; preserve 44-pixel controls, focus visibility, screen-reader status, mobile stacking, and independent Spotify timing; and verify the supplied MXL, synthesized and local playback, explicit reveal, layout geometry, automated tests, lint, render, production, and GitHub Pages export.
- [x] **K2.6.110** Add Sound Finder · Untimed Ear Search v2.24 as a second compact Piano HUD: derive four-, six-, or eight-landing hidden practice units bounded to two measures from locally retained or newly imported MusicXML; play upper, bass, or full-texture references only after an explicit action; begin a fresh silent-MIDI boundary after playback and deliberately ignore elapsed performance time; retain an exact accepted prefix while wrong probes remain exploratory; prevent future-note skipping and repeated-target reuse; compare full-texture attacks with a learner-selectable chord-gathering window; keep coarse register, higher/lower pitch, interval direction, narrower/wider reach, octave-family, texture, and cautious nearby-collection cues independent; provide a Progress-only mode that withholds those hints; reveal exact pitch and semitone places only by learner request; preserve target secrecy in rendered and announced feedback; and verify delay invariance, wandering, chords, collection ambiguity, bounded memory, accessibility, type safety, lint, production, and static export.
- [x] **K2.6.111** Extend and harden Sound Finder in v2.25: offer four-, six-, eight-, sixteen-, and thirty-two-landing choices while retaining the two-measure ceiling and natural short reading groups; coalesce extended groups only within their source window; reconstruct upper-, lower-, and both-staff targets from the hand-filtered loop instead of resolving filtered or boundary-tie IDs against the unfiltered score; keep a thirty-two-step memory matrix inside the one-screen HUD; reduce exact-map label collisions; bound pathological full-texture audio work and throttle playback progress updates; separate the shared navigation/configuration strip from the immersive field without adding desktop height; clarify its control names and semantics; and verify the supplied Breathtaker MXL across every generated hand/chunk combination without redistributing it.
- [x] **K2.6.112** Add Scale Quality Explorer v2.26 as a silent raw-MIDI Piano focus: divide a physical keyboard at a learner-adjustable split so intermittent lower-register attacks establish or restate a tonic while upper-register attacks build a bounded scale field; keep same-pitch-class tonic pulses in one evidence epoch, withhold tonic-relative claims for a low cluster, and reset only from a fresh isolated bass pitch class; map every upper attack to exact unfolded semitone and cent distance, octave-folded position, equal-tempered ratio, interval landmark, prior motion, and routes home, adding scale roles and neighboring gaps only under an explicit or sufficiently supported route; rank fixed-tonic major, minor, modal, pentatonic, blues, whole-tone, and octatonic collections from distinct pitch classes without drawing an automatic route for sparse or tied evidence and without calling compatibility key detection; show assumed-spectrum partial interaction only during exact physical overlap; separate listener-reported resting or leaning character from geometry, conventional descriptions, and modeled acoustics; preserve bounded computation, non-color labels, responsive reflow, reduced motion, forced-color support, local-only input, and the no-goodness-score boundary.
- [x] **K2.6.113** Add Sound Finder · Two-Staff Path v2.27 as a separate staff-aware ear-search lens without weakening the original pitch-blind Sound Finder: retain one chronological untimed secure-prefix tracker; derive upper, lower, both, and unknown provenance from the exact selected MusicXML staff rather than MIDI register or an inferred hand; show independent upper/lower progress, joined-staff landings, and the opening, actively sounding, silent-gap, or next score lane while exact pitches remain locked; provide a beginner one-anchor-per-staff target and an all-written-keys challenge whose reference and matcher share the same hidden notes; keep multi-key gathering, wrong-probe wandering, delayed input, post-listen reveal, local-only score storage, and silent incoming MIDI; state that MIDI cannot identify the physical hand; preserve a one-screen 1280×720 field, mobile reflow, non-color semantics, progressbar and live-region access, reduced motion, forced colors, bounded histories, deterministic tests, production builds, and publication.
- [x] **K2.6.114** Add Sound Finder · Staff-Synced Timeline v2.28: build one canonical both-staff phrase list; keep phrase index, measure window, attack IDs, and score clock fixed while switching among Both, Upper, and Lower practice layers; project notes by authored score staff; retain silent canonical slots as clearly marked staff rests instead of renumbering or jumping; keep exact reference audio and matcher targets identical; preserve leading silence and shared attacks; expose honest empty-layer guidance; and verify Orbit phrase-two stability, staggered-staff timing, boundary ties, hidden-target guarantees, responsive layout, production builds, and publication.
- [x] **K2.6.115** Consolidate Piano navigation in v2.29: promote Sound Finder, Explore, Interval Glow, Sight Shapes, Scales, and Immersion into one ordered primary strip; mark Explore, Sight Shapes, and Scales as visible `To do` work without disabling their current material; group the remaining maintained HUDs under an accessible responsive `More learning views` disclosure; remove the duplicate two-staff entry; and migrate legacy links and stored sessions into Sound Finder's synchronized Upper, Lower, and Both practice layers.
- [x] **K2.6.116** Unify the site shell and Piano input interface in v2.30: reduce the persistent site navigation to Start, Piano, Voice, and one grouped More disclosure; remove the redundant Piano marketing hero, release badge, generic HUD heading, and lens-specific copy wall; give Piano one compact workspace identity and a quieter label-first view switcher; centralize MIDI permission, connection state, device selection, capture pause/resume, theory names, frame, grouping, and history controls; keep lesson-specific timing controls local; remove duplicate device actions from Sound Finder, Score Flow, and Sight Shapes while preserving their exercise-boundary resume behavior and live receipt states; distinguish capture pause from MIDI connectivity; expose unsupported, requesting, denied, ready-without-device, and connected states; and clear held-key visualization when the selected device is unplugged.
- [x] **K2.6.117** Reframe orientation and Voice in v2.31: replace the long Start guide with a viewport-aware one-screen landing that routes directly into Piano, Voice, and foundations; move the implemented-feature inventory, evidence definitions, privacy boundaries, current model registry, glossary, and validation limits into a dedicated Technical Notes page; give Voice the same compact workspace hierarchy as Piano with one reference console and local Pitch Match, Ear Map, and Harmonics navigation; consolidate microphone status and source controls; and dispose analysis and playback audio resources when a device disconnects or reference playback fails.
- [x] **K2.6.118** Normalize Technical Notes and lead with Immersion in v2.32: return Technical Notes to ordinary document scrolling; keep a compact four-link jump row in the page flow; reduce anchor offset; remove the page's Safety section and its stale responsive styling; place Immersion first in the six-view Piano strip; preserve the explicit Explore fallback, ID-based deep links, and saved-session restoration; and cover the order and scrolling contract with source assertions.
- [x] **K2.6.119** Add score-time frames and progressive staff provenance to Sound Finder in v2.33: replace note-count phrase sizing with half-bar, one-bar, and two-bar windows anchored to authored score time; synthesize the entire selected frame, including notes carried across its opening boundary and leading, interior, and trailing silence or rests; retain one untimed secure-prefix search across upper-, lower-, and both-staff practice layers; reveal authored upper, lower, or both-staff provenance only on found chips using color plus distinct glyphs and text; keep pending pitch and staff hidden; and verify frame boundaries, sustained overlap, silent spans, target secrecy, non-color semantics, and synchronized reference, timeline, and matching behavior.
- [x] **K2.6.120** Add learner-requested attack ear hints and transient future echoes to Sound Finder in v2.34: unlock each non-rest timeline chip as an explicit one-attack replay control only after the complete hidden frame has been heard; synthesize its hidden note or chord through the same bounded reference level, multi-key normalization, safety compressor, and cancellation lifecycle without creating a MIDI probe or changing search progress; reconstruct the latest finalized unsuccessful physical attack burst across target-aware probe splits, then compare it with only the later hidden landings while excluding the next required target and accepted probes; briefly mark every exact-MIDI future occurrence while keeping pending pitch and staff concealed; show chord echoes as distinct target-note coverage rather than a match or score; preserve repeated future occurrences, forced-color meaning, reduced-motion stability, keyboard access, and polite announcements; and verify deterministic model behavior, target secrecy, phase invariance, audio cleanup, type safety, production builds, and publication.

Exit gate:

- A learner can press a physical or on-screen key and explain its frequency, distance, syllable, and scale role relative to Do.
- A learner can add notes and distinguish physical interaction evidence from scale context and personal musical judgment.
- A learner can see several scale-and-center frames fit the same evidence and explain why a short note set cannot uniquely identify one scale.
- A learner can distinguish current crunch, pull toward Do, arrival evidence, and change from the previous field without treating any one dimension as goodness.
- A learner can explain why the equal-tempered fifths cycle closes even though twelve pure 3:2 moves do not equal exactly seven octaves.
- MIDI input stays local and silent. The learner can start reference playback or opt into microphone pitch tracking.

### Q10 — Validation and accessibility

The board dropped the **v1.0 release goal** and these four gates on **2027-01-01**. The links preserve the procedures for future use. No pass is implied.

| Gate | Status | Procedure retained for reference |
| --- | --- | --- |
| **Q10.3** | Dropped 2027-01-01 | [Manual keyboard, VoiceOver and NVDA checks](docs/accessibility-matrix.md#manual-verification-checklist) |
| **Q10.5** | Dropped 2027-01-01 | [Device and browser audio matrix](docs/study-protocol.md#device-matrix) |
| **Q10.8** | Dropped 2027-01-01 | [Participant comprehension tests](docs/study-protocol.md#comprehension-session) |
| **Q10.9** | Dropped 2027-01-01 | [Participant listening studies](docs/study-protocol.md#listening-study) |

Automated checks and accessibility requirements still apply to individual changes.

- [x] **Q10.1** Validate ratio, waveform, spectrum, periodicity, and timing math against analytic fixtures.
- [x] **Q10.2** Compare psychoacoustic outputs with published test conditions where reproduction is feasible.
- [x] **Q10.4** Add hearing-safety guidance, volume calibration guidance, and visible playback state.
- [x] **Q10.6** Profile audio latency, main-thread frame time, memory use, and long-file analysis.
- [x] **Q10.7** Add an onboarding path that teaches by manipulation rather than terminology.
- [x] **Q10.10** Publish limitations, model cards, analysis versions, dataset provenance, and research citations.
- [x] **Q10.11** Polish phone navigation, minimum interactive target sizes, responsive label separation, and reduced-motion-aware programmatic scrolling.
- [x] **Q10.12** Add an in-product conceptual self-check with prediction questions, explanatory feedback, and direct evidence-lab links.
- [x] **Q10.13** Add a first-focus skip route and explicit forced-color fallbacks for selected states, spectral voices, maps, uncertainty rings, and learning feedback.
- [x] **Q10.14** Rewrite core guidance around listening actions, replace ambiguous gap vocabulary, and normalize nominal playback across synthesized and recorded labs.

## Original execution order and dependencies

```text
F0 Foundation
  └─ R1 Ratio Lab
       └─ A2 Auditory reality
            ├─ S2.5 Transposable scales + inner hearing
            │    └─ K2.6 Piano + MIDI relationship bridge
            ├─ H3 Multi-tone harmony
            └─ T4 Rhythm and embodiment
                 └─ P5 Pattern and prediction
                      └─ I6 Recording import
                           └─ J7 Journey + Microscope
                                └─ L8 Landmark Atlas
                                     └─ G9 Personal goodness
                                          └─ Q10 Validation and accessibility
```

The original plan allowed H3 and T4 to proceed in parallel after A2.

## Initial vertical slice

The first implementation sequence should be:

1. **F0.1–F0.6:** project, units, math, safety, and signal fixtures.
2. **R1.1–R1.3:** two audible oscillators with a continuous ratio control.
3. **R1.4–R1.6:** synchronized waveform, repetition, and partial views.
4. **R1.7–R1.9:** timbre comparison, transposition, and explanation.
5. **R1.10:** preset examples and shareable state.

This slice is deliberately small but complete: manipulate → hear → see → predict → compare.

## Definition of done for every work package

A work package is complete only when:

- The requested behavior exists and is reachable in the product.
- Mathematical logic has focused tests.
- Audio changes use safe gain ramps and do not click or clip under normal operation.
- The UI works at narrow and wide widths.
- Interaction is keyboard-accessible and meaning does not depend on color alone.
- A concise textual explanation accompanies any essential visual.
- Measured data, predictions, and interpretation are not conflated.
- Uncertainty and failure states are visible where relevant.
- No unrelated conventional labels have leaked into the core model.
- Documentation and this roadmap are updated if scope or assumptions changed.

## Validation experiments

These experiments form a reusable scientific and educational spine across the roadmap:

1. Same ratio, different timbre.
2. Same ratio, different register.
3. Same spectrum, different amplitude envelope.
4. Same internal sonority, different preceding context.
5. Same pulse, low/medium/high syncopation.
6. Same duration ratios, different absolute tempo.
7. Exact repetition versus repetition with transformation.
8. First exposure versus repeated exposure.
9. Same phrase evaluated for dance, relaxation, tension, interest, and pleasure.
10. Same event under piece-local, pop-trained, blues-trained, classical-trained, and personalized prediction models.

The application should prefer these causal counterfactuals over unexplained correlations from finished recordings.

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Ratio simplicity is mistaken for beauty | Keep fusion, roughness, familiarity, stability, and liking separate; use counterexamples early |
| A psychoacoustic metric appears more authoritative than it is | Name the model, expose parameters, compare models, and show uncertainty |
| Polyphonic analysis produces confident errors | Preserve candidates, provide confidence, and support user correction |
| Genre maps become stereotypes | Use declared corpora, overlapping clouds, recording-level paths, and curator caveats |
| Copyright blocks representative landmarks | Bundle only licensed material; support user-loaded audio and portable analysis files |
| Personalization becomes a hidden ranking algorithm | Keep the model local, inspectable, goal-relative, and deletable |
| Real-time DSP harms responsiveness | Move analysis off the main thread and profile before adopting heavier methods |
| Audio surprises or harms users | Require explicit playback, use conservative gain and limiting, and provide visible stop controls |
| Visual richness overwhelms learning | Use progressive disclosure: Lab → Journey → Microscope → Atlas |
| Western categories re-enter through feature extraction | Keep continuous frequency/time evidence and make culture-specific models explicit overlays |

## Research anchors

The research ledger should begin with these studies and expand as implementation decisions require:

- [McDermott, Lehr, and Oxenham — harmonicity, roughness, experience, and consonance](https://pmc.ncbi.nlm.nih.gov/articles/PMC2885564/)
- [McDermott et al. — cultural variation in consonance preference](https://www.nature.com/articles/nature18635)
- [McPherson et al. — interval fusion across contrasting cultures](https://www.nature.com/articles/s41467-020-16448-6)
- [Jacoby et al. — cross-cultural rhythm priors](https://www.nature.com/articles/s41562-023-01800-9)
- [Witek et al. — syncopation, movement, and groove](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0094446)
- [Gold et al. — predictability, uncertainty, and musical pleasure](https://pmc.ncbi.nlm.nih.gov/articles/PMC6867811/)
- [Salimpoor et al. — anticipation, peak emotion, and musical reward](https://www.nature.com/articles/nn.2726)
- [Eerola, Friberg, and Bresin — musical cues and perceived emotion](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2013.00487/full)
- [Martínez-Molina et al. — individual differences in musical reward](https://pmc.ncbi.nlm.nih.gov/articles/PMC5135354/)
- [Cognitive and sensory expectations independently shape expectancy and pleasure](https://pmc.ncbi.nlm.nih.gov/articles/PMC10725761/)

## Open decisions

These decisions should be resolved only when their dependent phase begins:

- Which auditory filterbank and roughness models best balance fidelity, transparency, and real-time performance?
- Which harmonicity and periodicity measures should be shown side by side?
- How should prime-coordinate distance be weighted without implying a universal perceptual law?
- Which pulse and syncopation models generalize beyond common Western meters?
- What is the smallest transparent prediction model that produces useful explanations?
- Which public-domain or openly licensed recordings can anchor the first atlas?
- How should a user match a locally loaded commercial recording to an existing metadata-only landmark?
- What minimum listener study is necessary before showing a population response terrain?

## Current project state

### Piano practice and pitch training

- [x] **Absolute Pitch** pairs hidden tones with pitch names and a shared twelve-color palette. Cold checks let the learner try recall across sounds.
- [x] **Anchor Drill** schedules hidden tones around one remembered pitch. MIDI keys, the pitch ring and below/same/above answers feed a device-local practice schedule.
- [x] **Immersion v2** keeps Resonance Sky and four live cues in one window. The optional Reference panel holds the detailed readings.
- [x] **Color & Texture** plays melodic and harmonic patterns with pitch colors, octave shading and texture cues.
- [x] **Live hum tracking** follows the selected microphone directly and shows pitch on the site-wide staff. Audio stays in the tab.
- [x] **Sound Finder kiosk** opens in Sound Finder and shares a MIDI connection with Immersion, Absolute Pitch and Interval Glow. It supports a saved Sound Finder only setting, manual Refresh, offline startup after caching and a visual demo without MIDI. The [tablet kiosk](https://nathaniel-mahieu.github.io/music-with-no-names/sound-finder/kiosk/) and [phone view](https://nathaniel-mahieu.github.io/music-with-no-names/sound-finder/) have separate addresses.

The remaining kiosk check is hands-on. Follow the [tablet setup and recovery steps](docs/sound-finder-tablet.md#startup-and-recovery) on the Galaxy Tab A11+ with the piano and hub to verify boot, charging, MIDI reconnection and offline startup.

### Earlier work

- [x] Working thesis established.
- [x] Initial physical, perceptual, temporal, cultural, and listener-centered framework established.
- [x] Initial roadmap created.
- [x] Application scaffold created.
- [x] First audible vertical slice implemented.
- [x] Harmony and rhythm labs implemented.
- [x] Initial listener-conditioned landmark atlas implemented.
- [x] Personal Lens ratings, uncertainty, local export, and deletion implemented.
- [x] Generated Journey, inspectable local prediction, and Acoustic Microscope implemented.
- [x] First vertical slice completed with shareable ratio/register/timbre state.
- [x] Private local recording import, worker analysis, correction controls, and portable profiles implemented.
- [x] Ear Lab sensory models and independent human reports implemented.
- [x] Guided learning path, hearing safety, glossary, ADRs, and research ledger implemented.
- [x] Movable-Do scale orbit, physical step fingerprint, degree evidence, and inner-hearing practice implemented.
- [x] Silent Piano companion with local MIDI input, movable-Do key mapping, scale/center inference, selected-field interval texture, perceptual-evidence trace, held-note fifths mapping, chord gestures, and nearby voice-led chord moves implemented.
- [x] Persistent live phrase ribbon, note duration and pedal tails, guided focus lenses, Interval Echo, causal chord comparison, and correctable chord boundaries implemented.
- [x] Sixty-second phrase memory, explicit voice-leading strands, motion classes, and learner-performed ghost chord targets implemented.
- [x] Cyclic scale fingerprints, performed-evidence tonal gravity, phrase-stable center framing, and learner-performed resolution forks implemented.
- [x] Duration/articulation evidence and phrase-local motif transformation coaching implemented in the live Motion lens.
- [x] Silent playable landmark paths connect pop, blues, classical-cadence, and pedal-point archetypes to live MIDI, close voicing, fifths motion, and modeled texture inside the same Piano HUD.
- [x] The live Experience focus maps explicit phrase reports separately from measured MIDI evidence and modeled teaching proxies, with local uncertainty, relationship-signature comparison, Personal Lens integration, export, and deletion.
- [x] Local Score Flow imports learner-supplied MXL/MusicXML, maps written attack moments into silent MIDI practice loops, and links first-divergence evidence to exact semitone, physical key-travel, advisory fingering, chord, interval, rhythm, duration, and ear-first repair views without uploading or redistributing the score.
- [x] Score Flow's immersive reading field now binds each focused landing to one suggested multi-landing chunk, a proportional rhythm path, a local-but-uncertain pitch-collection compass, a compact physical keyboard route, and one non-blended success/repair journey.
- [x] Score Flow's adaptive chunk cycle now lets the learner select one exact landing span, rehearse it without out-of-chunk misses, compare bounded per-dimension evidence across repetitions, and switch among Landmark, Motion, Vertical, and Rhythm reading lenses without treating one clean take as mastery.
- [x] Score Flow now responds in an always-on provisional live-follow state, gives every raw attack a veil-safe focal receipt before chord adjudication, repeats completed loops automatically, exposes connection/pause/review state in one command bar, reconnects previously authorized MIDI safely, and preserves an explicit frozen-review boundary for retained evidence.
- [x] Score Flow now establishes a shared audible start: its count-in, synthesized score, current-note staff reveal, form cursor, and silent MIDI timing comparison use one clock, while Easy, Memory, and Hard modes regulate how much pitch and timing information is disclosed.
- [x] Score Flow now keeps a persistent listening staff between ear and hands: future pitch positions remain covered, the audio-clock-reached prefix survives rests, Easy/Memory/Hard disclose progressively different amounts, and review reveals only scheduled onsets reached by that clock.
- [x] Score Flow now supports a fully hidden listen-first pass with learner-requested post-listen reveal, plus locally uploaded recordings whose score/media anchors drive the playhead and MIDI attack-timing comparison. Spotify remains an independent official reference embed and never enters the score clock, disclosure, or grading path.
- [x] Prime-coordinate harmony lattice, temperament morph, and sequence motion implemented.
- [x] Competing pulse hypotheses, nested phase, syncopation, and tapping input implemented.
- [x] Event self-similarity and incremental uncertainty/surprise trace implemented.
- [x] Versioned Atlas schema, selectable axes/layers, provenance, and uncertainty encodings implemented.
- [x] Transparent learned preference terrain and repeated-listening response history implemented.
- [x] Start now provides a viewport-aware one-screen orientation, Technical Notes owns the implementation and evidence reference, and Voice uses a compact Piano-aligned workspace with one microphone input surface and defensive audio-resource cleanup.
