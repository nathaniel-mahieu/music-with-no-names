"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { analyzeAnchorHum, humAnalysisFftSize, humInputRms, stableHumFrequency } from "@/lib/pitch-anchor-capture-model";

type HumMonitorPhase = "ready" | "requesting" | "listening";
type HumInput = { deviceId: string; label: string };
type HumMonitorState = {
  phase: HumMonitorPhase;
  pitchMidi: number | null;
  hasSignal: boolean;
  inputLabel: string;
  warning: boolean;
  notice: string;
};

const INITIAL_STATE: HumMonitorState = {
  phase: "ready",
  pitchMidi: null,
  hasSignal: false,
  inputLabel: "",
  warning: false,
  notice: "",
};
const SIGNAL_FLOOR = .00012;

/** Named audio inputs, or null when the browser cannot list them. */
async function listHumInputs(): Promise<HumInput[] | null> {
  try {
    const devices = await navigator.mediaDevices?.enumerateDevices?.();
    if (!devices) return null;
    return devices.filter(({ kind, deviceId }) => kind === "audioinput" && deviceId && deviceId !== "default" && deviceId !== "communications")
      .map(({ deviceId, label }, index) => ({ deviceId, label: label || `Microphone ${index + 1}` }));
  } catch {
    return null; // The default input is available even when device names are hidden.
  }
}

/** One opt-in microphone session that can remain mounted across lab changes. */
export function useHumMonitor({ isTrainerReferencePlaying }: {
  isTrainerReferencePlaying: () => boolean;
}) {
  const [state, setState] = useState<HumMonitorState>(INITIAL_STATE);
  const [steadyFrequencyHz, setSteadyFrequencyHz] = useState<number | null>(null);
  const [inputs, setInputs] = useState<HumInput[]>([]);
  const [inputId, setInputId] = useState("");
  const mounted = useRef(false);
  const phase = useRef<HumMonitorPhase>("ready");
  const cancel = useRef<(() => void) | null>(null);

  const stop = useCallback((notice = "") => {
    cancel.current?.();
    phase.current = "ready";
    if (mounted.current) setState({ ...INITIAL_STATE, notice, warning: Boolean(notice) });
  }, []);

  const refreshInputs = useCallback(() => listHumInputs().then((devices) => {
    if (mounted.current && devices) setInputs(devices);
  }), []);

  useEffect(() => {
    mounted.current = true;
    void refreshInputs();
    const devices = navigator.mediaDevices;
    const onVisibility = () => {
      if (document.hidden && cancel.current) stop("Hum monitor stopped while this page was hidden. Start again when you’re ready.");
    };
    const onPageHide = () => {
      if (cancel.current) stop();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    devices?.addEventListener?.("devicechange", refreshInputs);
    return () => {
      mounted.current = false;
      cancel.current?.();
      phase.current = "ready";
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      devices?.removeEventListener?.("devicechange", refreshInputs);
    };
  }, [refreshInputs, stop]);

  const start = useCallback(async (deviceId: string) => {
    const Context = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!navigator.mediaDevices?.getUserMedia || !Context) {
      if (mounted.current) setState({
        ...INITIAL_STATE, warning: true,
        notice: "Microphone analysis needs a microphone-capable browser over HTTPS or localhost.",
      });
      return;
    }
    cancel.current?.();
    phase.current = "requesting";
    setState({ ...INITIAL_STATE, phase: "requesting", notice: "Allow microphone access to follow your hum. Audio stays in this tab." });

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
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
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
      const rawAnalyser = context.createAnalyser();
      rawAnalyser.fftSize = 2_048;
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
      const silentOutput = context.createGain();
      silentOutput.gain.value = 0;
      nodes.push(source, rawAnalyser, highPass, lowPass, analyser, silentOutput);
      // Keep the analysis graph pulled by the audio engine with a silent output.
      source.connect(rawAnalyser).connect(highPass).connect(lowPass).connect(analyser).connect(silentOutput).connect(context.destination);
      const rawSamples = new Float32Array(rawAnalyser.fftSize);
      const samples = new Float32Array(analyser.fftSize);
      const sampleRate = context.sampleRate;
      const label = track.label || "system default microphone";
      const listeningNotice = `Listening through ${label}. Audio stays in this tab.`;
      const noSignalNotice = `No sound from ${label}. Check its mute switch or choose your webcam in Visuals.`;
      const mutedNotice = `Microphone muted or paused. Check ${label} in Visuals.`;
      let priorFrequency: number | null = null;
      let stable: number[] = [];
      let missingFrames = 0;
      let noSignalFrames = 0;
      let lastSignalAt = -Infinity;
      phase.current = "listening";
      setState({ ...INITIAL_STATE, phase: "listening", inputLabel: label, warning: track.muted, notice: track.muted ? mutedNotice : listeningNotice });
      void refreshInputs();

      track.onmute = () => {
        if (stopped) return;
        priorFrequency = null;
        stable = [];
        missingFrames = 0;
        noSignalFrames = 0;
        lastSignalAt = -Infinity;
        setState((current) => ({ ...current, pitchMidi: null, hasSignal: false, warning: true, notice: mutedNotice }));
      };
      track.onunmute = () => {
        if (!stopped) setState((current) => ({ ...current, notice: listeningNotice, warning: false }));
      };
      track.onended = () => {
        if (!stopped) stop("Microphone disconnected. Check your system input and start again.");
      };
      context.onstatechange = () => {
        if (!stopped && context?.state !== "running") stop("Microphone paused. Start the hum monitor again when you’re ready.");
      };
      timer = window.setInterval(() => {
        if (stopped || !mounted.current || track.muted) return;
        analyser.getFloatTimeDomainData(samples);
        rawAnalyser.getFloatTimeDomainData(rawSamples);
        const now = performance.now();
        // Hidden quiz references must never become visible through microphone bleed.
        const hiddenReference = isTrainerReferencePlaying();
        const pitch = hiddenReference ? null : analyzeAnchorHum(samples, sampleRate);
        const heardSound = pitch != null || humInputRms(rawSamples) >= SIGNAL_FLOOR;
        if (heardSound) lastSignalAt = now;
        noSignalFrames = heardSound ? 0 : noSignalFrames + 1;
        const hasSignal = now - lastSignalAt < 300;
        if (hiddenReference) {
          priorFrequency = null;
          stable = [];
          missingFrames = 3;
        }
        if (!pitch) {
          missingFrames += 1;
          if (missingFrames >= 3) {
            priorFrequency = null;
            stable = [];
          }
          const warning = noSignalFrames >= 16;
          const notice = warning ? noSignalNotice : listeningNotice;
          setState((current) => {
            const pitchMidi = missingFrames >= 3 ? null : current.pitchMidi;
            if (pitchMidi === current.pitchMidi && hasSignal === current.hasSignal && warning === current.warning) return current;
            return { ...current, pitchMidi, hasSignal, notice, warning };
          });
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
        setState((current) => {
          if (current.pitchMidi != null && Math.abs(current.pitchMidi - pitchMidi) < .002 && current.hasSignal && !current.warning) return current;
          return { ...current, pitchMidi, hasSignal: true, warning: false, notice: listeningNotice };
        });
        stable = [...stable, frequencyHz].slice(-5);
        const steady = stableHumFrequency(stable);
        if (steady != null) setSteadyFrequencyHz((current) => current != null && Math.abs(1200 * Math.log2(steady / current)) < 3 ? current : steady);
      }, 75);
    } catch (error) {
      if (stopped || !mounted.current) return;
      const name = error instanceof Error || error instanceof DOMException ? error.name : "";
      if (deviceId && (name === "NotFoundError" || name === "OverconstrainedError")) {
        setInputId("");
        void refreshInputs();
        stop("That microphone is unavailable. Choose another in Visuals or restart Hum to use the default.");
        return;
      }
      stop(name === "NotAllowedError" || name === "SecurityError"
        ? "Allow microphone access for this site in your browser, then start the hum monitor again."
        : name === "NotFoundError" || name === "OverconstrainedError"
          ? "No microphone is available. Connect your microphone and check your system input."
          : name === "NotReadableError"
            ? "The microphone is busy or unavailable. Close other microphone apps and try again."
            : "The microphone could not start. Check your browser and system input, then try again.");
    }
  }, [isTrainerReferencePlaying, refreshInputs, stop]);

  const toggle = useCallback(() => {
    if (!mounted.current) return;
    if (phase.current !== "ready") stop();
    else void start(inputId);
  }, [inputId, start, stop]);

  const selectInput = useCallback((deviceId: string) => {
    if (deviceId === inputId || phase.current === "requesting") return;
    setInputId(deviceId);
    if (phase.current === "listening") void start(deviceId);
  }, [inputId, start]);

  return { ...state, steadyFrequencyHz, toggle, inputId, inputs, selectInput };
}
