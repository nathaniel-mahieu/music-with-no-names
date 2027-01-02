"use client";

import { useEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { usePitchVisuals } from "../../PitchVisuals";
import { GRAND_STAFF_LINES } from "@/lib/piano-pitch-staff";
import { StaffChordGlyphs, StaffClefs } from "../../SoundFinderStaff";
import styles from "./KioskStaffLayer.module.css";

const subscribeNothing = () => () => {};

/** One window slot on the staff: its place in the window and, once found, its notes. */
export type FoundStaffSlot = { id: string; notes: readonly number[] | null };

/**
 * Kiosk marks for the site-wide staff flash: the five-line staffs, vector
 * clefs at engraved proportions and, when asked for, the true notes of each
 * found landing. Lines and clefs share one layer, so they flash together at
 * the same brightness as the played note.
 * Drawn in the same staff-step geometry as the page staff and revealed with
 * the same envelope as each played note's marker, so they flash together.
 */
export function KioskStaffLayer({ slots, showFound }: { slots: readonly FoundStaffSlot[]; showFound: boolean }) {
  const { settings, subscribeStaffFlash } = usePitchVisuals();
  const flashRef = useRef<HTMLDivElement | null>(null);
  // The portal needs document.body, so it only renders after hydration.
  const mounted = useSyncExternalStore(subscribeNothing, () => true, () => false);
  const visible = settings.mode === "staff" && settings.staffFlash;

  useEffect(() => {
    if (!visible) return;
    return subscribeStaffFlash(() => {
      const layer = flashRef.current;
      if (!layer?.animate) return;
      layer.getAnimations().forEach((animation) => animation.cancel());
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      layer.animate(reduced ? [{ opacity: 1 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }],
        { duration: reduced ? 330 : 820, easing: "linear" });
    });
  }, [subscribeStaffFlash, visible]);

  if (!mounted || !visible) return null;
  const clefs = <>
    {GRAND_STAFF_LINES.map(({ midi, step }) => <i key={midi} className={styles.line} style={{ "--pitch-staff-position": step } as CSSProperties} />)}
    <svg className={styles.clefs} viewBox="0 -14 10 26"><StaffClefs /></svg>
  </>;
  return createPortal(<>
    <div className={styles.baseline} data-kiosk-staff-layer="" aria-hidden="true">{clefs}</div>
    <div ref={flashRef} className={styles.flash} aria-hidden="true">
      {clefs}
      {showFound ? slots.map((slot, index) => slot.notes?.length ? <svg key={slot.id} className={styles.chord} viewBox="-6 -24 12 48"
        style={{ left: `${24 + (index + .5) * 70 / Math.max(1, slots.length)}%` }}><StaffChordGlyphs notes={slot.notes} /></svg> : null) : null}
    </div>
  </>, document.body);
}
