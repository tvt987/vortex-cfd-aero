/**
 * Wave 21A Context-Authentic Non-Human Interactive Actors — Wind Tunnel Activity Director
 * Pure TypeScript 4-phase choreography state machine & robotic kinematics evaluator
 * driving:
 *   1. Articulated Overhead 5-Hole Pitot-Static Aero-Rake Robotic Gantry (2-DOF IK traverse)
 *   2. Automated 532nm Laser-PIV Optical Sheet Emitter + Wall Stereo-PIV Optics
 *   3. Motorized 9-Nozzle Smoke-Streamline Rake Comb
 *   4. Hydraulic Angle-of-Attack (AoA) Sting Actuator, Wingtip Vortex Rings & Mach Contour
 */

export type TunnelActivityPhaseId =
  | "laminar_smoke"
  | "high_aoa_sweep"
  | "piv_laser_scan"
  | "mach_validation";

export type PitotGantryMode =
  | "front_wing_outwash"
  | "rear_wake_traverse"
  | "piv_standby"
  | "validation_sweep";

export interface TunnelPhaseTargetProfile {
  readonly smokeIntensity: number;
  readonly smokeTurbulence: number;
  readonly smokeColorMix: number; // 0 = laminar cyan, 0.5 = amber-cyan wake, 1.0 = emerald PIV/valid
  readonly smokeRakeLiftY: number; // motorized upstream smoke-comb elevator offset (meters)
  readonly stingPitchRad: number; // positive pitches nose (+X) upward
  readonly stingLiftM: number; // vertical pedestal lift clearing rear diffuser from floor
  readonly stingExtendRatio: number; // 0..1 hydraulic chrome shaft extension
  readonly vortexRingIntensity: number; // 0..1 wingtip swirl alert rings
  readonly pivLaserIntensity: number; // 0..1 emerald 532nm PIV laser sheet
  readonly pivScanMinX: number; // downstream scan limit (meters)
  readonly pivScanMaxX: number; // upstream scan limit (meters)
  readonly pivGridIntensity: number; // 0..1 floor calibration grid pulse
  readonly machConeIntensity: number; // 0..1 volumetric Mach pressure-contour cone
  readonly validationHaloIntensity: number; // 0..1 emerald test-bay sign-off halo
  readonly pitotGantryMode: PitotGantryMode;
  readonly pitotTipGoldMix: number; // 0 = cyan laminar pressure, 1 = gold/orange high-turbulence
  readonly pitotWakeGridIntensity: number; // 0..1 pressure-sampling matrix veil on aero rake
  readonly accentHex: string;
}

export interface TunnelActivityPhaseDescriptor {
  readonly id: TunnelActivityPhaseId;
  readonly stepNumber: 1 | 2 | 3 | 4;
  readonly code: string;
  readonly labelEn: string;
  readonly labelVi: string;
  readonly captionEn: string;
  readonly captionVi: string;
  readonly durationSec: number;
  readonly targets: TunnelPhaseTargetProfile;
}

export const TUNNEL_ACTIVITY_PHASES: readonly TunnelActivityPhaseDescriptor[] = [
  {
    id: "laminar_smoke",
    stepNumber: 1,
    code: "PH-01",
    labelEn: "Front-Wing Ground-Effect",
    labelVi: "Hiệu Ứng Cánh Trước",
    captionEn:
      "Motorized 9-nozzle smoke comb pulses laminar ribbons across front-wing ground effect while overhead Pitot gantry samples front outwash",
    captionVi:
      "Giàn 9 vòi phun khói tự động phát dải khí tầng qua cánh gió trước khi cánh tay robot Pitot lấy mẫu dòng xoáy biên",
    durationSec: 7.5,
    targets: {
      smokeIntensity: 1.08,
      smokeTurbulence: 0.08,
      smokeColorMix: 0.0,
      smokeRakeLiftY: -0.03,
      stingPitchRad: 0.0,
      stingLiftM: 0.0,
      stingExtendRatio: 0.14,
      vortexRingIntensity: 0.24,
      pivLaserIntensity: 0.46,
      pivScanMinX: -2.42,
      pivScanMaxX: -1.96,
      pivGridIntensity: 0.42,
      machConeIntensity: 0.16,
      validationHaloIntensity: 0.0,
      pitotGantryMode: "front_wing_outwash",
      pitotTipGoldMix: 0.22,
      pitotWakeGridIntensity: 0.72,
      accentHex: "#22d3ee",
    },
  },
  {
    id: "high_aoa_sweep",
    stepNumber: 2,
    code: "PH-02",
    labelEn: "Pitot-Rake Traverse",
    labelVi: "Quét Giàn Pitot",
    captionEn:
      "Articulated overhead 5-hole Pitot-static robotic gantry traverses rear-wing wake under hydraulic AoA load with gold-cyan sensors",
    captionVi:
      "Cánh tay robot giàn Pitot 5 lỗ gắn trần quét vùng xoáy cánh sau dưới góc tấn AoA thủy lực với đầu cảm biến áp suất",
    durationSec: 8.0,
    targets: {
      smokeIntensity: 1.24,
      smokeTurbulence: 0.92,
      smokeColorMix: 0.5,
      smokeRakeLiftY: 0.12,
      stingPitchRad: 0.132,
      stingLiftM: 0.28,
      stingExtendRatio: 1.0,
      vortexRingIntensity: 1.0,
      pivLaserIntensity: 0.52,
      pivScanMinX: -2.55,
      pivScanMaxX: -2.05,
      pivGridIntensity: 0.68,
      machConeIntensity: 0.66,
      validationHaloIntensity: 0.0,
      pitotGantryMode: "rear_wake_traverse",
      pitotTipGoldMix: 1.0,
      pitotWakeGridIntensity: 1.0,
      accentHex: "#f97316",
    },
  },
  {
    id: "piv_laser_scan",
    stepNumber: 3,
    code: "PH-03",
    labelEn: "Laser-PIV Diffuser",
    labelVi: "Laser PIV Khuếch Tán",
    captionEn:
      "Automated 532nm Laser-PIV optical sheet scans rear diffuser vortex and DRS wake tracked by wall-mounted stereo optics",
    captionVi:
      "Mặt phẳng quang học Laser-PIV 532nm tự động quét xoáy bộ khuếch tán sau và luồng DRS dưới cụm camera stereo gắn vách",
    durationSec: 8.0,
    targets: {
      smokeIntensity: 0.96,
      smokeTurbulence: 0.36,
      smokeColorMix: 0.94,
      smokeRakeLiftY: 0.04,
      stingPitchRad: 0.026,
      stingLiftM: 0.05,
      stingExtendRatio: 0.4,
      vortexRingIntensity: 0.52,
      pivLaserIntensity: 1.0,
      pivScanMinX: -2.84,
      pivScanMaxX: -0.68,
      pivGridIntensity: 1.0,
      machConeIntensity: 0.24,
      validationHaloIntensity: 0.2,
      pitotGantryMode: "piv_standby",
      pitotTipGoldMix: 0.35,
      pitotWakeGridIntensity: 0.62,
      accentHex: "#10b981",
    },
  },
  {
    id: "mach_validation",
    stepNumber: 4,
    code: "PH-04",
    labelEn: "Full Wind Tunnel",
    labelVi: "Toàn Hầm Gió CFD",
    captionEn:
      "Synchronized Pitot-rake robotic gantry, Laser-PIV optics, smoke comb and Mach contour lock full wind-tunnel telemetry",
    captionVi:
      "Giàn robot Pitot, quang học Laser-PIV, giàn phun khói và nón áp suất Mach đồng bộ chốt dữ liệu toàn hầm gió",
    durationSec: 7.5,
    targets: {
      smokeIntensity: 0.92,
      smokeTurbulence: 0.14,
      smokeColorMix: 1.0,
      smokeRakeLiftY: 0.02,
      stingPitchRad: 0.0,
      stingLiftM: 0.02,
      stingExtendRatio: 0.22,
      vortexRingIntensity: 0.38,
      pivLaserIntensity: 0.48,
      pivScanMinX: -2.68,
      pivScanMaxX: -1.45,
      pivGridIntensity: 0.78,
      machConeIntensity: 1.0,
      validationHaloIntensity: 1.0,
      pitotGantryMode: "validation_sweep",
      pitotTipGoldMix: 0.45,
      pitotWakeGridIntensity: 0.85,
      accentHex: "#34d399",
    },
  },
] as const;

export interface TunnelDirectorState {
  readonly phase: TunnelActivityPhaseId;
  readonly previousPhase: TunnelActivityPhaseId;
  readonly autoCycle: boolean;
  readonly phaseElapsedSec: number;
  readonly totalElapsedSec: number;
  readonly transitionBlend: number; // 0..1 smooth blend from previousPhase -> phase
  readonly cycleCount: number;
}

export interface TunnelChoreographyFrame {
  readonly phase: TunnelActivityPhaseId;
  readonly descriptor: TunnelActivityPhaseDescriptor;
  readonly phaseProgress: number; // 0..1 within current phase
  readonly smokeIntensity: number;
  readonly smokeTurbulence: number;
  readonly smokeColorMix: number;
  readonly smokeRakeLiftY: number;
  readonly stingPitchRad: number;
  readonly stingLiftM: number;
  readonly stingExtendRatio: number;
  readonly vortexRingIntensity: number;
  readonly vortexSpinRate: number;
  readonly pivLaserIntensity: number;
  readonly pivLaserX: number; // meters along tunnel X (-2.84 .. -0.68)
  readonly pivGridIntensity: number;
  readonly machConeIntensity: number;
  readonly validationHaloIntensity: number;
  readonly rigAccentHex: string;
  // Articulated Overhead 5-Hole Pitot-Static Aero-Rake Robotic Gantry targets
  readonly pitotGantryX: number; // longitudinal rail position (-2.68 .. +0.86)
  readonly pitotGantryHeadY: number; // vertical aero-rake center height (0.48 .. 0.98)
  readonly pitotGantryHeadZ: number; // lateral aero-rake position (-1.26 .. -0.36, strictly safe from car)
  readonly pitotRakeYawRad: number; // wrist yaw alignment into oncoming flow
  readonly pitotTipGoldMix: number; // 0 = cyan, 1 = gold/anodized-orange
  readonly pitotWakeGridIntensity: number; // 0..1 sampled pressure-matrix veil
}

const PHASE_TRANSITION_SEC = 0.12;
const MAX_DT_SEC = 0.05;
export const GANTRY_RAIL_Z = -1.62;
export const GANTRY_SHOULDER_Y = 2.12;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep01(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function getPhaseDescriptor(phase: TunnelActivityPhaseId): TunnelActivityPhaseDescriptor {
  const found = TUNNEL_ACTIVITY_PHASES.find((p) => p.id === phase);
  return found ?? TUNNEL_ACTIVITY_PHASES[0];
}

export function getNextPhase(phase: TunnelActivityPhaseId, stepDelta = 1): TunnelActivityPhaseId {
  const n = TUNNEL_ACTIVITY_PHASES.length;
  const idx = TUNNEL_ACTIVITY_PHASES.findIndex((p) => p.id === phase);
  const safeIdx = idx < 0 ? 0 : idx;
  const nextIdx = (((safeIdx + stepDelta) % n) + n) % n;
  return TUNNEL_ACTIVITY_PHASES[nextIdx].id;
}

export function createInitialTunnelDirectorState(
  initialPhase: TunnelActivityPhaseId = "laminar_smoke",
  autoCycle = true,
): TunnelDirectorState {
  return {
    phase: initialPhase,
    previousPhase: initialPhase,
    autoCycle,
    phaseElapsedSec: 0,
    totalElapsedSec: 0,
    transitionBlend: 1,
    cycleCount: 0,
  };
}

export function selectTunnelPhase(
  state: TunnelDirectorState,
  nextPhase: TunnelActivityPhaseId,
  disableAutoCycle = true,
): TunnelDirectorState {
  if (state.phase === nextPhase) {
    return {
      ...state,
      autoCycle: disableAutoCycle ? false : state.autoCycle,
    };
  }
  return {
    phase: nextPhase,
    previousPhase: state.phase,
    autoCycle: disableAutoCycle ? false : state.autoCycle,
    phaseElapsedSec: 0,
    totalElapsedSec: state.totalElapsedSec,
    transitionBlend: 0,
    cycleCount: state.cycleCount,
  };
}

export function toggleTunnelAutoCycle(state: TunnelDirectorState): TunnelDirectorState {
  return {
    ...state,
    autoCycle: !state.autoCycle,
  };
}

export function stepTunnelPhase(
  state: TunnelDirectorState,
  delta = 1,
  disableAutoCycle = true,
): TunnelDirectorState {
  return selectTunnelPhase(state, getNextPhase(state.phase, delta), disableAutoCycle);
}

export function advanceTunnelDirector(
  state: TunnelDirectorState,
  rawDtSec: number,
): TunnelDirectorState {
  const dt = Number.isFinite(rawDtSec) && rawDtSec > 0 ? Math.min(MAX_DT_SEC, rawDtSec) : 0;
  if (dt === 0) {
    return state;
  }

  const desc = getPhaseDescriptor(state.phase);
  const nextPhaseElapsed = state.phaseElapsedSec + dt;
  const nextTotalElapsed = state.totalElapsedSec + dt;
  const nextBlend = clamp01(state.transitionBlend + dt / PHASE_TRANSITION_SEC);

  if (state.autoCycle && nextPhaseElapsed >= desc.durationSec) {
    const nextPhase = getNextPhase(state.phase, 1);
    const wrappedCycle =
      nextPhase === TUNNEL_ACTIVITY_PHASES[0].id ? state.cycleCount + 1 : state.cycleCount;
    return {
      phase: nextPhase,
      previousPhase: state.phase,
      autoCycle: true,
      phaseElapsedSec: nextPhaseElapsed - desc.durationSec,
      totalElapsedSec: nextTotalElapsed,
      transitionBlend: 0,
      cycleCount: wrappedCycle,
    };
  }

  return {
    ...state,
    phaseElapsedSec: nextPhaseElapsed,
    totalElapsedSec: nextTotalElapsed,
    transitionBlend: nextBlend,
  };
}

interface RawGantryPose {
  readonly x: number;
  readonly headY: number;
  readonly desiredHeadZ: number;
  readonly yawRad: number;
}

function computePitotGantryPose(mode: PitotGantryMode, t: number): RawGantryPose {
  switch (mode) {
    case "front_wing_outwash":
      // Sweeps smoothly behind the front wing & front-tire outwash corridor (-Z outboard)
      return {
        x: 0.66 + Math.sin(t * 0.85) * 0.20,
        headY: 0.60 + Math.sin(t * 1.15) * 0.11,
        desiredHeadZ: -1.24 + Math.cos(t * 0.72) * 0.03,
        yawRad: -0.08 + Math.sin(t * 0.9) * 0.04,
      };
    case "rear_wake_traverse":
      // Deep wake sweep behind rear wing & twin-tunnel diffuser under High-AoA load!
      return {
        x: -2.54 + Math.sin(t * 0.78) * 0.12,
        headY: 0.84 + Math.sin(t * 1.35) * 0.15,
        desiredHeadZ: -0.68 + Math.sin(t * 0.95) * 0.28,
        yawRad: 0.05 + Math.cos(t * 1.1) * 0.06,
      };
    case "piv_standby":
      // Clears central diffuser laser sheet corridor while sampling outer rear-wing vortex edge
      return {
        x: -2.62 + Math.sin(t * 0.65) * 0.08,
        headY: 0.86 + Math.sin(t * 0.9) * 0.09,
        desiredHeadZ: -1.10 + Math.cos(t * 0.75) * 0.08,
        yawRad: 0.03,
      };
    case "validation_sweep":
      // Smooth full-bay validation sweep across rear diffuser & wingtip vortex core
      return {
        x: -2.50 + Math.cos(t * 0.72) * 0.10,
        headY: 0.78 + Math.sin(t * 1.05) * 0.12,
        desiredHeadZ: -0.78 + Math.sin(t * 0.82) * 0.22,
        yawRad: Math.sin(t * 0.7) * 0.05,
      };
  }
}

export function evaluateTunnelChoreography(state: TunnelDirectorState): TunnelChoreographyFrame {
  const prevDesc = getPhaseDescriptor(state.previousPhase);
  const currDesc = getPhaseDescriptor(state.phase);
  const blend = smoothstep01(state.transitionBlend);
  const t = state.totalElapsedSec;
  const phaseProgress = clamp01(state.phaseElapsedSec / currDesc.durationSec);

  const a = prevDesc.targets;
  const b = currDesc.targets;

  const smokeIntensity = lerp(a.smokeIntensity, b.smokeIntensity, blend);
  const smokeTurbulence = lerp(a.smokeTurbulence, b.smokeTurbulence, blend);
  const smokeColorMix = lerp(a.smokeColorMix, b.smokeColorMix, blend);
  const smokeRakeLiftY =
    lerp(a.smokeRakeLiftY, b.smokeRakeLiftY, blend) + Math.sin(t * 1.2) * 0.018;

  // Dynamic AoA sweep breathing during Pitot-Rake Traverse / High-AoA load
  const aoaWave =
    state.phase === "high_aoa_sweep"
      ? Math.sin(state.phaseElapsedSec * 1.15) * 0.014 * blend
      : 0;
  const stingPitchRad = lerp(a.stingPitchRad, b.stingPitchRad, blend) + aoaWave;
  const stingLiftM = lerp(a.stingLiftM, b.stingLiftM, blend) + Math.max(0, aoaWave) * 0.4;
  const stingExtendRatio = clamp01(lerp(a.stingExtendRatio, b.stingExtendRatio, blend));

  const vortexRingIntensity = lerp(a.vortexRingIntensity, b.vortexRingIntensity, blend);
  const vortexSpinRate = 1.6 + vortexRingIntensity * 4.4;

  // Automated 532nm Laser-PIV optical scan strictly concentrated across diffuser/rear-wake band
  const pivLaserIntensity = lerp(a.pivLaserIntensity, b.pivLaserIntensity, blend);
  const pivScanOsc = 0.5 + 0.5 * Math.sin(t * 1.35 - Math.PI * 0.35);
  const scanMinX = lerp(a.pivScanMinX, b.pivScanMinX, blend);
  const scanMaxX = lerp(a.pivScanMaxX, b.pivScanMaxX, blend);
  const pivLaserX = lerp(scanMaxX, scanMinX, pivScanOsc);

  const pivGridIntensity = lerp(a.pivGridIntensity, b.pivGridIntensity, blend);
  const machConeIntensity = lerp(a.machConeIntensity, b.machConeIntensity, blend);
  const validationHaloIntensity = lerp(a.validationHaloIntensity, b.validationHaloIntensity, blend);

  // Articulated Overhead 5-Hole Pitot-Static Aero-Rake Robotic Gantry kinematics
  // Collision-avoidance envelope guarantees the rake stays strictly outboard (z <= -1.21m)
  // whenever x > -2.30m alongside the car body, and only swings inboard once behind the rear wing!
  const prevGantry = computePitotGantryPose(a.pitotGantryMode, t);
  const currGantry = computePitotGantryPose(b.pitotGantryMode, t);
  const pitotGantryX = lerp(prevGantry.x, currGantry.x, blend);
  const pitotGantryHeadY = lerp(prevGantry.headY, currGantry.headY, blend);
  const rawHeadZ = lerp(prevGantry.desiredHeadZ, currGantry.desiredHeadZ, blend);
  const rearWakeClearance = smoothstep01((-2.28 - pitotGantryX) / 0.22);
  const pitotGantryHeadZ = lerp(Math.min(rawHeadZ, -1.22), rawHeadZ, rearWakeClearance);
  const pitotRakeYawRad = lerp(prevGantry.yawRad, currGantry.yawRad, blend);

  const pitotTipGoldMix = clamp01(lerp(a.pitotTipGoldMix, b.pitotTipGoldMix, blend));
  const pitotWakeGridIntensity = clamp01(
    lerp(a.pitotWakeGridIntensity, b.pitotWakeGridIntensity, blend),
  );

  return {
    phase: state.phase,
    descriptor: currDesc,
    phaseProgress,
    smokeIntensity,
    smokeTurbulence,
    smokeColorMix,
    smokeRakeLiftY,
    stingPitchRad,
    stingLiftM,
    stingExtendRatio,
    vortexRingIntensity,
    vortexSpinRate,
    pivLaserIntensity,
    pivLaserX,
    pivGridIntensity,
    machConeIntensity,
    validationHaloIntensity,
    rigAccentHex: currDesc.targets.accentHex,
    pitotGantryX,
    pitotGantryHeadY,
    pitotGantryHeadZ,
    pitotRakeYawRad,
    pitotTipGoldMix,
    pitotWakeGridIntensity,
  };
}
