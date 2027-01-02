"use client";

import { useEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { NOTE_FLASH_MS, NOTE_FLASH_REDUCED_MS, usePitchVisuals } from "../../PitchVisuals";
import { GRAND_STAFF_LINES, pitchStaffLedgerSteps } from "@/lib/piano-pitch-staff";
import { StaffChordGlyphs, StaffClefs } from "../../SoundFinderStaff";
import styles from "./KioskStaffLayer.module.css";

const subscribeNothing = () => () => {};
/** Kiosk notes, their staff and found chords stay on screen twice as long (820 ms → 1640 ms). */
export const KIOSK_NOTE_HOLD_SCALE = 2;

// Every key that needs ledger lines, with the steps they sit on.
const LEDGERED_NOTES = Array.from({ length: 128 }, (_, midi) => ({ midi, steps: pitchStaffLedgerSteps(midi) }))
  .filter(({ steps }) => steps.length);

/** One window slot on the staff: its place in the window and, once found, its notes. */
export type FoundStaffSlot = { id: string; notes: readonly number[] | null };

/**
 * Kiosk marks for the site-wide staff flash: the five-line staffs, vector
 * clefs at engraved proportions and, when asked for, the true notes of each
 * found landing. Lines and clefs share one layer and one colour, so they
 * flash together at the same brightness as the played note. The layer sits
 * just under the notes, so no line crosses a notehead.
 * Drawn in the same staff-step geometry as the page staff and revealed with
 * the same envelope as each played note's marker, so they flash together.
 */
export function KioskStaffLayer({ slots, showFound, hidden = false }: { slots: readonly FoundStaffSlot[]; showFound: boolean; hidden?: boolean }) {
  const { settings, subscribeStaffFlash, subscribeNoteFlash, subscribeClearFlashes, setNoteHoldScale } = usePitchVisuals();
  const flashRef = useRef<HTMLDivElement | null>(null);
  const ledgerRef = useRef<HTMLDivElement | null>(null);
  // The portal needs document.body, so it only renders after hydration.
  const mounted = useSyncExternalStore(subscribeNothing, () => true, () => false);
  const staffMode = settings.mode === "staff";
  const visible = staffMode && settings.staffFlash;
  // Ledgers belong to the played notes, so they follow the note markers
  // (Tapered note flash), not the staff flash.
  const ledgersVisible = staffMode && settings.noteFlash;

  useEffect(() => {
    setNoteHoldScale(KIOSK_NOTE_HOLD_SCALE);
    return () => setNoteHoldScale(1);
  }, [setNoteHoldScale]);

  // Whenever the page clears its flashes mid-note (a tab change, a hidden
  // trial, a Visuals change), clear ours with them, so no ledger or staff
  // flash outlives its note.
  useEffect(() => {
    const clear = () => { for (const ref of [flashRef, ledgerRef]) ref.current?.getAnimations?.({ subtree: true }).forEach((animation) => animation.cancel()); };
    clear();
    return subscribeClearFlashes(clear);
  }, [settings, subscribeClearFlashes]);

  useEffect(() => {
    if (!visible) return;
    return subscribeStaffFlash(() => {
      const layer = flashRef.current;
      if (!layer?.animate) return;
      layer.getAnimations().forEach((animation) => animation.cancel());
      layer.animate(...kioskNoteEnvelope());
    });
  }, [subscribeStaffFlash, visible]);

  useEffect(() => {
    if (!ledgersVisible) return;
    return subscribeNoteFlash((notes) => {
      // Each note's ledger lines last exactly as long as that note's marker.
      for (const note of notes) {
        const ledgers = ledgerRef.current?.querySelector(`[data-ledger-note="${note}"]`);
        if (!ledgers?.animate) continue;
        ledgers.getAnimations().forEach((animation) => animation.cancel());
        ledgers.animate(...kioskNoteEnvelope());
      }
    });
  }, [subscribeNoteFlash, ledgersVisible]);

  if (!mounted) return null;
  // Ledger lines of the played notes, drawn under every notehead and tapered
  // note instead of inside each note. This element is always present while
  // kiosk Sound Finder is open, so kiosk.css hides the notes' own ledgers
  // whatever the Visuals settings are.
  const ledgerLayer = <div ref={ledgerRef} className={styles.ledgerLayer} data-kiosk-ledgers="" aria-hidden="true">
    {ledgersVisible ? LEDGERED_NOTES.map(({ midi, steps }) => <span key={midi} className={styles.ledgers} data-ledger-note={midi}>
      {steps.flatMap((step) => [
        <i key={`h${step}`} className={styles.ledgerAtHead} style={{ "--pitch-staff-position": step } as CSSProperties} />,
        <i key={`t${step}`} className={styles.ledgerAtTaper} style={{ "--pitch-staff-position": step } as CSSProperties} />,
      ])}
    </span>) : null}
  </div>;
  if (!visible) return createPortal(ledgerLayer, document.body);
  // Keep the marker while hidden, so the page staff's own lines stay away too.
  if (hidden) return createPortal(<><div data-kiosk-staff-layer="" hidden />{ledgerLayer}</>, document.body);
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
    {ledgerLayer}
  </>, document.body);
}

/** The played-note envelope, held twice as long in the kiosk. */
function kioskNoteEnvelope(): [Keyframe[], KeyframeAnimationOptions] {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return [reduced ? [{ opacity: 1 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }],
    { duration: (reduced ? NOTE_FLASH_REDUCED_MS : NOTE_FLASH_MS) * KIOSK_NOTE_HOLD_SCALE, easing: "linear" }];
}
