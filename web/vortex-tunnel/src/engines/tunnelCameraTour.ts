/**
 * Wave 19C — Cinematic Guided Camera Tour State Machine & Interpolator
 * Smoothly glides the wind-tunnel camera across 4 signature landmarks:
 *   1. Wind Tunnel Establishing Bay
 *   2. Living CFD Aerodynamicist (Observation Gallery)
 *   3. Titanium Smoke Rake & Front-Wing Intake
 *   4. Rear Diffuser, Hydraulic AoA Sting & Vortex Wake
 *
 * Pure TypeScript (zero DOM/WebGL side effects), clamped dt <= 0.05s,
 * shortest-arc angular interpolation, and zero wall clipping.
 */

export type GuidedTourStopId =
  | "wind_tunnel"
  | "aerodynamicist"
  | "smoke_rake"
  | "rear_diffuser";

export interface GuidedTourStop {
  readonly id: GuidedTourStopId;
  readonly labelEn: string;
  readonly labelVi: string;
  readonly dwellSec: number;
  readonly theta: number;
  readonly phi: number;
  readonly radius: number;
  readonly target: readonly [number, number, number];
  readonly panThetaSpan: number; // gentle cinematic crane drift during dwell
}

export interface GuidedTourState {
  readonly active: boolean;
  readonly elapsedSec: number;
  readonly stopIndex: number;
}

export interface GuidedTourCameraPose {
  readonly theta: number;
  readonly phi: number;
  readonly radius: number;
  readonly target: readonly [number, number, number];
  readonly activeStopId: GuidedTourStopId;
  readonly stopIndex: number;
  readonly segmentProgress: number; // 0..1 within current stop segment
  readonly labelEn: string;
  readonly labelVi: string;
}

const MAX_DT_SEC = 0.05;
const GLIDE_FRACTION = 0.36; // first 36% of each segment glides smoothly from previous stop

export const GUIDED_TOUR_STOPS: readonly GuidedTourStop[] = [
  {
    id: "wind_tunnel",
    labelEn: "Wind Tunnel",
    labelVi: "Hầm Gió 3D",
    dwellSec: 4.8,
    theta: 0.62,
    phi: 1.20,
    radius: 5.95,
    target: [-0.20, 0.58, -0.20],
    panThetaSpan: 0.14,
  },
  {
    id: "aerodynamicist",
    labelEn: "CFD Aerodynamicist",
    labelVi: "Kỹ Sư Khí Động",
    dwellSec: 4.8,
    theta: 1.22,
    phi: 1.38,
    radius: 3.10,
    target: [-1.10, 1.28, -2.35],
    panThetaSpan: 0.12,
  },
  {
    id: "smoke_rake",
    labelEn: "Smoke Rake",
    labelVi: "Giàn Phun Khói",
    dwellSec: 4.8,
    theta: 0.72,
    phi: 1.28,
    radius: 3.90,
    target: [1.85, 0.58, -0.18],
    panThetaSpan: -0.14,
  },
  {
    id: "rear_diffuser",
    labelEn: "Rear Diffuser",
    labelVi: "Khuếch Tán Sau",
    dwellSec: 4.8,
    theta: 2.52,
    phi: 1.32,
    radius: 4.10,
    target: [-1.45, 0.56, -0.10],
    panThetaSpan: 0.16,
  },
] as const;

export const TOTAL_TOUR_CYCLE_SEC = GUIDED_TOUR_STOPS.reduce((acc, s) => acc + s.dwellSec, 0);
export const TOUR_START_OFFSET_SEC = GUIDED_TOUR_STOPS[0].dwellSec * GLIDE_FRACTION;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smootherstep01(t: number): number {
  const c = clamp01(t);
  return c * c * c * (c * (c * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngleShortest(a: number, b: number, t: number): number {
  let delta = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return a + delta * t;
}

export function createInitialTourState(active = false): GuidedTourState {
  return {
    active,
    elapsedSec: active ? TOUR_START_OFFSET_SEC : 0,
    stopIndex: 0,
  };
}

export function setTourActive(state: GuidedTourState, active: boolean): GuidedTourState {
  if (state.active === active) return state;
  return {
    active,
    elapsedSec: active ? TOUR_START_OFFSET_SEC : state.elapsedSec,
    stopIndex: active ? 0 : state.stopIndex,
  };
}

export function advanceTourState(state: GuidedTourState, rawDtSec: number): GuidedTourState {
  if (!state.active) return state;
  const dt = Number.isFinite(rawDtSec) && rawDtSec > 0 ? Math.min(MAX_DT_SEC, rawDtSec) : 0;
  if (dt === 0) return state;

  const nextElapsed = (state.elapsedSec + dt) % TOTAL_TOUR_CYCLE_SEC;
  let accum = 0;
  let stopIndex = 0;
  for (let i = 0; i < GUIDED_TOUR_STOPS.length; i++) {
    accum += GUIDED_TOUR_STOPS[i].dwellSec;
    if (nextElapsed < accum) {
      stopIndex = i;
      break;
    }
  }

  return {
    active: true,
    elapsedSec: nextElapsed,
    stopIndex,
  };
}

/**
 * Evaluates the exact smooth spherical orbit pose for the current tour timestamp.
 * First 36% of each stop smoothly glides from the previous stop's exit pose into
 * the current landmark; the remaining 64% applies a gentle broadcast crane drift.
 */
export function evaluateGuidedTourCamera(state: GuidedTourState): GuidedTourCameraPose {
  const count = GUIDED_TOUR_STOPS.length;
  const cycleT = ((state.elapsedSec % TOTAL_TOUR_CYCLE_SEC) + TOTAL_TOUR_CYCLE_SEC) % TOTAL_TOUR_CYCLE_SEC;

  let accum = 0;
  let idx = 0;
  let localT = 0;
  for (let i = 0; i < count; i++) {
    const dur = GUIDED_TOUR_STOPS[i].dwellSec;
    if (cycleT < accum + dur || i === count - 1) {
      idx = i;
      localT = clamp01((cycleT - accum) / dur);
      break;
    }
    accum += dur;
  }

  const curr = GUIDED_TOUR_STOPS[idx];
  const prev = GUIDED_TOUR_STOPS[(idx - 1 + count) % count];
  const prevExitTheta = prev.theta + prev.panThetaSpan * 0.5;
  const currEntryTheta = curr.theta - curr.panThetaSpan * 0.5;
  const currExitTheta = curr.theta + curr.panThetaSpan * 0.5;

  if (localT < GLIDE_FRACTION) {
    const u = smootherstep01(localT / GLIDE_FRACTION);
    let dTheta = ((currEntryTheta - prevExitTheta + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (dTheta < -Math.PI) dTheta += Math.PI * 2;
    // Gentle mid-arc dolly-in keeps broad lateral pans comfortably inside tunnel side walls
    const lateralClearancePull = Math.sin(u * Math.PI) * Math.min(0.85, Math.abs(dTheta) * 0.42);
    return {
      theta: lerpAngleShortest(prevExitTheta, currEntryTheta, u),
      phi: lerp(prev.phi, curr.phi, u),
      radius: Math.max(2.9, lerp(prev.radius, curr.radius, u) - lateralClearancePull),
      target: [
        lerp(prev.target[0], curr.target[0], u),
        lerp(prev.target[1], curr.target[1], u),
        lerp(prev.target[2], curr.target[2], u),
      ],
      activeStopId: curr.id,
      stopIndex: idx,
      segmentProgress: localT,
      labelEn: curr.labelEn,
      labelVi: curr.labelVi,
    };
  }

  const dwellU = smootherstep01((localT - GLIDE_FRACTION) / (1 - GLIDE_FRACTION));
  return {
    theta: lerp(currEntryTheta, currExitTheta, dwellU),
    phi: curr.phi + Math.sin(dwellU * Math.PI) * -0.025,
    radius: curr.radius - Math.sin(dwellU * Math.PI) * 0.14,
    target: curr.target,
    activeStopId: curr.id,
    stopIndex: idx,
    segmentProgress: localT,
    labelEn: curr.labelEn,
    labelVi: curr.labelVi,
  };
}
