"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { absolutePitchMidi } from "@/lib/piano-absolute-pitch-model";
import { conventionalPitchName } from "@/lib/piano-model";
import { analyzeAnchorHum, humAnalysisFftSize, humInputMeterLevel, humInputRms, stableHumFrequency, type HumPitchReading } from "@/lib/pitch-anchor-capture-model";
import { matchVocalPitch } from "@/lib/vocal-pitch-model";
import { HumPitchStaff } from "./HumPitchStaff";
import styles from "./PianoAbsolutePitchHud.module.css";

type Phase = "ready" | "requesting" | "listening";
type AnchorResult = { nearestMidi: number; targetMidi: number; cents: number };
type AudioInput = { deviceId: string; label: string };
const SYSTEM_INPUT = "default";

export function PitchAnchorCapture({ anchor, onStartCapture, onPlayReference }: {
  anchor: number;
  onStartCapture: () => void;
  onPlayReference: (midi: number) => void;
}) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<AnchorResult | null>(null);
  const [inputs, setInputs] = useState<AudioInput[]>([]);
  const [selectedInput, setSelectedInput] = useState(SYSTEM_INPUT);
  const [activeInput, setActiveInput] = useState("");
  const [inputRms, setInputRms] = useState(0);
  const [liveMidi, setLiveMidi] = useState<number | null>(null);
  const [reading, setReading] = useState<HumPitchReading | null>(null);
  const cancel = useRef<(() => void) | null>(null);
  const mounted = useRef(false);
  const phaseRef = useRef(phase);
  const selectedInputRef = useRef(selectedInput);
  const callbacks = useRef({ anchor, onStartCapture, onPlayReference });
  phaseRef.current = phase;
  selectedInputRef.current = selectedInput;
  callbacks.current = { anchor, onStartCapture, onPlayReference };

  const stopMonitoring = useCallback((message = "Microphone stopped.") => {
    cancel.current?.();
    phaseRef.current = "ready";
    if (!mounted.current) return;
    setPhase("ready");
    setLiveMidi(null);
    setReading(null);
    setInputRms(0);
    setActiveInput("");
    setNotice(message);
  }, []);

  const refreshInputs = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (!mounted.current) return;
      const next = devices.filter((device) => device.kind === "audioinput"
        && device.deviceId && device.deviceId !== "default" && device.deviceId !== "communications")
        .map((device, index) => ({ deviceId: device.deviceId, label: device.label || `Microphone ${index + 1}` }));
      const selected = selectedInputRef.current;
      const missingSelection = selected !== SYSTEM_INPUT && !next.some((input) => input.deviceId === selected);
      if (missingSelection && phaseRef.current === "requesting") return;
      setInputs(next);
      if (missingSelection) {
        if (phaseRef.current === "listening") stopMonitoring("That microphone disconnected. System default is selected; start the monitor again.");
        selectedInputRef.current = SYSTEM_INPUT;
        setSelectedInput(SYSTEM_INPUT);
      }
    } catch { /* System default remains usable if the browser hides its device list. */ }
  }, [stopMonitoring]);

  useEffect(() => {
    mounted.current = true;
    void refreshInputs();
    const devices = navigator.mediaDevices;
    const onDevices = () => { void refreshInputs(); };
    const onVisibility = () => {
      if (document.hidden && cancel.current) stopMonitoring("Microphone stopped while this page was hidden. Start again when you’re ready.");
    };
    const onPageHide = () => stopMonitoring();
    devices?.addEventListener?.("devicechange", onDevices);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      mounted.current = false;
      cancel.current?.();
      devices?.removeEventListener?.("devicechange", onDevices);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [refreshInputs, stopMonitoring]);

  async function captureHum(deviceId = selectedInputRef.current) {
    const Context = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!navigator.mediaDevices?.getUserMedia || !Context) {
      setNotice("This browser does not offer microphone analysis. Open this page over HTTPS or localhost in a microphone-capable browser.");
      return;
    }
    cancel.current?.();
    callbacks.current.onStartCapture();
    phaseRef.current = "requesting";
    setPhase("requesting");
    setNotice("Waiting for microphone permission. Choose your webcam microphone from the input menu if needed.");
    setLiveMidi(null);
    setReading(null);
    setInputRms(0);
    setActiveInput("");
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
      await context.resume();
      if (stopped || !mounted.current) return;
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: { ideal: 1 },
          deviceId: deviceId === SYSTEM_INPUT ? { ideal: "default" } : { exact: deviceId },
          echoCancellation: { ideal: false },
          noiseSuppression: { ideal: false },
          autoGainControl: { ideal: true },
        },
        video: false,
      });
      if (stopped || !mounted.current || document.hidden) {
        stream.getTracks().forEach((track) => track.stop());
        if (!stopped) stopMonitoring();
        return;
      }
      if (context.state !== "running") await context.resume();
      if (stopped || !mounted.current) return;
      if (context.state !== "running") throw new Error("Audio input could not resume");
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
      source.connect(highPass).connect(lowPass).connect(analyser);
      nodes.push(source, highPass, lowPass, analyser);
      const samples = new Float32Array(analyser.fftSize);
      const sampleRate = context.sampleRate;
      const track = stream.getAudioTracks()[0];
      const label = track?.label || (deviceId === SYSTEM_INPUT ? "System default microphone" : "Selected microphone");
      let stable: number[] = [];
      let priorFrequency: number | null = null;
      let missingFrames = 0;
      let wasVoiced = false;
      phaseRef.current = "listening";
      setPhase("listening");
      setActiveInput(label);
      setNotice(`Listening through ${label}. Hum or sing a note; the monitor stays on until you stop it.`);
      void refreshInputs();
      if (track) {
        track.onmute = () => {
          if (stopped) return;
          setLiveMidi(null);
          setReading(null);
          setInputRms(0);
          setNotice("The microphone is muted or paused. Check its hardware mute and browser input settings.");
        };
        track.onunmute = () => {
          if (!stopped) setNotice(`Input resumed through ${label}. Hum or sing a note.`);
        };
        track.onended = () => {
          if (stopped) return;
          stopMonitoring("The microphone disconnected. Reconnect it or choose another input, then start again.");
          void refreshInputs();
        };
      }
      context.onstatechange = () => {
        if (!stopped && context?.state !== "running") stopMonitoring("Audio input paused. Start the hum monitor again when you’re ready.");
      };
      timer = window.setInterval(() => {
        if (stopped || !mounted.current) return;
        analyser.getFloatTimeDomainData(samples);
        const rms = humInputRms(samples);
        setInputRms(rms);
        const pitch = analyzeAnchorHum(samples, sampleRate);
        if (!pitch || track?.muted) {
          missingFrames += 1;
          if (missingFrames >= 3) {
            priorFrequency = null;
            stable = [];
            wasVoiced = false;
            setLiveMidi(null);
            setReading(null);
          }
          if (missingFrames === 12 && !track?.muted) setNotice(rms < .0002
            ? "No microphone signal yet. Check the input meter, hardware mute, or choose your webcam microphone above."
            : "Input is active. Hum or sing one note; a quiet steady vowel is enough.");
          return;
        }
        missingFrames = 0;
        if (!wasVoiced) setNotice(`Pitch detected through ${label}. Keep humming, or move between notes.`);
        wasVoiced = true;
        const jump = priorFrequency == null ? Infinity : Math.abs(1200 * Math.log2(pitch.frequencyHz / priorFrequency));
        const frequency = priorFrequency != null && jump < 180
          ? Math.exp(Math.log(priorFrequency) * .35 + Math.log(pitch.frequencyHz) * .65)
          : pitch.frequencyHz;
        if (jump >= 180) stable = [];
        priorFrequency = frequency;
        const midi = 69 + 12 * Math.log2(frequency / 440);
        setLiveMidi(midi);
        setReading({ ...pitch, frequencyHz: frequency, midi, nearestMidi: Math.round(midi), cents: (midi - Math.round(midi)) * 100 });
        stable = [...stable, frequency].slice(-5);
        const medianHz = stableHumFrequency(stable);
        if (medianHz == null) return;
        const match = matchVocalPitch(medianHz, absolutePitchMidi(callbacks.current.anchor, 4));
        if (!match) return;
        const octaveOffset = Math.round(match.targetSemitones / 12);
        const next = {
          nearestMidi: match.nearestMidi,
          targetMidi: match.targetMidi + octaveOffset * 12,
          cents: Math.round(match.targetCents - octaveOffset * 1200),
        };
        setResult((current) => current && current.nearestMidi === next.nearestMidi && current.targetMidi === next.targetMidi && Math.abs(current.cents - next.cents) < 3 ? current : next);
      }, 75);
    } catch (error) {
      if (stopped || !mounted.current) return;
      dispose();
      phaseRef.current = "ready";
      setPhase("ready");
      setLiveMidi(null);
      setReading(null);
      setInputRms(0);
      setActiveInput("");
      const name = error instanceof Error || error instanceof DOMException ? error.name : "";
      if (name === "NotFoundError" || name === "OverconstrainedError") {
        selectedInputRef.current = SYSTEM_INPUT;
        setSelectedInput(SYSTEM_INPUT);
        setNotice("That microphone is unavailable. System default is selected; connect your webcam or choose another input and try again.");
        void refreshInputs();
      } else setNotice(name === "NotAllowedError" || name === "SecurityError"
        ? "Allow microphone access for this site in your browser, then start the monitor again."
        : name === "NotReadableError"
          ? "The microphone is busy or unavailable. Close other microphone apps, choose your input, and try again."
          : "The microphone could not start. Check your browser input and try again.");
    }
  }

  const targetMidi = result?.targetMidi ?? absolutePitchMidi(anchor, 4);
  const cents = result?.cents ?? 0;
  const distance = cents === 0 ? "centered" : `${Math.abs(cents)} cents ${cents > 0 ? "above" : "below"}`;
  const level = humInputMeterLevel(inputRms);

  return <section className={`${styles.round} ${styles.humCapture}`} aria-label="Hum measurement">
    <p>Your audio stays in this tab.</p>
    <div className={styles.humControls}>
      <label className={styles.humInput}>Microphone
        <select aria-label="Microphone source" value={selectedInput} disabled={phase === "requesting"} onChange={(event) => {
          const deviceId = event.target.value;
          selectedInputRef.current = deviceId;
          setSelectedInput(deviceId);
          if (phaseRef.current === "listening") void captureHum(deviceId);
        }}>
          <option value={SYSTEM_INPUT}>System default microphone</option>
          {inputs.map((input) => <option key={input.deviceId} value={input.deviceId}>{input.label}</option>)}
        </select>
      </label>
      <label className={styles.humInput}>Input level
        <meter className={styles.humMeter} aria-label="Microphone input level" min={0} max={1} low={.12} high={.94} optimum={.55} value={level}>{Math.round(level * 100)}%</meter>
      </label>
    </div>
    <div className={styles.roundControls}>
      {phase === "ready"
        ? <button type="button" className={styles.primary} onClick={() => void captureHum()}>Start hum monitor</button>
        : <button type="button" onClick={() => stopMonitoring(phase === "requesting" ? "Microphone request cancelled." : undefined)}>{phase === "requesting" ? "Cancel microphone" : "Stop hum monitor"}</button>}
      <button type="button" disabled={result == null || phase !== "ready"} onClick={() => callbacks.current.onPlayReference(targetMidi)}>Hear {conventionalPitchName(targetMidi)} reference</button>
    </div>
    <div className={styles.humReading}>
      <strong>{reading ? `${conventionalPitchName(reading.nearestMidi)} · ${reading.frequencyHz.toFixed(1)} Hz` : phase === "listening" ? "Listening for your voice" : phase === "requesting" ? "Opening microphone" : "Microphone ready"}</strong>
      <span>{activeInput || (selectedInput === SYSTEM_INPUT ? "System default input" : inputs.find((input) => input.deviceId === selectedInput)?.label || "Selected input")}{reading ? ` · ${Math.round(reading.clarity * 100)}% periodicity` : ""}</span>
    </div>
    {notice ? <p className={styles.counter} role="status">{notice}</p> : null}
    <HumPitchStaff pitchMidi={liveMidi} listening={phase === "listening"} />
    {result ? <p className={styles.outcome}>
      <strong>Latest steady hum: {conventionalPitchName(result.nearestMidi)}</strong>
      <span>{distance === "centered" ? `Centered on ${conventionalPitchName(targetMidi)}.` : `${distance} ${conventionalPitchName(targetMidi)}.`} Target measured in your nearest octave.</span>
    </p> : null}
  </section>;
}
