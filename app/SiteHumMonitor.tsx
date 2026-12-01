"use client";

import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { HumPitchStaff } from "./HumPitchStaff";
import { useHumMonitor } from "./useHumMonitor";
import styles from "./SiteHumMonitor.module.css";

type Monitor = ReturnType<typeof useHumMonitor>;
type MonitorControls = Pick<Monitor, "phase" | "notice" | "toggle" | "steadyFrequencyHz">;
const HumMonitorContext = createContext<MonitorControls | null>(null);

export function useSiteHumMonitor() {
  const monitor = useContext(HumMonitorContext);
  if (!monitor) throw new Error("The hum controls require SiteHumMonitor");
  return monitor;
}

export function SiteHumMonitor({ children, getBackgroundNotes, onListeningChange }: {
  children: ReactNode;
  getBackgroundNotes: () => readonly number[] | null;
  onListeningChange: (listening: boolean) => void;
}) {
  const { phase, notice, toggle, pitchMidi, steadyFrequencyHz } = useHumMonitor({ getBackgroundNotes });
  const listening = phase === "listening";
  useEffect(() => { onListeningChange(listening); }, [listening, onListeningChange]);
  // Only controls and the retained reading are published to the HUD. Live
  // samples redraw the hum layer without updating the other pitch layers.
  const controls = useMemo(() => ({ phase, notice, toggle, steadyFrequencyHz }), [phase, notice, toggle, steadyFrequencyHz]);
  return <HumMonitorContext.Provider value={controls}>
    {children}
    {listening ? <HumPitchStaff pitchMidi={pitchMidi} /> : null}
  </HumMonitorContext.Provider>;
}

export function HumMonitorToggle() {
  const { phase, notice, toggle } = useSiteHumMonitor();
  const listening = phase === "listening";
  return <div className={styles.control}>
    <button type="button" className={styles.toggle} aria-label="Hum monitor" aria-pressed={listening} data-phase={phase} onClick={toggle}
      title={notice || (listening ? "Stop hum monitor" : "Follow your voice on the staff")}>
      <i aria-hidden="true" />Hum
    </button>
    <p role="status" className={phase === "ready" && notice ? styles.notice : "sr-only"}>{notice}</p>
  </div>;
}
