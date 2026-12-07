/**
 * Wave 21A — Cinematic Guided Camera Tour State Machine & Interpolator
 * Smoothly glides the wind-tunnel camera across 4 domain-authentic F1 instrumentation landmarks:
 *   1. Pitot-Rake Robotic Gantry Traverse (Overhead 5-Hole Aero-Rake Arm)
 *   2. Laser-PIV Diffuser Optical Sheet (532nm Vortex Scan & Stereo Optics)
 *   3. Front-Wing Ground-Effect & Motorized 9-Nozzle Smoke-Streamline Rake
 *   4. Full Rolling-Road Wind Tunnel Validation Bay
 *
 * Pure TypeScript (zero DOM/WebGL side effects), clamped dt <= 0.05s,
 * shortest-arc angular interpolation, and zero wall clipping.
 */

import type { TunnelActivityPhaseId } from "./tunnelActivityDirector";

export type GuidedTourStopId =
  | "pitot_gantry"
  | "piv_diffuser_sheet"
  | "front_wing_ground_effect"
  | "wind_tunnel";

export interface GuidedTourStop {
  readonly id: GuidedTourStopId;
  readonly linkedPhase: TunnelActivityPhaseId;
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
  readonly linkedPhase: TunnelActivityPhaseId;
  readonly stopIndex: number;
  readonly segmentProgress: number; // 0..1 within current stop segment
  readonly labelEn: string;
  readonly labelVi: string;
}

const MAX_DT_SEC = 0.05;
const GLIDE_FRACTION = 0.36; // first 36% of each segment glides smoothly from previous stop

export const GUIDED_TOUR_STOPS: readonly GuidedTourStop[] = [
  {
    id: "pitot_gantry",
    linkedPhase: "high_aoa_sweep",
    labelEn: "Pitot-Rake Gantry",
    labelVi: "Giàn Robot Pitot",
    dwellSec: 4.8,
    theta: 1.08,
    phi: 1.24,
    radius: 4.35,
    target: [-1.55, 1.15, -0.78],
    panThetaSpan: 0.16,
  },
  {
    id: "piv_diffuser_sheet",
    linkedPhase: "piv_laser_scan",
    labelEn: "Laser-PIV Diffuser",
    labelVi: "Laser PIV Khuếch Tán",
    dwellSec: 4.8,
    theta: 2.48,
    phi: 1.28,
    radius: 4.30,
    target: [-1.45, 0.72, -0.15],
    panThetaSpan: 0.16,
  },
  {
    id: "front_wing_ground_effect",
    linkedPhase: "laminar_smoke",
    labelEn: "Front-Wing Ground-Effect",
    labelVi: "Hiệu Ứng Cánh Trước",
    dwellSec: 4.8,
    theta: 0.64,
    phi: 1.26,
    radius: 4.05,
    target: [1.68, 0.56, -0.18],
    panThetaSpan: -0.14,
  },
  {
    id: "wind_tunnel",
    linkedPhase: "mach_validation",
    labelEn: "Full Wind Tunnel",
    labelVi: "Toàn Hầm Gió",
    dwellSec: 4.8,
    theta: 0.72,
    phi: 1.20,
    radius: 6.45,
    target: [-0.22, 0.74, -0.22],
    panThetaSpan: 0.14,
  },
] as const;

export const TOTAL_TOUR_CYCLE_SEC = GUIDED_TOUR_STOPS.reduce((acc, s) => acc + s.dwellSec, 0);
export const TOUR_START_OFFSET_SEC = GUIDED_TOUR_STOPS[0].dwellSec * GLIDE_FRACTION;

export function getTourStopActivityPhase(stopId: GuidedTourStopId): TunnelActivityPhaseId {
  const found = GUIDED_TOUR_STOPS.find((s) => s.id === stopId);
  return found ? found.linkedPhase : "laminar_smoke";
}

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
      linkedPhase: curr.linkedPhase,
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
    linkedPhase: curr.linkedPhase,
    stopIndex: idx,
    segmentProgress: localT,
    labelEn: curr.labelEn,
    labelVi: curr.labelVi,
  };
}
