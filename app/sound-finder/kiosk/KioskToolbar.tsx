"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { HumMonitorToggle } from "../../SiteHumMonitor";
import { PitchVisualSettingsMenu } from "../../PitchVisualSettings";
import type { useMidiKeyboard } from "../../useMidiKeyboard";

export const KIOSK_TOOLS = ["ear-search", "immersion", "absolute-pitch", "interval-glow"] as const;
type Tool = typeof KIOSK_TOOLS[number];
type ToolbarProps = {
  active: string;
  tools: { id: Tool; label: string }[];
  onSelect: (tool: Tool) => void;
  midi: ReturnType<typeof useMidiKeyboard>;
  paused: boolean;
  onToggleCapture: () => void;
  children: ReactNode;
};
const ONLY_FINDER = "music-with-no-names:kiosk:finder-only";

export function readKioskFinderOnly() {
  try { return window.localStorage.getItem(ONLY_FINDER) === "1"; }
  catch { return false; /* Kiosk navigation also works without browser storage. */ }
}

export function KioskToolbar({ active, tools, onSelect, midi, paused, onToggleCapture, children }: ToolbarProps) {
  const settings = useRef<HTMLDialogElement>(null);
  const [finderOnly, setFinderOnly] = useState(false);
  useEffect(() => {
    const restore = window.setTimeout(() => setFinderOnly(readKioskFinderOnly()), 0);
    return () => window.clearTimeout(restore);
  }, []);
  const changeMode = (solo: boolean) => {
    setFinderOnly(solo);
    try { window.localStorage.setItem(ONLY_FINDER, solo ? "1" : "0"); }
    catch { /* Keep the current setting in memory. */ }
  };
  const connected = midi.inputs.length > 0;
  const unsupported = midi.phase === "unsupported";
  const waiting = midi.phase === "requesting";
  const midiLabel = paused ? "Resume capture" : connected ? "MIDI on" : unsupported ? "MIDI unavailable"
    : waiting ? "Connecting…" : midi.phase === "idle" ? "Connect MIDI" : midi.phase === "ready-no-device" ? "No MIDI input" : "MIDI blocked";
  const message = unsupported ? "Open the site in Chrome for Android to use a MIDI instrument."
    : midi.phase === "permission-denied" ? "Allow MIDI access in Chrome's site settings, then retry."
    : midi.phase === "idle" ? "Connect your instrument to follow your playing. You can try the visual demo without it."
    : midi.phase === "ready-no-device" ? "No MIDI input found. Check the USB data cable and instrument power."
    : connected ? "Your instrument supplies the sound. MIDI supplies note and pedal data." : midi.status;
  const openSettings = () => settings.current?.showModal();
  return <header className="kiosk-toolbar">
    <h1 className="sr-only" id="piano-workspace-title">Piano practice</h1>
    <nav aria-label="Practice tools">
      {tools.map(({ id, label }) => (!finderOnly || id === "ear-search") && <button
        key={id} type="button" aria-current={id === active ? "page" : undefined}
        onClick={() => { if (id !== active) onSelect(id); window.scrollTo({ top: 0, behavior: "instant" }); }}
      >{label}</button>)}
    </nav>
    <div className="kiosk-actions">
      <button type="button" className="kiosk-midi" data-connected={connected && !paused}
        disabled={waiting} onClick={paused ? onToggleCapture : midi.phase === "idle" ? midi.connect : openSettings}>
        <i aria-hidden="true" />{midiLabel}
      </button>
      <HumMonitorToggle />
      <PitchVisualSettingsMenu />
      <button type="button" aria-label="Practice settings" aria-haspopup="dialog" onClick={openSettings}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M3 7h4m5 0h9M3 17h9m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>
        </svg><span>Settings</span>
      </button>
      <button type="button" aria-label="Refresh" title="Restart practice" onClick={() => window.location.reload()}>
        <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 10a8 8 0 1 0-.65 6M20 4v6h-6"/>
        </svg><span>Refresh</span>
      </button>
    </div>
    <dialog ref={settings} className="kiosk-settings" aria-labelledby="kiosk-settings-title">
      <header><h2 id="kiosk-settings-title">Practice settings</h2>
        <button type="button" onClick={() => settings.current?.close()}>Done</button>
      </header>
      <p role="status">{message}</p>
      {connected ? <label>MIDI input
        <select value={midi.selectedInputId} onChange={(event) => midi.setSelectedInputId(event.target.value)}>
          {midi.inputs.map((port) => <option key={port.id} value={port.id}>{port.name || port.manufacturer || "MIDI input"}</option>)}
        </select>
      </label> : !unsupported && <button type="button" disabled={waiting} onClick={midi.connect}>{waiting ? "Connecting…" : midi.phase === "idle" ? "Connect MIDI" : "Retry MIDI"}</button>}
      <button type="button" aria-pressed={paused} onClick={onToggleCapture}>{paused ? "Resume capture" : "Pause capture"}</button>
      {children}
      {active === "ear-search" && <label><input type="checkbox" checked={finderOnly} onChange={(event) => changeMode(event.target.checked)} />
        <span>Sound Finder only<small>Hide the other tools on this tablet. Turn this off here to bring them back.</small></span>
      </label>}
    </dialog>
  </header>;
}
