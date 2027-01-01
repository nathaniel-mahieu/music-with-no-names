"use client";

import { useEffect, useRef, useState } from "react";
import { usePitchVisuals } from "../PitchVisuals";
import { useMidiKeyboard, usePianoFramePublisher } from "../useMidiKeyboard";
import { PianoEarSearchHud, type EarSearchHudEvent } from "../PianoEarSearchHud";
import { EAR_SEARCH_MAX_PROBES } from "@/lib/piano-ear-search-model";

// Sound Finder only consumes attacks. The shared MIDI hook tracks key releases
// and sustain for us. Keep this practice stream out of the other labs' history.
export function SoundFinderApp() {
  const { setPianoActive } = usePitchVisuals();
  useEffect(() => {
    setPianoActive(true);
    return () => setPianoActive(false);
  }, [setPianoActive]);
  const [events, setEvents] = useState<EarSearchHudEvent[]>([]);
  const [frozen, setFrozen] = useState(false);
  const pending = useRef<EarSearchHudEvent[]>([]);
  const nextId = useRef(1);
  const publisher = usePianoFramePublisher(() => {
    const batch = pending.current;
    pending.current = [];
    setEvents((current) => current.concat(batch).slice(-EAR_SEARCH_MAX_PROBES));
  });
  function attack(note: number, onsetMs = performance.now()) {
    if (frozen) return;
    pending.current.push({ id: nextId.current++, note, onsetMs, receivedAtMs: performance.now() });
    publisher.schedule();
  }
  const midi = useMidiKeyboard({
    onAttack: (note, _velocity, _channel, _notes, onsetMs) => attack(note, onsetMs),
    onRelease: () => {},
    onSustain: () => {},
  });
  const message = midi.phase === "unsupported" ? "Touch keys are available. For a connected piano on iPhone, open this page in a Web MIDI browser."
    : midi.phase === "idle" ? "Connect your piano to follow the notes you play."
    : midi.phase === "permission-denied" ? "MIDI permission was denied. Retry or use the touch keys."
    : midi.phase === "connected" ? "Play through your piano’s speakers. The app plays the listening examples."
    : midi.status;
  const input = <>
    {midi.inputs.length ? <label>MIDI input
      <select value={midi.selectedInputId} onChange={(event) => midi.setSelectedInputId(event.target.value)}>
        {midi.inputs.map((port) => <option value={port.id} key={port.id}>{port.name || port.manufacturer || "MIDI input"}</option>)}
      </select>
    </label> : midi.phase !== "unsupported" && <button type="button" disabled={midi.phase === "requesting"} onClick={midi.connect}>
      {midi.phase === "idle" ? "Connect MIDI" : midi.phase === "requesting" ? "Connecting…" : "Retry MIDI"}
    </button>}
    <button type="button" onClick={() => setFrozen(!frozen)}>{frozen ? "Resume capture" : "Pause capture"}</button>
    <p role="status">{message}</p>
  </>;
  return <PianoEarSearchHud events={events} activeNotes={Array.from(midi.notes.keys())}
    showConventions frozen={frozen} onResumeCapture={() => setFrozen(false)}
    standalone={{ input, onKey: attack, connected: midi.inputs.length > 0 }} />;
}
