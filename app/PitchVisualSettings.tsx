"use client";

import { useEffect, useId, useRef } from "react";
import { setAllPitchVisualEffects } from "@/lib/piano-pitch-visual-settings";
import { usePitchVisuals } from "./PitchVisuals";
import { useSiteHumMonitor } from "./SiteHumMonitor";
import styles from "./PitchVisualSettings.module.css";

/** One site-level control: preferences survive changing labs and reloading. */
export function PitchVisualSettingsMenu() {
  const { settings, setSettings } = usePitchVisuals();
  const { inputs, inputId, selectInput, inputLabel, phase } = useSiteHumMonitor();
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const descriptionId = useId();
  const modeId = useId();
  const microphoneId = useId();
  const microphoneDescriptionId = useId();
  const allOn = settings.glowFlash && settings.noteFlash && settings.staffFlash && settings.nameFlash;
  const allOff = !settings.glowFlash && !settings.noteFlash && !settings.staffFlash && !settings.nameFlash;

  useEffect(() => {
    // Outside the kiosk menu a press anywhere else closes the panel, swipes
    // included. Inside the kiosk menu the panel sits inline above other rows,
    // so it waits for the click: collapsing on press would move the tapped row.
    const inKioskMenu = () => Boolean(detailsRef.current?.closest("#kiosk-menu"));
    const closeOutside = (event: Event) => {
      const details = detailsRef.current;
      if ((event.type === "click") !== inKioskMenu()) return;
      if (details?.open && event.target instanceof Node && !details.contains(event.target)) {
        details.open = false;
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      const details = detailsRef.current;
      if (event.key !== "Escape" || !details?.open) return;
      details.open = false;
      details.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("click", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("click", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return <details ref={detailsRef} className={styles.menu}>
    <summary aria-label="Site-wide pitch visuals">
      <span>Visuals</span>
      <small aria-hidden="true">{allOff ? "off" : ""}</small>
    </summary>
    <div className={styles.panel} role="group" aria-label="Site-wide pitch visual settings" aria-describedby={descriptionId}>
      <div className={styles.heading}>
        <strong>Pitch in the page</strong>
        <span>Saved across the site</span>
      </div>
      <div className={styles.presets} role="group" aria-label="Enable or disable all pitch effects">
        <button type="button" aria-pressed={allOn} onClick={() => setSettings(setAllPitchVisualEffects(settings, true))}>All on</button>
        <button type="button" aria-pressed={allOff} onClick={() => setSettings(setAllPitchVisualEffects(settings, false))}>All off</button>
      </div>
      <label className={styles.mode} htmlFor={modeId}>
        <span>Glow layout</span>
        <select id={modeId} value={settings.mode} onChange={(event) => setSettings({ ...settings, mode: event.target.value === "vertical" ? "vertical" : "staff" })}>
          <option value="staff">Staff-positioned</option>
          <option value="vertical">Vertical glow · original</option>
        </select>
      </label>
      <fieldset className={styles.effects}>
        <legend>Flash layers</legend>
        <label>
          <input type="checkbox" checked={settings.glowFlash} onChange={(event) => setSettings({ ...settings, glowFlash: event.target.checked })} />
          <span><strong>Glow flash</strong><small>Page color + a crisp rim with a broad inward fade</small></span>
        </label>
        <label>
          <input type="checkbox" checked={settings.nameFlash} onChange={(event) => setSettings({ ...settings, nameFlash: event.target.checked })} />
          <span><strong>Note name flash</strong><small>Bold pitch names in their note colors</small></span>
        </label>
        <label>
          <input type="checkbox" disabled={settings.mode === "vertical"} checked={settings.noteFlash} onChange={(event) => setSettings({ ...settings, noteFlash: event.target.checked })} />
          <span><strong>Tapered note flash</strong><small>Pointed marker + a quarter note at the left</small></span>
        </label>
        <label>
          <input type="checkbox" disabled={settings.mode === "vertical"} checked={settings.staffFlash} onChange={(event) => setSettings({ ...settings, staffFlash: event.target.checked })} />
          <span><strong>Staff flash</strong><small>Lines and clefs flash over the page content</small></span>
        </label>
      </fieldset>
      {settings.mode === "vertical" ? <small className={styles.modeNote}>Glow and note names work in this layout. Your tapered-note and staff preferences are kept for staff layout.</small> : null}
      <div className={styles.microphone}>
        <label className={styles.mode} htmlFor={microphoneId}>
          <span>Hum microphone</span>
          <select id={microphoneId} value={inputId} disabled={phase === "requesting"} aria-describedby={microphoneDescriptionId} onChange={(event) => selectInput(event.target.value)}>
            <option value="">System default</option>
            {inputs.map((input) => <option key={input.deviceId} value={input.deviceId}>{input.label}</option>)}
          </select>
        </label>
        <small id={microphoneDescriptionId}>{inputLabel ? `Using ${inputLabel}` : !inputs.length ? "Start Hum to unlock microphone names." : "Choose the microphone Hum listens to."}</small>
      </div>
      <p id={descriptionId}>Responds to your played keys, without adding sound. Hidden reference notes stay hidden.</p>
    </div>
  </details>;
}
