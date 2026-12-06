/**
 * Wave 19C — Opt-In Procedural Web Audio Wind-Tunnel Foley Synthesizer
 * - Muted by default (zero AudioContext creation until explicit user click).
 * - Synthesizes filtered aerodynamic pink-noise airflow pitched dynamically by
 *   freestream Mach/velocity + subtle collector turbine hum + crisp harmonic
 *   feedback chimes on activity phase / aero preset / DRS / tour switches.
 * - Auto-silences smoothly on `tvt:pause-bg-webgl` (e.g. Docs open),
 *   `document.hidden` (`visibilitychange`), and simulation pause.
 * - 100% CSP-safe (zero external audio assets) with graceful Web Audio fallback.
 */

import type { TunnelActivityPhaseId } from "./tunnelActivityDirector";

export interface CfdFoleyTelemetryInput {
  readonly speedKmh: number;
  readonly drsOpen: boolean;
  readonly porpoisingStallActive: boolean;
  readonly porpoisingIndex: number;
  readonly activityPhase: TunnelActivityPhaseId;
}

export interface CfdFoleyAcousticParams {
  readonly machApprox: number;
  readonly speedNorm: number;
  readonly airflowCenterHz: number;
  readonly airflowQ: number;
  readonly airflowGain: number;
  readonly turbineHz: number;
  readonly turbineGain: number;
  readonly shimmerGain: number;
}

export type FoleyChimeKind = "preset" | "drs" | "tour" | "toggle";

export interface CfdAudioFoleyHandle {
  readonly isSupported: () => boolean;
  readonly isEnabled: () => boolean;
  readonly isSilenced: () => boolean;
  readonly setEnabled: (enabled: boolean) => boolean;
  readonly setSimulationPaused: (paused: boolean) => void;
  readonly updateAerodynamics: (input: CfdFoleyTelemetryInput) => CfdFoleyAcousticParams;
  readonly playPhaseChime: (phase: TunnelActivityPhaseId) => boolean;
  readonly playFeedbackChime: (kind?: FoleyChimeKind) => boolean;
  readonly dispose: () => void;
}

export interface CfdAudioFoleyOptions {
  readonly createAudioContext?: () => AudioContext | null;
  readonly masterVolume?: number;
}

const PHASE_CHIME_NOTES: Readonly<Record<TunnelActivityPhaseId, readonly [number, number]>> = {
  laminar_smoke: [523.25, 783.99], // C5 -> G5 (clean laminar fifth)
  high_aoa_sweep: [587.33, 880.0], // D5 -> A5 (energetic AoA lift)
  piv_laser_scan: [659.25, 987.77], // E5 -> B5 (precision optical scan)
  mach_validation: [783.99, 1174.66], // G5 -> D6 (validation lock)
};

const FEEDBACK_CHIME_NOTES: Readonly<Record<FoleyChimeKind, readonly [number, number]>> = {
  preset: [659.25, 880.0],
  drs: [740.0, 1108.73],
  tour: [587.33, 880.0],
  toggle: [523.25, 659.25],
};

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Pure deterministic aerodynamic-to-acoustic parameter mapper (tested in Node!).
 * Converts freestream velocity (km/h), Mach number, DRS state, stall state,
 * and active living-world choreography phase into smooth filter/gain targets.
 */
export function computeFoleyParameters(input: CfdFoleyTelemetryInput): CfdFoleyAcousticParams {
  const speedKmh = Number.isFinite(input.speedKmh) ? clamp(input.speedKmh, 40, 400) : 250;
  const velocityMs = speedKmh / 3.6;
  const machApprox = velocityMs / 343.0; // standard sea-level speed of sound (343 m/s)
  const speedNorm = clamp((speedKmh - 60) / 280, 0, 1.15);

  const phasePitchBoost =
    input.activityPhase === "mach_validation"
      ? 240
      : input.activityPhase === "high_aoa_sweep"
        ? 110
        : input.activityPhase === "piv_laser_scan"
          ? 70
          : 0;

  const drsBrightnessHz = input.drsOpen ? 165 : 0;
  const stallDipHz = input.porpoisingStallActive ? -95 : 0;
  const porpNorm = clamp((Number.isFinite(input.porpoisingIndex) ? input.porpoisingIndex : 0) / 100, 0, 1);

  const airflowCenterHz = clamp(
    180 + speedNorm * 660 + machApprox * 380 + phasePitchBoost + drsBrightnessHz + stallDipHz,
    140,
    1850,
  );

  const airflowQ = clamp(
    1.15 + (input.activityPhase === "high_aoa_sweep" ? 0.55 : 0) + porpNorm * 0.65 - (input.drsOpen ? 0.18 : 0),
    0.75,
    3.2,
  );

  const airflowGain = clamp(
    0.16 + speedNorm * 0.34 + (input.activityPhase === "mach_validation" ? 0.08 : 0) - (input.drsOpen ? 0.04 : 0),
    0.1,
    0.68,
  );

  const turbineHz = clamp(52 + speedNorm * 68 + (input.activityPhase === "mach_validation" ? 14 : 0), 45, 165);
  const turbineGain = clamp(0.05 + speedNorm * 0.075 + (input.porpoisingStallActive ? 0.045 : 0), 0.04, 0.2);
  const shimmerGain = clamp(
    0.03 + speedNorm * 0.08 + (input.drsOpen ? 0.04 : 0) + (input.activityPhase === "mach_validation" ? 0.05 : 0),
    0.02,
    0.22,
  );

  return {
    machApprox,
    speedNorm,
    airflowCenterHz,
    airflowQ,
    airflowGain,
    turbineHz,
    turbineGain,
    shimmerGain,
  };
}

/**
 * Generates a seamless 2.5s Paul Kellet pink-noise PCM buffer (deterministic LCG).
 */
function buildPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const durationSec = 2.5;
  const sampleRate = ctx.sampleRate || 44100;
  const frameCount = Math.max(1024, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const channel = buffer.getChannelData(0);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  let seed = 0x51a7c3d1;

  for (let i = 0; i < frameCount; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = (seed / 4294967295) * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
    b6 = white * 0.115926;
    channel[i] = clamp(pink, -0.95, 0.95);
  }

  // Smooth crossfade last 256 samples with first 256 samples for click-free seamless looping
  const fadeLen = Math.min(256, Math.floor(frameCount / 8));
  for (let i = 0; i < fadeLen; i++) {
    const t = i / fadeLen;
    channel[frameCount - fadeLen + i] =
      channel[frameCount - fadeLen + i] * (1 - t) + channel[i] * t;
  }

  return buffer;
}

function resolveNativeAudioContextCtor(): (new () => AudioContext) | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

export function createCfdAudioFoley(options: CfdAudioFoleyOptions = {}): CfdAudioFoleyHandle {
  const masterCeiling = clamp(options.masterVolume ?? 0.18, 0.02, 0.4);
  const hasNativeOrCustomCtor =
    typeof options.createAudioContext === "function" || resolveNativeAudioContextCtor() !== null;

  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let airflowFilter: BiquadFilterNode | null = null;
  let airflowGainNode: GainNode | null = null;
  let shimmerFilter: BiquadFilterNode | null = null;
  let shimmerGainNode: GainNode | null = null;
  let noiseSource: AudioBufferSourceNode | null = null;
  let turbineOsc: OscillatorNode | null = null;
  let turbineGainNode: GainNode | null = null;

  let enabled = false;
  let docHidden = typeof document !== "undefined" ? Boolean(document.hidden) : false;
  let externalWebglPaused = false;
  let simPaused = false;
  let disposed = false;
  let lastParams: CfdFoleyAcousticParams = computeFoleyParameters({
    speedKmh: 250,
    drsOpen: false,
    porpoisingStallActive: false,
    porpoisingIndex: 0,
    activityPhase: "laminar_smoke",
  });

  const isSilenced = (): boolean => disposed || !enabled || docHidden || externalWebglPaused || simPaused;

  const syncMasterOutput = (): void => {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const silent = isSilenced();
    const targetGain = silent ? 0.0001 : masterCeiling;
    try {
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(targetGain, now, silent ? 0.035 : 0.08);
      if (silent && ctx.state === "running" && typeof ctx.suspend === "function") {
        void ctx.suspend().catch(() => {});
      } else if (!silent && ctx.state === "suspended" && typeof ctx.resume === "function") {
        void ctx.resume().catch(() => {});
      }
    } catch {
      // Defensive guard against closed/mocked AudioContext
    }
  };

  const applyParamsToGraph = (params: CfdFoleyAcousticParams): void => {
    if (!ctx || !airflowFilter || !airflowGainNode || !shimmerFilter || !shimmerGainNode || !turbineOsc || !turbineGainNode) {
      return;
    }
    const now = ctx.currentTime;
    try {
      airflowFilter.frequency.setTargetAtTime(params.airflowCenterHz, now, 0.07);
      airflowFilter.Q.setTargetAtTime(params.airflowQ, now, 0.09);
      airflowGainNode.gain.setTargetAtTime(params.airflowGain, now, 0.08);

      shimmerFilter.frequency.setTargetAtTime(params.airflowCenterHz * 2.1, now, 0.08);
      shimmerGainNode.gain.setTargetAtTime(params.shimmerGain, now, 0.08);

      turbineOsc.frequency.setTargetAtTime(params.turbineHz, now, 0.09);
      turbineGainNode.gain.setTargetAtTime(params.turbineGain, now, 0.09);
    } catch {
      // Defensive guard
    }
  };

  const ensureGraphInitialized = (): boolean => {
    if (disposed || !hasNativeOrCustomCtor) return false;
    if (ctx) return true;

    try {
      const created = options.createAudioContext
        ? options.createAudioContext()
        : (() => {
            const Ctor = resolveNativeAudioContextCtor();
            return Ctor ? new Ctor() : null;
          })();
      if (!created) return false;

      ctx = created;
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.0001;
      masterGain.connect(ctx.destination);

      // Continuous pink-noise wind-tunnel airflow source
      const noiseBuf = buildPinkNoiseBuffer(ctx);
      noiseSource = ctx.createBufferSource();
      noiseSource.buffer = noiseBuf;
      noiseSource.loop = true;

      airflowFilter = ctx.createBiquadFilter();
      airflowFilter.type = "bandpass";
      airflowFilter.frequency.value = lastParams.airflowCenterHz;
      airflowFilter.Q.value = lastParams.airflowQ;

      airflowGainNode = ctx.createGain();
      airflowGainNode.gain.value = lastParams.airflowGain;

      shimmerFilter = ctx.createBiquadFilter();
      shimmerFilter.type = "highpass";
      shimmerFilter.frequency.value = lastParams.airflowCenterHz * 2.0;

      shimmerGainNode = ctx.createGain();
      shimmerGainNode.gain.value = lastParams.shimmerGain;

      noiseSource.connect(airflowFilter);
      airflowFilter.connect(airflowGainNode);
      airflowGainNode.connect(masterGain);

      noiseSource.connect(shimmerFilter);
      shimmerFilter.connect(shimmerGainNode);
      shimmerGainNode.connect(masterGain);

      // Subtle collector turbine fan resonance hum
      turbineOsc = ctx.createOscillator();
      turbineOsc.type = "triangle";
      turbineOsc.frequency.value = lastParams.turbineHz;

      const turbineFilter = ctx.createBiquadFilter();
      turbineFilter.type = "lowpass";
      turbineFilter.frequency.value = 190;

      turbineGainNode = ctx.createGain();
      turbineGainNode.gain.value = lastParams.turbineGain;

      turbineOsc.connect(turbineFilter);
      turbineFilter.connect(turbineGainNode);
      turbineGainNode.connect(masterGain);

      noiseSource.start();
      turbineOsc.start();
      return true;
    } catch {
      ctx = null;
      masterGain = null;
      return false;
    }
  };

  const triggerTwoToneChime = (notes: readonly [number, number]): boolean => {
    if (isSilenced() || !ctx || !masterGain) return false;
    try {
      const now = ctx.currentTime;
      notes.forEach((freq, idx) => {
        if (!ctx || !masterGain) return;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        const t0 = now + idx * 0.055;
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t0);
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.exponentialRampToValueAtTime(0.22, t0 + 0.012);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.145);
        osc.connect(env);
        env.connect(masterGain);
        osc.start(t0);
        osc.stop(t0 + 0.16);
      });
      return true;
    } catch {
      return false;
    }
  };

  const handleVisibilityChange = (): void => {
    if (typeof document === "undefined") return;
    docHidden = Boolean(document.hidden);
    syncMasterOutput();
  };

  const handleExternalPause = (ev: Event): void => {
    const detail = (ev as CustomEvent<boolean | { paused?: boolean }>).detail;
    externalWebglPaused =
      typeof detail === "boolean"
        ? detail
        : typeof detail === "object" && detail !== null && typeof detail.paused === "boolean"
          ? detail.paused
          : Boolean(detail);
    syncMasterOutput();
  };

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }
  if (typeof window !== "undefined") {
    window.addEventListener("tvt:pause-bg-webgl", handleExternalPause as EventListener);
  }

  return {
    isSupported: () => hasNativeOrCustomCtor,
    isEnabled: () => enabled && !disposed,
    isSilenced,

    setEnabled(nextEnabled: boolean): boolean {
      if (disposed) return false;
      if (!nextEnabled) {
        enabled = false;
        syncMasterOutput();
        return false;
      }
      const ready = ensureGraphInitialized();
      if (!ready) {
        enabled = false;
        return false;
      }
      enabled = true;
      applyParamsToGraph(lastParams);
      syncMasterOutput();
      triggerTwoToneChime(FEEDBACK_CHIME_NOTES.toggle);
      return true;
    },

    setSimulationPaused(paused: boolean): void {
      if (disposed || simPaused === paused) return;
      simPaused = paused;
      syncMasterOutput();
    },

    updateAerodynamics(input: CfdFoleyTelemetryInput): CfdFoleyAcousticParams {
      lastParams = computeFoleyParameters(input);
      if (!isSilenced()) {
        applyParamsToGraph(lastParams);
      }
      return lastParams;
    },

    playPhaseChime(phase: TunnelActivityPhaseId): boolean {
      const notes = PHASE_CHIME_NOTES[phase] ?? PHASE_CHIME_NOTES.laminar_smoke;
      return triggerTwoToneChime(notes);
    },

    playFeedbackChime(kind: FoleyChimeKind = "preset"): boolean {
      const notes = FEEDBACK_CHIME_NOTES[kind] ?? FEEDBACK_CHIME_NOTES.preset;
      return triggerTwoToneChime(notes);
    },

    dispose(): void {
      if (disposed) return;
      disposed = true;
      enabled = false;

      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
      if (typeof window !== "undefined") {
        window.removeEventListener("tvt:pause-bg-webgl", handleExternalPause as EventListener);
      }

      try {
        noiseSource?.stop();
      } catch {
        // Ignore already stopped source
      }
      try {
        turbineOsc?.stop();
      } catch {
        // Ignore already stopped osc
      }
      noiseSource?.disconnect();
      turbineOsc?.disconnect();
      airflowFilter?.disconnect();
      airflowGainNode?.disconnect();
      shimmerFilter?.disconnect();
      shimmerGainNode?.disconnect();
      turbineGainNode?.disconnect();
      masterGain?.disconnect();

      if (ctx && typeof ctx.close === "function") {
        void ctx.close().catch(() => {});
      }

      ctx = null;
      masterGain = null;
      airflowFilter = null;
      airflowGainNode = null;
      shimmerFilter = null;
      shimmerGainNode = null;
      noiseSource = null;
      turbineOsc = null;
      turbineGainNode = null;
    },
  };
}
