"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type ReactNode,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import styles from "./PianoEarSearchHud.module.css";
import focus from "./sound-finder/SoundFinder.module.css";
import { SoundFinderKeys, SoundFinderOptions } from "./sound-finder/SoundFinderControls";
import { SoundFinderStaff } from "./SoundFinderStaff";
import { KioskStaffLayer, type FoundStaffSlot } from "./sound-finder/kiosk/KioskStaffLayer";
import { KIOSK_BAR_SLOT, KIOSK_MENU_CLOSE, KIOSK_MENU_SLOT, KioskSlot } from "./sound-finder/kiosk/KioskToolbar";
import { usePitchVisuals } from "./PitchVisuals";
import { orbitStudyDemoProbes } from "@/lib/piano-ear-search-demo";
import {
  ORBIT_STUDY_MUSICXML,
  importMusicXmlFile,
  normalizeImportedMusicXmlScore,
  parseMusicXml,
  type ImportedMusicXmlScore,
} from "@/lib/musicxml-import";
import {
  analyzeLocalPitchCollections,
  fingerDistance,
  type PracticeHand,
  type SheetMusicScore,
} from "@/lib/sheet-music-coach-model";
import {
  EAR_SEARCH_MAX_LANDINGS,
  advanceEarSearchTracker,
  buildEarSearchChunks,
  buildEarSearchReferencePlan,
  createEarSearchTracker,
  earSearchFutureEchoes,
  earSearchFutureProbeNotes,
  earSearchPlaybackLandingAt,
  earSearchPendingDueAt,
  earSearchCollectionFromAnalysis,
  earSearchLandingsForChunk,
  formatEarSearchFrameStart,
  selectEarSearchChunkLoop,
  summarizeEarSearchHandProgress,
  type EarSearchProbeFeedback,
  type EarSearchFutureEcho,
  type EarSearchLanding,
  type EarSearchStaff,
  type EarSearchTimeSpan,
  type EarSearchTracker,
  type EarSearchVoice,
} from "@/lib/piano-ear-search-model";
import { recordSongFinds, songFindsKey, type SongFinds } from "@/lib/sound-finder-song";
import { chordHint, directionHint, intervalHint, octaveHint, PLAY_TO_START, scaleHint, visibleHintCard, type Hint } from "@/lib/sound-finder-hints";
import { configureSafetyCompressor, loudnessControlGain } from "@/lib/audio-level";
import { frequencyFromMidi } from "@/lib/piano-model";
import { DEFAULT_SOUND_FINDER_SOUND, parseSoundFinderSound, scheduleLegacyTriangleNote, scheduleSoundFinderNote, SOUND_FINDER_SOUND_STORAGE_KEY, SOUND_FINDER_SOUNDS, type SoundFinderSoundId } from "@/lib/sound-finder-voice";
import { parseStoredScoreFlowSource, SCORE_FLOW_HISTORY_STORAGE_KEY, SCORE_FLOW_STORAGE_KEY } from "@/lib/score-flow-storage";
import { rearmEarSearchTracker } from "@/lib/piano-ear-search-session";
import { freshEarSearchAttacks, receivedEarSearchAttacks } from "@/lib/piano-ear-search-input";
import { DEFAULT_EAR_SEARCH_CHORD_WINDOW, EAR_SEARCH_CHORD_WINDOWS, EAR_SEARCH_GATHER_STORAGE_KEY, parseEarSearchChordWindow, type EarSearchChordWindow } from "@/lib/piano-ear-search-preferences";

export type EarSearchHudEvent = import("@/lib/piano-ear-search-input").EarSearchCapturedAttack;

type PianoEarSearchHudProps = {
  events: EarSearchHudEvent[];
  activeNotes: number[];
  /** Caller compatibility: untimed gathering has its own more forgiving setting. */
  chordWindowMs?: number;
  kiosk?: boolean;
  inactive?: boolean;
  standalone?: {
    input: ReactNode;
    onKey: (note: number) => void;
    connected: boolean;
  };
  showConventions: boolean;
  frozen: boolean;
  onResumeCapture: () => void;
  mode?: "classic" | "two-hand";
};

type SearchPhase = "ready" | "playing" | "searching" | "complete";
type HintMode = "blind" | "compass";
type PrimaryCue = "texture" | "interval" | "place" | "direction" | null;

const NOTE_NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"] as const;
const MAX_EAR_SEARCH_REFERENCE_VOICES = 256;
const PLAYBACK_PROGRESS_FRAME_MS = 50;
const ATTACK_HINT_DURATION_SECONDS = .72;
const FUTURE_ECHO_MS = 850;
const DEMO_NOTICE = "Silent demo · simulated keys only";
const DEMO_FEEDBACK_MS = 1650;
const DEMO_FILE_NAME = "orbit-study.musicxml";
const FOUND_NOTES_STORAGE_KEY = "music-with-no-names:sound-finder-found-notes:v1";
/** Notices the kiosk and phone views still show on screen: something did not work. */
const NOTICE_PROBLEM = /unavailable|could not|cannot|browser-safe/;

function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

function newestEventId(events: EarSearchHudEvent[]) {
  return events.reduce((latest, event) => Math.max(latest, event.id), -1);
}

function midiLabel(note: number) {
  return `${NOTE_NAMES[((note % 12) + 12) % 12]}${Math.floor(note / 12) - 1}`;
}

function signed(value: number) {
  return value > 0 ? `+${value}` : String(value);
}

function timelineStoneLabel(timelineIndex: number, targetIndex: number | null, matched: number, canProbe: boolean, isStaffRest = false) {
  if (isStaffRest) return `Landing ${timelineIndex + 1} · rest in selected staff layer`;
  if (targetIndex === null) return `Landing ${timelineIndex + 1} · hidden; choose a shorter frame to search`;
  return targetIndex < matched ? `Landing ${timelineIndex + 1} caught`
    : targetIndex === matched && canProbe ? `Landing ${timelineIndex + 1} is current`
      : `Landing ${timelineIndex + 1} hidden`;
}

/** Kiosk settings: one button that opens a panel, closed until asked for. */
function FinderSettings({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const panelId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  // Fit the open panel between its top edge and the bottom of the screen;
  // on short screens it scrolls inside instead of hiding its last row.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;
    const fit = () => { panel.style.maxHeight = `${Math.max(160, window.innerHeight - panel.getBoundingClientRect().top - 8)}px`; };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    // Close on click, not pointerdown: collapsing first would move the row
    // the person is tapping (for example a tool in the kiosk menu).
    const closeOutside = (event: MouseEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("click", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("click", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);
  return <div ref={rootRef} className={styles.finderSettings}>
    <button ref={buttonRef} type="button" aria-label="Sound Finder settings" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M3 7h4m5 0h9M3 17h9m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>
      </svg>Settings<span aria-hidden="true">{open ? "▲" : "▼"}</span>
    </button>
    <div ref={panelRef} id={panelId} role="group" aria-label="Sound Finder settings" className={styles.finderSettingsPanel} hidden={!open}>{children}</div>
  </div>;
}

type StaffCue = EarSearchStaff | "silence" | null | undefined;

function staffLabel(staff: StaffCue) {
  return staff === "upper" ? "Upper staff"
    : staff === "lower" ? "Lower staff"
      : staff === "both" ? "Both staffs together"
        : staff === "silence" ? "Silence · next sound approaching"
        : staff === "unknown" ? "Staff not assigned in score"
          : "Phrase complete";
}

function staffGlyph(staff: StaffCue) {
  return staff === "upper" ? "↑" : staff === "lower" ? "↓" : staff === "both" ? "↕" : staff === "silence" ? "·" : staff === "unknown" ? "?" : "✓";
}

function timeSpanLabel(span: EarSearchTimeSpan) {
  return span === "half-bar" ? "½ bar" : span === "one-bar" ? "1 bar" : "2 bars";
}

function referenceGain(percent: number) {
  return percent <= 0 ? 0.0001 : loudnessControlGain(percent);
}

function closeAudio(context: AudioContext | null, master: GainNode | null) {
  if (!context || context.state === "closed") return;
  try {
    const now = context.currentTime;
    if (master) {
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
    }
    window.setTimeout(() => { if (context.state !== "closed") void context.close(); }, 40);
  } catch { void context.close(); }
}

function placeCopy(feedback: EarSearchProbeFeedback | null) {
  if (!feedback) return { title: "Ready for a fresh probe", body: "Touch a key. Listening to the reference is optional." };
  if (feedback.status === "caught") return { title: "Place caught", body: "That landing is now held in memory." };
  if (feedback.pitchFamily === "same-family") return {
    title: "Right pitch family",
    body: feedback.pitchDirection === "higher" ? "Shift the same color upward into its heard register."
      : feedback.pitchDirection === "lower" ? "Shift the same color downward into its heard register."
        : "Keep the register and reshape this voicing.",
  };
  const register = feedback.register === "far-below" ? "Far below the heard register"
    : feedback.register === "below" ? "Below the heard register"
      : feedback.register === "far-above" ? "Far above the heard register"
        : feedback.register === "above" ? "Above the heard register"
          : "Inside the heard register band";
  return { title: register, body: feedback.proximity === "near" ? "Very near in pitch." : feedback.proximity === "nearby" ? "Nearby; keep narrowing the search." : "Use a broader hand move." };
}

function directionCopy(feedback: EarSearchProbeFeedback | null) {
  if (!feedback) return { title: "Direction waits", body: "The first probe will light a coarse direction." };
  if (feedback.pitchDirection === "caught") return { title: "Caught", body: "Stay with the sound before moving on." };
  if (feedback.pitchDirection === "same-height") return { title: "Keep this height", body: "The register is close; change the pitch or texture." };
  return feedback.pitchDirection === "higher"
    ? { title: "Move higher", body: "Search to the right on a conventional piano." }
    : { title: "Move lower", body: "Search to the left on a conventional piano." };
}

function intervalCopy(feedback: EarSearchProbeFeedback | null) {
  if (feedback?.status === "caught" && feedback.intervalDirection === "unavailable") return { title: "Anchor caught", body: "This is the starting point for comparing intervals." };
  if (!feedback || feedback.intervalDirection === "unavailable") return { title: "Find the anchor first", body: "Interval feedback begins after one landing is caught." };
  if (feedback.intervalDirection === "opposite") return { title: "Reverse the motion", body: "The new probe moved against the heard contour." };
  if (feedback.intervalDirection === "repeat-mismatch") return { title: "Repeat versus move differs", body: "Listen for whether the sound stayed or traveled." };
  if (feedback.intervalWidth === "narrower") return { title: "Right direction · wider", body: "Keep the direction and increase the reach." };
  if (feedback.intervalWidth === "wider") return { title: "Right direction · narrower", body: "Keep the direction and reduce the reach." };
  if (feedback.intervalWidth === "same-class-other-octave") return { title: "Same interval color · octave span differs", body: "Keep the relationship family and change its register reach." };
  return { title: "Relationship caught", body: "Direction and interval width agree." };
}

function collectionCopy(feedback: EarSearchProbeFeedback | null) {
  if (!feedback || feedback.collection === "unclear") return { title: "Collection unclear", body: "This short window does not support a reliable in/out cue." };
  if (feedback.collection === "caught") return { title: "Target caught", body: "Exact placement takes precedence over collection shorthand." };
  return feedback.collection === "inside"
    ? { title: "Inside the nearby collection", body: "This is context, not proof that the key is correct." }
    : { title: "Outside the nearby collection", body: "A chromatic target can still be correct; follow pitch direction first." };
}

function textureCopy(feedback: EarSearchProbeFeedback | null) {
  if (!feedback) return { title: "Chord shape waits", body: "Play the gathered keys together; listening is optional." };
  if (feedback.texture === "caught") return { title: "Chord shape caught", body: "Key count, members, and voicing all agree." };
  if (feedback.texture === "fewer-keys") return { title: "Add a chord member", body: "This probe has fewer gathered keys than the hidden landing." };
  if (feedback.texture === "more-keys") return { title: "Use fewer chord members", body: "This probe has more gathered keys than the hidden landing." };
  if (feedback.texture === "same-family") return { title: "Right chord family", body: "Keep its pitch colors and reshape the octave placement." };
  if (feedback.texture === "more-compact") return { title: "Open the chord wider", body: "The outer-key span is tighter than the hidden landing." };
  if (feedback.texture === "more-open") return { title: "Draw the chord inward", body: "The outer-key span is wider than the hidden landing." };
  return { title: "Change the chord members", body: "The gathered texture has the right key count but a different pitch-class shape." };
}

/** "Direction: step down" — one line the phone can show on its own. */
function labelledHint(label: string, hint: Hint): Hint {
  return { title: `${label}: ${hint.title.charAt(0).toLowerCase()}${hint.title.slice(1)}`, body: hint.body };
}

function placeGlyph(feedback: EarSearchProbeFeedback | null) {
  if (!feedback) return "○";
  if (feedback.status === "caught") return "✓";
  if (feedback.pitchFamily === "same-family") return "⊙";
  return feedback.proximity === "near" ? "◉" : feedback.proximity === "nearby" ? "◎" : "○";
}

function directionGlyph(feedback: EarSearchProbeFeedback | null) {
  if (!feedback) return "↕";
  return feedback.pitchDirection === "higher" ? "↑" : feedback.pitchDirection === "lower" ? "↓" : feedback.pitchDirection === "caught" ? "✓" : "↕";
}

function intervalGlyph(feedback: EarSearchProbeFeedback | null) {
  if (feedback?.status === "caught") return "✓";
  if (!feedback || feedback.intervalDirection === "unavailable") return "⌁";
  if (feedback.intervalDirection === "opposite" || feedback.intervalDirection === "repeat-mismatch") return "↶";
  return feedback.intervalWidth === "narrower" ? "⟷" : feedback.intervalWidth === "wider" ? "↔" : feedback.intervalWidth === "matched" ? "✓" : "⇆";
}

function collectionGlyph(feedback: EarSearchProbeFeedback | null) {
  if (!feedback || feedback.collection === "unclear") return "?";
  return feedback.collection === "outside" ? "OUT" : feedback.collection === "inside" ? "IN" : "✓";
}

function textureGlyph(feedback: EarSearchProbeFeedback | null) {
  if (!feedback) return "⌁";
  return feedback.texture === "fewer-keys" ? "+" : feedback.texture === "more-keys" ? "−" : feedback.texture === "caught" ? "✓" : "⌁";
}

type HintIconKind = "octave" | "direction" | "interval" | "chord" | "scale";

/**
 * Kiosk hint icons, one shape per card so each reads at a glance: octave is
 * ↕ with 8va, direction an arrow that turns with the hint, interval a bracket
 * spanning two notes, chord three stacked notes, scale a run of steps.
 */
function HintIcon({ kind, pointing = "neutral" }: { kind: HintIconKind; pointing?: "up" | "down" | "neutral" }) {
  return <svg className={styles.hintIcon} data-icon={kind} viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    {kind === "octave" ? <>
      <path d="M14 7v34M7 14l7-7 7 7M7 34l7 7 7-7" />
      <text x="26" y="29" fill="currentColor" stroke="none" fontSize="13" fontWeight="800" fontStyle="italic" fontFamily="inherit">8va</text>
    </> : kind === "direction" ? <g data-pointing={pointing} transform={pointing === "down" ? "rotate(180 24 24)" : pointing === "neutral" ? "rotate(45 24 24)" : undefined}>
      <path d="M24 41V8M12 20L24 8l12 12" strokeWidth="3.6" />
    </g> : kind === "interval" ? <>
      <path d="M11 16V9h26v7" />
      <ellipse cx="13" cy="36" rx="5.5" ry="4" transform="rotate(-20 13 36)" fill="currentColor" stroke="none" />
      <ellipse cx="35" cy="24" rx="5.5" ry="4" transform="rotate(-20 35 24)" fill="currentColor" stroke="none" />
    </> : kind === "chord" ? <>
      <path d="M31 8v30" />
      <ellipse cx="25" cy="38" rx="6" ry="4.3" transform="rotate(-20 25 38)" fill="currentColor" stroke="none" />
      <ellipse cx="25" cy="28.5" rx="6" ry="4.3" transform="rotate(-20 25 28.5)" fill="currentColor" stroke="none" />
      <ellipse cx="25" cy="19" rx="6" ry="4.3" transform="rotate(-20 25 19)" fill="currentColor" stroke="none" />
    </> : <path d="M6 40h9v-8h9v-8h9v-8h9V8" />}
  </svg>;
}

function feedbackAnnouncement(
  feedback: EarSearchProbeFeedback | null,
  matched: number,
  total: number,
  complete: boolean,
  phase: SearchPhase,
  hintMode: HintMode,
  probeOrdinal: number,
  primaryCue: PrimaryCue,
) {
  if (phase === "playing") return "Hidden reference is playing. Press Stop to start probing immediately.";
  if (phase === "ready") return "Choose a searchable frame, or listen to its holds and rests. Reference playback is optional.";
  if (complete) return `Phrase found. ${total} of ${total} hidden landings caught.`;
  if (!feedback) return `Ready for landing ${matched + 1} of ${total}. Timing is not graded.`;
  if (feedback.status === "caught") return `Landing caught. ${matched} of ${total} secure. Timing was not graded.`;
  if (hintMode === "blind") return `Probe ${probeOrdinal} received. ${matched} of ${total} landings secure. Directional hints are held back. Timing is not graded.`;
  if (feedback.texture === "fewer-keys") return `Probe ${probeOrdinal} received. Add a chord member before using pitch-direction or interval hints. ${matched} of ${total} secure. Timing is not graded.`;
  if (feedback.texture === "more-keys") return `Probe ${probeOrdinal} received. Use fewer chord members before using pitch-direction or interval hints. ${matched} of ${total} secure. Timing is not graded.`;
  const direction = feedback.pitchDirection === "higher" ? "Move higher."
    : feedback.pitchDirection === "lower" ? "Move lower."
      : "Keep this height and change the pitch or texture.";
  const relation = feedback.intervalDirection === "opposite" ? "Interval direction is opposite."
    : feedback.intervalWidth === "narrower" ? "Interval is too narrow."
      : feedback.intervalWidth === "wider" ? "Interval is too wide."
      : feedback.intervalWidth === "same-class-other-octave" ? "Interval family agrees but octave span differs."
          : feedback.intervalWidth === "matched" ? "Interval relationship agrees." : "";
  const nextMove = primaryCue === "interval" ? `${relation} ${direction}`
    : primaryCue === "place" ? `Right pitch family. ${direction}`
      : `${direction} ${relation}`;
  return `Probe ${probeOrdinal} received. Next move: ${nextMove} ${matched} of ${total} secure. Timing is not graded.`.replace(/\s+/g, " ").trim();
}

function RevealedMap({ notes, timelineLength, showConventions, showStaff = false, explain = true }: { notes: Array<{ notes: number[]; staff?: EarSearchStaff; timelineIndex?: number }>; timelineLength: number; showConventions: boolean; showStaff?: boolean; explain?: boolean }) {
  const all = notes.flatMap((landing) => landing.notes);
  const minimum = Math.min(...all);
  const maximum = Math.max(...all);
  const span = Math.max(1, maximum - minimum);
  const slotCount = Math.max(1, timelineLength);
  const revealMinWidth = Math.max(680, slotCount * 38);
  return <div className={styles.revealMap}>
    <div className={styles.revealPlotViewport} role="region" tabIndex={0} aria-label="Scrollable revealed phrase pitch map">
      <div className={styles.revealPlot} style={{ "--reveal-min-width": `${revealMinWidth}px` } as CSSProperties} role="img" aria-label={`Revealed pitch-height map with ${notes.length} sounding landings across ${slotCount} timeline slots, from MIDI key ${minimum} through ${maximum}. Scroll horizontally to inspect an extended phrase.`}>
        {Array.from({ length: 13 }, (_, index) => <i key={index} style={{ bottom: `${index / 12 * 100}%` }} />)}
        {notes.map((landing, landingIndex) => {
          const slot = Math.min(slotCount, Math.max(1, landing.timelineIndex ?? landingIndex + 1));
          return landing.notes.map((note) => <b key={`${landingIndex}-${note}`} style={{ left: `${(slot - .5) / slotCount * 100}%`, bottom: `${(note - minimum) / span * 84 + 8}%` } as CSSProperties}>{notes.length <= 12 || note === landing.notes.at(-1) ? <span>{showConventions ? midiLabel(note) : note}</span> : null}</b>);
        })}
      </div>
    </div>
    <div className={styles.revealSteps}>
      {notes.map((landing, index) => {
        const prior = notes[index - 1];
        const move = prior ? landing.notes.at(-1)! - prior.notes.at(-1)! : null;
        const internal = landing.notes.slice(1).map((note, noteIndex) => note - landing.notes[noteIndex]);
        const travel = prior ? fingerDistance(prior.notes.at(-1)!, landing.notes.at(-1)!) : null;
        return <article key={index} data-staff={landing.staff ?? "unknown"}>
          <span>landing {landing.timelineIndex ?? index + 1}{showStaff ? ` · ${staffLabel(landing.staff)}` : ""}</span>
          <strong>{showConventions ? landing.notes.map(midiLabel).join(" + ") : landing.notes.map((note) => `key ${note}`).join(" + ")}</strong>
          <small>{move == null ? "anchor" : `${signed(move)} semitones · ${travel?.reach.replaceAll("-", " ")}`}{internal.length ? ` · inside ${internal.join(" / ")} st` : ""}</small>
        </article>;
      })}
    </div>
    {explain ? <p>This exact map appears only because you chose Reveal. Height is a chromatic semitone ladder, not engraved staff notation.</p> : null}
  </div>;
}

// Keep practice mounted while the example has its own score, clock and tracker.
export function PianoEarSearchHud(props: PianoEarSearchHudProps) {
  const [demoOpen, setDemoOpen] = useState(false);
  if (props.inactive && demoOpen) setDemoOpen(false);
  return <>
    <EarSearchSession {...props} view={props.inactive ? "away" : demoOpen ? "suspended" : "practice"} frozen={props.frozen || demoOpen || Boolean(props.inactive)} onToggleDemo={() => setDemoOpen(true)} />
    {demoOpen && !props.inactive && <EarSearchSession {...props} view="demo" frozen={false} activeNotes={[]} events={[]} onToggleDemo={() => setDemoOpen(false)} />}
  </>;
}

type EarSearchSessionProps = PianoEarSearchHudProps & {
  view: "practice" | "suspended" | "demo" | "away";
  onToggleDemo: () => void;
};

function EarSearchSession({ events: liveEvents, activeNotes, showConventions, frozen, onResumeCapture, mode = "classic", view, onToggleDemo, standalone, kiosk = false }: EarSearchSessionProps) {
  const twoHand = mode === "two-hand";
  const isDemo = view === "demo";
  const isStandalone = Boolean(standalone);
  const { flashNotes, clearFlashes, settings: pitchSettings } = usePitchVisuals();
  const [demoEvents, setDemoEvents] = useState<EarSearchHudEvent[]>([]);
  const events = isDemo ? demoEvents : liveEvents;
  const demoButtonRef = useRef<HTMLButtonElement | null>(null);
  const [imported, setImported] = useState<ImportedMusicXmlScore | null>(() => isDemo || isStandalone || kiosk ? parseMusicXml(ORBIT_STUDY_MUSICXML, DEMO_FILE_NAME) : null);
  const [score, setScore] = useState<SheetMusicScore | null>(() => imported ? normalizeImportedMusicXmlScore(imported) : null);
  // True only while the built-in score is loaded, whatever an import is called.
  const [builtInScore, setBuiltInScore] = useState(() => imported !== null);
  const [fileState, setFileState] = useState<"empty" | "loading" | "ready" | "error">("empty");
  const [fileNotice, setFileNotice] = useState("Scores stay in this browser tab. Sound Finder also opens the last score used in Score Flow.");
  // Kiosk and phone views open on a longer phrase. The visual demo keeps the
  // first bar its simulated probes were written for.
  const [timeSpan, setTimeSpan] = useState<EarSearchTimeSpan>(!isDemo && (isStandalone || kiosk) ? "two-bars" : "one-bar");
  const [practiceHand, setPracticeHand] = useState<PracticeHand>("both");
  const [voice, setVoice] = useState<EarSearchVoice>(isStandalone && !isDemo ? "upper" : "full");
  const [chunkIndex, setChunkIndex] = useState(0);
  const [hintMode, setHintMode] = useState<HintMode>("compass");
  // Untimed ear search needs its own forgiving window, not the live HUD's
  // tighter together/rolled analysis setting.
  const [clusterWindow, setClusterWindow] = useState<EarSearchChordWindow>(DEFAULT_EAR_SEARCH_CHORD_WINDOW);
  // Kiosk only: draw each found landing's notes on the flashing staff.
  const [showFoundNotes, setShowFoundNotes] = useState(false);
  // Landings found anywhere in this score, for this staff layer and note reduction.
  // One set per staff layer and target-notes choice, so switching back keeps earlier credit.
  const [songFound, setSongFound] = useState<SongFinds>({});
  const songListRef = useRef<HTMLOListElement | null>(null);
  const [tempoPercent, setTempoPercent] = useState(72);
  const [referenceVolume, setReferenceVolume] = useState(88);
  // The voice of the hidden phrase and the ear hints; the piano is the default.
  const [sound, setSound] = useState<SoundFinderSoundId>(DEFAULT_SOUND_FINDER_SOUND);
  // Only the kiosk and phone views offer the Sound setting (STU-321).
  const soundChoice = isStandalone || kiosk ? sound : null;
  const [phase, setPhase] = useState<SearchPhase>("ready");
  const [hasHeard, setHasHeard] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [tracker, setTracker] = useState<EarSearchTracker | null>(null);
  const [clusterClockMs, setClusterClockMs] = useState(0);
  const [playbackProgress, setPlaybackProgress] = useState(0);
  const [playbackSoundingLanding, setPlaybackSoundingLanding] = useState<number | null>(null);
  const [auditioningAttackId, setAuditioningAttackId] = useState<string | null>(null);
  const [futureEchoes, setFutureEchoes] = useState<EarSearchFutureEcho[]>([]);
  const [futureEchoAnnouncement, setFutureEchoAnnouncement] = useState("");
  const [audioNotice, setAudioNotice] = useState(isDemo ? DEMO_NOTICE : kiosk ? "Play on your piano, or tap Play phrase to find to listen first. The visual demo is next to Settings." : "Reference frames and attack hints play only after explicit controls. MIDI input remains silent.");
  const gathersTexture = voice === "full" || voice === "staff-anchors";
  const eventsRef = useRef(events);
  const importTokenRef = useRef(0);
  const probeBoundaryRef = useRef({ eventId: newestEventId(events), atMs: 0 });
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioMasterRef = useRef<GainNode | null>(null);
  const audioTimerRef = useRef<number | null>(null);
  const audioFrameRef = useRef<number | null>(null);
  const audioTokenRef = useRef(0);
  const futureEchoTimerRef = useRef<number | null>(null);
  const lastEchoProbeIdRef = useRef<string | number | null>(null);
  const revealButtonRef = useRef<HTMLButtonElement | null>(null);
  const revealCloseRef = useRef<HTMLButtonElement | null>(null);
  const memoryListRef = useRef<HTMLOListElement | null>(null);

  useEffect(() => { eventsRef.current = events; }, [events]);
  const captureProbeBoundary = useCallback(() => {
    probeBoundaryRef.current = { eventId: newestEventId(eventsRef.current), atMs: performance.now() };
  }, []);

  const previousView = useRef(view);
  useLayoutEffect(() => {
    if (view === "demo") {
      demoButtonRef.current?.focus({ preventScroll: true });
      if (kiosk) window.scrollTo({ top: 0, behavior: "instant" });
      else demoButtonRef.current?.closest("header")?.scrollIntoView({ block: "start", behavior: "instant" });
      return clearFlashes;
    }
    if (view === "practice" && previousView.current !== "practice") {
      // Ignore notes from other tools or the demo, including late batches.
      captureProbeBoundary();
      if (previousView.current === "suspended") demoButtonRef.current?.focus({ preventScroll: kiosk });
    }
    previousView.current = view;
  }, [captureProbeBoundary, clearFlashes, kiosk, view]);

  const releaseAudio = useCallback(() => {
    audioTokenRef.current += 1;
    if (audioTimerRef.current != null) window.clearTimeout(audioTimerRef.current);
    if (audioFrameRef.current != null) window.cancelAnimationFrame(audioFrameRef.current);
    audioTimerRef.current = null;
    audioFrameRef.current = null;
    closeAudio(audioContextRef.current, audioMasterRef.current);
    audioContextRef.current = null;
    audioMasterRef.current = null;
  }, []);

  const disposeAudio = useCallback(() => {
    releaseAudio();
    setAuditioningAttackId(null);
  }, [releaseAudio]);

  const clearFutureEchoes = useCallback((forgetProbe = true) => {
    if (futureEchoTimerRef.current != null) window.clearTimeout(futureEchoTimerRef.current);
    futureEchoTimerRef.current = null;
    setFutureEchoes([]);
    setFutureEchoAnnouncement("");
    if (forgetProbe) lastEchoProbeIdRef.current = null;
  }, []);

  const stopAudio = useCallback((notice = "Reference stopped. No target was revealed.", nextPhase: SearchPhase = "ready") => {
    disposeAudio();
    setPlaybackProgress(0);
    setPlaybackSoundingLanding(null);
    setPhase(nextPhase);
    setAudioNotice(notice);
  }, [disposeAudio]);

  // Keep the score and tracker mounted between kiosk tools. Cancel any
  // audio before the next tool paints, including a pending audio resume.
  useLayoutEffect(() => {
    if (view === "away") releaseAudio();
  }, [releaseAudio, view]);
  if (view === "away" && revealed) setRevealed(false);
  if (view === "away" && (phase === "playing" || auditioningAttackId)) {
    if (phase === "playing") setPhase("searching");
    setAuditioningAttackId(null);
    setPlaybackProgress(0);
    setPlaybackSoundingLanding(null);
    setAudioNotice("Continue from your last find, or listen again.");
  }

  useEffect(() => () => {
    importTokenRef.current += 1;
    releaseAudio();
    if (futureEchoTimerRef.current != null) window.clearTimeout(futureEchoTimerRef.current);
  }, [releaseAudio]);

  const closeReveal = useCallback((restoreFocus = true) => {
    setRevealed(false);
    if (restoreFocus) window.setTimeout(() => revealButtonRef.current?.focus(), 0);
  }, []);

  const handleRevealKeyDown = useCallback((event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeReveal();
      return;
    }
    // Only a modal map traps Tab. The kiosk map sits under the bar's Close button.
    if (event.key !== "Tab" || event.currentTarget.getAttribute("role") !== "dialog") return;
    const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ));
    if (!focusable.length) return;
    const currentIndex = focusable.indexOf(document.activeElement as HTMLElement);
    const destination = event.shiftKey && currentIndex <= 0
      ? focusable.at(-1)
      : !event.shiftKey && (currentIndex < 0 || currentIndex === focusable.length - 1)
        ? focusable[0]
        : null;
    if (destination) {
      event.preventDefault();
      destination.focus();
    }
  }, [closeReveal]);

  useEffect(() => {
    if (!revealed) return;
    const task = window.setTimeout(() => revealCloseRef.current?.focus(), 0);
    return () => window.clearTimeout(task);
  }, [revealed]);

  const installScore = useCallback((nextImported: ImportedMusicXmlScore, xml: string, persist: boolean) => {
    if (nextImported.partNames.length !== 1) throw new Error(`Sound Finder evaluates one MusicXML part at a time. This file contains ${nextImported.partNames.length}; export the piano part alone first.`);
    const normalized = normalizeImportedMusicXmlScore(nextImported);
    importTokenRef.current += 1;
    captureProbeBoundary();
    clearFutureEchoes();
    stopAudio("Score ready. Start probing now, or listen to the hidden reference.");
    setImported(nextImported);
    setScore(normalized);
    setBuiltInScore(xml === ORBIT_STUDY_MUSICXML);
    setFileState("ready");
    setFileNotice(`${nextImported.measureCount} measures available locally. Targets stay hidden until you reveal them.`);
    setChunkIndex(0);
    setHasHeard(false);
    setRevealed(false);
    setTracker(null);
    setClusterClockMs(0);
    setSongFound({});
    if (persist) {
      try {
        window.sessionStorage.removeItem(SCORE_FLOW_STORAGE_KEY);
        window.sessionStorage.removeItem(SCORE_FLOW_HISTORY_STORAGE_KEY);
        window.sessionStorage.setItem(SCORE_FLOW_STORAGE_KEY, JSON.stringify({ version: 1, fileName: nextImported.fileName, xml }));
      } catch {
        try { window.sessionStorage.removeItem(SCORE_FLOW_STORAGE_KEY); window.sessionStorage.removeItem(SCORE_FLOW_HISTORY_STORAGE_KEY); } catch { /* The in-memory score remains available. */ }
        setFileNotice("Score loaded in memory; this browser could not retain it after navigation.");
      }
    }
  }, [captureProbeBoundary, clearFutureEchoes, stopAudio]);

  useEffect(() => {
    if (isDemo) return;
    const restoreToken = importTokenRef.current;
    const task = window.setTimeout(() => {
      try { setClusterWindow(parseEarSearchChordWindow(window.sessionStorage.getItem(EAR_SEARCH_GATHER_STORAGE_KEY))); }
      catch { /* The forgiving default also works when browser storage is blocked. */ }
      if (isStandalone || kiosk) {
        try { setSound(parseSoundFinderSound(window.sessionStorage.getItem(SOUND_FINDER_SOUND_STORAGE_KEY))); }
        catch { /* The piano default also works when browser storage is blocked. */ }
      }
      if (kiosk) {
        try { setShowFoundNotes(window.sessionStorage.getItem(FOUND_NOTES_STORAGE_KEY) === "1"); }
        catch { /* Off by default when storage is blocked. */ }
      }
      if (importTokenRef.current !== restoreToken) return;
      try {
        const saved = parseStoredScoreFlowSource(window.sessionStorage.getItem(SCORE_FLOW_STORAGE_KEY));
        if (!saved) return;
        installScore(parseMusicXml(saved.xml, saved.fileName), saved.xml, false);
      } catch {
        setFileState("error");
        setFileNotice("The retained score could not be reopened here. Choose the MusicXML file again.");
      }
    }, 0);
    return () => window.clearTimeout(task);
  }, [installScore, isDemo, isStandalone, kiosk]);

  const onFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const token = ++importTokenRef.current;
    setFileState("loading");
    setFileNotice("Reading the score locally…");
    try {
      const result = await importMusicXmlFile(file);
      if (importTokenRef.current !== token) return;
      installScore(result.score, result.xml, true);
    } catch (error) {
      if (importTokenRef.current !== token) return;
      setFileState("error");
      const message = error instanceof Error ? error.message : "This score could not be read.";
      setFileNotice(score ? `Could not change score. Your current song is still loaded. ${message}` : message);
    }
  };

  const loadDemo = () => {
    importTokenRef.current += 1;
    try { installScore(parseMusicXml(ORBIT_STUDY_MUSICXML, DEMO_FILE_NAME), ORBIT_STUDY_MUSICXML, true); }
    catch (error) { setFileState("error"); setFileNotice(error instanceof Error ? error.message : "The demo could not be opened."); }
  };

  // Phrase navigation always follows one canonical both-staff score clock. The
  // staff selector projects notes inside that frame without moving its edges.
  const chunks = useMemo(() => score ? buildEarSearchChunks(score, { hand: "both", span: timeSpan }) : [], [score, timeSpan]);
  const safeChunkIndex = Math.min(Math.max(0, chunkIndex), Math.max(0, chunks.length - 1));
  const chunk = chunks[safeChunkIndex] ?? null;
  const requestedHalfBars = timeSpan === "half-bar" ? 1 : timeSpan === "one-bar" ? 2 : 4;
  const clippedAtScoreEnd = Boolean(chunk && safeChunkIndex + requestedHalfBars > chunks.length);
  const targetLandings = useMemo(() => score && chunk ? earSearchLandingsForChunk(score, chunk, { hand: practiceHand, voice }) : [], [chunk, practiceHand, score, voice]);
  const loop = useMemo(() => score && chunk ? selectEarSearchChunkLoop(score, chunk, practiceHand) : null, [chunk, practiceHand, score]);
  const referencePlan = useMemo(() => {
    if (!score || !chunk) return null;
    const tempoBpm = Math.max(36, Math.min(220, score.tempoBpm * tempoPercent / 100));
    return buildEarSearchReferencePlan(score, chunk, targetLandings, { hand: practiceHand, voice, tempoBpm });
  }, [chunk, practiceHand, score, targetLandings, tempoPercent, voice]);
  const tooDense = targetLandings.length > EAR_SEARCH_MAX_LANDINGS;
  const searchLandings = useMemo(() => tooDense ? [] : targetLandings, [targetLandings, tooDense]);
  const demoProbes = useMemo(() => isDemo && searchLandings.length
    ? orbitStudyDemoProbes(searchLandings) : [], [isDemo, searchLandings]);
  const demoStep = tracker?.probeCount ?? 0;
  const demoProbe = demoProbes[demoStep];

  // Let the regular chord gatherer judge each attempt before scheduling the
  // next one. Only these simulated key presses go to the page's visual layers.
  useEffect(() => {
    if (!demoProbe || phase !== "searching") return;
    const task = window.setTimeout(() => {
      const onsetMs = performance.now();
      if (!isStandalone) flashNotes(demoProbe.notes);
      setDemoEvents((previous) => {
        const firstId = (previous.at(-1)?.id ?? 0) + 1;
        return demoProbe.notes.map((note, index) => ({
          id: firstId + index, note, onsetMs,
        }));
      });
    }, demoStep === 0 ? 0 : DEMO_FEEDBACK_MS);
    return () => window.clearTimeout(task);
  }, [demoProbe, demoStep, flashNotes, isStandalone, phase]);

  const timelineLandings = useMemo(() => {
    if (!referencePlan) return [];
    const targetIndexById = new Map(searchLandings.map((landing, index) => [landing.id, index]));
    const landingById = new Map(targetLandings.map((landing) => [landing.id, landing]));
    return referencePlan.cues.filter((cue) => cue.kind === "attack").map((cue, timelineIndex) => {
      const landing = landingById.get(cue.attackId) ?? null;
      const targetIndex = targetIndexById.get(cue.attackId) ?? null;
      return {
        id: cue.attackId,
        timelineIndex,
        targetIndex,
        landing,
        isStaffRest: landing === null,
      };
    });
  }, [referencePlan, searchLandings, targetLandings]);
  const collection = useMemo(() => {
    if (!loop || !imported || !searchLandings.length) return null;
    const firstMeasure = imported.measures[loop.startMeasureIndex];
    return earSearchCollectionFromAnalysis(analyzeLocalPitchCollections(searchLandings.map((landing) => ({ midiNotes: landing.notes })), {
      keyFifths: firstMeasure?.keyFifths ?? imported.keyFifths,
      keyMode: firstMeasure?.keyMode ?? imported.keyMode,
    }));
  }, [imported, loop, searchLandings]);

  // Kiosk song map: every landing in the score for the chosen staff layer and
  // note reduction, one row per bar. Attack IDs match the window's landings.
  const foundKey = songFindsKey(practiceHand, voice);
  const songBars = useMemo(() => {
    if (!kiosk || !score) return [];
    const bars = new Map<number, { measureIndex: number; measureNumber: string; landings: EarSearchLanding[] }>();
    const seen = new Set<string>();
    for (const half of buildEarSearchChunks(score, { hand: "both", span: "half-bar" })) {
      const bar = bars.get(half.sourceStartMeasureIndex) ?? { measureIndex: half.sourceStartMeasureIndex, measureNumber: String(half.measureNumbers[0] ?? half.sourceStartMeasureIndex + 1), landings: [] };
      bars.set(half.sourceStartMeasureIndex, bar);
      for (const landing of earSearchLandingsForChunk(score, half, { hand: practiceHand, voice })) {
        if (seen.has(landing.id)) continue;
        seen.add(landing.id);
        bar.landings.push(landing);
      }
    }
    return [...bars.values()].sort((first, second) => first.measureIndex - second.measureIndex);
  }, [kiosk, practiceHand, score, voice]);
  const matchedCount = tracker?.matchedLandings ?? 0;
  // Remember finds while rendering, as the window's tracker advances.
  const nextSongFound = kiosk ? recordSongFinds(songFound, foundKey, searchLandings.slice(0, matchedCount).map((landing) => landing.id)) : songFound;
  if (nextSongFound !== songFound) setSongFound(nextSongFound);

  // Readiness is independent of listening. The boundary is captured in the
  // initiating action, not here, so the first post-selection key cannot vanish.
  useEffect(() => {
    if (phase !== "ready" || !searchLandings.length) return;
    setTracker(createEarSearchTracker(searchLandings, probeBoundaryRef.current.eventId));
    setClusterClockMs(0);
    setPhase("searching");
  }, [phase, searchLandings]);

  useEffect(() => {
    if (!frozen) return;
    // Drop unfinished pre-pause input without erasing finds. The echo effect
    // also observes frozen and clears its timer and announcements.
    // Do not recapture on Resume: the first fresh key must never be swallowed.
    captureProbeBoundary();
    const boundaryId = probeBoundaryRef.current.eventId;
    setTracker((current) => current && searchLandings.length
      ? rearmEarSearchTracker(searchLandings, current, boundaryId)
      : current);
    setClusterClockMs(0);
  }, [captureProbeBoundary, frozen, searchLandings]);

  const beginProbeSearch = useCallback((notice: string, resetProgress = false) => {
    if (frozen) onResumeCapture();
    captureProbeBoundary();
    clearFutureEchoes();
    const boundaryId = probeBoundaryRef.current.eventId;
    setTracker((current) => searchLandings.length
      ? rearmEarSearchTracker(searchLandings, current, boundaryId, { resetProgress })
      : null);
    setClusterClockMs(0);
    setPhase(searchLandings.length ? "searching" : "ready");
    setAudioNotice(notice);
  }, [captureProbeBoundary, clearFutureEchoes, frozen, onResumeCapture, searchLandings]);

  const stopReferenceAndProbe = useCallback(() => {
    stopAudio();
    beginProbeSearch("Reference stopped. Your finds are kept; new key attacks count now.");
  }, [beginProbeSearch, stopAudio]);

  useEffect(() => {
    if (frozen || phase !== "searching" || !searchLandings.length) return;
    const task = window.setTimeout(() => setTracker((current) => {
      if (!current) return current;
      const fresh = freshEarSearchAttacks(events, current, probeBoundaryRef.current);
      const newestOnset = fresh.at(-1)?.onsetMs ?? current.pendingAttacks.at(-1)?.onsetMs ?? 0;
      return advanceEarSearchTracker(searchLandings, current, fresh, {
        chordWindowMs: gathersTexture ? clusterWindow : 40,
        nowMs: Math.max(clusterClockMs, newestOnset),
        collection,
      });
    }), 0);
    return () => window.clearTimeout(task);
  }, [clusterClockMs, clusterWindow, collection, events, frozen, gathersTexture, phase, searchLandings]);

  useEffect(() => {
    if (frozen || phase !== "searching" || !tracker?.pendingAttacks.length) return;
    const windowMs = gathersTexture ? clusterWindow : 40;
    const dueAt = earSearchPendingDueAt(searchLandings, tracker, windowMs);
    if (dueAt === null) return;
    const task = window.setTimeout(() => setClusterClockMs(performance.now()), Math.max(0, dueAt - performance.now() + 8));
    return () => window.clearTimeout(task);
  }, [clusterWindow, frozen, gathersTexture, phase, searchLandings, tracker]);

  const clusters = tracker?.recentProbes ?? [];
  const evaluation = tracker;

  useEffect(() => {
    const task = window.setTimeout(() => {
      const latest = tracker?.recentProbes.at(-1);
      if (frozen || phase !== "searching" || !tracker || !tracker.latest || !latest || !searchLandings.length || tracker.pendingAttacks.length > 0) {
        clearFutureEchoes();
        return;
      }
      if (tracker.latest.probeId !== latest.id) return;
      if (latest.id === lastEchoProbeIdRef.current) return;
      lastEchoProbeIdRef.current = latest.id;
      if (futureEchoTimerRef.current != null) window.clearTimeout(futureEchoTimerRef.current);
      futureEchoTimerRef.current = null;
      if (tracker.acceptedProbeIds.includes(latest.id)) {
        setFutureEchoes([]);
        setFutureEchoAnnouncement("");
        return;
      }
      const currentPassInput = receivedEarSearchAttacks(eventsRef.current, probeBoundaryRef.current);
      const echoNotes = earSearchFutureProbeNotes(tracker, currentPassInput, gathersTexture ? clusterWindow : 40);
      const echoes = earSearchFutureEchoes(searchLandings, tracker.matchedLandings, echoNotes);
      setFutureEchoes(echoes);
      if (!echoes.length) {
        setFutureEchoAnnouncement("");
        return;
      }
      const locations = echoes.slice(0, 4).map((echo) => {
        const timelineIndex = timelineLandings.find((item) => item.id === echo.landingId)?.timelineIndex ?? echo.landingIndex;
        return `attack ${timelineIndex + 1}, ${echo.matchedNoteCount} of ${echo.targetNoteCount} present`;
      });
      const remainder = echoes.length > locations.length ? `, plus ${echoes.length - locations.length} more` : "";
      setFutureEchoAnnouncement(`Future orientation only: ${locations.join("; ")}${remainder}. Search progress did not change.`);
      futureEchoTimerRef.current = window.setTimeout(() => {
        futureEchoTimerRef.current = null;
        setFutureEchoes([]);
        setFutureEchoAnnouncement("");
      }, FUTURE_ECHO_MS);
    }, 0);
    return () => window.clearTimeout(task);
  }, [clearFutureEchoes, clusterWindow, frozen, gathersTexture, phase, searchLandings, timelineLandings, tracker]);

  const resetSearch = () => {
    disposeAudio();
    setRevealed(false);
    beginProbeSearch("Fresh search. New key attacks count now; listening is optional.", true);
  };

  const changeGatherWindow = (value: EarSearchChordWindow) => {
    captureProbeBoundary();
    clearFutureEchoes();
    const boundaryId = probeBoundaryRef.current.eventId;
    setTracker((current) => searchLandings.length ? rearmEarSearchTracker(searchLandings, current, boundaryId) : null);
    setClusterClockMs(0);
    setClusterWindow(value);
    if (phase !== "playing") setAudioNotice("Chord gather changed. Your finds are kept; start a fresh chord when capture is active.");
    try { window.sessionStorage.setItem(EAR_SEARCH_GATHER_STORAGE_KEY, String(value)); }
    catch { /* The choice still works in memory without storage. */ }
  };

  const prepareTargetChange = (notice = "Frame changed. Start probing now, or listen to the reference.") => {
    captureProbeBoundary();
    clearFutureEchoes();
    stopAudio(notice);
    setHasHeard(false);
    setRevealed(false);
    setTracker(null);
    setClusterClockMs(0);
  };

  const playReference = useCallback(async () => {
    if (!score || !referencePlan || referencePlan.totalDurationMs <= 0) return;
    const scheduledVoiceCount = referencePlan.cues.reduce((count, cue) => count + cue.notes.length, 0);
    if (scheduledVoiceCount > MAX_EAR_SEARCH_REFERENCE_VOICES) {
      // Refusing oversized audio must not reopen an old input boundary or
      // erase progress in the still-valid silent search.
      setAudioNotice(`This texture would schedule ${scheduledVoiceCount} synthesized voices for one playback; the browser-safe limit is ${MAX_EAR_SEARCH_REFERENCE_VOICES}. Silent probing is unchanged. Choose staff anchors, a single outer voice, or a shorter time frame to listen.`);
      return;
    }
    if (frozen) onResumeCapture();
    clearFutureEchoes();
    captureProbeBoundary();
    const boundaryId = probeBoundaryRef.current.eventId;
    // Listening partway through keeps finds. Listening after success opens a
    // fresh practice pass instead of silently leaving the matcher completed.
    setTracker((current) => searchLandings.length
      ? rearmEarSearchTracker(searchLandings, current, boundaryId, { restartCompleted: true })
      : null);
    // Gate preparation too: context.resume() can await a browser gesture.
    stopAudio("Preparing the hidden reference… Stop at any time to start probing.", "playing");
    setRevealed(false);
    setHasHeard(false);
    // Keep the accepted checkpoint while listening. Only unfinished chord
    // gathering is discarded when probing resumes at its fresh input boundary.
    setClusterClockMs(0);
    const AudioContextConstructor = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextConstructor) {
      beginProbeSearch("Reference audio is unavailable. Silent keyboard probing is still ready.");
      return;
    }
    const token = audioTokenRef.current + 1;
    audioTokenRef.current = token;
    let context: AudioContext | null = null;
    let master: GainNode | null = null;
    try {
      const playbackCues = referencePlan.cues;
      const totalDurationMs = referencePlan.totalDurationMs;
      context = new AudioContextConstructor({ latencyHint: "interactive" });
      audioContextRef.current = context;
      await context.resume();
      if (audioTokenRef.current !== token) { closeAudio(context, null); return; }
      const now = context.currentTime;
      const compressor = context.createDynamicsCompressor();
      configureSafetyCompressor(compressor, now);
      master = context.createGain();
      audioMasterRef.current = master;
      master.gain.setValueAtTime(referenceGain(referenceVolume), now);
      master.connect(compressor).connect(context.destination);
      const audioStart = now + .12;
      let latestStop = audioStart + .1;
      playbackCues.forEach((cue) => {
        const voiceGain = .72 / Math.sqrt(Math.max(1, cue.notes.length));
        cue.notes.forEach((note) => {
          const start = audioStart + (cue.onsetMs + note.onsetOffsetMs) / 1_000;
          const duration = Math.max(.14, note.durationMs / 1_000);
          // The Sound setting is for the kiosk and phone; the main lab keeps its triangle voice.
          const stop = soundChoice ? scheduleSoundFinderNote(context!, master!, soundChoice, frequencyFromMidi(note.midi), start, duration, voiceGain)
            : scheduleLegacyTriangleNote(context!, master!, frequencyFromMidi(note.midi), start, duration, voiceGain, .08);
          latestStop = Math.max(latestStop, stop + .04);
        });
      });
      setPhase("playing");
      const carryCopy = playbackCues.some((cue) => cue.kind === "carry") ? " A held sound enters at the frame boundary." : "";
      const restCopy = referencePlan.restSpans.length ? ` ${referencePlan.restSpans.length} silent region${referencePlan.restSpans.length === 1 ? " stays" : "s stay"} on the clock.` : "";
      setAudioNotice(`Hidden ${voice === "upper" ? "top voice" : voice === "bass" ? "bottom voice" : voice === "staff-anchors" ? "one anchor for each active score staff" : "full texture"} is playing across the whole frame.${carryCopy}${restCopy} ${twoHand ? "The staff lane may pulse, but pitch height and target keys stay hidden." : "No pitch, pending staff, or target key is shown."}`);
      const startedAt = performance.now() + 120;
      let lastProgressUpdateMs = Number.NEGATIVE_INFINITY;
      const updateFrame = () => {
        if (audioTokenRef.current !== token) return;
        const elapsed = Math.max(0, performance.now() - startedAt);
        if (elapsed - lastProgressUpdateMs >= PLAYBACK_PROGRESS_FRAME_MS || elapsed >= totalDurationMs) {
          const sounding = earSearchPlaybackLandingAt(playbackCues, elapsed);
          setPlaybackProgress(Math.min(1, elapsed / Math.max(1, totalDurationMs)));
          setPlaybackSoundingLanding(sounding);
          lastProgressUpdateMs = elapsed;
        }
        if (elapsed < totalDurationMs) audioFrameRef.current = window.requestAnimationFrame(updateFrame);
      };
      audioFrameRef.current = window.requestAnimationFrame(updateFrame);
      audioTimerRef.current = window.setTimeout(() => {
        if (audioTokenRef.current !== token) return;
        closeAudio(audioContextRef.current, audioMasterRef.current);
        audioContextRef.current = null;
        audioMasterRef.current = null;
        audioFrameRef.current = null;
        audioTimerRef.current = null;
        setPlaybackProgress(1);
        setPlaybackSoundingLanding(null);
        setHasHeard(true);
        if (tooDense) {
          setPhase("complete");
          setAudioNotice(`Full ${timeSpanLabel(timeSpan)} frame heard. It contains ${targetLandings.length} attacks, above the ${EAR_SEARCH_MAX_LANDINGS}-attack search limit; choose a shorter frame to probe it safely.`);
        } else if (!searchLandings.length) {
          setPhase("complete");
          setAudioNotice(referencePlan.cues.some((cue) => cue.notes.length)
            ? "Full frame heard, including the carried or held sound. This layer has no new attack to find; replay it or choose another frame."
            : "Full rest frame heard on its written clock. There is no attack to find in this layer; replay it or choose another frame.");
        } else {
          beginProbeSearch(`Full frame finished. Your finds are kept. Continue probing, or choose ${kiosk ? "Reset" : "Reset probes"} for a fresh search.`);
        }
      }, Math.max(80, (Math.max(latestStop, audioStart + totalDurationMs / 1_000) - context.currentTime) * 1_000));
    } catch {
      closeAudio(context, master);
      if (audioTokenRef.current !== token) return;
      if (audioContextRef.current === context) audioContextRef.current = null;
      if (audioMasterRef.current === master) audioMasterRef.current = null;
      beginProbeSearch("Reference playback could not start. Silent probing is ready; check audio permission if you want to listen.");
    }
  }, [beginProbeSearch, captureProbeBoundary, clearFutureEchoes, frozen, kiosk, onResumeCapture, referencePlan, referenceVolume, score, searchLandings, soundChoice, stopAudio, targetLandings.length, timeSpan, tooDense, twoHand, voice]);

  const playAttackHint = useCallback(async (landing: EarSearchLanding, timelineIndex: number) => {
    if (phase === "playing" || !landing.notes.length) return;
    disposeAudio();
    const AudioContextConstructor = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextConstructor) {
      setAudioNotice("This browser cannot play the selected attack hint. Try a current Chrome, Edge, Safari, or Firefox release.");
      return;
    }
    const token = audioTokenRef.current + 1;
    audioTokenRef.current = token;
    let context: AudioContext | null = null;
    let master: GainNode | null = null;
    try {
      context = new AudioContextConstructor({ latencyHint: "interactive" });
      audioContextRef.current = context;
      await context.resume();
      if (audioTokenRef.current !== token) { closeAudio(context, null); return; }
      const now = context.currentTime;
      const start = now + .035;
      const stop = start + ATTACK_HINT_DURATION_SECONDS;
      const compressor = context.createDynamicsCompressor();
      configureSafetyCompressor(compressor, now);
      master = context.createGain();
      audioMasterRef.current = master;
      master.gain.setValueAtTime(referenceGain(referenceVolume), now);
      master.connect(compressor).connect(context.destination);
      const voiceGain = .72 / Math.sqrt(Math.max(1, landing.notes.length));
      landing.notes.forEach((note) => {
        if (soundChoice) scheduleSoundFinderNote(context!, master!, soundChoice, frequencyFromMidi(note), start, stop - start, voiceGain);
        else scheduleLegacyTriangleNote(context!, master!, frequencyFromMidi(note), start, stop - start, voiceGain, .09);
      });
      setAuditioningAttackId(landing.id);
      setAudioNotice(`Ear hint: hidden attack ${timelineIndex + 1} sounded. Search progress did not change.`);
      audioTimerRef.current = window.setTimeout(() => {
        if (audioTokenRef.current !== token) return;
        closeAudio(audioContextRef.current, audioMasterRef.current);
        audioContextRef.current = null;
        audioMasterRef.current = null;
        audioTimerRef.current = null;
        setAuditioningAttackId(null);
      }, (ATTACK_HINT_DURATION_SECONDS + .14) * 1_000);
    } catch {
      closeAudio(context, master);
      if (audioTokenRef.current !== token) return;
      if (audioContextRef.current === context) audioContextRef.current = null;
      if (audioMasterRef.current === master) audioMasterRef.current = null;
      setAuditioningAttackId(null);
      setAudioNotice("The selected attack hint could not play. Check this site's audio permission and try again.");
    }
  }, [disposeAudio, phase, referenceVolume, soundChoice]);

  const memoryTargetIndex = Math.min(tracker?.matchedLandings ?? 0, Math.max(0, searchLandings.length - 1));
  const memoryTargetId = searchLandings[memoryTargetIndex]?.id;
  const locatedMemoryIndex = memoryTargetId ? timelineLandings.findIndex((item) => item.id === memoryTargetId) : -1;
  const memoryProgressIndex = locatedMemoryIndex >= 0 ? locatedMemoryIndex : Math.max(0, timelineLandings.length - 1);
  useEffect(() => {
    const list = memoryListRef.current;
    const item = list?.children.item(memoryProgressIndex) as HTMLElement | null;
    if (!list || !item) return;
    if (isStandalone) {
      const right = item.offsetLeft + item.offsetWidth;
      if (item.offsetLeft < list.scrollLeft) list.scrollLeft = item.offsetLeft;
      else if (right > list.scrollLeft + list.clientWidth) list.scrollLeft = right - list.clientWidth;
      return;
    }
    const itemTop = item.offsetTop;
    const itemBottom = itemTop + item.offsetHeight;
    if (itemTop < list.scrollTop) list.scrollTop = itemTop;
    else if (itemBottom > list.scrollTop + list.clientHeight) list.scrollTop = itemBottom - list.clientHeight;
  }, [chunk?.id, isStandalone, memoryProgressIndex, timelineLandings.length, view]);

  useEffect(() => {
    const list = songListRef.current;
    const first = list?.querySelector<HTMLElement>("[data-window-first]");
    if (!list || !first) return;
    const last = list.querySelector<HTMLElement>("[data-window-last]") ?? first;
    const top = first.offsetTop - list.offsetTop;
    const bottom = last.offsetTop - list.offsetTop + last.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top - 8;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight + 8;
  }, [chunk?.id, timeSpan, view]);

  // Keep the standalone keyboard mounted so octave, mute and visibility
  // survive the demo. The suspended session never scores its incoming notes.
  if (view === "away" || (view === "suspended" && !isStandalone)) return null;

  const demoButton = <button ref={demoButtonRef} type="button" className={styles.demoButton} disabled={fileState === "loading" || phase === "playing"} onClick={() => {
    disposeAudio();
    if (auditioningAttackId) setAudioNotice("Your finds are kept. Continue probing when ready.");
    onToggleDemo();
  }}>{isStandalone || kiosk ? "Demo" : "Show visual demo"}</button>;
  // Kiosk and phone views call the built-in score "Demo piece", not its working title.
  const compact = isStandalone || kiosk;
  const scoreTitle = compact && builtInScore ? "Demo piece" : imported?.title ?? "";
  const scorePicker = <label htmlFor="ear-search-upload" className={styles.scoreUpload} title="Open MusicXML: .mxl, .musicxml, or .xml. Your current score stays loaded until the replacement is ready." data-loading={fileState === "loading"}>
    <span>{fileState === "loading" ? "Reading score…" : score ? "Change score" : "Choose score"}</span>
    <input id="ear-search-upload" aria-label={score ? "Change score" : "Choose score"} type="file" accept=".mxl,.musicxml,.xml,application/vnd.recordare.musicxml,application/vnd.recordare.musicxml+xml,application/xml,text/xml" onChange={onFileChange} disabled={fileState === "loading"} />
  </label>;

  if (!score || !imported) return <section className={cx(styles.shell, twoHand && styles.twoHandShell)} aria-labelledby="ear-search-title" data-mode={mode}>
    <header className={styles.emptyHeader}>
      <div><span>{twoHand ? "Sound Finder · two-staff ear search" : "Sound Finder · beginner ear search"}</span><h3 id="ear-search-title">{twoHand ? "Hear both staffs. Find their route through the score." : "Hear a hidden score span. Find it without seeing the answer."}</h3><p>{twoHand ? "The notes stay hidden, while the score tells you whether the next landing belongs to the upper staff, lower staff, or both together. Reference playback is optional. MIDI stays silent and never guesses which physical hand you used." : "Choose half a bar, one bar, or two bars of written time and start probing immediately. Listen when useful; Stop returns to probing. MIDI stays silent."}</p></div>
    </header>
    <div className={styles.importPanel}>
      <div className={styles.importOrbit} aria-hidden="true"><i /><i /><i /><b /></div>
      <div><strong>No keyboard? Watch Sound Finder in action.</strong>{compact ? null : <p>The silent demo uses Orbit Study to show how the compass responds to each guess. To practice, open the study or choose your own MusicXML score.</p>}<div>{demoButton}{!kiosk && <a className={styles.focusLink} href="./sound-finder/">Staff view</a>}{scorePicker}<button type="button" onClick={loadDemo}>{compact ? "Open demo piece" : "Try original Orbit Study"}</button></div><small role={fileState === "error" ? "alert" : "status"}>{fileNotice}</small></div>
    </div>
  </section>;

  const visiblePhase: SearchPhase = phase === "searching" && evaluation?.complete ? "complete" : phase;
  const hintsPaused = frozen && visiblePhase !== "playing";
  const canProbe = visiblePhase === "searching" && !frozen;
  const gatheringKeys = canProbe ? new Set(tracker?.pendingAttacks.map((attack) => attack.note) ?? []).size : 0;
  const gathering = gatheringKeys > 0;
  const gatherSummary = `${gatheringKeys} distinct played key${gatheringKeys === 1 ? "" : "s"} received. Gather up to ${clusterWindow} ms from the first key; rhythm is not graded.`;
  const feedback = !frozen && !gathering && (visiblePhase === "searching" || visiblePhase === "complete") ? evaluation?.latest ?? null : null;
  const matched = evaluation?.matchedLandings ?? 0;
  const total = searchLandings.length;
  const timelineTotal = timelineLandings.length;
  const staffRestCount = timelineLandings.filter((item) => item.isStaffRest).length;
  const restSpanCount = referencePlan?.restSpans.length ?? 0;
  const restDurationMs = referencePlan?.restSpans.reduce((sum, rest) => sum + rest.durationMs, 0) ?? 0;
  const frameHasSound = Boolean(referencePlan?.cues.some((cue) => cue.notes.length));
  const listeningOnly = tooDense || !targetLandings.length;
  const attempts = evaluation?.probeCount ?? 0;
  const inputReceipt = isDemo ? `Demo · ${demoStep} of ${demoProbes.length} tries`
    : kiosk ? `${activeNotes.length} active · ${attempts} ${attempts === 1 ? "try" : "tries"}`
    : `Input #${Math.max(0, newestEventId(events))} · ${activeNotes.length} active · ${evaluation?.probeCount ?? 0} probes judged`;
  const pausedCue = { title: "Hints paused", body: "Resume capture to update this cue. Your found attacks are kept." };
  const gatheringCue = { title: "Gathering your keys", body: "Your note group is still open. Feedback follows when it closes." };
  const place = hintsPaused ? pausedCue : gathering ? gatheringCue : placeCopy(feedback);
  const direction = hintsPaused ? pausedCue : gathering ? gatheringCue : directionCopy(feedback);
  const interval = hintsPaused ? pausedCue : gathering ? gatheringCue : !feedback && matched > 0
    ? { title: "Next relationship waits", body: "Your last found landing is kept. Play a new probe to compare its direction and reach." }
    : intervalCopy(feedback);
  const collectionCue = hintsPaused ? pausedCue : gathering ? gatheringCue : collectionCopy(feedback);
  const texture = hintsPaused ? pausedCue : gathering ? gatheringCue : textureCopy(feedback);
  const chordCountMismatch = gathersTexture && (feedback?.texture === "fewer-keys" || feedback?.texture === "more-keys");
  const primaryCue: PrimaryCue = hintMode === "blind" ? null
    : chordCountMismatch ? "texture"
      : feedback?.status !== "searching" ? null
      : feedback.intervalDirection === "opposite" || feedback.intervalDirection === "repeat-mismatch" || (feedback.intervalWidth !== "unavailable" && feedback.intervalWidth !== "matched") ? "interval"
        : feedback.pitchFamily === "same-family" ? "place" : "direction";
  const accepted = new Set(evaluation?.acceptedProbeIds ?? []);
  // Kiosk and phone hints: plain next moves, one per card.
  const holdHint: Hint | null = hintsPaused ? { title: "Hints paused", body: "Tap Resume hints to continue. Your finds are kept." }
    : gathering ? { title: "Gathering your notes", body: "Hints update when the chord is complete." } : null;
  const chordFirst: Hint = { title: "Fix the chord first", body: "Match the number of notes, then this hint returns." };
  const octaveCue = holdHint ?? (chordCountMismatch ? chordFirst : octaveHint(feedback));
  const directionCue = holdHint ?? (chordCountMismatch ? chordFirst : directionHint(feedback));
  const intervalCue = holdHint ?? (chordCountMismatch ? chordFirst : intervalHint(feedback, matched));
  const fourthCue = holdHint ?? (gathersTexture ? chordHint(feedback) : scaleHint(feedback));
  const phaseTitle = isDemo && !gathering ? evaluation?.complete ? "Phrase found" : kiosk ? "Watch the hints" : "Watch the compass"
    : hintsPaused ? "Capture paused · hints are not updating"
    : gathering ? `Gathering chord · ${gatheringKeys} played key${gatheringKeys === 1 ? "" : "s"}`
    : visiblePhase === "playing" ? frameHasSound ? "Listen · the whole frame is sounding" : "Listen · hold the written silence"
      : visiblePhase === "searching" ? "Your time · there is no clock"
        : visiblePhase === "complete" ? listeningOnly ? tooDense ? "Frame heard · shorten it to begin searching" : "Frame heard · no new attack to search" : "Phrase found · hold the shape in memory"
            : listeningOnly ? "Hear the complete score-time frame" : "Start probing · listening is optional";
  const handProgress = summarizeEarSearchHandProgress(searchLandings, matched);
  const playbackCue = playbackSoundingLanding == null ? null : referencePlan?.cues[playbackSoundingLanding] ?? null;
  const currentStaff: StaffCue = visiblePhase === "playing"
    ? playbackCue?.staff ?? "silence"
    : handProgress.nextStaff;
  const handCueVerb = visiblePhase === "playing" ? playbackCue == null ? "Between sounds" : playbackCue.kind === "carry" ? "Held into frame" : "Sounding now"
    : visiblePhase === "complete" ? "Route complete"
      : canProbe ? "Next landing" : "Opening landing";
  const centralInstruction = isDemo
    ? gathering ? "Watch the keys gather into one chord." : (kiosk ? demoProbes[demoStep - 1]?.caption.replace("The compass asks for one more.", "The Chord hint asks for one more note.") : demoProbes[demoStep - 1]?.caption) ?? "Follow the highlighted hint after each try."
    : hintsPaused
    ? "Your keys can still glow, but pitch hints are paused. Resume capture to keep searching. Your found attacks are kept."
    : gathering ? `${gatherSummary} Repeating a key does not add another chord member.`
    : visiblePhase === "playing"
    ? "Listen again without losing your finds, or press Stop to probe now. Keys played during reference playback do not count."
    : visiblePhase === "searching"
      ? feedback?.status === "caught"
        ? twoHand ? `That score landing is secure. The next belongs to ${staffLabel(handProgress.nextStaff).toLowerCase()}.` : "That attack is found; its chip now shows the score-authored staff. Hold the accepted sound, then search for the next relationship."
        : "Wrong probes do not consume a slot or erase earlier progress. Look down at your hands for as long as you need."
      : visiblePhase === "complete" && !listeningOnly
        ? "The route is found. Practice again starts a fresh pass immediately; listening again also opens a new pass. No notation opens automatically."
        : listeningOnly
          ? tooDense ? "Choose a shorter window to probe this frame, or listen to its complete texture."
            : "This layer has no new attack to match. You can listen to its holds and rests, change the layer, or select another start."
          : "Play a fresh key attack to begin. Listening to the reference is optional; Stop always returns to probing.";

  const searchControls = <div className={cx(styles.controls, twoHand && styles.twoHandControls)}>
        <label><span>Window length</span><select value={timeSpan} onChange={(event) => { prepareTargetChange("Same starting point. Probe the resized window now, or listen first."); setTimeSpan(event.target.value as EarSearchTimeSpan); }}><option value="half-bar">½ bar · short</option><option value="one-bar">1 bar · medium</option><option value="two-bars">2 bars · long</option></select></label>
        {twoHand ? <label><span>Target texture</span><select value={voice} onChange={(event) => { prepareTargetChange(); setVoice(event.target.value as EarSearchVoice); }}><option value="staff-anchors">One anchor per staff</option><option value="full">All written keys</option></select></label> : <>
          <label><span>Target notes</span><select value={voice} onChange={(event) => { prepareTargetChange("Target notes changed at the same start. Only this reduction is required; probes are ready now."); setVoice(event.target.value as EarSearchVoice); }}><option value="upper">{isStandalone || kiosk ? "Top notes" : "Top note each landing"}</option><option value="bass">{isStandalone || kiosk ? "Bottom notes" : "Bottom note each landing"}</option><option value="full">Full texture</option></select></label>
          <label><span>Score staff</span><select value={practiceHand} onChange={(event) => { const next = event.target.value as PracticeHand; prepareTargetChange(`Same phrase timeline · ${next === "right" ? "upper" : next === "left" ? "lower" : "both"}-staff layer selected. Only this layer is required; probes are ready now.`); setPracticeHand(next); }}><option value="both">Both staffs</option><option value="right">Upper staff</option><option value="left">Lower staff</option></select></label>
        </>}
        <label><span>Hints</span><select value={hintMode} onChange={(event) => setHintMode(event.target.value as HintMode)}><option value="compass">{isStandalone || kiosk ? "Compass" : "Beginner compass"}</option><option value="blind">Progress only</option></select></label>
      </div>;
  const soundControls = <>
        {soundChoice ? <label><span>Sound</span><select value={sound} aria-label="Sound Finder sound" onChange={(event) => {
          const next = parseSoundFinderSound(event.target.value);
          setSound(next);
          try { window.sessionStorage.setItem(SOUND_FINDER_SOUND_STORAGE_KEY, next); }
          catch { /* The choice still works in memory without storage. */ }
        }}>{SOUND_FINDER_SOUNDS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label> : null}
        <label><span>{isStandalone || kiosk ? "Volume" : "Frame + hint level"} · {referenceVolume}%</span><input type="range" min={0} max={100} value={referenceVolume} aria-label="Sound Finder frame and hint level" aria-valuetext={`${referenceVolume} percent`} onChange={(event) => { const value = Number(event.target.value); setReferenceVolume(value); const context = audioContextRef.current; const master = audioMasterRef.current; if (context && master && context.state !== "closed") master.gain.setTargetAtTime(referenceGain(value), context.currentTime, .025); }} /></label>
        <label><span>Tempo · {tempoPercent}%</span><input type="range" min={45} max={100} step={1} value={tempoPercent} aria-label="Hidden phrase tempo" aria-valuetext={`${tempoPercent} percent of score tempo`} onChange={(event) => { prepareTargetChange(); setTempoPercent(Number(event.target.value)); }} /></label>
        {gathersTexture ? <label title="Time from the first played key, separate from live HUD grouping. Saved for this tab; rhythm is not graded."><span>Chord gather</span><select value={clusterWindow} onChange={(event) => changeGatherWindow(parseEarSearchChordWindow(event.target.value))}>{EAR_SEARCH_CHORD_WINDOWS.map((windowMs) => <option key={windowMs} value={windowMs}>{windowMs === 300 ? "Close" : windowMs === 600 ? "Forgiving" : "Slow build"} · {windowMs} ms</option>)}</select></label> : null}
  </>;
  const exactMap = <>
      {revealed ? <section className={cx(styles.revealDrawer, kiosk && styles.kioskReveal)} role={kiosk ? "region" : "dialog"} aria-modal={kiosk ? undefined : true} aria-labelledby="ear-search-reveal-title" onKeyDown={handleRevealKeyDown}>{kiosk
        // The kiosk's Reveal button turns into Close in the same place, so the map needs no header of its own.
        ? <h4 id="ear-search-reveal-title" className="sr-only">Exact map</h4>
        : <header><div><span>Chosen disclosure · after listening</span><h4 id="ear-search-reveal-title">Connect the remembered sound to exact semitone places.</h4></div><button ref={revealCloseRef} type="button" onClick={() => closeReveal()}>Close exact map</button></header>}<RevealedMap notes={searchLandings.map((landing) => ({ ...landing, timelineIndex: (timelineLandings.find((item) => item.id === landing.id)?.timelineIndex ?? 0) + 1 }))} timelineLength={timelineTotal} showConventions={showConventions} showStaff explain={!kiosk} /></section> : null}
  </>;
  const announcements = <>
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{hintsPaused ? `Capture paused. Resume hints to update feedback. ${matched} of ${total} landings remain secure.` : gathering ? gatherSummary : listeningOnly && visiblePhase === "complete" ? tooDense ? `Full frame heard. ${targetLandings.length} attacks exceed the ${EAR_SEARCH_MAX_LANDINGS}-attack search limit; choose a shorter frame.` : "Full frame heard. This selected staff has no new attack to search." : feedbackAnnouncement(feedback, matched, total, Boolean(evaluation?.complete), visiblePhase, hintMode, evaluation?.probeCount ?? 0, primaryCue)}{twoHand && !hintsPaused && visiblePhase !== "complete" ? ` ${handCueVerb}: ${staffLabel(currentStaff)}. Pitch remains hidden.` : ""}</p>
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{canProbe && hintMode !== "blind" ? futureEchoAnnouncement : ""}</p>
  </>;
  const frameStepper = <div className={styles.chunkStepper}><button type="button" disabled={safeChunkIndex <= 0} onClick={() => { prepareTargetChange(); setChunkIndex(Math.max(0, safeChunkIndex - 1)); }} aria-label="Previous frame start">←</button><select aria-label="Frame start" title="Fixed half-bar starts; window length does not change these numbers" value={safeChunkIndex} onChange={(event) => { prepareTargetChange(); setChunkIndex(Number(event.target.value)); }}>{chunks.map((candidate, index) => <option key={candidate.ordinal} value={index}>{isStandalone || kiosk
    ? <>Bar {candidate.measureNumbers[0] ?? candidate.sourceStartMeasureIndex + 1}{candidate.startHalf === 0 ? " · 1st" : " · 2nd"}</>
    : <>Start {formatEarSearchFrameStart(candidate)}</>}</option>)}</select><button type="button" disabled={safeChunkIndex >= chunks.length - 1} onClick={() => { prepareTargetChange(); setChunkIndex(Math.min(chunks.length - 1, safeChunkIndex + 1)); }} aria-label="Next frame start">→</button></div>;

  const chooseChunk = (index: number) => { prepareTargetChange(); setChunkIndex(index); };
  const frameOption = (candidate: (typeof chunks)[number]) => `Bar ${candidate.measureNumbers[0] ?? candidate.sourceStartMeasureIndex + 1}${candidate.startHalf === 0 ? " · 1st" : " · 2nd"}`;
  // Kiosk: the rail is the main way to choose a bar; this is the compact fallback.
  const framePicker = <select className={styles.framePicker} aria-label="Practice from" value={safeChunkIndex} onChange={(event) => chooseChunk(Number(event.target.value))}>
    {chunks.map((candidate, index) => <option key={candidate.ordinal} value={index}>{frameOption(candidate)}</option>)}
  </select>;

  const foundNotesToggle = <label className={styles.settingsToggle}>
    <input type="checkbox" checked={showFoundNotes} onChange={(event) => {
      const next = event.target.checked;
      setShowFoundNotes(next);
      try { window.sessionStorage.setItem(FOUND_NOTES_STORAGE_KEY, next ? "1" : "0"); }
      catch { /* The choice still works in memory without storage. */ }
    }} />
    <span><strong>Show found notes on the staff</strong><small>{pitchSettings.mode === "staff" && pitchSettings.staffFlash
      ? "Each time the staff flashes, it shows the real notes of the sounds you have found."
      : "Turn on Staff flash in Visuals to see the staff."}</small></span>
  </label>;
  const revealButton = <button ref={revealButtonRef} type="button" className={styles.revealButton} disabled={visiblePhase === "playing" || !searchLandings.length} aria-pressed={revealed}
    onKeyDown={(event) => { if (revealed && event.key === "Escape") { event.preventDefault(); closeReveal(false); } }}
    onClick={() => revealed ? closeReveal(false) : setRevealed(true)}>{revealed ? kiosk ? "Close" : "Hide exact map" : kiosk ? "Reveal" : "Reveal exact map"}</button>;

  const demoControls = <>
      {evaluation?.complete ? <button type="button" className={styles.listenButton} onClick={() => {
        disposeAudio();
        demoButtonRef.current?.focus();
        beginProbeSearch(DEMO_NOTICE, true);
      }}>Replay demo</button> : null}
      <button ref={demoButtonRef} type="button" className={styles.stopButton} onClick={onToggleDemo}>{evaluation?.complete ? "Exit demo" : "Stop demo"}</button>
  </>;

  if (standalone) {
    const playing = visiblePhase === "playing";
    const lastProbe = clusters.at(-1);
    // The staff only sees the player's attempt. Never send it a reference cue,
    // even while a single hidden sound is being played as a hint.
    const latestKey = events.at(-1);
    const exploring = evaluation?.complete && latestKey && latestKey.id !== lastProbe?.id;
    const played = playing ? [] : gathering ? tracker!.pendingAttacks.map((attack) => attack.note)
      : exploring ? (activeNotes.length ? activeNotes : [latestKey.note])
      : feedback && lastProbe ? lastProbe.notes : activeNotes;
    const cue = hintsPaused ? pausedCue
      : playing ? { title: "Listen to the phrase", body: "Play it back when the sound ends." }
      : listeningOnly ? { title: tooDense ? "Choose a shorter window" : "No new notes here", body: "Listen or move to another part of the score." }
      : gathering ? { title: "Gathering keys…", body: "Play the rest of the chord." }
      : evaluation?.complete ? { title: "Phrase found", body: "Play it again or move to the next phrase." }
      : !feedback ? matched ? { title: "Find the next sound", body: "Listen, then try it on the keys. Take your time." } : PLAY_TO_START
      : feedback.status === "caught" ? { title: "✓ Match", body: "Now find the next sound." }
      : hintMode === "blind" ? { title: "Try again", body: "Tap a number to hear that sound again." }
      : primaryCue === "texture" ? labelledHint("Chord", chordHint(feedback))
      : primaryCue === "place" ? labelledHint("Octave", octaveHint(feedback))
      : primaryCue === "interval" ? labelledHint("Interval", intervalHint(feedback, matched))
      : labelledHint("Direction", directionHint(feedback));
    const feedbackArrow = !hintsPaused && feedback?.status === "searching" && hintMode === "compass" && (primaryCue === "direction" || primaryCue === "place")
      ? feedback.pitchDirection === "higher" ? "↑ " : feedback.pitchDirection === "lower" ? "↓ " : "" : "";

    return <main className={cx(styles.palette, focus.frame)} hidden={view === "suspended"} data-demo={isDemo || undefined}>
      <div className={focus.desk}>
        <header className={focus.header}>
          <h1><svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round">
            <path d="M3 12v4m5-9v14M14 3v22m6-16v10m5-8v6"/>
          </svg>Sound Finder</h1>
          {isDemo ? demoControls : <>
            {demoButton}
            <SoundFinderOptions>
              {searchControls}
              <div className={focus.levels}>{soundControls}</div>
              <div className={focus.input}>{standalone.input}</div>
            </SoundFinderOptions>
          </>}
        </header>
        <div className={focus.song}>
          <div><h2 title={scoreTitle === imported.title ? imported.fileName : undefined}>{scoreTitle}</h2>
            {isDemo ? <p>Silent demo</p> : null}
          </div>
          {isDemo ? <span>{demoStep} / {demoProbes.length} tries</span> : scorePicker}
        </div>
        {fileState === "loading" || fileState === "error" ? <p role={fileState === "error" ? "alert" : "status"}>{fileNotice}</p> : null}
        {!isDemo && <div className={focus.transport}>
          <button type="button" className={focus.listen} disabled={!chunk || !referencePlan || referencePlan.totalDurationMs <= 0}
            onClick={playing ? stopReferenceAndProbe : () => void playReference()}>
            <span aria-hidden="true">{playing ? "■" : "▶"}</span>{playing ? "Stop" : "Listen"}
          </button>
          {frameStepper}
          {playing && <progress aria-label="Phrase playback" value={playbackProgress} max={1} />}
        </div>}
        {NOTICE_PROBLEM.test(audioNotice) && <p role="alert">{audioNotice}</p>}
        <div className={focus.staff}>
          <SoundFinderStaff notes={played} />
        </div>
        <div className={focus.feedback} data-success={feedback?.status === "caught"}>
          <strong>{feedbackArrow}{cue.title}</strong>
          {isDemo || cue.body ? <p>{isDemo ? centralInstruction : cue.body}</p> : null}
          {hintsPaused && <button type="button" onClick={onResumeCapture}>Resume capture</button>}
        </div>
        <div className={focus.phrase}>
          <div className={focus.status}>
            {!isDemo && !listeningOnly && <>
              <button type="button" disabled={playing} onClick={resetSearch}>{evaluation?.complete ? "Practice again" : "Reset"}</button>
              <button ref={revealButtonRef} type="button" disabled={playing} aria-haspopup="dialog" onClick={() => setRevealed(true)}>Reveal</button>
            </>}
          </div>
          <ol ref={memoryListRef} aria-label={isDemo ? "Phrase progress" : "Tap a number to hear one sound"}>
            {timelineLandings.map(({ id, landing, targetIndex, timelineIndex }) => {
              const caught = targetIndex != null && targetIndex < matched;
              const current = targetIndex === matched && canProbe;
              const echo = canProbe && hintMode !== "blind" && futureEchoes.some((entry) => entry.landingId === id);
              const symbol = !landing ? "—" : auditioningAttackId === id ? "♪" : caught ? "✓" : echo ? "↗" : timelineIndex + 1;
              const label = timelineStoneLabel(timelineIndex, targetIndex, matched, canProbe, !landing);
              return <li key={id} data-found={caught} data-echo={echo} aria-current={current ? "step" : undefined}>
                {landing && !isDemo
                  ? <button type="button" aria-label={`Hear sound ${timelineIndex + 1}. ${label}`} disabled={playing} onClick={() => void playAttackHint(landing, timelineIndex)}>{symbol}</button>
                  : <span aria-label={label}>{symbol}</span>}
              </li>;
            })}
          </ol>
          {!isDemo && timelineTotal > 0 && <p>Tap a number to hear one sound.</p>}
        </div>
        {!isDemo && <SoundFinderKeys onKey={standalone.onKey} played={played} disabled={playing || hintsPaused} connected={standalone.connected} />}
        {revealed && <section className={styles.revealDrawer} role="dialog" aria-modal="true" aria-labelledby="answers-heading" onKeyDown={handleRevealKeyDown}>
          <header>
            <div><span>Phrase notes</span><h4 id="answers-heading">Tap a sound to hear it again.</h4></div>
            <button ref={revealCloseRef} type="button" onClick={() => closeReveal()}>Close</button>
          </header>
          <ol className={focus.answers}>
            {timelineLandings.map(({ id, landing, timelineIndex }) => landing && <li key={id}>
              <button type="button" onClick={() => void playAttackHint(landing, timelineIndex)}>
                <span>{auditioningAttackId === id ? "♪" : "▶"} Sound {timelineIndex + 1}</span>
                <span>{landing.notes.map(midiLabel).join(" + ")}</span>
              </button>
            </li>)}
          </ol>
        </section>}
        {announcements}
      </div>
    </main>;
  }

  // Kiosk: the whole song as bar rows of chips, a box around the bars in the
  // current window, and chips filled in as they are found.
  const windowIds = new Set(targetLandings.map((landing) => landing.id));
  const timelineById = new Map(timelineLandings.map((item) => [item.id, item]));
  const songIds = songFound[foundKey] ?? new Set<string>();
  const caughtNow = (id: string) => { const targetIndex = timelineById.get(id)?.targetIndex; return targetIndex != null && targetIndex < matched; };
  const windowBar = (measureIndex: number) => Boolean(chunk && measureIndex >= chunk.sourceStartMeasureIndex && measureIndex <= chunk.sourceEndMeasureIndex);
  const firstWindowBar = songBars.findIndex((bar) => windowBar(bar.measureIndex));
  const lastWindowBar = songBars.findLastIndex((bar) => windowBar(bar.measureIndex));
  const songChip = (landing: EarSearchLanding) => {
    const item = timelineById.get(landing.id);
    if (!windowIds.has(landing.id) || !item) {
      return <li key={landing.id}><i className={styles.songChip} data-state={songIds.has(landing.id) ? "done" : "todo"} aria-hidden="true" /></li>;
    }
    const caught = caughtNow(landing.id);
    // Found on an earlier pass: keep its credit visible while this pass restarts.
    const earlier = !caught && songIds.has(landing.id);
    const current = item.targetIndex !== null && item.targetIndex === matched && !evaluation?.complete && canProbe;
    const futureEcho = canProbe && hintMode !== "blind" ? futureEchoes.find((echo) => echo.landingId === landing.id) : undefined;
    const auditioning = auditioningAttackId === landing.id;
    const glyph = auditioning ? "♪" : futureEcho ? futureEcho.targetNoteCount === 1 ? "↗" : `${futureEcho.matchedNoteCount}/${futureEcho.targetNoteCount}` : caught || earlier ? staffGlyph(landing.staff) : "▶";
    return <li key={landing.id}>
      <button type="button" className={styles.songChip} data-state={caught ? "found" : earlier ? "earlier" : current ? "current" : "hidden"} data-current={current && earlier ? "true" : undefined} data-staff={caught || earlier ? landing.staff : undefined}
        data-echo={futureEcho ? "true" : undefined} data-auditioning={auditioning ? "true" : undefined} aria-current={current ? "step" : undefined}
        disabled={visiblePhase === "playing"} onClick={() => void playAttackHint(landing, item.timelineIndex)}
        aria-label={`Play sound ${item.timelineIndex + 1} as an ear hint. ${timelineStoneLabel(item.timelineIndex, item.targetIndex, matched, canProbe)}.${earlier ? " Found earlier." : ""}${futureEcho ? ` ${futureEcho.matchedNoteCount} of ${futureEcho.targetNoteCount} of its notes were in your last try.` : ""}`}>{glyph}</button>
    </li>;
  };
  // Tap a bar to move the practice window there. Chips inside the window stay
  // ear-hint buttons above the bar's own tap target.
  const kioskPlayButton = visiblePhase === "playing"
    ? <button type="button" className={styles.stopButton} onClick={stopReferenceAndProbe}><span aria-hidden="true">■</span>Stop</button>
    : <button type="button" className={styles.listenButton} disabled={!chunk || !referencePlan || referencePlan.totalDurationMs <= 0} onClick={() => void playReference()}><span aria-hidden="true">▶</span><span className={styles.playLabel}>Play<span className={styles.playRest}> phrase to find</span></span></button>;
  // Kiosk: the main action heads the rail, above the score's title and bars.
  const songRail = <aside className={styles.songRail} aria-label="Song progress">
    {isDemo ? null : <div className={styles.kioskPlay}>{kioskPlayButton}</div>}
    <div className={styles.songHead}>{isDemo ? <span>Song</span> : <h3 id="ear-search-title" title={builtInScore ? undefined : scoreTitle}>{scoreTitle}</h3>}{isDemo ? null : framePicker}</div>
    <ol ref={songListRef} className={styles.songBars}>{songBars.map((bar, index) => {
      const inWindow = windowBar(bar.measureIndex);
      const start = chunks.findIndex((candidate) => candidate.sourceStartMeasureIndex === bar.measureIndex && candidate.startHalf === 0);
      const canJump = start >= 0 && start !== safeChunkIndex && !isDemo;
      return <li key={bar.measureIndex} data-window={inWindow || undefined} data-window-first={index === firstWindowBar || undefined} data-window-last={index === lastWindowBar || undefined} data-jump={canJump || undefined}>
        <span className={styles.barNumber}>{bar.measureNumber}</span>
        <ol aria-label={`Bar ${bar.measureNumber}`}>{bar.landings.length ? bar.landings.map(songChip) : <li><i className={styles.songChip} data-state="rest" aria-hidden="true">—</i></li>}</ol>
        {canJump ? <button type="button" className={styles.barJump} aria-label={`Practice from bar ${bar.measureNumber}`} onClick={() => chooseChunk(start)} /> : null}
      </li>;
    })}</ol>
    {isDemo || (targetLandings.length && !tooDense) ? null : <div className={styles.songFoot}>
      <small role="status">{!targetLandings.length ? "No new notes in this window. Listen, or choose other bars." : "Too many notes to search here. Choose a shorter window."}</small>
    </div>}
  </aside>;
  const kioskStatus = hintsPaused ? "Capture paused"
    : gathering ? `Gathering · ${gatheringKeys} note${gatheringKeys === 1 ? "" : "s"}`
      : visiblePhase === "playing" ? `Listening · ${Math.round(playbackProgress * 100)}%`
        : visiblePhase === "complete" ? listeningOnly ? tooDense ? "Too many notes · choose a shorter window" : "No new notes in this window" : "All found in this window"
          : "";
  const hintsHead = <div className={styles.hintsHead}>
    {visiblePhase === "playing" ? <div className={styles.hintsProgress} role="progressbar" aria-label="Hidden reference playback" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(playbackProgress * 100)}><i style={{ width: `${playbackProgress * 100}%` }} /></div> : null}
    <strong>{kioskStatus}</strong>
    {isDemo ? null : <span className={styles.inputReceipt} data-input-active={activeNotes.length > 0 || gathering} aria-label={inputReceipt}>{inputReceipt}</span>}
    {hintsPaused && !isDemo ? <button type="button" className={styles.resumeHintsButton} onClick={onResumeCapture}>Resume hints</button> : null}
    <small role="status" aria-live="polite" className={hintsPaused || gathering || !NOTICE_PROBLEM.test(audioNotice) ? "sr-only" : undefined}>{hintsPaused ? "Capture paused." : gathering ? gatherSummary : audioNotice}</small>
  </div>;
  const blind = hintMode === "blind";
  // A find flashes every hint card and the centre green, then they fade back.
  // The parity swaps between two identical animations so each find restarts it.
  const justFound = feedback?.status === "caught" && !hintsPaused && !gathering;
  const foundFlash = justFound ? (matched % 2 ? "a" : "b") : undefined;
  const hintCard = (className: string, label: string, icon: ReactNode, cue: Hint, primary: boolean, tertiary = false) => <article className={className}
    data-active={Boolean(feedback) && !blind} data-primary={primary} aria-current={primary ? "step" : undefined} data-found-flash={foundFlash} data-tertiary={tertiary || undefined}>
    <b className={styles.cueGlyph} aria-hidden="true">{icon}</b>
    <span>{label}{primary ? <em className={styles.nextMove}>Next move</em> : null}</span>
    {/* Before the first try every card says "Play a note to start", with hints on or off. */}
    <strong>{visibleHintCard(cue, blind, attempts).title}</strong>
    {visibleHintCard(cue, blind, attempts).body ? <small>{visibleHintCard(cue, blind, attempts).body}</small> : null}
  </article>;
  const pointing = chordCountMismatch || blind ? "neutral" : feedback?.pitchDirection === "higher" ? "up" : feedback?.pitchDirection === "lower" ? "down" : "neutral";
  // The one place that says whether the current sound is found: the centre.
  const foundState = hintsPaused ? "paused" : visiblePhase === "playing" ? "listening"
    : visiblePhase === "complete" && !listeningOnly ? "all-found"
      : gathering ? "gathering" : justFound ? "found" : feedback ? "not-found" : "waiting";
  const foundLabel = { paused: "Paused", listening: "Listen", "all-found": "All found", gathering: "…", found: "Found", "not-found": "Not found", waiting: "" }[foundState];
  const kioskCompass = <div className={cx(styles.compass, styles.kioskCompass, blind && styles.isBlind)} role="group" aria-label="Hints">
    {hintCard(styles.placeChannel, "Octave", <HintIcon kind="octave" />, octaveCue, primaryCue === "place")}
    {hintCard(styles.directionChannel, "Direction", <HintIcon kind="direction" pointing={pointing} />, directionCue, primaryCue === "direction")}
    <div className={styles.soundCore} data-found-state={foundState} data-found-flash={foundFlash} aria-hidden="true">
      {foundState === "found" || foundState === "all-found" ? <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg> : null}
      <b>{foundLabel}</b>
    </div>
    {hintCard(styles.intervalChannel, "Interval", <HintIcon kind="interval" />, intervalCue, primaryCue === "interval")}
    {gathersTexture ? hintCard(styles.collectionChannel, "Chord", <HintIcon kind="chord" />, fourthCue, primaryCue === "texture")
      : hintCard(styles.collectionChannel, "Scale", <HintIcon kind="scale" />, fourthCue, false, true)}
  </div>;
  const foundSlots: FoundStaffSlot[] = searchLandings.map((landing, index) => ({ id: landing.id, notes: index < matched ? landing.notes : null }));

  return <section className={cx(styles.shell, twoHand && styles.twoHandShell)} aria-labelledby="ear-search-title" data-phase={visiblePhase} data-mode={mode} data-capture-paused={frozen} data-demo={isDemo || undefined} data-sound-finder={kiosk ? "kiosk" : undefined}>
    {kiosk ? <KioskStaffLayer slots={foundSlots} showFound={showFoundNotes} hidden={revealed} /> : null}
    {/* Kiosk: Reveal sits in the toolbar's one slim bar, Play phrase to find
        and the title head the song rail, and Reset, Demo and Settings sit in
        the menu. */}
    {kiosk && isDemo ? <KioskSlot slot={KIOSK_BAR_SLOT}><div className={styles.kioskBar}>
      <div className={styles.identity}><span>Visual demo</span><h3 id="ear-search-title">{scoreTitle}</h3></div>
      <div className={styles.kioskPlay}>{demoControls}</div>
    </div></KioskSlot> : kiosk ? <>
      <KioskSlot slot={KIOSK_BAR_SLOT}><div className={cx(styles.kioskBar, styles.kioskBarReveal)}>{revealButton}</div></KioskSlot>
      <KioskSlot slot={KIOSK_MENU_SLOT}><div className={styles.kioskMenuTools} role="group" aria-label="Sound Finder">
        {visiblePhase !== "playing" && !listeningOnly ? <button type="button" {...KIOSK_MENU_CLOSE} onClick={resetSearch}>{evaluation?.complete ? "Practice again" : "Reset"}</button> : null}
        <span {...KIOSK_MENU_CLOSE}>{demoButton}</span>
        <FinderSettings>{searchControls}<div className={styles.controls}>{soundControls}</div>{foundNotesToggle}<div className={styles.settingsScore}><span title={builtInScore ? undefined : scoreTitle}>Score · {scoreTitle}</span>{scorePicker}</div></FinderSettings>
      </div></KioskSlot>
    </> : isDemo ? <header className={styles.demoHeader}>
      <div className={styles.identity}><span>{kiosk ? "Visual demo" : "Sound Finder · Visual demo"}</span><h3 id="ear-search-title">{compact ? scoreTitle : imported.title}</h3></div>
      {demoControls}
    </header> : <header className={styles.commandDeck}>
      <div className={styles.identity}><span>{twoHand ? "Sound Finder · two-staff path" : "Sound Finder · untimed score phrase"}</span><h3 id="ear-search-title" title={`${imported.title} · ${imported.fileName}`}>{imported.title}</h3><p title="Start numbers mark fixed half-bar positions. Changing the window length keeps the same starting point.">Start {chunk ? formatEarSearchFrameStart(chunk) : "—"} · {timeSpanLabel(timeSpan)} window{clippedAtScoreEnd ? " · ends at score end" : ""} · {twoHand ? "staff route visible · pitch locked" : "pitch locked · pending staff hidden"}</p>{scorePicker}</div>
      {searchControls}
      <div className={styles.transport}>
        {frameStepper}
        {visiblePhase === "playing" ? <button type="button" className={styles.stopButton} onClick={stopReferenceAndProbe}>Stop</button> : <button type="button" className={styles.listenButton} disabled={!chunk || !referencePlan || referencePlan.totalDurationMs <= 0} onClick={() => void playReference()}>{hasHeard ? "Hear whole frame again" : "Hear hidden phrase"}</button>}
        {visiblePhase !== "playing" && !listeningOnly ? <button type="button" onClick={resetSearch}>{evaluation?.complete ? "Practice again" : "Reset probes"}</button> : null}
      </div>
    </header>}

    {fileState === "loading" || fileState === "error" ? <p className={styles.scoreImportNotice} role={fileState === "error" ? "alert" : "status"}>{fileNotice}</p> : null}

    {!chunks.length ? <div className={styles.noChunks}><strong>No score-time frame exists here.</strong><p>Try another score. Sound Finder keeps authored time and does not invent material outside it.</p></div> : <>
      {kiosk ? null : <div className={cx(styles.statusStrip, hintsPaused && styles.isCapturePaused)} data-gathering={gathering || undefined}>
        <span className={cx(styles.phaseLamp, styles[`phase_${hintsPaused ? "paused" : visiblePhase}`])} aria-hidden="true" />
        <div><div className={styles.statusHeading}><strong>{phaseTitle}</strong><span className={styles.inputReceipt} data-input-active={activeNotes.length > 0 || gathering} aria-label={inputReceipt}>{inputReceipt}</span></div><small role="status" aria-live="polite" className={kiosk && (hintsPaused || gathering || !NOTICE_PROBLEM.test(audioNotice)) ? "sr-only" : undefined}>{hintsPaused ? "Keyboard colors are live; no new probes are counted until capture resumes." : gathering ? gatherSummary : audioNotice}</small></div>
        {!isDemo ? <div className={styles.statusActions}>
          {hintsPaused ? <button type="button" className={styles.resumeHintsButton} onClick={onResumeCapture}>Resume hints</button> : null}
          {!kiosk && <a className={styles.focusLink} href="./sound-finder/">Staff view</a>}
          {demoButton}
        </div> : null}
      </div>}

      {/* The kiosk map leaves the bar usable, so only what it covers goes inert. */}
      <div className={cx(styles.stage, kiosk && styles.kioskStage)} inert={kiosk && revealed ? true : undefined}>
        {kiosk ? songRail : <aside className={cx(styles.memoryRail, styles.memoryRailDense, twoHand && styles.twoHandMemory)} aria-label={twoHand ? "Two-staff hidden phrase memory" : "Hidden phrase memory"} data-density="dense">
          <div><span>{twoHand ? "Two-staff route" : "Shared score clock"}</span><strong>{listeningOnly ? tooDense ? `${targetLandings.length} attacks · listening only` : "No new attack · listening only" : `${matched} / ${total} attacks found`}</strong>{kiosk ? null : <small><>{twoHand ? "↑ upper · ↓ lower · ↕ both together · — rest. Pitch stays hidden." : `${timelineTotal} written attack${timelineTotal === 1 ? "" : "s"}${staffRestCount ? ` · ${staffRestCount} rest${staffRestCount === 1 ? "" : "s"} in this layer` : ""} · ${restSpanCount} silence span${restSpanCount === 1 ? "" : "s"}. Staff appears only after a find.`} Select ▶ for an attack ear hint. Gold ↗ or n/m is a future echo, never credit.</></small>}{!targetLandings.length ? <small role="status">This frame has no new attack in the {practiceHand === "right" ? "upper" : practiceHand === "left" ? "lower" : "selected"} staff. Hear its holds and rests on the unchanged score clock.</small> : tooDense ? <small role="status">This frame exceeds the {EAR_SEARCH_MAX_LANDINGS}-attack search limit. Hear it intact, then choose a shorter time frame for probing.</small> : null}{twoHand ? <div className={styles.handTotals}>
            <span data-staff="upper" role="progressbar" aria-label="Upper staff landings caught" aria-valuemin={0} aria-valuemax={handProgress.upper.total} aria-valuenow={handProgress.upper.caught}><b>U</b><em>upper</em><strong>{handProgress.upper.caught}/{handProgress.upper.total}</strong></span>
            <span data-staff="lower" role="progressbar" aria-label="Lower staff landings caught" aria-valuemin={0} aria-valuemax={handProgress.lower.total} aria-valuenow={handProgress.lower.caught}><b>L</b><em>lower</em><strong>{handProgress.lower.caught}/{handProgress.lower.total}</strong></span>
          </div> : null}</div>
          <ol ref={memoryListRef}>{timelineLandings.length ? timelineLandings.map((item) => {
            const label = timelineStoneLabel(item.timelineIndex, item.targetIndex, matched, canProbe, item.isStaffRest);
            const caught = item.targetIndex !== null && item.targetIndex < matched;
            const current = item.targetIndex !== null && item.targetIndex === matched && !evaluation?.complete && canProbe;
            const showStaff = twoHand || caught;
            const visibleStaff = showStaff ? item.landing?.staff ?? "unknown" : item.isStaffRest ? "rest" : "hidden";
            const futureEcho = canProbe ? futureEchoes.find((echo) => echo.landingId === item.id) : undefined;
            const futureFraction = futureEcho ? `${futureEcho.matchedNoteCount}/${futureEcho.targetNoteCount}` : null;
            const auditioning = auditioningAttackId === item.id;
            const futureStyle = futureEcho ? ({
              "--future-strength": String(futureEcho.coverage),
              "--future-fill": `rgba(255, 209, 122, ${(.1 + futureEcho.coverage * .38).toFixed(3)})`,
              "--future-halo": `0 0 ${(7 + futureEcho.coverage * 14).toFixed(1)}px rgba(255, 209, 122, ${(.14 + futureEcho.coverage * .5).toFixed(3)})`,
            } as CSSProperties) : undefined;
            return <li key={item.id} data-staff={visibleStaff} data-future-echo={futureEcho ? "true" : undefined} data-auditioning={auditioning ? "true" : undefined} style={futureStyle} aria-label={item.isStaffRest ? label : undefined} className={cx(item.isStaffRest && styles.isRest, item.landing && styles.hasAttackButton, caught && styles.isCaught, current && styles.isCurrent)}>{item.landing ? <button type="button" className={styles.memoryChipButton} disabled={visiblePhase === "playing"} onClick={() => void playAttackHint(item.landing!, item.timelineIndex)} aria-label={`Play hidden attack ${item.timelineIndex + 1} as an ear hint.${futureEcho ? ` ${futureEcho.matchedNoteCount} of ${futureEcho.targetNoteCount} notes in this later attack were present in your last probe.` : ""}${showStaff ? ` ${staffLabel(item.landing.staff)}.` : ""}`}><i aria-hidden="true">{auditioning ? "♪" : futureEcho ? futureEcho.targetNoteCount === 1 ? "↗" : futureFraction : showStaff ? staffGlyph(item.landing.staff) : "▶"}</i><span className="sr-only">{futureEcho ? `${item.timelineIndex + 1} · future ${futureFraction} present` : showStaff ? `${item.timelineIndex + 1} · ${staffLabel(item.landing.staff)}` : `${item.timelineIndex + 1} · hear attack`}</span></button> : <><i aria-hidden="true">—</i><span className="sr-only">{`${item.timelineIndex + 1} · staff rest`}</span></>}</li>;
          }) : <li data-staff="rest" aria-label="Full frame rest; no written attack" className={styles.isRest}><i aria-hidden="true">—</i><span className="sr-only">full frame · rest</span></li>}</ol>
          <div className={styles.memoryFooter}><strong>{timeSpanLabel(timeSpan)}{kiosk ? "" : " score-time frame"}{twoHand && handProgress.shared.total ? ` · ${handProgress.shared.total} together` : ""}</strong>{kiosk ? null : <><span>{restSpanCount ? `${restSpanCount} silence span${restSpanCount === 1 ? "" : "s"} · ${(restDurationMs / 1_000).toFixed(1)} s at this tempo` : "Sound continues across the full frame"}</span><small><>{twoHand ? "Staff lanes come from the uploaded score. MIDI reports keys, not which hand pressed them. " : ""}No early, late, or tempo judgment. Leading, interior, and trailing rests plus written holds use the whole selected frame.</></small></>}</div>
        </aside>}

        <main className={cx(styles.compassField, twoHand && styles.twoHandCompassField)}>
          {kiosk ? hintsHead : <>
          {isDemo ? <div className={styles.playbackLine} role="progressbar" aria-label="Demo matches" aria-valuenow={matched} aria-valuemin={0} aria-valuemax={total}><i style={{ width: `${matched / total * 100}%` }} /><span>{matched} of {total} found</span></div>
          : <div className={styles.playbackLine} role="progressbar" aria-label="Hidden reference playback" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(playbackProgress * 100)}><i style={{ width: `${playbackProgress * 100}%` }} /><span>{hintsPaused ? "Capture paused · hints are held" : visiblePhase === "playing" ? `${Math.round(playbackProgress * 100)}% of ${timeSpanLabel(timeSpan)} · ${playbackCue ? playbackCue.kind === "carry" ? "held sound" : "new attack sounding" : "rest / silence"}` : visiblePhase === "complete" ? listeningOnly ? "whole score-time frame heard" : "all selected-staff attacks found" : hasHeard ? "whole frame heard · probing is ready" : canProbe ? "probes ready · reference optional" : "reference optional"}</span></div>}</>}
          {twoHand ? <div className={styles.handCue} data-staff={currentStaff ?? "complete"} role="group" aria-label={`${handCueVerb}: ${staffLabel(currentStaff)}. Pitch remains hidden.`}>
            <div className={styles.handLane} data-lane="upper" data-active={currentStaff === "upper" || currentStaff === "both"}><span>Upper staff</span><strong>written score lane</strong><small>{handProgress.upper.caught} of {handProgress.upper.total} caught</small></div>
            <div className={styles.handCueCore}><i aria-hidden="true">{staffGlyph(currentStaff)}</i><span>{handCueVerb}</span><strong>{staffLabel(currentStaff)}</strong><small>{currentStaff === "both" ? "One landing · gather both staff anchors" : currentStaff === "silence" ? "Hold the gap; the next pitch stays hidden" : currentStaff == null ? "Replay before revealing" : "Pitch remains hidden"}</small></div>
            <div className={styles.handLane} data-lane="lower" data-active={currentStaff === "lower" || currentStaff === "both"}><span>Lower staff</span><strong>written score lane</strong><small>{handProgress.lower.caught} of {handProgress.lower.total} caught</small></div>
          </div> : null}
          {kiosk ? kioskCompass : <div className={cx(styles.compass, hintMode === "blind" && styles.isBlind)}>
            <article className={styles.placeChannel} data-active={Boolean(feedback) && hintMode !== "blind" && !chordCountMismatch} data-primary={primaryCue === "place"} aria-current={primaryCue === "place" ? "step" : undefined} data-caught={feedback?.status === "caught"}><b className={styles.cueGlyph} aria-hidden="true">{hintMode === "blind" || chordCountMismatch ? "·" : placeGlyph(feedback)}</b><span>Place / octave{primaryCue === "place" ? <em className={styles.nextMove}>Next move</em> : null}</span><strong>{hintMode === "blind" ? "Held back" : chordCountMismatch ? "Chord shape first" : place.title}</strong><small>{hintMode === "blind" ? "Progress only mode withholds register proximity." : chordCountMismatch ? "Match the number of gathered keys before using chord-center or octave guidance." : place.body}</small></article>
            <article className={styles.directionChannel} data-active={Boolean(feedback) && hintMode !== "blind" && !chordCountMismatch} data-primary={primaryCue === "direction"} aria-current={primaryCue === "direction" ? "step" : undefined} data-caught={feedback?.status === "caught"}><b className={styles.cueGlyph} aria-hidden="true">{hintMode === "blind" || chordCountMismatch ? "·" : directionGlyph(feedback)}</b><span>Pitch direction{primaryCue === "direction" ? <em className={styles.nextMove}>Next move</em> : null}</span><strong>{hintMode === "blind" ? "Held back" : chordCountMismatch ? "Chord shape first" : direction.title}</strong><small>{hintMode === "blind" ? "No higher/lower cue in this mode." : chordCountMismatch ? "A partial chord's center can point the hand the wrong way, so this cue waits." : direction.body}</small></article>
            <div className={styles.soundCore} aria-hidden="true"><i /><i /><i /><b>{hintsPaused ? "paused" : gathering ? "gather" : visiblePhase === "playing" ? "listen" : visiblePhase === "complete" ? "found" : visiblePhase === "searching" ? "probe" : "ready"}</b></div>
            <article className={styles.intervalChannel} data-active={Boolean(feedback) && hintMode !== "blind"} data-primary={primaryCue === "interval" || primaryCue === "texture"} aria-current={primaryCue === "interval" || primaryCue === "texture" ? "step" : undefined} data-caught={feedback?.status === "caught"}><b className={styles.cueGlyph} aria-hidden="true">{hintMode === "blind" ? "·" : chordCountMismatch ? textureGlyph(feedback) : intervalGlyph(feedback)}</b><span>{hintMode === "blind" ? "Relationship feedback" : chordCountMismatch ? "Chord key count first" : "Relationship from last caught landing"}{primaryCue === "interval" || primaryCue === "texture" ? <em className={styles.nextMove}>Next move</em> : null}</span><strong>{hintMode === "blind" ? "Held back" : chordCountMismatch ? texture.title : interval.title}</strong><small>{hintMode === "blind" ? "No contour or width cue in this mode." : chordCountMismatch ? texture.body : kiosk ? `${interval.body}${gathersTexture && texture.title !== interval.title ? ` · ${texture.title}` : ""}` : `${interval.body}${gathersTexture ? ` Texture: ${texture.title}. ${texture.body}` : ""}`}</small></article>
            <article className={styles.collectionChannel} data-active={Boolean(feedback) && hintMode !== "blind" && !chordCountMismatch} data-tertiary="true" data-caught={feedback?.status === "caught"}><b className={styles.cueGlyph} aria-hidden="true">{hintMode === "blind" || chordCountMismatch ? "·" : collectionGlyph(feedback)}</b><span>Collection context</span><strong>{hintMode === "blind" ? "Held back" : chordCountMismatch ? "Wait for chord shape" : collectionCue.title}</strong><small>{hintMode === "blind" ? "No local collection cue in this mode." : chordCountMismatch ? "Collection membership is secondary until the gathered key count matches." : collectionCue.body}</small></article>
          </div>}
          {kiosk && !isDemo ? null : <div className={styles.centralInstruction}><strong>{phaseTitle}</strong><p>{centralInstruction}</p></div>}
        </main>

        {kiosk ? null : <aside className={styles.probeDock}>
          <div><span>Recent probes</span><strong>{hintsPaused ? "Capture paused · no new probes counted" : gathering ? `${gatheringKeys} played key${gatheringKeys === 1 ? "" : "s"} gathering · not yet judged` : listeningOnly ? "Listen to this frame; no probe target is active" : clusters.length ? `${evaluation?.probeCount ?? clusters.length} explored · latest ${clusters.length} shown` : twoHand ? "Waiting for keyboard probes" : "Waiting for your hands"}</strong>{kiosk ? null : <small>{listeningOnly ? "A rest-only or over-dense frame remains audible and navigable instead of disappearing." : "The latest 64 probes stay visible; caught progress persists independently and seconds between probes do not matter."}</small>}</div>
          <ol>{clusters.slice(-8).map((cluster, index) => <li key={`${cluster.id}-${index}`} className={accepted.has(cluster.id) ? styles.isAccepted : undefined}><i aria-hidden="true">{accepted.has(cluster.id) ? "✓" : "·"}</i><div><strong>{accepted.has(cluster.id) ? "caught" : "exploring"}</strong><small>{cluster.notes.length > 1 ? `${cluster.notes.length} played keys together` : "one played key"}</small></div></li>)}</ol>
          {kiosk ? null : isDemo ? <div className={styles.probeRules}><p>Choose which notes, colors, and staff lines flash in the <b>Visuals</b> menu.</p></div>
            : <div className={styles.probeRules}><p><b>Sound:</b> your piano or DAW</p><p><b>Data:</b> attacks only</p><p><b>Clock:</b> deliberately ignored</p><p><b>{twoHand ? "Staff:" : "Meaning:"}</b> {twoHand ? "from MusicXML, never inferred from MIDI pitch" : "separate cues, never a musicality score"}</p></div>}
        </aside>}
      </div>

      {!isDemo && !kiosk && <footer className={styles.footerDeck}>
        <div><strong>MIDI remains silent.</strong><span>Only explicit frame and chip ear-hint controls create sound. {twoHand ? "Upper/lower labels describe the score; MIDI cannot see which physical hand played. " : ""}Sustain and held keys do not become new attacks.</span></div>
      {soundControls}
        {revealButton}
      </footer>}

      {exactMap}
      {announcements}
    </>}
  </section>;
}
