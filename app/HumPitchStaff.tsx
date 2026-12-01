"use client";

import { useEffect, useRef } from "react";
import { GRAND_STAFF_LINES, continuousPitchStaffStep, pitchStaffStep } from "@/lib/piano-pitch-staff";
import styles from "./HumPitchStaff.module.css";

type HumPitchStaffProps = { pitchMidi: number | null; listening: boolean };
type TracePoint = { at: number; midi: number; cycle: number };
type StaffGeometry = { width: number; height: number; left: number; right: number; stepSize: number; middleC: number };

const LOW_MIDI = 29; // F1
const HIGH_MIDI = 91; // G6
const SWEEP_MS = 8_000;
const TAIL_MS = 2_650;
const FRAME_MS = 1000 / 30;
const OCTAVE_ANCHORS = [36, 48, 60, 72, 84];

function geometry(width: number, height: number): StaffGeometry {
  const topStep = continuousPitchStaffStep(HIGH_MIDI);
  const bottomStep = continuousPitchStaffStep(LOW_MIDI);
  const top = 26;
  const bottom = height - 26;
  const stepSize = (bottom - top) / (bottomStep - topStep);
  return { width, height, left: 48, right: Math.max(64, width - 46), stepSize, middleC: top - topStep * stepSize };
}

function staffY(step: number, field: StaffGeometry) {
  return field.middleC + step * field.stepSize;
}

function pitchY(midi: number, field: StaffGeometry) {
  return staffY(continuousPitchStaffStep(midi), field);
}

function flightX(at: number, origin: number, field: StaffGeometry) {
  const fraction = ((at - origin) % SWEEP_MS + SWEEP_MS) % SWEEP_MS / SWEEP_MS;
  return field.left + 6 + fraction * Math.max(0, field.right - field.left - 12);
}

function drawStaff(context: CanvasRenderingContext2D, field: StaffGeometry) {
  const { width, height, left, right, stepSize } = field;
  context.clearRect(0, 0, width, height);
  context.fillStyle = "#0a1115";
  context.fillRect(0, 0, width, height);
  const atmosphere = context.createRadialGradient(width * .58, height * .48, 0, width * .58, height * .48, width * .7);
  atmosphere.addColorStop(0, "rgba(146,173,177,.035)");
  atmosphere.addColorStop(1, "rgba(146,173,177,0)");
  context.fillStyle = atmosphere;
  context.fillRect(0, 0, width, height);
  context.lineWidth = .7;
  context.strokeStyle = "rgba(191,208,211,.25)";
  GRAND_STAFF_LINES.forEach(({ step }) => {
    const y = staffY(step, field);
    context.beginPath();
    context.moveTo(left - 10, y);
    context.lineTo(right + 7, y);
    context.stroke();
  });
  context.strokeStyle = "rgba(191,208,211,.15)";
  context.beginPath();
  context.moveTo(left - 10, staffY(-10, field));
  context.lineTo(left - 10, staffY(10, field));
  context.stroke();
  context.fillStyle = "rgba(198,212,215,.66)";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `${Math.max(35, stepSize * 10)}px "Noto Music", "Bravura Text", "Apple Symbols", serif`;
  context.fillText("𝄞", 21, staffY(-5.2, field));
  context.font = `${Math.max(28, stepSize * 7.2)}px "Noto Music", "Bravura Text", "Apple Symbols", serif`;
  context.fillText("𝄢", 22, staffY(6, field));
  context.textAlign = "left";
  context.font = "400 11px ui-sans-serif, system-ui, sans-serif";
  context.fillStyle = "rgba(160,183,188,.59)";
  OCTAVE_ANCHORS.forEach((midi) => {
    const y = staffY(pitchStaffStep(midi), field);
    context.fillText(`C${midi / 12 - 1}`, right + 14, y);
    context.strokeStyle = "rgba(160,183,188,.20)";
    context.beginPath();
    context.moveTo(right + 5, y);
    context.lineTo(right + 10, y);
    context.stroke();
  });
}

function drawLedgerLines(context: CanvasRenderingContext2D, x: number, step: number, field: StaffGeometry) {
  const ledgers: number[] = [];
  if (Math.abs(step) < .7) ledgers.push(0);
  if (step >= 12) for (let line = 12; line <= step; line += 2) ledgers.push(line);
  if (step <= -12) for (let line = -12; line >= step; line -= 2) ledgers.push(line);
  context.lineWidth = .85;
  context.strokeStyle = "rgba(216,230,231,.56)";
  ledgers.forEach((line) => {
    const y = staffY(line, field);
    context.beginPath();
    context.moveTo(x - 11, y);
    context.lineTo(x + 11, y);
    context.stroke();
  });
}

function drawTrail(context: CanvasRenderingContext2D, points: TracePoint[], now: number, origin: number, field: StaffGeometry) {
  context.save();
  context.beginPath();
  context.rect(field.left - 1, 10, field.right - field.left + 2, field.height - 20);
  context.clip();
  context.lineCap = "round";
  context.lineJoin = "round";
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    if (current.at - previous.at > 150 || previous.cycle !== current.cycle) continue;
    const age = Math.max(0, now - current.at);
    const fade = Math.max(0, 1 - age / TAIL_MS);
    const x1 = flightX(previous.at, origin, field);
    const x2 = flightX(current.at, origin, field);
    const y1 = pitchY(previous.midi, field);
    const y2 = pitchY(current.midi, field);
    context.strokeStyle = `rgba(246,251,251,${fade ** 1.65 * .78})`;
    context.lineWidth = .35 + fade * 1.45;
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
    // The decorative wisps converge on the measured contour at the head.
    // They are never used to move the actual pitch cursor.
    for (let wisp = 0; wisp < 3; wisp += 1) {
      const spread = (1 - fade) ** 1.25 * (3 + wisp * 1.7);
      const offset1 = Math.sin(previous.at * .0016 + wisp * 2.1) * spread;
      const offset2 = Math.sin(current.at * .0016 + wisp * 2.1) * spread;
      context.strokeStyle = `rgba(232,245,247,${fade ** 1.45 * .13})`;
      context.lineWidth = .45;
      context.beginPath();
      context.moveTo(x1, y1 + offset1);
      context.lineTo(x2, y2 + offset2);
      context.stroke();
    }
  }
  context.restore();
}

function drawHead(context: CanvasRenderingContext2D, x: number, midi: number, field: StaffGeometry, reduced: boolean) {
  const step = continuousPitchStaffStep(midi);
  const y = staffY(step, field);
  drawLedgerLines(context, x, step, field);
  const glow = context.createRadialGradient(x, y, 0, x, y, 12);
  glow.addColorStop(0, "rgba(250,255,255,.30)");
  glow.addColorStop(.35, "rgba(234,249,251,.12)");
  glow.addColorStop(1, "rgba(234,249,251,0)");
  context.fillStyle = glow;
  context.beginPath();
  context.arc(x, y, 12, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#f8ffff";
  context.beginPath();
  context.arc(x, y, reduced ? 3.4 : 3, 0, Math.PI * 2);
  context.fill();
}

export function HumPitchStaff({ pitchMidi, listening }: HumPitchStaffProps) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef({ pitchMidi, listening });
  const requestPaintRef = useRef<(() => void) | null>(null);
  const reliable = pitchMidi != null && Number.isFinite(pitchMidi);
  const outside = reliable && (pitchMidi < LOW_MIDI || pitchMidi > HIGH_MIDI);
  const stateLabel = !listening ? "Mic off" : outside ? pitchMidi < LOW_MIDI ? "Below view" : "Above view" : reliable ? "Tracking" : "Listening";

  useEffect(() => {
    inputRef.current = { pitchMidi, listening };
    requestPaintRef.current?.();
  }, [pitchMidi, listening]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = fieldRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !container || !context) return;
    let width = 0, height = 0;
    let animation = 0;
    let lastPaint = -Infinity;
    let resizePending = true;
    let disposed = false;
    let wasListening = false;
    let origin = 0;
    let lastCycle = 0;
    let smoothed: number | null = null;
    let lastVoicedAt = 0;
    let points: TracePoint[] = [];
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function requestPaint() {
      if (!disposed && !animation && !document.hidden) animation = window.requestAnimationFrame(render);
    }
    function resize() {
      const measuredWidth = container!.clientWidth;
      const measuredHeight = container!.clientHeight;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const pixelWidth = Math.max(1, Math.round(measuredWidth * ratio));
      const pixelHeight = Math.max(1, Math.round(measuredHeight * ratio));
      const changed = width !== measuredWidth || height !== measuredHeight || canvas!.width !== pixelWidth || canvas!.height !== pixelHeight;
      width = measuredWidth;
      height = measuredHeight;
      if (!changed || !width || !height) return;
      if (canvas!.width !== pixelWidth) canvas!.width = pixelWidth;
      if (canvas!.height !== pixelHeight) canvas!.height = pixelHeight;
      context!.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
      lastPaint = -Infinity;
    }
    function render(now: number) {
      animation = 0;
      if (disposed || document.hidden) return;
      if (resizePending) { resizePending = false; resize(); }
      if (!width || !height) return;
      const input = inputRef.current;
      const reduced = motion.matches;
      if (now - lastPaint >= FRAME_MS || !input.listening || reduced) {
        const elapsed = Number.isFinite(lastPaint) ? Math.max(1, now - lastPaint) : FRAME_MS;
        lastPaint = now;
        const field = geometry(width, height);
        if (!input.listening || !wasListening) {
          points = [];
          smoothed = null;
          origin = now;
          lastCycle = 0;
        }
        wasListening = input.listening;
        const cycle = Math.floor((now - origin) / SWEEP_MS);
        if (cycle !== lastCycle) { points = []; lastCycle = cycle; }
        drawStaff(context!, field);
        const midi = input.pitchMidi;
        const voiced = input.listening && midi != null && Number.isFinite(midi) && midi >= LOW_MIDI && midi <= HIGH_MIDI;
        if (voiced) {
          smoothed = smoothed == null || now - lastVoicedAt > 150 ? midi : smoothed + (midi - smoothed) * (1 - Math.exp(-elapsed / 65));
          lastVoicedAt = now;
          if (!reduced) points.push({ at: now, midi: smoothed, cycle });
        } else smoothed = null;
        points = points.filter((point) => now - point.at <= TAIL_MS && point.cycle === cycle).slice(-100);
        if (!reduced && input.listening) drawTrail(context!, points, now, origin, field);
        if (voiced && smoothed != null) {
          const x = reduced ? field.left + (field.right - field.left) * .64 : flightX(now, origin, field);
          drawHead(context!, x, smoothed, field, reduced);
        }
      }
      if (input.listening && !motion.matches) animation = window.requestAnimationFrame(render);
    }
    function queueResize() { resizePending = true; requestPaint(); }
    function updateMotion() {
      if (animation) window.cancelAnimationFrame(animation);
      animation = 0;
      points = [];
      lastPaint = -Infinity;
      requestPaint();
    }
    function updateVisibility() {
      if (document.hidden) {
        if (animation) window.cancelAnimationFrame(animation);
        animation = 0;
        points = [];
        wasListening = false;
      } else requestPaint();
    }
    requestPaintRef.current = requestPaint;
    const observer = new ResizeObserver(queueResize);
    observer.observe(container);
    motion.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateVisibility);
    window.addEventListener("resize", queueResize);
    requestPaint();
    return () => {
      disposed = true;
      observer.disconnect();
      if (animation) window.cancelAnimationFrame(animation);
      motion.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateVisibility);
      window.removeEventListener("resize", queueResize);
      requestPaintRef.current = null;
      points = [];
    };
  }, []);

  return <figure className={styles.shell} role="img" aria-label={listening ? outside ? "Live hum is outside the displayed F one to G six range." : "A white voice-pitch cursor crosses a grand staff from left to right. Its trail follows the continuous measured pitch; sharps sit between natural-note positions." : "Grand staff for live hum pitch, from F one to G six. Microphone inactive."}>
    <div className={styles.heading} aria-hidden="true"><span><i data-listening={listening} />Voice on the staff</span><span className={styles.state}>{stateLabel}</span></div>
    <div className={styles.field} ref={fieldRef}><canvas ref={canvasRef} aria-hidden="true" /></div>
    <figcaption className={styles.caption} aria-hidden="true"><span>White trail · your voice</span><span>F1–G6 · slow sweep</span></figcaption>
  </figure>;
}
