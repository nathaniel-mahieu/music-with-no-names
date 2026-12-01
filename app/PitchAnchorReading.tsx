"use client";

import { absolutePitchMidi } from "@/lib/piano-absolute-pitch-model";
import { conventionalPitchName } from "@/lib/piano-model";
import { matchVocalPitch } from "@/lib/vocal-pitch-model";
import { useSiteHumMonitor } from "./SiteHumMonitor";
import styles from "./PianoAbsolutePitchHud.module.css";

export function PitchAnchorReading({ anchor, onPlayReference }: {
  anchor: number;
  onPlayReference: (midi: number) => void;
}) {
  const { phase, steadyFrequencyHz } = useSiteHumMonitor();
  const anchorMidi = absolutePitchMidi(anchor, 4);
  const match = steadyFrequencyHz == null ? null : matchVocalPitch(steadyFrequencyHz, anchorMidi);
  const octaveOffset = match ? Math.round(match.targetSemitones / 12) : 0;
  const targetMidi = anchorMidi + octaveOffset * 12;
  const target = conventionalPitchName(targetMidi);
  const cents = match ? Math.round(match.targetCents - octaveOffset * 1200) : 0;
  const distance = `${Math.abs(cents)} cents ${cents > 0 ? "above" : "below"}`;

  return <section className={styles.round} aria-label="Hum measurement">
    <p>{phase === "listening" ? "Hum a steady note to compare it with your anchor." : <>Turn on <strong>Hum</strong> in the site header to follow your pitch and compare it here.</>}</p>
    {match ? <p className={styles.outcome}>
      <strong>Latest steady hum: {conventionalPitchName(match.nearestMidi)}</strong>
      <span>{cents === 0 ? `Centered on ${target}.` : `${distance} ${target}.`} Target measured in your nearest octave.</span>
    </p> : null}
    <button type="button" disabled={!match} onClick={() => onPlayReference(targetMidi)}>Hear {target} reference</button>
  </section>;
}
