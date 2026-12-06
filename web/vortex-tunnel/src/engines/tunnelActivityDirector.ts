/**
 * Wave 18 Living World — Wind Tunnel Activity Director
 * Pure TypeScript 4-phase choreography state machine & kinematics evaluator
 * driving the Chief Aerodynamics Engineer, Titanium Smoke-Rake Mast,
 * Hydraulic AoA Sting Actuator, PIV Laser Sheet, and Mach/Vortex Halos.
 */

export type TunnelActivityPhaseId =
  | "laminar_smoke"
  | "high_aoa_sweep"
  | "piv_laser_scan"
  | "mach_validation";

export type EngineerPoseMode =
  | "observe"
  | "gesture_alert"
  | "operate_console"
  | "sign_off";

export interface TunnelPhaseTargetProfile {
  readonly smokeIntensity: number;
  readonly smokeTurbulence: number;
  readonly smokeColorMix: number; // 0 = laminar cyan, 0.5 = amber-cyan vortex, 1.0 = emerald PIV/valid
  readonly stingPitchRad: number; // positive pitches nose (+X) upward
  readonly stingLiftM: number; // vertical pedestal lift clearing rear diffuser from floor
  readonly stingExtendRatio: number; // 0..1 hydraulic chrome shaft extension
  readonly vortexRingIntensity: number; // 0..1 wingtip swirl alert rings
  readonly pivLaserIntensity: number; // 0..1 emerald PIV laser sheet
  readonly pivGridIntensity: number; // 0..1 floor calibration grid pulse
  readonly machConeIntensity: number; // 0..1 volumetric Mach pressure-contour cone
  readonly validationHaloIntensity: number; // 0..1 emerald bay + gallery sign-off halo
  readonly engineerPose: EngineerPoseMode;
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
    labelEn: "Laminar Smoke",
    labelVi: "Phun Khói Tầng",
    captionEn: "Upstream titanium smoke rake emits laminar cyan ribbons over baseline Cl/Cd profile",
    captionVi: "Giàn phun khói titan phát dải khí tầng xanh ngọc qua mô hình ở cấu hình chuẩn Cl/Cd",
    durationSec: 7.5,
    targets: {
      smokeIntensity: 1.0,
      smokeTurbulence: 0.08,
      smokeColorMix: 0.0,
      stingPitchRad: 0.0,
      stingLiftM: 0.0,
      stingExtendRatio: 0.14,
      vortexRingIntensity: 0.22,
      pivLaserIntensity: 0.0,
      pivGridIntensity: 0.32,
      machConeIntensity: 0.18,
      validationHaloIntensity: 0.0,
      engineerPose: "observe",
      accentHex: "#22d3ee",
    },
  },
  {
    id: "high_aoa_sweep",
    stepNumber: 2,
    code: "PH-02",
    labelEn: "High-AoA Sweep",
    labelVi: "Nâng Góc Tấn AoA",
    captionEn: "Hydraulic AoA sting pitches model nose-up as wingtip vortex alert halos intensify",
    captionVi: "Trục thủy lực AoA nâng mũi mô hình đồng thời kích hoạt vòng cảnh báo xoáy đầu cánh",
    durationSec: 8.0,
    targets: {
      smokeIntensity: 1.25,
      smokeTurbulence: 0.94,
      smokeColorMix: 0.5,
      stingPitchRad: 0.135,
      stingLiftM: 0.30,
      stingExtendRatio: 1.0,
      vortexRingIntensity: 1.0,
      pivLaserIntensity: 0.0,
      pivGridIntensity: 0.65,
      machConeIntensity: 0.72,
      validationHaloIntensity: 0.0,
      engineerPose: "gesture_alert",
      accentHex: "#f59e0b",
    },
  },
  {
    id: "piv_laser_scan",
    stepNumber: 3,
    code: "PH-03",
    labelEn: "PIV Laser Scan",
    labelVi: "Quét Laser PIV",
    captionEn: "Emerald PIV laser sheet slices through wake region while lead logs velocity vectors",
    captionVi: "Mặt phẳng laser PIV xanh lục quét qua vùng xoáy đuôi khi kỹ sư trưởng ghi trường vận tốc",
    durationSec: 8.0,
    targets: {
      smokeIntensity: 0.92,
      smokeTurbulence: 0.38,
      smokeColorMix: 0.92,
      stingPitchRad: 0.028,
      stingLiftM: 0.06,
      stingExtendRatio: 0.42,
      vortexRingIntensity: 0.48,
      pivLaserIntensity: 1.0,
      pivGridIntensity: 1.0,
      machConeIntensity: 0.28,
      validationHaloIntensity: 0.18,
      engineerPose: "operate_console",
      accentHex: "#10b981",
    },
  },
  {
    id: "mach_validation",
    stepNumber: 4,
    code: "PH-04",
    labelEn: "Mach Validation",
    labelVi: "Chốt Hồ Sơ Khí Động",
    captionEn: "Supersonic Mach contour & emerald sign-off halo lock homologated aero certificate",
    captionVi: "Nón xung Mach siêu thanh và hào quang xanh ngọc xác nhận chốt hồ sơ khí động học",
    durationSec: 7.5,
    targets: {
      smokeIntensity: 0.88,
      smokeTurbulence: 0.12,
      smokeColorMix: 1.0,
      stingPitchRad: 0.0,
      stingLiftM: 0.02,
      stingExtendRatio: 0.22,
      vortexRingIntensity: 0.35,
      pivLaserIntensity: 0.22,
      pivGridIntensity: 0.72,
      machConeIntensity: 1.0,
      validationHaloIntensity: 1.0,
      engineerPose: "sign_off",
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
  readonly stingPitchRad: number;
  readonly stingLiftM: number;
  readonly stingExtendRatio: number;
  readonly vortexRingIntensity: number;
  readonly vortexSpinRate: number;
  readonly pivLaserIntensity: number;
  readonly pivLaserX: number; // meters along tunnel X (+2.1 -> -2.7)
  readonly pivGridIntensity: number;
  readonly machConeIntensity: number;
  readonly validationHaloIntensity: number;
  readonly galleryBezelHex: string;
  // Chief Aerodynamics Engineer articulated pose targets (radians / meters)
  readonly engineerHeadYaw: number;
  readonly engineerHeadPitch: number;
  readonly engineerTorsoLean: number;
  readonly engineerLeftArmPitch: number;
  readonly engineerLeftArmYaw: number;
  readonly engineerRightArmPitch: number;
  readonly engineerRightArmYaw: number;
  readonly engineerForearmWave: number;
  readonly engineerBreathY: number;
  readonly engineerBlinkScale: number;
}

const PHASE_TRANSITION_SEC = 0.16;
const MAX_DT_SEC = 0.05;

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
    const wrappedCycle = nextPhase === TUNNEL_ACTIVITY_PHASES[0].id ? state.cycleCount + 1 : state.cycleCount;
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

  // Add subtle realistic dynamic AoA sweep breathing when in High-AoA Sweep
  const aoaWave =
    state.phase === "high_aoa_sweep"
      ? Math.sin(state.phaseElapsedSec * 1.15) * 0.014 * blend
      : 0;
  const stingPitchRad = lerp(a.stingPitchRad, b.stingPitchRad, blend) + aoaWave;
  const stingLiftM = lerp(a.stingLiftM, b.stingLiftM, blend) + Math.max(0, aoaWave) * 0.4;
  const stingExtendRatio = clamp01(lerp(a.stingExtendRatio, b.stingExtendRatio, blend));

  const vortexRingIntensity = lerp(a.vortexRingIntensity, b.vortexRingIntensity, blend);
  const vortexSpinRate = 1.6 + vortexRingIntensity * 4.4;

  const pivLaserIntensity = lerp(a.pivLaserIntensity, b.pivLaserIntensity, blend);
  // Smooth sinusoidal scan across wake (+2.1m nose -> -2.7m wake diffuser)
  const pivScanOsc = 0.5 + 0.5 * Math.sin(t * 1.25 - Math.PI * 0.5);
  const pivLaserX = lerp(2.05, -2.75, pivScanOsc);

  const pivGridIntensity = lerp(a.pivGridIntensity, b.pivGridIntensity, blend);
  const machConeIntensity = lerp(a.machConeIntensity, b.machConeIntensity, blend);
  const validationHaloIntensity = lerp(a.validationHaloIntensity, b.validationHaloIntensity, blend);

  // Expressive Chief Aerodynamics Engineer kinematics per pose
  const pose = computeEngineerPose(b.engineerPose, t, pivScanOsc);
  const prevPose = computeEngineerPose(a.engineerPose, t, pivScanOsc);

  // Natural rhythmic eye blink every ~3.8 seconds (130ms duration)
  const blinkCycle = t % 3.8;
  const engineerBlinkScale = blinkCycle > 3.64 && blinkCycle < 3.76 ? 0.16 : 1.0;

  return {
    phase: state.phase,
    descriptor: currDesc,
    phaseProgress,
    smokeIntensity,
    smokeTurbulence,
    smokeColorMix,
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
    galleryBezelHex: currDesc.targets.accentHex,
    engineerHeadYaw: lerp(prevPose.headYaw, pose.headYaw, blend),
    engineerHeadPitch: lerp(prevPose.headPitch, pose.headPitch, blend),
    engineerTorsoLean: lerp(prevPose.torsoLean, pose.torsoLean, blend),
    engineerLeftArmPitch: lerp(prevPose.leftArmPitch, pose.leftArmPitch, blend),
    engineerLeftArmYaw: lerp(prevPose.leftArmYaw, pose.leftArmYaw, blend),
    engineerRightArmPitch: lerp(prevPose.rightArmPitch, pose.rightArmPitch, blend),
    engineerRightArmYaw: lerp(prevPose.rightArmYaw, pose.rightArmYaw, blend),
    engineerForearmWave: lerp(prevPose.forearmWave, pose.forearmWave, blend),
    engineerBreathY: Math.sin(t * 2.15) * 0.0085,
    engineerBlinkScale,
  };
}

interface RawEngineerPose {
  headYaw: number;
  headPitch: number;
  torsoLean: number;
  leftArmPitch: number;
  leftArmYaw: number;
  rightArmPitch: number;
  rightArmYaw: number;
  forearmWave: number;
}

function computeEngineerPose(
  mode: EngineerPoseMode,
  t: number,
  pivScanOsc: number,
): RawEngineerPose {
  switch (mode) {
    case "observe":
      return {
        headYaw: 0.16 + Math.sin(t * 0.72) * 0.22,
        headPitch: -0.05 + Math.sin(t * 0.54) * 0.04,
        torsoLean: 0.06 + Math.sin(t * 0.8) * 0.02,
        leftArmPitch: -0.52 + Math.sin(t * 1.1) * 0.04,
        leftArmYaw: 0.16,
        rightArmPitch: -0.56 + Math.cos(t * 0.95) * 0.05,
        rightArmYaw: -0.14,
        forearmWave: Math.sin(t * 1.6) * 0.05,
      };
    case "gesture_alert":
      return {
        headYaw: 0.28 + Math.sin(t * 1.05) * 0.14,
        headPitch: 0.06 + Math.sin(t * 1.35) * 0.04,
        torsoLean: 0.14 + Math.sin(t * 1.2) * 0.025,
        leftArmPitch: -1.42 + Math.sin(t * 2.2) * 0.10,
        leftArmYaw: 0.34,
        rightArmPitch: -0.78 + Math.sin(t * 1.8) * 0.07,
        rightArmYaw: -0.22,
        forearmWave: 0.36 + Math.sin(t * 2.8) * 0.12,
      };
    case "operate_console":
      return {
        headYaw: lerp(0.32, -0.28, pivScanOsc),
        headPitch: -0.11 + Math.sin(t * 1.4) * 0.04,
        torsoLean: 0.10,
        leftArmPitch: -0.58 + Math.sin(t * 2.4) * 0.06,
        leftArmYaw: 0.22,
        rightArmPitch: -0.68 + Math.cos(t * 3.1) * 0.08,
        rightArmYaw: -0.28 + Math.sin(t * 1.9) * 0.08,
        forearmWave: Math.sin(t * 3.4) * 0.12,
      };
    case "sign_off":
      return {
        headYaw: 0.18 + Math.sin(t * 0.9) * 0.08,
        headPitch: 0.02 + Math.sin(t * 2.4) * 0.08,
        torsoLean: 0.03,
        leftArmPitch: -0.48,
        leftArmYaw: 0.12,
        rightArmPitch: -1.14 + Math.sin(t * 2.6) * 0.10,
        rightArmYaw: -0.18,
        forearmWave: 0.34 + Math.sin(t * 3.2) * 0.12,
      };
  }
}
