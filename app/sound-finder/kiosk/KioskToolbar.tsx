"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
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
/** Tabs run in the order the kiosk opens them: Interval Glow first. */
const TAB_ORDER: Tool[] = ["interval-glow", "ear-search", "immersion", "absolute-pitch"];
/** Labels for a narrow bar, where the four full names would crowd Hum and MIDI. */
const SHORT_LABELS: Record<Tool, string> = { "interval-glow": "Glow", "ear-search": "Finder", immersion: "Sky", "absolute-pitch": "Pitch" };

/** The slim bar's middle and the menu panel: a tool can place its own controls in either. */
export const KIOSK_BAR_SLOT = "kiosk-bar-slot";
export const KIOSK_MENU_SLOT = "kiosk-menu-slot";
/** Buttons marked with this close the menu after they act. */
export const KIOSK_MENU_CLOSE = { "data-kiosk-menu-close": "" } as const;

/** Render children into the kiosk bar or menu. Both slots mount with the toolbar. */
export function KioskSlot({ slot, children }: { slot: typeof KIOSK_BAR_SLOT | typeof KIOSK_MENU_SLOT; children: ReactNode }) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const find = window.setTimeout(() => setTarget(document.getElementById(slot)), 0);
    return () => window.clearTimeout(find);
  }, [slot]);
  return target ? createPortal(children, target) : null;
}

/** The accessible name always contains the visible text, long or short
    (WCAG 2.5.3): "Immersion Sky" for the Sky tab, the full name otherwise. */
export function tabName(id: Tool, label: string) {
  return label.includes(SHORT_LABELS[id]) ? label : `${label} ${SHORT_LABELS[id]}`;
}

export function readKioskFinderOnly() {
  try { return window.localStorage.getItem(ONLY_FINDER) === "1"; }
  catch { return false; /* Kiosk navigation also works without browser storage. */ }
}

export function KioskToolbar({ active, tools, onSelect, midi, paused, onToggleCapture, children }: ToolbarProps) {
  const settings = useRef<HTMLDialogElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [finderOnly, setFinderOnly] = useState(false);
  useEffect(() => {
    // A native listener: clicks from a tool's portalled controls bubble
    // through the page, not through this component's React tree.
    const menu = menuRef.current;
    const closeAfterAction = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("[data-kiosk-menu-close]")) setMenuOpen(false);
    };
    menu?.addEventListener("click", closeAfterAction);
    return () => menu?.removeEventListener("click", closeAfterAction);
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const focus = window.setTimeout(() => menuRef.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true }), 0);
    const closeOutside = (event: PointerEvent) => {
      // Taps on the bar (Reveal, Play) close the menu too; only the panel, its
      // button and the Kiosk settings dialog keep it open.
      const target = event.target;
      if (!(target instanceof Node)) return;
      if ([menuRef, menuButtonRef, settings].some((ref) => ref.current?.contains(target))) return;
      setMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      // An open dropdown inside the menu closes first.
      if (event.key !== "Escape" || settings.current?.open || menuRef.current?.querySelector("details[open], [aria-expanded='true']")) return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      window.clearTimeout(focus);
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);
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
  const openSettings = () => { setMenuOpen(false); settings.current?.showModal(); };
  return <header className="kiosk-toolbar">
    <h1 className="sr-only" id="piano-workspace-title">Piano practice</h1>
    {/* One slim bar: the four tools as tabs, the active tool's main controls,
        Hum, MIDI and the menu. With Sound Finder only on, the tabs step aside. */}
    {finderOnly ? null : <nav className="kiosk-tabs" aria-label="Practice tools">
      {TAB_ORDER.map((id) => tools.find((tool) => tool.id === id)).map((tool) => tool && <button
        key={tool.id} type="button" aria-label={tabName(tool.id, tool.label)} aria-current={tool.id === active ? "page" : undefined}
        onClick={() => { if (tool.id !== active) onSelect(tool.id); setMenuOpen(false); window.scrollTo({ top: 0, behavior: "instant" }); }}
      ><span className="kiosk-tab-long">{tool.label}</span><span className="kiosk-tab-short">{SHORT_LABELS[tool.id]}</span></button>)}
    </nav>}
    <div id={KIOSK_BAR_SLOT} className="kiosk-bar-slot" data-tool={active} />
    {/* Hum sits beside MIDI, so it can be turned on and off in one tap. */}
    <div className="kiosk-hum"><HumMonitorToggle /></div>
    <button type="button" className="kiosk-midi" data-connected={connected && !paused}
      disabled={waiting} onClick={paused ? onToggleCapture : midi.phase === "idle" ? midi.connect : openSettings}>
      <i aria-hidden="true" />{midiLabel}
    </button>
    <button ref={menuButtonRef} type="button" className="kiosk-menu-button" aria-label="Menu" aria-expanded={menuOpen} aria-controls="kiosk-menu"
      onClick={() => setMenuOpen(!menuOpen)}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        {menuOpen ? <path d="M6 6l12 12M18 6L6 18"/> : <path d="M4 7h16M4 12h16M4 17h16"/>}
      </svg>
    </button>
    <aside ref={menuRef} id="kiosk-menu" className="kiosk-menu" aria-label="Menu" hidden={!menuOpen}>
      <div id={KIOSK_MENU_SLOT} className="kiosk-menu-slot" />
      <div className="kiosk-actions">
        <PitchVisualSettingsMenu />
        <button type="button" aria-haspopup="dialog" onClick={openSettings}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M3 7h4m5 0h9M3 17h9m5 0h4"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>
          </svg>Kiosk settings
        </button>
        <button type="button" title="Restart practice" onClick={() => window.location.reload()}>
          <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 10a8 8 0 1 0-.65 6M20 4v6h-6"/>
          </svg>Refresh
        </button>
      </div>
    </aside>
    <dialog ref={settings} className="kiosk-settings" aria-labelledby="kiosk-settings-title">
      <header><h2 id="kiosk-settings-title">Kiosk settings</h2>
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
