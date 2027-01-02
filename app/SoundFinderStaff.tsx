import { getPitchClassColor } from "@/lib/piano-pitch-color";
import { GRAND_STAFF_LINES, MIDDLE_C_MIDI, pitchStaffLedgerSteps, pitchStaffStep } from "@/lib/piano-pitch-staff";
import styles from "./SoundFinderStaff.module.css";

// Anchor the curls on G4 and F3. One unit is one staff step (half a space).
// Engraved proportions: the treble clef spans about 7 spaces (14 steps) with
// its curl on the G line; the bass clef about 3⅓ spaces, its dots either side
// of the F line. Vector clefs keep these even on phones without music fonts.
export function StaffClefs() {
  return <g className={styles.clefs}>
    <g transform="translate(5 -4) scale(.935)">
      <path d="M.1-9.45 C2.4-7.1 1.38-5.1-.58-3.42 C-1.92-2.26-2.65-1.42-2.53-.18 C-2.38 1.22-1.1 2.14.16 2.05 C2.9 1.85 2.5-1.22.6-1.15 C-.63-1.1-1.02.22-.12.96 C-1.75.38-1.26-1.9.53-2.04 C3.49-2.3 3.62 2.1.21 2.34 C-1.62 2.46-3.1 1.32-3.11-.51 C-3.13-2.28-1.83-3.58-.04-5.02 C.8-5.71 1.39-6.92.77-8.02 C.04-7.88-.6-6.55-.37-5.08 L1.1 3.05 C1.65 6.17-2.32 5.92-1.97 3.89 C-1.8 2.89-.34 3.05-.37 4 C-.39 4.53-.88 4.84-1.36 4.73 C-.4 5.52 1.13 4.89.82 3.1 L-.63-5 C-.97-6.95-.63-8.68.1-9.45Z" />
    </g>
    <g transform="translate(4.5 4)">
      <path transform="scale(.9)" d="M-2.35 5.02 C-.3 3.72 1.07 2.09.98-.09 C.88-2.65-1.97-1.98-2.06-.35 C-1.52-1.04-.31-.83-.41.19 C-.53 1.47-2.54 1.28-2.45-.26 C-2.29-2.88 2.34-2.89 2.34.04 C2.34 2.11.23 3.98-2.35 5.23Z" />
      <circle cx="3" cy="-1" r=".4" /><circle cx="3" cy="1" r=".4" />
    </g>
  </g>;
}

function playedPitch(midi: number) {
  const { color, alternateNote } = getPitchClassColor(midi);
  return { midi, color, sharp: Boolean(alternateNote), step: pitchStaffStep(midi) };
}

type PlayedPitch = ReturnType<typeof playedPitch>;

// Separate unisons and seconds horizontally, leaving enough room for sharps.
// Ordinary thirds, fifths and octaves stay aligned on a common stem.
function noteColumns(pitches: PlayedPitch[]) {
  const columns: PlayedPitch[][] = [];
  for (const pitch of pitches) {
    const available = columns.find((column) => column.every((other) =>
      Math.abs(other.step - pitch.step) >= (pitch.sharp && other.sharp ? 5 : 2)));
    if (available) available.push(pitch);
    else columns.push([pitch]);
  }
  return columns;
}

function Chord({ pitches, bass }: { pitches: PlayedPitch[]; bass: boolean }) {
  if (!pitches.length) return null;
  const low = pitches[0];
  const high = pitches[pitches.length - 1];
  const down = (low.step + high.step) / 2 <= (bass ? 6 : -6);
  const stemX = down ? -1.17 : 1.17;
  const tip = down ? Math.min(low.step + 5.8, bass ? 12 : 0) : Math.max(high.step - 5.8, bass ? 1 : -12);
  const ledgerSteps = new Set(pitches.flatMap(({ midi }) => pitchStaffLedgerSteps(midi)));
  return <>
    {[...ledgerSteps].map((y) => <line key={y} x1="-1.9" x2="1.9" y1={y} y2={y} className={styles.ledger} />)}
    <line x1={stemX} x2={stemX} y1={down ? high.step : low.step} y2={tip} stroke={(down ? high : low).color} strokeWidth=".2" />
    {pitches.map(({ midi, step, sharp, color }) => <g key={midi} transform={`translate(0 ${step})`} color={color}>
      <ellipse rx="1.31" ry=".92" transform="rotate(-19)" fill="currentColor" className={styles.head} />
      {sharp ? <path transform="translate(-2.92 0)" d="M-.4-1.66V2 M.4-2V1.66 M-.92-.51L.92-1 V-.45L-.92.04Z M-.92.8L.92.31V.86L-.92 1.35Z" fill="currentColor" stroke="currentColor" strokeWidth=".15" /> : null}
    </g>)}
  </>;
}

function staffPitches(notes: readonly number[]) {
  return [...new Set(notes)].filter((note) => Number.isInteger(note) && note >= 0 && note <= 127)
    .sort((a, b) => a - b).map(playedPitch);
}

/** One chord on the grand staff, centred on x = 0, in staff-step units. */
export function StaffChordGlyphs({ notes }: { notes: readonly number[] }) {
  const pitches = staffPitches(notes);
  const columns = noteColumns(pitches);
  const columnGap = pitches.some((pitch) => pitch.sharp) ? 6.2 : 3.6;
  return <>
    {columns.map((column, index) => <g key={index} transform={`translate(${(index - (columns.length - 1) / 2) * columnGap} 0)`}>
      <Chord pitches={column.filter(({ midi }) => midi >= MIDDLE_C_MIDI)} bass={false} />
      <Chord pitches={column.filter(({ midi }) => midi < MIDDLE_C_MIDI)} bass />
    </g>)}
  </>;
}

/** Only the player's live input belongs here. Never pass a hidden target. */
export function SoundFinderStaff({ notes }: { notes: readonly number[] }) {
  const pitches = staffPitches(notes);
  const columns = noteColumns(pitches);
  // A staff step is half a line spacing. Extend the viewport for ledger notes
  // without folding the pitch into a more convenient octave.
  const extent = Math.max(14, columns.length * 3);
  const top = Math.min(-extent, ...pitches.map(({ step }) => step - 3));
  const bottom = Math.max(extent, ...pitches.map(({ step }) => step + 3));
  const height = bottom - top;
  return <svg className={styles.staff} role="img" aria-label={`Treble and bass staffs · ${pitches.length} played ${pitches.length === 1 ? "note" : "notes"}`}>
    {/* Stretch only the rulings. Both glyph layers use the same vertical scale. */}
    <svg viewBox={`0 ${top} 100 ${height}`} preserveAspectRatio="none" className={styles.lines}>
      {GRAND_STAFF_LINES.map(({ midi, step }) => <line key={midi} x1="0" x2="100" y1={step} y2={step} />)}
      <path d="M0-10V10 M100-10V10" />
      <path d="M50-12V12" className={styles.guide} />
    </svg>
    <svg viewBox={`0 ${top} 10 ${height}`} preserveAspectRatio="xMinYMid meet"><StaffClefs /></svg>
    <svg viewBox={`-10 ${top} 20 ${height}`}>
      <g key={pitches.map(({ midi }) => midi).join("-")} className={styles.attack}><StaffChordGlyphs notes={notes} /></g>
    </svg>
  </svg>;
}
