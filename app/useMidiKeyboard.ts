"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPianoFramePublisher, midiMessageTimeStamp } from "@/lib/piano-live-input";
import { parseMidiMessage } from "@/lib/piano-model";
import { usePitchVisuals } from "./PitchVisuals";

type MidiInputLike = {
  id: string;
  name?: string | null;
  manufacturer?: string | null;
  state?: string;
  onmidimessage: ((event: { data: Uint8Array; timeStamp?: number }) => void) | null;
  addEventListener?: (type: "midimessage", listener: (event: { data: Uint8Array }) => void) => void;
  removeEventListener?: (type: "midimessage", listener: (event: { data: Uint8Array }) => void) => void;
};
type MidiAccessLike = { inputs: Map<string, MidiInputLike>; onstatechange: (() => void) | null };
type NavigatorWithMidi = Navigator & {
  requestMIDIAccess?: (options?: { sysex?: boolean }) => Promise<MidiAccessLike>;
};
const MIDI_SESSION_CONNECT_KEY = "music-with-no-names:midi-connected:v1";
type MidiConnectionPhase = "idle" | "requesting" | "permission-denied" | "unsupported" | "ready-no-device" | "connected";
type MidiCallbacks = {
  onAttack: (note: number, velocity: number, channel: number, fieldNotes: number[], atMs: number) => void;
  onRelease: (note: number, channel: number, atMs: number, heldByPedal: boolean) => void;
  onSustain: (down: boolean, channel: number, atMs: number, releasedNotes: number[]) => void;
};

export function usePianoFramePublisher(publish: () => void) {
  // Keep a single queue for the lifetime of the component. The pending frame
  // always publishes with the callback from the most recent committed render.
  const [publisher] = useState(() => {
    let current = publish;
    return {
      ...createPianoFramePublisher(
        () => current(),
        (callback) => window.requestAnimationFrame(callback),
        (id) => window.cancelAnimationFrame(id),
      ),
      update(callback: () => void) { current = callback; },
    };
  });
  useEffect(() => { publisher.update(publish); }, [publisher, publish]);
  useEffect(() => () => publisher.cancel(), [publisher]);
  return publisher;
}

export function useMidiKeyboard(callbacks: MidiCallbacks) {
  const { rememberMidiInput } = usePitchVisuals();
  const accessRef = useRef<MidiAccessLike | null>(null);
  const selectedInputIdRef = useRef("");
  const pressedRef = useRef(new Set<number>());
  const sustainedRef = useRef(new Set<number>());
  const sustainDownRef = useRef(false);
  const notesRef = useRef(new Map<number, number>());
  const noteChannelsRef = useRef(new Map<number, number>());
  const callbacksRef = useRef(callbacks);
  const [phase, setPhase] = useState<MidiConnectionPhase>("idle");
  const [inputs, setInputs] = useState<MidiInputLike[]>([]);
  const [selectedInputId, setSelectedInputId] = useState("");
  const [notes, setNotes] = useState<Map<number, number>>(new Map());
  const [pressed, setPressed] = useState<Set<number>>(new Set());
  const [sustained, setSustained] = useState<Set<number>>(new Set());
  const [status, setStatus] = useState("Connect a MIDI keyboard, or use the silent on-screen keys.");

  useEffect(() => { callbacksRef.current = callbacks; }, [callbacks]);

  const publishNow = useCallback(() => {
    setNotes(new Map(notesRef.current));
    setPressed(new Set(pressedRef.current));
    setSustained(new Set(sustainedRef.current));
  }, []);
  const { schedule: publish } = usePianoFramePublisher(publishNow);

  const clear = useCallback(() => {
    pressedRef.current.clear();
    sustainedRef.current.clear();
    sustainDownRef.current = false;
    notesRef.current.clear();
    noteChannelsRef.current.clear();
    publish();
  }, [publish]);

  const finalizeActiveNotes = useCallback(() => {
    const atMs = performance.now();
    const sustainedByChannel = new Map<number, number[]>();
    sustainedRef.current.forEach((note) => {
      const channel = noteChannelsRef.current.get(note) ?? 0;
      const channelNotes = sustainedByChannel.get(channel) ?? [];
      channelNotes.push(note);
      sustainedByChannel.set(channel, channelNotes);
    });
    sustainedByChannel.forEach((releasedNotes, channel) => {
      callbacksRef.current.onSustain(false, channel, atMs, releasedNotes);
    });
    pressedRef.current.forEach((note) => {
      callbacksRef.current.onRelease(note, noteChannelsRef.current.get(note) ?? 0, atMs, false);
    });
    clear();
  }, [clear]);

  const selectInput = useCallback((inputId: string) => {
    if (inputId !== selectedInputIdRef.current) finalizeActiveNotes();
    selectedInputIdRef.current = inputId;
    setSelectedInputId(inputId);
  }, [finalizeActiveNotes]);

  const refreshInputs = useCallback((access: MidiAccessLike) => {
    const next = Array.from(access.inputs.values()).filter((input) => input.state !== "disconnected");
    const current = selectedInputIdRef.current;
    const nextSelectedId = next.some((input) => input.id === current) ? current : next[0]?.id ?? "";
    setInputs(next);
    if (nextSelectedId !== current) {
      // Finalize captured durations as well as held-key lights. A device cannot
      // send its pending note-offs after it has disappeared.
      finalizeActiveNotes();
    }
    selectedInputIdRef.current = nextSelectedId;
    setSelectedInputId(nextSelectedId);
    setPhase(next.length ? "connected" : "ready-no-device");
    setStatus(next.length ? `${next.length} MIDI input${next.length === 1 ? "" : "s"} available.` : "Permission is ready; connect or power on a MIDI keyboard.");
  }, [finalizeActiveNotes]);

  const connect = useCallback(async () => {
    const request = (navigator as NavigatorWithMidi).requestMIDIAccess;
    if (!request) {
      setPhase("unsupported");
      setStatus("This browser does not expose MIDI input. The silent on-screen keys still work.");
      return;
    }
    setPhase("requesting");
    setStatus("Waiting for MIDI permission…");
    try {
      const access = await request.call(navigator, { sysex: false });
      accessRef.current = access;
      refreshInputs(access);
      access.onstatechange = () => refreshInputs(access);
      try { window.sessionStorage.setItem(MIDI_SESSION_CONNECT_KEY, "1"); } catch { /* MIDI remains connected for this page. */ }
    } catch {
      setPhase("permission-denied");
      setStatus("MIDI permission was not granted. Retry, or use the silent on-screen keys.");
    }
  }, [refreshInputs]);

  useEffect(() => {
    const request = (navigator as NavigatorWithMidi).requestMIDIAccess;
    if (!request) {
      const task = window.setTimeout(() => {
        setPhase("unsupported");
        setStatus("This browser does not expose MIDI input. The silent on-screen keys still work.");
      }, 0);
      return () => window.clearTimeout(task);
    }
    let cancelled = false;
    const reconnect = (() => {
      try { return window.sessionStorage.getItem(MIDI_SESSION_CONNECT_KEY) === "1"; }
      catch { return false; }
    })();
    if (reconnect) {
      const task = window.setTimeout(() => { if (!cancelled) void connect(); }, 0);
      return () => { cancelled = true; window.clearTimeout(task); };
    }
    const permissions = navigator.permissions;
    if (!permissions) return () => { cancelled = true; };
    void permissions.query({ name: "midi", sysex: false } as unknown as PermissionDescriptor)
      .then((permission) => {
        if (!cancelled && permission.state === "granted") void connect();
      })
      .catch(() => { /* Some MIDI-capable browsers do not expose a queryable MIDI permission. */ });
    return () => { cancelled = true; };
  }, [connect]);

  useEffect(() => {
    const input = accessRef.current?.inputs.get(selectedInputId);
    rememberMidiInput(input ?? null);
    if (!input) return;
    clear();
    setPhase("connected");
    setStatus(`Visualizing ${input.name || "MIDI input"}. No sound is generated or recorded.`);
    input.onmidimessage = (event) => {
      const message = parseMidiMessage(event.data);
      // Delivery can queue behind rendering; retain the device event's original
      // high-resolution time instead of making a tight chord look rolled.
      const atMs = midiMessageTimeStamp(event.timeStamp, performance.now());
      if (message.type === "note-on") {
        if (sustainedRef.current.has(message.note)) {
          callbacksRef.current.onSustain(false, noteChannelsRef.current.get(message.note) ?? message.channel, atMs, [message.note]);
        }
        pressedRef.current.add(message.note);
        sustainedRef.current.delete(message.note);
        notesRef.current.set(message.note, message.velocity);
        noteChannelsRef.current.set(message.note, message.channel);
        publish();
        callbacksRef.current.onAttack(message.note, message.velocity, message.channel, Array.from(notesRef.current.keys()).sort((a, b) => a - b), atMs);
      } else if (message.type === "note-off") {
        pressedRef.current.delete(message.note);
        if (sustainDownRef.current) sustainedRef.current.add(message.note);
        else {
          notesRef.current.delete(message.note);
          noteChannelsRef.current.delete(message.note);
        }
        callbacksRef.current.onRelease(message.note, message.channel, atMs, sustainDownRef.current);
        publish();
      } else if (message.type === "sustain") {
        const releasedNotes = message.down ? [] : Array.from(sustainedRef.current).filter((note) => !pressedRef.current.has(note));
        sustainDownRef.current = message.down;
        if (!message.down) {
          sustainedRef.current.forEach((note) => {
            if (!pressedRef.current.has(note)) {
              notesRef.current.delete(note);
              noteChannelsRef.current.delete(note);
            }
          });
          sustainedRef.current.clear();
        }
        callbacksRef.current.onSustain(message.down, message.channel, atMs, releasedNotes);
        publish();
      }
    };
    return () => { input.onmidimessage = null; };
  }, [clear, publish, selectedInputId, rememberMidiInput]);

  useEffect(() => () => { if (accessRef.current) accessRef.current.onstatechange = null; }, []);

  return { clear, connect, inputs, notes, phase, pressed, selectedInputId, setSelectedInputId: selectInput, status, sustained };
}
