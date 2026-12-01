"use client";

import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { HumPitchStaff } from "./HumPitchStaff";
import { useHumMonitor } from "./useHumMonitor";
import styles from "./SiteHumMonitor.module.css";

type Monitor = ReturnType<typeof useHumMonitor>;
type MonitorControls = Pick<Monitor, "phase" | "notice" | "warning" | "hasSignal" | "toggle" | "steadyFrequencyHz" | "inputLabel" | "inputId" | "inputs" | "selectInput">;
const HumMonitorContext = createContext<MonitorControls | null>(null);

export function useSiteHumMonitor() {
  const monitor = useContext(HumMonitorContext);
  if (!monitor) throw new Error("The hum controls require SiteHumMonitor");
  return monitor;
}

export function SiteHumMonitor({ children, isTrainerReferencePlaying, onListeningChange }: {
  children: ReactNode;
  isTrainerReferencePlaying: () => boolean;
  onListeningChange: (listening: boolean) => void;
}) {
  const { phase, notice, warning, hasSignal, toggle, pitchMidi, steadyFrequencyHz, inputs, inputId, inputLabel, selectInput } = useHumMonitor({ isTrainerReferencePlaying });
  const listening = phase === "listening";
  useEffect(() => { onListeningChange(listening); }, [listening, onListeningChange]);
  // Only controls and the retained reading are published to the HUD. Live
  // samples redraw the hum layer without updating the other pitch layers.
  const controls = useMemo(() => ({ phase, notice, warning, hasSignal, toggle, steadyFrequencyHz, inputs, inputId, inputLabel, selectInput }),
    [phase, notice, warning, hasSignal, toggle, steadyFrequencyHz, inputs, inputId, inputLabel, selectInput]);
  return <HumMonitorContext.Provider value={controls}>
    {children}
    {listening ? <HumPitchStaff pitchMidi={pitchMidi} /> : null}
  </HumMonitorContext.Provider>;
}

export function HumMonitorToggle() {
  const { phase, notice, warning, hasSignal, toggle } = useSiteHumMonitor();
  const listening = phase === "listening";
  return <div className={styles.control}>
    <button type="button" className={styles.toggle} aria-label="Hum monitor" aria-pressed={listening} data-phase={phase} data-signal={hasSignal} onClick={toggle}
      title={notice || (listening ? "Stop hum monitor" : "Follow your voice on the staff")}>
      <i aria-hidden="true" />Hum
    </button>
    <p role="status" className={warning && notice ? styles.notice : "sr-only"}>{notice}</p>
  </div>;
}
