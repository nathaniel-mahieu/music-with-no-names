"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { getPitchClassColor, PITCH_CLASS_COLORS } from "@/lib/piano-pitch-color";
import { GRAND_STAFF_LINES, pitchStaffLedgerSteps, pitchStaffStep } from "@/lib/piano-pitch-staff";
import { DEFAULT_PITCH_VISUAL_SETTINGS, PITCH_VISUAL_SETTINGS_STORAGE_KEY, normalizePitchVisualSettings, parsePitchVisualSettings, serializePitchVisualSettings, type PitchVisualSettings } from "@/lib/piano-pitch-visual-settings";
import { SiteHumMonitor } from "./SiteHumMonitor";
import styles from "./PitchVisuals.module.css";

const STAFF_NOTES = Array.from({ length: 128 }, (_, midi) => ({
  midi, ...getPitchClassColor(midi), step: pitchStaffStep(midi), ledgerSteps: pitchStaffLedgerSteps(midi),
}));
// A convex, note-shaped lens: a readable center with long, pointed shoulders.
const TAPERED_NOTE_PATH = "M0 16 C180 16 400 0 500 0 C600 0 820 16 1000 16 C820 16 600 32 500 32 C400 32 180 16 0 16Z";
const EDGE_RIM_SLOTS = 12;

type MidiVisualEvent = { data: Uint8Array };
type MidiVisualInput = {
  addEventListener?: (type: "midimessage", listener: (event: MidiVisualEvent) => void) => void;
  removeEventListener?: (type: "midimessage", listener: (event: MidiVisualEvent) => void) => void;
};
type PitchVisualContextValue = {
  settings: PitchVisualSettings;
  setSettings: (settings: PitchVisualSettings) => void;
  flashNotes: (notes: readonly number[]) => void;
  clearFlashes: () => void;
  setPianoActive: (active: boolean) => void;
  rememberMidiInput: (input: MidiVisualInput | null) => void;
  suppressHumForReference: (durationMs: number) => void;
  /** Hear each staff flash as it starts, so a page can draw its own marks on it. */
  subscribeStaffFlash: (listener: (notes: readonly number[]) => void) => () => void;
  /** Hear each note-marker flash as it starts (staff layout with Tapered note flash on). */
  subscribeNoteFlash: (listener: (notes: readonly number[]) => void) => () => void;
  /** Called whenever the page clears its flashes (tab change, hidden trial, settings), so layers outside the provider clear with it. */
  subscribeClearFlashes: (listener: () => void) => () => void;
  /** How long a played note and its staff stay on screen. A page may hold them longer. */
  setNoteHoldScale: (scale: number) => void;
};
/** A played note and its staff flash last this long at scale 1 (330 ms with reduced motion). */
export const NOTE_FLASH_MS = 820;
export const NOTE_FLASH_REDUCED_MS = 330;
const PitchVisualContext = createContext<PitchVisualContextValue | null>(null);

// Saved visual settings, read from storage once on the client and then kept in
// memory so changes still apply when storage is blocked. The server and the
// hydrating render use the defaults.
let storedSettings: PitchVisualSettings | null = null;
const settingsListeners = new Set<() => void>();

function getStoredSettings() {
  if (!storedSettings) {
    try { storedSettings = parsePitchVisualSettings(window.localStorage.getItem(PITCH_VISUAL_SETTINGS_STORAGE_KEY)); }
    catch { storedSettings = DEFAULT_PITCH_VISUAL_SETTINGS; /* The initial defaults remain usable without storage. */ }
  }
  return storedSettings;
}

function getServerSettings() {
  return DEFAULT_PITCH_VISUAL_SETTINGS;
}

function publishSettings(settings: PitchVisualSettings) {
  storedSettings = settings;
  settingsListeners.forEach((listener) => listener());
}

export function usePitchVisuals() {
  const value = useContext(PitchVisualContext);
  if (!value) throw new Error("Pitch visuals require PitchVisualProvider");
  return value;
}

function StaffLines() {
  return <>
    {GRAND_STAFF_LINES.map(({ midi, step, clef }) => <i key={midi} data-clef={clef} data-staff-step={step} style={{ "--pitch-staff-position": step } as CSSProperties} />)}
    <span className={`${styles.clef} ${styles.treble}`}>𝄞</span>
    <span className={`${styles.clef} ${styles.bass}`}>𝄢</span>
  </>;
}

/** One shared staff for key flashes and opt-in voice, outside the HUD stacking contexts. */
export function PitchVisualProvider({ children }: { children: ReactNode }) {
  const [humListening, setHumListening] = useState(false);
  const settingsRef = useRef<PitchVisualSettings>(DEFAULT_PITCH_VISUAL_SETTINGS);
  const foregroundStaffRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const edgeGlowRef = useRef<HTMLDivElement>(null);
  const edgeRimRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLDivElement>(null);
  const nameAnimationsRef = useRef(new Map<number, Animation>());
  const pianoActiveRef = useRef(false);
  const midiCleanupRef = useRef<(() => void) | null>(null);
  const midiInputRef = useRef<MidiVisualInput | null>(null);
  const suppressHumUntilRef = useRef(0);
  const staffFlashListenersRef = useRef(new Set<(notes: readonly number[]) => void>());
  const noteFlashListenersRef = useRef(new Set<(notes: readonly number[]) => void>());
  const subscribeNoteFlash = useCallback((listener: (notes: readonly number[]) => void) => {
    noteFlashListenersRef.current.add(listener);
    return () => { noteFlashListenersRef.current.delete(listener); };
  }, []);
  const noteHoldScaleRef = useRef(1);
  const setNoteHoldScale = useCallback((scale: number) => {
    noteHoldScaleRef.current = Number.isFinite(scale) && scale > 0 ? scale : 1;
  }, []);
  const subscribeStaffFlash = useCallback((listener: (notes: readonly number[]) => void) => {
    staffFlashListenersRef.current.add(listener);
    return () => { staffFlashListenersRef.current.delete(listener); };
  }, []);
  const clearListenersRef = useRef(new Set<() => void>());
  const subscribeClearFlashes = useCallback((listener: () => void) => {
    clearListenersRef.current.add(listener);
    return () => { clearListenersRef.current.delete(listener); };
  }, []);

  const suppressHumForReference = useCallback((durationMs: number) => {
    if (Number.isFinite(durationMs) && durationMs > 0) {
      suppressHumUntilRef.current = Math.max(suppressHumUntilRef.current, performance.now() + durationMs);
    }
  }, []);

  const isTrainerReferencePlaying = useCallback(() => performance.now() < suppressHumUntilRef.current, []);

  const clearFlashes = useCallback(() => {
    for (const ref of [foregroundStaffRef, glowRef, edgeGlowRef, edgeRimRef, noteRef, nameRef]) {
      ref.current?.getAnimations?.({ subtree: true }).forEach((animation) => animation.cancel());
    }
    nameAnimationsRef.current.clear();
    for (const label of Array.from(nameRef.current?.children ?? [])) (label as HTMLElement).hidden = true;
    clearListenersRef.current.forEach((listener) => listener());
  }, []);

  const subscribeSettings = useCallback((onChange: () => void) => {
    const sync = (event: StorageEvent) => {
      if (event.key !== PITCH_VISUAL_SETTINGS_STORAGE_KEY && event.key !== null) return;
      clearFlashes();
      const saved = parsePitchVisualSettings(event.newValue);
      settingsRef.current = saved;
      publishSettings(saved);
    };
    settingsListeners.add(onChange);
    window.addEventListener("storage", sync);
    return () => {
      settingsListeners.delete(onChange);
      window.removeEventListener("storage", sync);
    };
  }, [clearFlashes]);
  const settings = useSyncExternalStore(subscribeSettings, getStoredSettings, getServerSettings);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const setSettings = useCallback((next: PitchVisualSettings) => {
    const normalized = normalizePitchVisualSettings(next);
    clearFlashes();
    settingsRef.current = normalized;
    publishSettings(normalized);
    try { window.localStorage.setItem(PITCH_VISUAL_SETTINGS_STORAGE_KEY, serializePitchVisualSettings(normalized)); }
    catch { /* Preferences still work in memory when local storage is blocked. */ }
  }, [clearFlashes]);

  useEffect(() => {
    return () => {
      clearFlashes();
      midiCleanupRef.current?.();
      midiCleanupRef.current = null;
      midiInputRef.current = null;
      suppressHumUntilRef.current = 0;
    };
  }, [clearFlashes]);

  const flashNotes = useCallback((notes: readonly number[]) => {
    const current = settingsRef.current;
    // A setting is saved synchronously; wait for its matching DOM layout before
    // addressing layers (128 written pitches vs 12 vertical pitch classes).
    if (glowRef.current?.dataset.mode !== current.mode) return;
    if (!current.glowFlash && !current.noteFlash && !current.staffFlash && !current.nameFlash) return;
    const valid = new Set(notes.filter((note) => Number.isInteger(note) && note >= 0 && note <= 127));
    if (!valid.size) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animate = (element: Element | null | undefined, peak: number, hold: number) => {
      if (!element?.animate) return;
      element.getAnimations().forEach((animation) => animation.cancel());
      const frames = reducedMotion
        ? [{ opacity: peak * .72 }, { opacity: peak * .72 }]
        : [{ opacity: peak }, { opacity: hold, offset: .22 }, { opacity: 0 }];
      element.animate(frames, { duration: reducedMotion ? 330 : 820, easing: "ease-out" });
    };
    // Border and inward wash use the same envelope so their join never has an
    // opacity step, including while a cue is fading or motion is reduced.
    const animateEdge = (element: Element | null | undefined) => {
      if (!element?.animate) return null;
      element.getAnimations().forEach((animation) => animation.cancel());
      const frames = reducedMotion
        ? [{ opacity: 1 }, { opacity: 1 }]
        : [{ opacity: 1 }, { opacity: 1, offset: .22 }, { opacity: 0 }];
      return element.animate(frames, { duration: reducedMotion ? 330 : 820, easing: "ease-out" });
    };
    // Keep the written note and tapered spike solid while the softer wash
    // recedes. Only the final fifth of the cue fades; reduced motion is solid.
    const hold = noteHoldScaleRef.current;
    const animateMarker = (element: Element | null | undefined) => {
      if (!element?.animate) return;
      element.getAnimations().forEach((animation) => animation.cancel());
      const frames = reducedMotion
        ? [{ opacity: 1 }, { opacity: 1 }]
        : [{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }];
      element.animate(frames, { duration: (reducedMotion ? NOTE_FLASH_REDUCED_MS : NOTE_FLASH_MS) * hold, easing: "linear" });
    };
    const staffMode = current.mode === "staff";
    if (current.glowFlash) {
      const attacks = staffMode ? valid : new Set([...valid].map((note) => note % 12));
      attacks.forEach((note) => animate(glowRef.current?.children.item(note), .42, .31));
      // Window edges share pitch-class color in either layout. Octave doublings
      // restart one halo instead of stacking identical full-screen layers.
      const edgeAttacks = new Set([...valid].map((note) => note % 12));
      const rimLayers = Array.from(edgeRimRef.current?.children ?? []) as HTMLElement[];
      const isRimAnimating = (rim: HTMLElement) => rim.getAnimations().some((animation) => animation.playState === "running" || animation.pending);
      const readRimSlot = (rim: HTMLElement) => {
        const slot = Number(rim.dataset.rimSlot);
        return Number.isInteger(slot) && slot >= 0 && slot < EDGE_RIM_SLOTS ? slot : null;
      };
      const activeRimSlots = new Set(rimLayers
        .filter(isRimAnimating)
        .map(readRimSlot)
        .filter((slot): slot is number => slot != null));
      [...edgeAttacks].forEach((pitchClass) => {
        const halo = edgeGlowRef.current?.children.item(pitchClass) as HTMLElement | null;
        const rim = edgeRimRef.current?.children.item(pitchClass) as HTMLElement | null;
        if (!rim) return;
        const retainedSlot = isRimAnimating(rim) ? readRimSlot(rim) : null;
        const slot = retainedSlot
          ?? Array.from({ length: EDGE_RIM_SLOTS }, (_, candidate) => candidate).find((candidate) => !activeRimSlots.has(candidate))
          ?? 0;
        activeRimSlots.add(slot);
        rim.dataset.rimSlot = String(slot);
        const rimInset = `${slot * 3}px`;
        rim.style.setProperty("--pitch-rim-inset", rimInset);
        halo?.style.setProperty("--pitch-rim-inset", rimInset);
        animateEdge(halo);
        animateEdge(rim);
      });
    }
    if (staffMode && current.noteFlash) {
      valid.forEach((note) => animateMarker(noteRef.current?.children.item(note)));
      noteFlashListenersRef.current.forEach((listener) => listener([...valid]));
    }
    if (staffMode && current.staffFlash) {
      // The lines and clefs stay at full strength for as long as the note
      // they frame, then fade with it (same envelope, same hold scale).
      animateMarker(foregroundStaffRef.current);
      staffFlashListenersRef.current.forEach((listener) => listener([...valid]));
    }
    if (current.nameFlash) {
      // Reuse twelve DOM labels: raw note-on messages need no React render or
      // chord delay, and octave doublings share one pitch-class name.
      const pitchClasses = new Set([...valid].map((note) => note % 12));
      pitchClasses.forEach((pitchClass) => {
        const label = nameRef.current?.children.item(pitchClass) as HTMLElement | null;
        if (!label) return;
        label.hidden = false;
        const animation = animateEdge(label);
        if (!animation) { label.hidden = true; return; }
        nameAnimationsRef.current.set(pitchClass, animation);
        animation.onfinish = () => {
          // A queued old finish must never hide a freshly retriggered name.
          if (nameAnimationsRef.current.get(pitchClass) !== animation) return;
          nameAnimationsRef.current.delete(pitchClass);
          label.hidden = true;
        };
      });
    }
  }, []);

  const setPianoActive = useCallback((active: boolean) => { pianoActiveRef.current = active; clearFlashes(); }, [clearFlashes]);
  const rememberMidiInput = useCallback((input: MidiVisualInput | null) => {
    if (input === midiInputRef.current) return;
    midiCleanupRef.current?.();
    midiCleanupRef.current = null;
    midiInputRef.current = input;
    if (!input?.addEventListener || !input.removeEventListener) return;
    // Keep the already-authorized, selected keyboard visual outside Piano too.
    // Piano itself uses its immediate attack path; never duplicate those flashes.
    const onMessage = ({ data }: MidiVisualEvent) => {
      if (!pianoActiveRef.current && data.length >= 3 && (data[0] & 0xf0) === 0x90 && data[2] > 0) flashNotes([data[1]]);
    };
    input.addEventListener("midimessage", onMessage);
    midiCleanupRef.current = () => input.removeEventListener?.("midimessage", onMessage);
  }, [flashNotes]);

  const value = useMemo(() => ({ settings, setSettings, flashNotes, clearFlashes, setPianoActive, rememberMidiInput, suppressHumForReference, subscribeStaffFlash, subscribeNoteFlash, subscribeClearFlashes, setNoteHoldScale }), [settings, setSettings, flashNotes, clearFlashes, setPianoActive, rememberMidiInput, suppressHumForReference, subscribeStaffFlash, subscribeNoteFlash, subscribeClearFlashes, setNoteHoldScale]);
  const staffFlashVisible = settings.mode === "staff" && settings.staffFlash;
  return <PitchVisualContext.Provider value={value}>
    <SiteHumMonitor isTrainerReferencePlaying={isTrainerReferencePlaying} onListeningChange={setHumListening}>
      <div className={`${styles.staff} ${styles.baseline}`} hidden={!staffFlashVisible && !humListening} data-hum-monitoring={humListening} aria-hidden="true" data-pitch-staff="background"><StaffLines /></div>
      {children}
      <div ref={foregroundStaffRef} className={`${styles.staff} ${styles.foregroundStaff}`} hidden={!staffFlashVisible} aria-hidden="true" data-pitch-staff="foreground-flash"><StaffLines /></div>
      <div ref={glowRef} className={`${styles.glow} ${settings.mode === "staff" ? styles.staffGlow : styles.verticalGlow}`} data-pitch-visual="glow" data-mode={settings.mode} hidden={!settings.glowFlash} aria-hidden="true">
        {settings.mode === "staff" ? STAFF_NOTES.map(({ midi, pitchClass, color, step }) => <span key={midi} data-midi-note={midi} data-pitch-class={pitchClass} data-staff-step={step} style={{ "--pitch-glow-color": color, "--pitch-staff-position": step } as CSSProperties}><i className={styles.wash} /></span>) : PITCH_CLASS_COLORS.map(({ pitchClass, color }) => <span key={pitchClass} data-pitch-class={pitchClass} style={{ "--pitch-glow-color": color, "--pitch-glow-position": `${16 + pitchClass * 68 / 11}%` } as CSSProperties} />)}
      </div>
      <div ref={edgeGlowRef} className={styles.edgeGlow} data-pitch-visual="edges" hidden={!settings.glowFlash} aria-hidden="true">
        {PITCH_CLASS_COLORS.map(({ pitchClass, color }) => <span key={pitchClass} data-pitch-class={pitchClass} style={{ "--pitch-glow-color": color } as CSSProperties} />)}
      </div>
      <div ref={edgeRimRef} className={styles.edgeRim} data-pitch-visual="edge-rim" hidden={!settings.glowFlash} aria-hidden="true">
        {PITCH_CLASS_COLORS.map(({ pitchClass, color }) => <span key={pitchClass} data-pitch-class={pitchClass} style={{ "--pitch-glow-color": color } as CSSProperties} />)}
      </div>
      <div ref={noteRef} className={styles.notes} data-pitch-visual="note" hidden={settings.mode !== "staff" || !settings.noteFlash} aria-hidden="true">
        {STAFF_NOTES.map(({ midi, pitchClass, color, step, ledgerSteps }) => <span key={midi} data-midi-note={midi} data-staff-step={step} style={{ "--pitch-glow-color": color, "--pitch-staff-position": step } as CSSProperties}>
          <svg className={styles.quarterNote} data-quarter-note={midi} viewBox="-2.3 -8 4.6 16" data-stem={step <= (midi >= 60 ? -6 : 6) ? "down" : "up"}>
            {ledgerSteps.map((ledgerStep) => <line key={ledgerStep} x1="-1.6" x2="1.6" y1={ledgerStep - step} y2={ledgerStep - step} className={styles.quarterLedger} />)}
            <ellipse cx="0" cy="0" rx="1.15" ry=".78" transform="rotate(-18)" />
            <path className={styles.quarterStem} d={step <= (midi >= 60 ? -6 : 6) ? "M-1 .24V7" : "M1 -.24V-7"} />
            {[1, 3, 6, 8, 10].includes(pitchClass) ? <text x="-2.4" y=".7" className={styles.quarterAccidental}>♯</text> : null}
          </svg>
          <svg className={styles.taperedNote} viewBox="0 0 1000 32" preserveAspectRatio="none"><path d={TAPERED_NOTE_PATH} /></svg>
          {ledgerSteps.map((ledgerStep) => <i className={styles.ledger} key={ledgerStep} style={{ "--pitch-staff-position": ledgerStep } as CSSProperties} />)}
          <i className={styles.notehead} />
          {[1, 3, 6, 8, 10].includes(pitchClass) ? <b className={styles.accidental}>♯</b> : null}
        </span>)}
      </div>
      <div ref={nameRef} className={styles.names} data-pitch-visual="names" hidden={!settings.nameFlash} aria-hidden="true">
        {PITCH_CLASS_COLORS.map(({ pitchClass, color, note, alternateNote }) => <span key={pitchClass} data-pitch-class={pitchClass} hidden style={{ "--pitch-glow-color": color } as CSSProperties}>
          <strong>{note}</strong>{alternateNote ? <small>= {alternateNote}</small> : null}
        </span>)}
      </div>
    </SiteHumMonitor>
  </PitchVisualContext.Provider>;
}
