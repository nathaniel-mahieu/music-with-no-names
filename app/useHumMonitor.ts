"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { analyzeAnchorHum, humAnalysisFftSize, humInputRms, stableHumFrequency } from "@/lib/pitch-anchor-capture-model";

type HumMonitorPhase = "ready" | "requesting" | "listening";
type HumMonitorState = {
  phase: HumMonitorPhase;
  pitchMidi: number | null;
  notice: string;
};

const INITIAL_STATE: HumMonitorState = {
  phase: "ready",
  pitchMidi: null,
  notice: "",
};

/** One opt-in microphone session that can remain mounted across lab changes. */
export function useHumMonitor({ getBackgroundNotes }: {
  getBackgroundNotes: () => readonly number[] | null;
}) {
  const [state, setState] = useState<HumMonitorState>(INITIAL_STATE);
  const [steadyFrequencyHz, setSteadyFrequencyHz] = useState<number | null>(null);
  const mounted = useRef(false);
  const phase = useRef<HumMonitorPhase>("ready");
  const cancel = useRef<(() => void) | null>(null);
  const background = useRef(getBackgroundNotes);
  background.current = getBackgroundNotes;

  const stop = useCallback((notice = "") => {
    cancel.current?.();
    phase.current = "ready";
    if (mounted.current) setState({ phase: "ready", pitchMidi: null, notice });
  }, []);

  useEffect(() => {
    mounted.current = true;
    const onVisibility = () => {
      if (document.hidden && cancel.current) stop("Hum monitor stopped while this page was hidden. Start again when you’re ready.");
    };
    const onPageHide = () => {
      if (cancel.current) stop();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      mounted.current = false;
      cancel.current?.();
      phase.current = "ready";
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [stop]);

  const start = useCallback(async () => {
    const Context = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!navigator.mediaDevices?.getUserMedia || !Context) {
      if (mounted.current) setState({
        phase: "ready", pitchMidi: null,
        notice: "Microphone analysis needs a microphone-capable browser over HTTPS or localhost.",
      });
      return;
    }
    cancel.current?.();
    phase.current = "requesting";
    setState({ phase: "requesting", pitchMidi: null, notice: "Allow microphone access to follow your hum. Audio stays in this tab." });

    let context: AudioContext | undefined;
    let stream: MediaStream | undefined;
    let timer: number | undefined;
    let stopped = false;
    const nodes: AudioNode[] = [];

    function dispose() {
      if (stopped) return;
      stopped = true;
      if (timer != null) window.clearInterval(timer);
      if (context) context.onstatechange = null;
      stream?.getTracks().forEach((track) => {
        track.onended = null;
        track.onmute = null;
        track.onunmute = null;
        track.stop();
      });
      nodes.forEach((node) => node.disconnect());
      if (context && context.state !== "closed") void context.close().catch(() => {});
      if (cancel.current === dispose) cancel.current = null;
    }
    cancel.current = dispose;

    try {
      context = new Context({ latencyHint: "interactive" });
      // Resume inside the explicit button gesture, before the permission prompt.
      await context.resume();
      if (stopped || !mounted.current) return;
      if (document.hidden) { stop(); return; }
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: { ideal: 1 },
          deviceId: { ideal: "default" },
          echoCancellation: { ideal: false },
          noiseSuppression: { ideal: false },
          autoGainControl: { ideal: true },
        },
        video: false,
      });
      // A permission prompt can outlive Stop, navigation, or another session.
      if (stopped || !mounted.current || document.hidden) {
        stream.getTracks().forEach((track) => track.stop());
        if (!stopped) stop();
        return;
      }
      if (context.state !== "running") await context.resume();
      if (stopped || !mounted.current) return;
      if (document.hidden) { stop(); return; }
      if (context.state !== "running") throw new Error("Audio input could not resume");
      const track = stream.getAudioTracks()[0];
      if (!track || track.readyState === "ended") throw new Error("No active microphone track");

      const source = context.createMediaStreamSource(stream);
      const highPass = context.createBiquadFilter();
      highPass.type = "highpass";
      highPass.frequency.value = 40;
      highPass.Q.value = Math.SQRT1_2;
      const lowPass = context.createBiquadFilter();
      lowPass.type = "lowpass";
      lowPass.frequency.value = 2_400;
      lowPass.Q.value = Math.SQRT1_2;
      const analyser = context.createAnalyser();
      analyser.fftSize = humAnalysisFftSize(context.sampleRate);
      nodes.push(source, highPass, lowPass, analyser);
      // Analysis only: never route the microphone to the speakers.
      source.connect(highPass).connect(lowPass).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const sampleRate = context.sampleRate;
      const label = track.label || "system default microphone";
      const listeningNotice = `Listening through ${label}. Audio stays in this tab.`;
      let priorFrequency: number | null = null;
      let candidate: { frequencyHz: number; frames: number } | null = null;
      let stable: number[] = [];
      let missingFrames = 0;
      let wasVoiced = false;
      phase.current = "listening";
      setState({ phase: "listening", pitchMidi: null, notice: listeningNotice });

      track.onmute = () => {
        if (stopped) return;
        priorFrequency = null;
        candidate = null;
        stable = [];
        missingFrames = 0;
        wasVoiced = false;
        setState({ phase: "listening", pitchMidi: null, notice: "Microphone muted or paused. Check its mute switch or browser input settings." });
      };
      track.onunmute = () => {
        if (!stopped) setState((current) => ({ ...current, notice: listeningNotice }));
      };
      track.onended = () => {
        if (!stopped) stop("Microphone disconnected. Check your system input and start again.");
      };
      context.onstatechange = () => {
        if (!stopped && context?.state !== "running") stop("Microphone paused. Start the hum monitor again when you’re ready.");
      };
      timer = window.setInterval(() => {
        if (stopped || !mounted.current) return;
        analyser.getFloatTimeDomainData(samples);
        const backgroundNotes = background.current();
        // Hidden quiz references must never become visible through microphone bleed.
        if (backgroundNotes == null) {
          priorFrequency = null;
          candidate = null;
          stable = [];
          wasVoiced = false;
          missingFrames = 0;
          setState((current) => current.pitchMidi == null ? current : { ...current, pitchMidi: null });
          return;
        }
        let pitch = track.muted ? null : analyzeAnchorHum(samples, sampleRate, backgroundNotes);
        // In a MIDI mix, require a short coherent onset or pitch jump. A
        // transient left after piano subtraction should not draw a whole note.
        if (pitch && backgroundNotes.length && (priorFrequency == null || Math.abs(1200 * Math.log2(pitch.frequencyHz / priorFrequency)) >= 180)) {
          const frames = candidate && Math.abs(1200 * Math.log2(pitch.frequencyHz / candidate.frequencyHz)) <= 80
            ? candidate.frames + 1 : 1;
          candidate = { frequencyHz: pitch.frequencyHz, frames };
          if (candidate.frames < 3) pitch = null;
          else candidate = null;
        } else candidate = null;
        if (!pitch) {
          missingFrames += 1;
          if (missingFrames >= 3) {
            priorFrequency = null;
            stable = [];
            wasVoiced = false;
            setState((current) => current.pitchMidi == null ? current : { ...current, pitchMidi: null });
          }
          if (missingFrames === 12 && !track.muted) {
            const notice = humInputRms(samples) < .0002
              ? "No microphone signal yet. Check your system input and microphone mute."
              : `Listening through ${label}. Hum or sing a note.`;
            setState((current) => ({ ...current, notice }));
          }
          return;
        }
        missingFrames = 0;
        const jump = priorFrequency == null ? Infinity : Math.abs(1200 * Math.log2(pitch.frequencyHz / priorFrequency));
        const frequencyHz = priorFrequency != null && jump < 180
          ? Math.exp(Math.log(priorFrequency) * .35 + Math.log(pitch.frequencyHz) * .65)
          : pitch.frequencyHz;
        if (jump >= 180) stable = [];
        priorFrequency = frequencyHz;
        const pitchMidi = 69 + 12 * Math.log2(frequencyHz / 440);
        const restoreNotice = !wasVoiced;
        wasVoiced = true;
        setState((current) => {
          const notice = restoreNotice ? listeningNotice : current.notice;
          if (current.pitchMidi != null && Math.abs(current.pitchMidi - pitchMidi) < .002 && current.notice === notice) return current;
          return { phase: "listening", pitchMidi, notice };
        });
        stable = [...stable, frequencyHz].slice(-5);
        const steady = stableHumFrequency(stable);
        if (steady != null) setSteadyFrequencyHz((current) => current != null && Math.abs(1200 * Math.log2(steady / current)) < 3 ? current : steady);
      }, 75);
    } catch (error) {
      if (stopped || !mounted.current) return;
      const name = error instanceof Error || error instanceof DOMException ? error.name : "";
      stop(name === "NotAllowedError" || name === "SecurityError"
        ? "Allow microphone access for this site in your browser, then start the hum monitor again."
        : name === "NotFoundError" || name === "OverconstrainedError"
          ? "No microphone is available. Connect your microphone and check your system input."
          : name === "NotReadableError"
            ? "The microphone is busy or unavailable. Close other microphone apps and try again."
            : "The microphone could not start. Check your browser and system input, then try again.");
    }
  }, [stop]);

  const toggle = useCallback(() => {
    if (!mounted.current) return;
    if (phase.current !== "ready") stop();
    else void start();
  }, [start, stop]);

  return { ...state, steadyFrequencyHz, toggle };
}
