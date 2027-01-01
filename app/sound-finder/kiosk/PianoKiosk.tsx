"use client";

import { useEffect } from "react";
import { PianoLab } from "../../PianoLab";
import "./kiosk.css";

export function PianoKiosk({ cacheShell }: { cacheShell: boolean }) {
  useEffect(() => {
    // An update can prepare the next offline start, never interrupt practice.
    if (!cacheShell || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("./sw.js").catch(() => {
      console.warn("Sound Finder could not enable offline startup on this device.");
    });
  }, [cacheShell]);

  return <div data-piano-kiosk="" className="piano-lab"><PianoLab kiosk /></div>;
}
