"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { pianoScreenKeyboardWindow, pianoScreenKeyPlacement } from "@/lib/piano-screen-keyboard";
import { pitchClassColor } from "@/lib/piano-pitch-color";
import { usePianoTrainerTone } from "../usePianoTrainerTone";
import s from "./SoundFinder.module.css";

export function SoundFinderOptions({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" aria-label="Practice settings" title="Practice settings" aria-haspopup="dialog" className={s.settingsButton} onClick={() => dialog.current?.showModal()}>
      <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M3 7h4m5 0h9M3 17h9m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>
      </svg>
    </button>
    <dialog ref={dialog} className={s.options} aria-labelledby="options-heading">
      <header><h2 id="options-heading">Practice settings</h2><button type="button" onClick={() => dialog.current?.close()}>Done</button></header>
      {children}
    </dialog>
  </>;
}

type KeyProps = {
  onKey: (note: number) => void;
  played: readonly number[];
  disabled: boolean;
  connected: boolean;
};

/** One octave of generous touch targets. The window moves only on request. */
export function SoundFinderKeys({ onKey, played, disabled, connected }: KeyProps) {
  const [start, setStart] = useState(60);
  const [sound, setSound] = useState(true);
  const [error, setError] = useState(false);
  const [visible, setVisible] = useState<boolean | null>(null);
  const { playTone, stopTone } = usePianoTrainerTone();
  const strikeId = useRef(0);
  useEffect(() => {
    if (disabled || !sound) {
      strikeId.current++;
      stopTone();
    }
  }, [disabled, sound, stopTone]);
  const keys = pianoScreenKeyboardWindow(start, 13);
  const open = visible ?? !connected;
  function strike(note: number) {
    onKey(note);
    if (!sound) return;
    const id = ++strikeId.current;
    void playTone(note, "mellow-piano").then((ok) => {
      if (id === strikeId.current) setError(!ok);
    });
  }
  return <section className={s.keys} aria-label="On-screen piano">
    <div className={s.keyBar}>
      <button type="button" aria-expanded={open} onClick={() => setVisible(!open)}>{open ? "Hide keys" : "Show keys"}</button>
      {open && <>
        <div className={s.octave}>
          <button type="button" aria-label="Lower octave" disabled={!keys.canMoveLower} onClick={() => setStart(start - 12)}>−</button>
          <button type="button" aria-label="Center keyboard" onClick={() => setStart(60)}>Octave {start / 12 - 1}</button>
          <button type="button" aria-label="Higher octave" disabled={!keys.canMoveHigher} onClick={() => setStart(start + 12)}>+</button>
        </div>
        <button type="button" aria-label="Sound for touch keys" aria-pressed={sound} onClick={() => setSound(!sound)}>{sound ? "Sound on" : "Muted"}</button>
      </>}
    </div>
    {open && <div className={s.piano}>{keys.notes.map((note) => {
      const position = pianoScreenKeyPlacement(note, keys);
      return <button type="button" key={note} disabled={disabled}
        aria-label={`${position.black ? "Raised" : "Lower"} key ${position.physicalPosition} of ${position.totalKeys}`}
        data-raised={position.black} data-played={played.includes(note)}
        style={{ left: position.leftPercent + "%", width: position.widthPercent + "%", "--key-color": pitchClassColor(note) } as CSSProperties}
        onClick={() => strike(note)} />;
    })}</div>}
    {error && sound && <p role="alert">Couldn’t play the key. Check your browser’s audio permission.</p>}
  </section>;
}
