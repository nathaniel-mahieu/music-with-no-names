"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { getPitchClassColor } from "@/lib/piano-pitch-color";
import { continuousPitchStaffStep, pitchStaffLedgerSteps, pitchStaffStep } from "@/lib/piano-pitch-staff";
import styles from "./HumPitchStaff.module.css";

type HumPitchStaffProps = { pitchMidi: number | null };
type TracePoint = { at: number; midi: number; phrase: number };
type StaffGeometry = { width: number; height: number; middleC: number; stepSize: number };

const SWEEP_MS = 8_000;
const TAIL_MS = 2_650;
const FRAME_MS = 1000 / 30;

function validPitch(midi: number | null): midi is number {
  return midi != null && Number.isFinite(midi) && midi >= 0 && midi <= 127;
}

function pitchY(midi: number, field: StaffGeometry) {
  return field.middleC + continuousPitchStaffStep(midi) * field.stepSize;
}

function flightX(at: number, origin: number, width: number) {
  return ((at - origin) % SWEEP_MS + SWEEP_MS) % SWEEP_MS / SWEEP_MS * width;
}

function edgeVisibility(y: number, height: number) {
  return Math.max(0, Math.min(1, y / 20, (height - y) / 20));
}

function drawTrail(context: CanvasRenderingContext2D, points: TracePoint[], now: number, origin: number, field: StaffGeometry) {
  context.lineCap = "round";
  context.lineJoin = "round";
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    if (current.phrase !== previous.phrase || current.at - previous.at > 150) continue;
    const fade = Math.max(0, 1 - (now - current.at) / TAIL_MS);
    const x1 = flightX(previous.at, origin, field.width);
    let x2 = flightX(current.at, origin, field.width);
    const wrapped = x2 < x1;
    if (wrapped) x2 += field.width;
    const y1 = pitchY(previous.midi, field);
    const y2 = pitchY(current.midi, field);
    const visibility = edgeVisibility((y1 + y2) / 2, field.height);
    if (!visibility) continue;

    // Split the seam at the canvas edges. The older right-edge tail fades
    // in place while the new head and its following contour enter at the left.
    for (const shift of wrapped ? [0, -field.width] : [0]) {
      context.strokeStyle = `rgba(244,252,253,${fade ** 1.65 * .62 * visibility})`;
      context.lineWidth = .25 + fade * 1.25;
      context.beginPath();
      context.moveTo(x1 + shift, y1);
      context.lineTo(x2 + shift, y2);
      context.stroke();
      for (let wisp = 0; wisp < 3; wisp += 1) {
        const spread = (1 - fade) ** 1.25 * (3 + wisp * 1.7);
        const offset1 = Math.sin(previous.at * .0016 + wisp * 2.1) * spread;
        const offset2 = Math.sin(current.at * .0016 + wisp * 2.1) * spread;
        context.strokeStyle = `rgba(222,244,247,${fade ** 1.45 * .11 * visibility})`;
        context.lineWidth = .45;
        context.beginPath();
        context.moveTo(x1 + shift, y1 + offset1);
        context.lineTo(x2 + shift, y2 + offset2);
        context.stroke();
      }
    }
  }
}

function drawHead(context: CanvasRenderingContext2D, x: number, midi: number, field: StaffGeometry) {
  const y = pitchY(midi, field);
  const visibility = edgeVisibility(y, field.height);
  if (!visibility) return;
  context.save();
  context.globalAlpha = visibility;
  const glow = context.createRadialGradient(x, y, 0, x, y, 11);
  glow.addColorStop(0, "rgba(244,255,255,.23)");
  glow.addColorStop(.35, "rgba(224,247,250,.09)");
  glow.addColorStop(1, "rgba(224,247,250,0)");
  context.fillStyle = glow;
  context.beginPath();
  context.arc(x, y, 11, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#f4ffff";
  context.beginPath();
  context.arc(x, y, 2.6, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

/** Live voice only: transparent overlay aligned to the shared site-wide staff. */
export function HumPitchStaff({ pitchMidi }: HumPitchStaffProps) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const noteRef = useRef<SVGSVGElement>(null);
  const inputRef = useRef(pitchMidi);
  const requestPaintRef = useRef<(() => void) | null>(null);
  const nearest = validPitch(pitchMidi) ? Math.round(pitchMidi) : null;
  const color = nearest == null ? null : getPitchClassColor(nearest);
  const step = nearest == null ? null : pitchStaffStep(nearest);

  useEffect(() => {
    inputRef.current = pitchMidi;
    requestPaintRef.current?.();
  }, [pitchMidi]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = fieldRef.current;
    const probe = probeRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !container || !probe || !context) return;
    let field: StaffGeometry = { width: 0, height: 0, middleC: 0, stepSize: 0 };
    let animation = 0;
    let lastPaint = -Infinity;
    let resizePending = true;
    let disposed = false;
    let origin = performance.now();
    let smoothed: number | null = null;
    let lastVoicedAt = 0;
    let phrase = 0;
    let hadVoice = false;
    let points: TracePoint[] = [];
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function requestPaint() {
      if (!disposed && !animation && !document.hidden) animation = window.requestAnimationFrame(render);
    }
    function resize() {
      const width = container!.clientWidth;
      const height = container!.clientHeight;
      const bounds = container!.getBoundingClientRect();
      const probeBounds = probe!.getBoundingClientRect();
      field = { width, height, middleC: probeBounds.top - bounds.top, stepSize: probeBounds.height };
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const pixelWidth = Math.max(1, Math.round(width * ratio));
      const pixelHeight = Math.max(1, Math.round(height * ratio));
      if (canvas!.width !== pixelWidth) canvas!.width = pixelWidth;
      if (canvas!.height !== pixelHeight) canvas!.height = pixelHeight;
      if (width && height) context!.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
      lastPaint = -Infinity;
    }
    function render(now: number) {
      animation = 0;
      if (disposed || document.hidden) return;
      if (resizePending) { resizePending = false; resize(); }
      if (!field.width || !field.height || !field.stepSize) return;
      const midi = inputRef.current;
      const voiced = validPitch(midi);
      const reduced = motion.matches;
      if (now - lastPaint >= FRAME_MS || reduced) {
        const elapsed = Number.isFinite(lastPaint) ? Math.max(1, now - lastPaint) : FRAME_MS;
        lastPaint = now;
        context!.clearRect(0, 0, field.width, field.height);
        if (voiced) {
          if (!hadVoice) phrase += 1;
          smoothed = reduced || smoothed == null || now - lastVoicedAt > 150 ? midi : smoothed + (midi - smoothed) * (1 - Math.exp(-elapsed / 65));
          lastVoicedAt = now;
          if (!reduced) points.push({ at: now, midi: smoothed, phrase });
        } else smoothed = null;
        hadVoice = voiced;
        points = reduced ? [] : points.filter((point) => now - point.at <= TAIL_MS).slice(-100);
        if (!reduced) drawTrail(context!, points, now, origin, field);
        if (voiced && smoothed != null) drawHead(context!, reduced ? field.width * .64 : flightX(now, origin, field.width), smoothed, field);
        const note = noteRef.current;
        if (note && voiced) {
          const y = field.middleC + pitchStaffStep(Math.round(midi)) * field.stepSize;
          note.style.visibility = y >= 0 && y <= field.height ? "visible" : "hidden";
        }
      }
      if (!reduced && (voiced || points.length)) animation = window.requestAnimationFrame(render);
    }
    function queueResize() { resizePending = true; requestPaint(); }
    function updateMotion() {
      if (animation) window.cancelAnimationFrame(animation);
      animation = 0;
      points = [];
      smoothed = null;
      lastPaint = -Infinity;
      requestPaint();
    }
    function updateVisibility() {
      if (document.hidden) {
        if (animation) window.cancelAnimationFrame(animation);
        animation = 0;
        points = [];
        smoothed = null;
        hadVoice = false;
      } else {
        origin = performance.now();
        lastPaint = -Infinity;
        resizePending = true;
        requestPaint();
      }
    }
    requestPaintRef.current = requestPaint;
    const observer = new ResizeObserver(queueResize);
    observer.observe(container);
    observer.observe(probe);
    motion.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateVisibility);
    window.addEventListener("resize", queueResize);
    window.visualViewport?.addEventListener("resize", queueResize);
    requestPaint();
    return () => {
      disposed = true;
      observer.disconnect();
      if (animation) window.cancelAnimationFrame(animation);
      motion.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateVisibility);
      window.removeEventListener("resize", queueResize);
      window.visualViewport?.removeEventListener("resize", queueResize);
      requestPaintRef.current = null;
      points = [];
    };
  }, []);

  return <div className={styles.overlay} ref={fieldRef} aria-hidden="true" data-pitch-visual="hum">
    <span className={styles.geometryProbe} ref={probeRef} />
    <canvas ref={canvasRef} />
    {nearest != null && color && step != null ? <svg ref={noteRef} className={styles.wholeNote} viewBox="-2.3 -8 4.6 16" style={{ "--hum-note-color": color.color, "--hum-note-step": step } as CSSProperties}>
      {pitchStaffLedgerSteps(nearest).map((ledgerStep) => <line key={ledgerStep} x1="-1.6" x2="1.6" y1={ledgerStep - step} y2={ledgerStep - step} className={styles.ledger} />)}
      <path fillRule="evenodd" d="M1.2 0A1.2 .76 0 1 1-1.2 0A1.2 .76 0 1 1 1.2 0ZM.48-.17A.49 .56-20 1 0-.48 .17A.49 .56-20 1 0 .48-.17Z" />
      {[1, 3, 6, 8, 10].includes(color.pitchClass) ? <text x="-2.4" y=".7" className={styles.accidental}>♯</text> : null}
    </svg> : null}
  </div>;
}
