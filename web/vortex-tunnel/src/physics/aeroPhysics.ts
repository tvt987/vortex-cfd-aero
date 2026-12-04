/**
 * Exact 1:1 TypeScript Physics Twin of services/cfd-aero-python/app/physics.py
 * Deterministic Aerodynamic Wind-Tunnel, Venturi Ground-Effect CFD & Circuit Solver.
 */

export type CircuitId = "monza" | "monaco" | "silverstone";

export type StallRegime =
  | "VENTURI_STALL_PORPOISING"
  | "PEAK_SUCTION_MARGIN"
  | "OPTIMAL_GROUND_EFFECT"
  | "HIGH_RIDE_LOW_SUCTION";

export type BalanceState = "UNDERSTEER_BIASED" | "BALANCED_NEUTRAL" | "OVERSTEER_BIASED";
export type ComplianceStatus = "PASS" | "WARN" | "FAIL";

export interface AeroSetup {
  speed_kmh: number;
  ride_height_mm: number;
  front_wing_deg: number;
  rear_wing_deg: number;
  rake_deg: number;
  drs_open: boolean;
  air_density: number;
  yaw_deg: number;
  frontal_area_m2: number;
}

export interface CpStation {
  x_norm: number;
  zone: string;
  cp_upper: number;
  cp_lower: number;
  delta_cp: number;
}

export interface AeroEvaluateResult {
  speed_kmh: number;
  velocity_ms: number;
  air_density: number;
  frontal_area_m2: number;
  dynamic_pressure_pa: number;
  reynolds_number: number;
  reynolds_millions: number;
  cl_front: number;
  cl_floor: number;
  cl_rear: number;
  cl_closed: number;
  cl_total: number;
  cd0_parasitic: number;
  cd_induced: number;
  cd_closed: number;
  cd_total: number;
  l_over_d: number;
  downforce_n: number;
  downforce_kgf: number;
  drag_n: number;
  aero_power_kw: number;
  front_balance_pct: number;
  rear_balance_pct: number;
  balance_state: BalanceState;
  drs_open: boolean;
  drs_drag_reduction_pct: number;
  drs_downforce_reduction_pct: number;
  ride_height_mm: number;
  stall_threshold_mm: number;
  porpoising_stall_active: boolean;
  porpoising_index: number;
  porpoising_freq_hz: number;
  underfloor_suction_cp_min: number;
  stall_regime: StallRegime;
  oswald_efficiency: number;
  aspect_ratio: number;
  cp_profile: CpStation[];
}

export interface PolarPoint {
  rear_wing_deg: number;
  cl_closed: number;
  cd_closed: number;
  l_over_d_closed: number;
  cl_drs: number;
  cd_drs: number;
  l_over_d_drs: number;
  cd0_parasitic: number;
  cd_induced: number;
  front_balance_pct: number;
  vmax_est_kmh: number;
}

export interface RideHeightSweepPoint {
  ride_height_mm: number;
  cl_total: number;
  cl_floor: number;
  cd_total: number;
  l_over_d: number;
  downforce_n: number;
  porpoising_index: number;
  porpoising_stall_active: boolean;
  underfloor_suction_cp_min: number;
  stall_regime: StallRegime;
}

export interface DragPolarResult {
  stall_threshold_mm: number;
  optimal_ld_point: PolarPoint;
  current_state: AeroEvaluateResult;
  polar_curve: PolarPoint[];
  ride_height_sweep: RideHeightSweepPoint[];
}

export interface SectorDelta {
  sector_number: number;
  sector_name: string;
  character: string;
  baseline_time_s: number;
  predicted_time_s: number;
  delta_s: number;
  avg_speed_kmh: number;
  peak_lateral_g: number;
}

export interface CircuitSummary {
  circuit_id: CircuitId;
  circuit_name: string;
  profile_tag: string;
  length_km: number;
  baseline_lap_s: number;
  predicted_lap_s: number;
  total_delta_s: number;
  vmax_kmh: number;
  drs_lap_gain_s: number;
  peak_lateral_g: number;
  porpoising_penalty_s: number;
  balance_penalty_s: number;
  recommended_front_wing_deg: number;
  recommended_rear_wing_deg: number;
  recommended_ride_height_mm: number;
  recommended_rake_deg: number;
  sectors: SectorDelta[];
}

export interface LapSimResult {
  selected_circuit: CircuitSummary;
  all_circuits: CircuitSummary[];
  aero_snapshot: AeroEvaluateResult;
}

export interface FiaCheckItem {
  code: string;
  parameter: string;
  measured: string;
  limit: string;
  status: ComplianceStatus;
  detail: string;
}

export interface ExportSetupResult {
  certificate_id: string;
  setup_fingerprint_sha256: string;
  fia_overall_status: ComplianceStatus;
  team_name: string;
  session_label: string;
  circuit_id: CircuitId;
  notes: string;
  compliance_checks: FiaCheckItem[];
  aero_snapshot: AeroEvaluateResult;
  circuit_prediction: CircuitSummary;
  csv_telemetry: string;
}

export const GRAVITY_MS2 = 9.80665;
export const AIR_DYNAMIC_VISCOSITY = 1.81e-5;
export const CHAR_LENGTH_M = 4.6;
export const RE_REF = 2.4e7;
export const OSWALD_E = 0.78;
export const ASPECT_RATIO = 10.5;
export const STALL_THRESHOLD_MM = 18.0;
export const DRS_DRAG_REDUCTION = 0.22;
export const DRS_DOWNFORCE_REDUCTION = 0.14;

export const VEHICLE_MASS_KG = 798.0;
export const ENGINE_WHEEL_POWER_W = 665_000.0;
export const TIRE_MU_BASE = 1.55;
export const ROLLING_RESISTANCE_CRR = 0.015;

export const BASELINE_SETUP: AeroSetup = {
  speed_kmh: 280.0,
  ride_height_mm: 24.0,
  front_wing_deg: 8.5,
  rear_wing_deg: 12.0,
  rake_deg: 0.8,
  drs_open: false,
  air_density: 1.225,
  yaw_deg: 0.0,
  frontal_area_m2: 1.48,
};

export interface PresetSetup {
  id: string;
  labelEn: string;
  labelVi: string;
  setup: AeroSetup;
  circuitId: CircuitId;
}

export const AERO_PRESETS: PresetSetup[] = [
  {
    id: "silverstone_bal",
    labelEn: "Silverstone Balanced",
    labelVi: "Silverstone Can Bang",
    circuitId: "silverstone",
    setup: {
      speed_kmh: 285.0,
      ride_height_mm: 21.0,
      front_wing_deg: 9.0,
      rear_wing_deg: 11.5,
      rake_deg: 0.9,
      drs_open: false,
      air_density: 1.225,
      yaw_deg: 0.0,
      frontal_area_m2: 1.48,
    },
  },
  {
    id: "monza_low_drag",
    labelEn: "Monza Low-Drag",
    labelVi: "Monza Can Thap",
    circuitId: "monza",
    setup: {
      speed_kmh: 342.0,
      ride_height_mm: 21.5,
      front_wing_deg: 3.5,
      rear_wing_deg: 4.0,
      rake_deg: 0.6,
      drs_open: true,
      air_density: 1.225,
      yaw_deg: 0.0,
      frontal_area_m2: 1.48,
    },
  },
  {
    id: "monaco_max_df",
    labelEn: "Monaco Max Downforce",
    labelVi: "Monaco Luc Ep Toi Da",
    circuitId: "monaco",
    setup: {
      speed_kmh: 195.0,
      ride_height_mm: 22.0,
      front_wing_deg: 15.5,
      rear_wing_deg: 21.0,
      rake_deg: 1.3,
      drs_open: false,
      air_density: 1.225,
      yaw_deg: 1.5,
      frontal_area_m2: 1.48,
    },
  },
  {
    id: "porpoise_stall",
    labelEn: "Porpoising Stall (16mm)",
    labelVi: "That Luong Venturi (16mm)",
    circuitId: "silverstone",
    setup: {
      speed_kmh: 310.0,
      ride_height_mm: 16.0,
      front_wing_deg: 9.0,
      rear_wing_deg: 12.0,
      rake_deg: 0.8,
      drs_open: false,
      air_density: 1.225,
      yaw_deg: 0.0,
      frontal_area_m2: 1.48,
    },
  },
];

interface SectorSpec {
  sector_number: number;
  sector_name: string;
  character: string;
  straight_m: number;
  corner_m: number;
  corner_radius_m: number;
  drs_fraction: number;
  baseline_time_s: number;
  low_speed_s: number;
}

interface CircuitSpec {
  circuit_id: CircuitId;
  circuit_name: string;
  profile_tag: string;
  length_km: number;
  recommended_front_wing_deg: number;
  recommended_rear_wing_deg: number;
  recommended_ride_height_mm: number;
  recommended_rake_deg: number;
  sectors: SectorSpec[];
}

export const CIRCUITS: Record<CircuitId, CircuitSpec> = {
  monza: {
    circuit_id: "monza",
    circuit_name: "Autodromo Nazionale Monza",
    profile_tag: "LOW-DRAG TEMPLE OF SPEED",
    length_km: 5.793,
    recommended_front_wing_deg: 3.5,
    recommended_rear_wing_deg: 4.0,
    recommended_ride_height_mm: 21.5,
    recommended_rake_deg: 0.6,
    sectors: [
      {
        sector_number: 1,
        sector_name: "Rettifilo & Curva Grande",
        character: "Power Straight + Heavy Braking",
        straight_m: 1580.0,
        corner_m: 320.0,
        corner_radius_m: 72.0,
        drs_fraction: 0.55,
        baseline_time_s: 27.15,
        low_speed_s: 7.6,
      },
      {
        sector_number: 2,
        sector_name: "Roggia, Lesmo 1 & 2, Serraglio",
        character: "Medium Chicanes + Blast",
        straight_m: 1420.0,
        corner_m: 560.0,
        corner_radius_m: 68.0,
        drs_fraction: 0.22,
        baseline_time_s: 27.45,
        low_speed_s: 7.4,
      },
      {
        sector_number: 3,
        sector_name: "Ascari Chicane & Parabolica",
        character: "High-Speed Exit + Main Straight",
        straight_m: 1410.0,
        corner_m: 503.0,
        corner_radius_m: 82.0,
        drs_fraction: 0.62,
        baseline_time_s: 26.25,
        low_speed_s: 6.2,
      },
    ],
  },
  monaco: {
    circuit_id: "monaco",
    circuit_name: "Circuit de Monaco",
    profile_tag: "HIGH-DOWNFORCE STREET PRECISION",
    length_km: 3.337,
    recommended_front_wing_deg: 15.5,
    recommended_rear_wing_deg: 21.0,
    recommended_ride_height_mm: 22.0,
    recommended_rake_deg: 1.3,
    sectors: [
      {
        sector_number: 1,
        sector_name: "Sainte Devote -> Massenet -> Casino",
        character: "Technical Climb & Mid-Speed",
        straight_m: 340.0,
        corner_m: 740.0,
        corner_radius_m: 44.0,
        drs_fraction: 0.25,
        baseline_time_s: 19.35,
        low_speed_s: 4.9,
      },
      {
        sector_number: 2,
        sector_name: "Mirabeau -> Hairpin -> Tunnel",
        character: "Ultra-Tight Corners + Tunnel",
        straight_m: 410.0,
        corner_m: 890.0,
        corner_radius_m: 39.0,
        drs_fraction: 0.05,
        baseline_time_s: 33.42,
        low_speed_s: 8.8,
      },
      {
        sector_number: 3,
        sector_name: "Nouvelle Chicane -> Piscine -> Rascasse",
        character: "Quick Direction Change + Traction",
        straight_m: 260.0,
        corner_m: 697.0,
        corner_radius_m: 43.0,
        drs_fraction: 0.12,
        baseline_time_s: 18.65,
        low_speed_s: 5.1,
      },
    ],
  },
  silverstone: {
    circuit_id: "silverstone",
    circuit_name: "Silverstone Grand Prix Circuit",
    profile_tag: "BALANCED HIGH-SPEED AERO BENCHMARK",
    length_km: 5.891,
    recommended_front_wing_deg: 9.0,
    recommended_rear_wing_deg: 11.5,
    recommended_ride_height_mm: 20.0,
    recommended_rake_deg: 0.9,
    sectors: [
      {
        sector_number: 1,
        sector_name: "Abbey -> Wellington Straight -> Brooklands",
        character: "Fast Entry + DRS Straight",
        straight_m: 1320.0,
        corner_m: 530.0,
        corner_radius_m: 78.0,
        drs_fraction: 0.48,
        baseline_time_s: 28.4,
        low_speed_s: 5.8,
      },
      {
        sector_number: 2,
        sector_name: "Copse -> Maggotts -> Becketts -> Hangar",
        character: "Peak Lateral-G Sweepers + Straight",
        straight_m: 1520.0,
        corner_m: 780.0,
        corner_radius_m: 84.0,
        drs_fraction: 0.52,
        baseline_time_s: 35.15,
        low_speed_s: 5.4,
      },
      {
        sector_number: 3,
        sector_name: "Stowe -> Vale -> Club Chicane",
        character: "High-Speed Braking + Technical Exit",
        straight_m: 1060.0,
        corner_m: 681.0,
        corner_radius_m: 68.0,
        drs_fraction: 0.2,
        baseline_time_s: 23.66,
        low_speed_s: 5.6,
      },
    ],
  },
};

function clamp(val: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, val));
}

function roundTo(val: number, digits = 4): number {
  const f = 10 ** digits;
  return Math.round((val + Number.EPSILON) * f) / f;
}

/** Pure synchronous SHA-256 matching Python hashlib.sha256 byte-for-byte. */
export function sha256Hex(message: string): string {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const bytes = new TextEncoder().encode(message);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, "0"))
    .join("");
}

function computeCpProfile(
  clFront: number,
  clFloor: number,
  clRear: number,
  cpMin: number,
  stallSeverity: number,
  drsOpen: boolean,
): CpStation[] {
  const specs: Array<[number, string, number, number]> = [
    [0.0, "Front Wing Leading Edge", 0.92, -0.35],
    [0.06, "Front Wing Cascade", 0.35 + 0.22 * clFront, -0.95 * clFront],
    [0.13, "Nosecone & T-Tray", 0.42, -0.58 * clFront],
    [0.2, "Floor Leading Fence", 0.24, cpMin * 0.62],
    [0.28, "Venturi Inlet", 0.14, cpMin * 0.88],
    [0.36, "Venturi Throat Peak", 0.08, cpMin],
    [0.45, "Mid-Floor Suction Core", 0.04, cpMin * (0.91 - 0.18 * stallSeverity)],
    [0.54, "Sidepod Undercut Channel", -0.05, cpMin * (0.82 - 0.22 * stallSeverity)],
    [0.62, "Engine Cover Coke Bottle", -0.1, cpMin * (0.72 - 0.18 * stallSeverity)],
    [0.7, "Diffuser Kick Line", -0.04, cpMin * (0.64 - 0.14 * stallSeverity)],
    [0.78, "Diffuser Expansion Ramp", 0.06, cpMin * (0.42 - 0.08 * stallSeverity)],
    [0.85, "Beam Wing Coupling", 0.18, cpMin * 0.24 - 0.18 * clRear],
    [0.9, "Rear Wing Main Plane", 0.54 * clRear, -0.78 * clRear],
    [0.95, "Rear Wing DRS Flap", (drsOpen ? 0.28 : 0.72) * clRear, (drsOpen ? -0.34 : -0.88) * clRear],
    [0.98, "Diffuser Trailing Exit", 0.05, -0.16 - 0.12 * clFloor * 0.2],
    [1.0, "Near Wake Recovery", -0.08, -0.12],
  ];

  return specs.map(([x_norm, zone, cpU, cpL]) => {
    const cp_upper = roundTo(clamp(cpU, -1.5, 1.0), 3);
    const cp_lower = roundTo(clamp(cpL, -3.5, 0.8), 3);
    return {
      x_norm,
      zone,
      cp_upper,
      cp_lower,
      delta_cp: roundTo(cp_upper - cp_lower, 3),
    };
  });
}

export function evaluateAero(req: AeroSetup): AeroEvaluateResult {
  const speed = clamp(req.speed_kmh, 60.0, 380.0);
  const h = clamp(req.ride_height_mm, 15.0, 60.0);
  const fw = clamp(req.front_wing_deg, 0.0, 18.0);
  const rw = clamp(req.rear_wing_deg, 0.0, 24.0);
  const rake = clamp(req.rake_deg, 0.0, 2.5);
  const rho = clamp(req.air_density, 1.0, 1.4);
  const yaw = clamp(req.yaw_deg, 0.0, 10.0);
  const area = clamp(req.frontal_area_m2, 1.2, 1.8);

  const v = speed / 3.6;
  const q = 0.5 * rho * v * v;

  const re = (rho * v * CHAR_LENGTH_M) / AIR_DYNAMIC_VISCOSITY;
  const reFactor = clamp((RE_REF / Math.max(re, 1e5)) ** 0.04, 0.94, 1.08);

  const rakeFactor = 1.0 + 0.08 * rake - 0.015 * Math.max(0.0, rake - 1.5) ** 2;
  const peakVenturiCl = 2.05 * rakeFactor;

  const porpoisingStallActive = h < STALL_THRESHOLD_MM;
  let stallSeverity = 0.0;
  let clVenturi = 0.0;

  if (porpoisingStallActive) {
    stallSeverity = clamp((STALL_THRESHOLD_MM - h) / 3.0, 0.0, 1.0);
    clVenturi = peakVenturiCl * (1.0 - 0.42 * stallSeverity ** 1.25);
  } else {
    clVenturi = 2.05 * (STALL_THRESHOLD_MM / h) ** 0.68 * rakeFactor;
  }

  let porpoisingIndex = 0.0;
  let porpoisingFreqHz = 0.0;
  if (porpoisingStallActive) {
    porpoisingIndex = clamp(62.0 + 38.0 * stallSeverity * Math.min(1.0, (v / 75.0) ** 0.6), 62.0, 100.0);
    porpoisingFreqHz = clamp(4.2 + 2.6 * stallSeverity + 0.008 * Math.max(0.0, v - 50.0), 4.0, 7.8);
  } else if (h <= 24.0) {
    const proximity = (24.0 - h) / 6.0;
    porpoisingIndex = clamp(45.0 * proximity ** 1.8 * Math.min(1.15, v / 78.0), 0.0, 58.0);
    porpoisingFreqHz = porpoisingIndex < 25.0 ? 0.0 : clamp(2.5 + 0.04 * porpoisingIndex, 2.5, 4.9);
  } else {
    porpoisingIndex = clamp(4.0 * (24.0 / h) ** 2, 0.5, 10.0);
    porpoisingFreqHz = 0.0;
  }

  let cpMin: number;
  let stallRegime: StallRegime;
  if (porpoisingStallActive) {
    cpMin = -1.15 * clVenturi + 0.55 * stallSeverity;
    stallRegime = "VENTURI_STALL_PORPOISING";
  } else {
    cpMin = -1.15 * clVenturi - 0.25;
    if (h <= 22.5) {
      stallRegime = "PEAK_SUCTION_MARGIN";
    } else if (h <= 34.0) {
      stallRegime = "OPTIMAL_GROUND_EFFECT";
    } else {
      stallRegime = "HIGH_RIDE_LOW_SUCTION";
    }
  }

  const yawFactor = Math.max(0.82, 1.0 - 0.014 * Math.abs(yaw));
  const clFront = (0.62 + 0.052 * fw - 0.0008 * fw * fw) * yawFactor;
  const clRearBase = (0.58 + 0.048 * rw - 0.00055 * rw * rw) * yawFactor;
  const clFloor = clVenturi * yawFactor;
  const clClosed = clFront + clFloor + clRearBase;

  const cd0Closed =
    (0.34 + 0.0045 * fw + 0.0062 * rw + 0.009 * Math.abs(yaw) + 0.065 * stallSeverity) * reFactor;
  const cdInducedClosed = (clClosed * clClosed) / (Math.PI * OSWALD_E * ASPECT_RATIO);
  const cdClosed = cd0Closed + cdInducedClosed;

  let clTotal: number;
  let cdTotal: number;
  let clRearEff: number;
  let drsDragRedPct: number;
  let drsDfRedPct: number;

  if (req.drs_open) {
    clTotal = clClosed * (1.0 - DRS_DOWNFORCE_REDUCTION);
    cdTotal = cdClosed * (1.0 - DRS_DRAG_REDUCTION);
    const drsDeltaCl = clClosed - clTotal;
    clRearEff = Math.max(0.05, clRearBase - drsDeltaCl);
    drsDragRedPct = DRS_DRAG_REDUCTION * 100.0;
    drsDfRedPct = DRS_DOWNFORCE_REDUCTION * 100.0;
  } else {
    clTotal = clClosed;
    cdTotal = cdClosed;
    clRearEff = clRearBase;
    drsDragRedPct = 0.0;
    drsDfRedPct = 0.0;
  }

  const downforceN = q * area * clTotal;
  const downforceKgf = downforceN / GRAVITY_MS2;
  const dragN = q * area * cdTotal;
  const aeroPowerKw = (dragN * v) / 1000.0;
  const lOverD = clTotal / Math.max(cdTotal, 1e-6);

  const floorFrontShare = clamp(0.44 - 0.02 * rake + 0.05 * stallSeverity, 0.36, 0.52);
  const clFrontEff = clFront + floorFrontShare * clFloor;
  const clRearTot = clRearEff + (1.0 - floorFrontShare) * clFloor;
  const frontBalancePct = (100.0 * clFrontEff) / Math.max(clFrontEff + clRearTot, 1e-6);
  const rearBalancePct = 100.0 - frontBalancePct;

  let balanceState: BalanceState;
  if (frontBalancePct < 42.5) {
    balanceState = "UNDERSTEER_BIASED";
  } else if (frontBalancePct > 47.5) {
    balanceState = "OVERSTEER_BIASED";
  } else {
    balanceState = "BALANCED_NEUTRAL";
  }

  const cpProfile = computeCpProfile(clFront, clFloor, clRearEff, cpMin, stallSeverity, req.drs_open);

  return {
    speed_kmh: roundTo(speed, 2),
    velocity_ms: roundTo(v, 3),
    air_density: roundTo(rho, 4),
    frontal_area_m2: roundTo(area, 3),
    dynamic_pressure_pa: roundTo(q, 2),
    reynolds_number: roundTo(re, 1),
    reynolds_millions: roundTo(re / 1e6, 3),
    cl_front: roundTo(clFront, 4),
    cl_floor: roundTo(clFloor, 4),
    cl_rear: roundTo(clRearEff, 4),
    cl_closed: roundTo(clClosed, 4),
    cl_total: roundTo(clTotal, 4),
    cd0_parasitic: roundTo(cd0Closed, 4),
    cd_induced: roundTo(cdInducedClosed, 4),
    cd_closed: roundTo(cdClosed, 4),
    cd_total: roundTo(cdTotal, 4),
    l_over_d: roundTo(lOverD, 4),
    downforce_n: roundTo(downforceN, 2),
    downforce_kgf: roundTo(downforceKgf, 2),
    drag_n: roundTo(dragN, 2),
    aero_power_kw: roundTo(aeroPowerKw, 2),
    front_balance_pct: roundTo(frontBalancePct, 2),
    rear_balance_pct: roundTo(rearBalancePct, 2),
    balance_state: balanceState,
    drs_open: req.drs_open,
    drs_drag_reduction_pct: roundTo(drsDragRedPct, 2),
    drs_downforce_reduction_pct: roundTo(drsDfRedPct, 2),
    ride_height_mm: roundTo(h, 2),
    stall_threshold_mm: STALL_THRESHOLD_MM,
    porpoising_stall_active: porpoisingStallActive,
    porpoising_index: roundTo(porpoisingIndex, 2),
    porpoising_freq_hz: roundTo(porpoisingFreqHz, 2),
    underfloor_suction_cp_min: roundTo(cpMin, 3),
    stall_regime: stallRegime,
    oswald_efficiency: OSWALD_E,
    aspect_ratio: ASPECT_RATIO,
    cp_profile: cpProfile,
  };
}

function solveTerminalVelocityMs(cd: number, airDensity: number, frontalArea: number): number {
  const aeroK = 0.5 * airDensity * frontalArea * Math.max(cd, 0.15);
  const rollF = ROLLING_RESISTANCE_CRR * VEHICLE_MASS_KG * GRAVITY_MS2;
  let v = 85.0;
  for (let i = 0; i < 16; i++) {
    const fVal = aeroK * v * v * v + rollF * v - ENGINE_WHEEL_POWER_W;
    const dfVal = 3.0 * aeroK * v * v + rollF;
    v = Math.max(25.0, v - fVal / dfVal);
  }
  return v;
}

export function computeDragPolar(req: AeroSetup): DragPolarResult {
  const currentState = evaluateAero(req);
  const polarCurve: PolarPoint[] = [];

  for (let rw = 0; rw <= 24; rw += 2) {
    const fwCoupled = clamp(req.front_wing_deg + (rw - req.rear_wing_deg) * 0.45, 0.0, 18.0);
    const stClosed = evaluateAero({ ...req, rear_wing_deg: rw, front_wing_deg: fwCoupled, drs_open: false });
    const stDrs = evaluateAero({ ...req, rear_wing_deg: rw, front_wing_deg: fwCoupled, drs_open: true });
    const vmaxMs = solveTerminalVelocityMs(stClosed.cd_total, req.air_density, req.frontal_area_m2);

    polarCurve.push({
      rear_wing_deg: rw,
      cl_closed: stClosed.cl_total,
      cd_closed: stClosed.cd_total,
      l_over_d_closed: stClosed.l_over_d,
      cl_drs: stDrs.cl_total,
      cd_drs: stDrs.cd_total,
      l_over_d_drs: stDrs.l_over_d,
      cd0_parasitic: stClosed.cd0_parasitic,
      cd_induced: stClosed.cd_induced,
      front_balance_pct: stClosed.front_balance_pct,
      vmax_est_kmh: roundTo(vmaxMs * 3.6, 2),
    });
  }

  let optimalLdPoint = polarCurve[0];
  for (const pt of polarCurve) {
    if (pt.l_over_d_closed > optimalLdPoint.l_over_d_closed) {
      optimalLdPoint = pt;
    }
  }

  const rhValues = [
    15.0, 15.5, 16.0, 16.5, 17.0, 17.5, 17.9,
    18.0, 18.5, 19.0, 20.0, 21.0, 22.0, 24.0,
    27.0, 30.0, 34.0, 38.0, 42.0, 48.0, 54.0, 60.0,
  ];
  const rideHeightSweep: RideHeightSweepPoint[] = rhValues.map((rh) => {
    const st = evaluateAero({ ...req, ride_height_mm: rh });
    return {
      ride_height_mm: rh,
      cl_total: st.cl_total,
      cl_floor: st.cl_floor,
      cd_total: st.cd_total,
      l_over_d: st.l_over_d,
      downforce_n: st.downforce_n,
      porpoising_index: st.porpoising_index,
      porpoising_stall_active: st.porpoising_stall_active,
      underfloor_suction_cp_min: st.underfloor_suction_cp_min,
      stall_regime: st.stall_regime,
    };
  });

  return {
    stall_threshold_mm: STALL_THRESHOLD_MM,
    optimal_ld_point: optimalLdPoint,
    current_state: currentState,
    polar_curve: polarCurve,
    ride_height_sweep: rideHeightSweep,
  };
}

function computeRawSectorTime(
  sector: SectorSpec,
  stClosed: AeroEvaluateResult,
  stDrs: AeroEvaluateResult,
): [number, number, number, number, number] {
  const vStrClosed = solveTerminalVelocityMs(stClosed.cd_total, stClosed.air_density, stClosed.frontal_area_m2);
  const vStrDrs = solveTerminalVelocityMs(stDrs.cd_total, stDrs.air_density, stDrs.frontal_area_m2);

  const balDev = Math.max(0.0, Math.abs(stClosed.front_balance_pct - 45.2) - 1.5);
  const balanceGripLoss = Math.min(0.08, balDev * 0.0085);

  const stallSev = stClosed.porpoising_stall_active
    ? clamp((STALL_THRESHOLD_MM - stClosed.ride_height_mm) / 3.0, 0.0, 1.0)
    : 0.0;
  const porpoiseGripLoss = 0.11 * stallSev + 0.015 * Math.max(0.0, stClosed.porpoising_index - 35.0) / 65.0;

  const muEff = TIRE_MU_BASE * (1.0 - balanceGripLoss - porpoiseGripLoss);
  const clEffCorner = stClosed.cl_total * (1.0 - 0.055 * Math.max(0.0, stClosed.cl_total - 3.2));

  const mOverR = VEHICLE_MASS_KG / sector.corner_radius_m;
  const aeroGripTerm = 0.5 * muEff * stClosed.air_density * stClosed.frontal_area_m2 * clEffCorner;
  const denom = Math.max(0.28 * mOverR, mOverR - aeroGripTerm);
  const vCornerLimit = Math.sqrt((muEff * VEHICLE_MASS_KG * GRAVITY_MS2) / denom);
  const vCorner = Math.min(vCornerLimit, 0.86 * vStrClosed);
  const vCornerAvg = 0.84 * vCorner;

  const drsFrac = stClosed.porpoising_stall_active ? sector.drs_fraction * 0.75 : sector.drs_fraction;
  const vStrBlend = (1.0 - drsFrac) * vStrClosed + drsFrac * vStrDrs;
  const vStrAvg = 0.24 * vCorner + 0.76 * (0.87 * vStrBlend);

  const peakLatG = (vCorner * vCorner) / (sector.corner_radius_m * GRAVITY_MS2);

  const tStraight = sector.straight_m / Math.max(vStrAvg, 20.0);
  const tCorner = sector.corner_m / Math.max(vCornerAvg, 15.0);

  const brakingFactor = 1.0 - 0.025 * clamp(stClosed.cl_total - 3.6, -1.5, 1.5);
  const lowSpeedAdj = sector.low_speed_s * brakingFactor;

  const porpoisePenS =
    0.58 * stallSev + (stClosed.porpoising_index > 45.0 && !stClosed.porpoising_stall_active ? 0.08 : 0.0);
  const balancePenS = 0.045 * balDev;

  const rawTime = tStraight + tCorner + lowSpeedAdj + porpoisePenS + balancePenS;
  const totalDistM = sector.straight_m + sector.corner_m;
  const avgSpeedKmh = (totalDistM / rawTime) * 3.6;

  return [rawTime, avgSpeedKmh, peakLatG, porpoisePenS, balancePenS];
}

export function simulateCircuit(req: AeroSetup, circuitId: CircuitId): CircuitSummary {
  const spec = CIRCUITS[circuitId];
  const baseClosed = evaluateAero({ ...BASELINE_SETUP, drs_open: false });
  const baseDrs = evaluateAero({ ...BASELINE_SETUP, drs_open: true });

  const curClosed = evaluateAero({ ...req, drs_open: false });
  const curDrs = evaluateAero({ ...req, drs_open: true });

  const sectorsOut: SectorDelta[] = [];
  let totalBaseline = 0.0;
  let totalPredicted = 0.0;
  let totalPorpoisePen = 0.0;
  let totalBalancePen = 0.0;
  let peakLatGMax = 0.0;
  let drsGainTotal = 0.0;

  for (const sec of spec.sectors) {
    const [rawBase] = computeRawSectorTime(sec, baseClosed, baseDrs);
    const [rawCur, avgSpd, latG, porpP, balP] = computeRawSectorTime(sec, curClosed, curDrs);

    const calOffset = sec.baseline_time_s - rawBase;
    const predS = rawCur + calOffset;
    const deltaS = predS - sec.baseline_time_s;

    const [rawNoDrs] = computeRawSectorTime(sec, curClosed, curClosed);
    drsGainTotal += Math.max(0.0, rawNoDrs - rawCur);

    totalBaseline += sec.baseline_time_s;
    totalPredicted += predS;
    totalPorpoisePen += porpP;
    totalBalancePen += balP;
    peakLatGMax = Math.max(peakLatGMax, latG);

    sectorsOut.push({
      sector_number: sec.sector_number,
      sector_name: sec.sector_name,
      character: sec.character,
      baseline_time_s: roundTo(sec.baseline_time_s, 3),
      predicted_time_s: roundTo(predS, 3),
      delta_s: roundTo(deltaS, 3),
      avg_speed_kmh: roundTo(avgSpd, 1),
      peak_lateral_g: roundTo(latG, 2),
    });
  }

  const vmaxMs = solveTerminalVelocityMs(
    req.drs_open ? curDrs.cd_total : curClosed.cd_total,
    req.air_density,
    req.frontal_area_m2,
  );

  return {
    circuit_id: spec.circuit_id,
    circuit_name: spec.circuit_name,
    profile_tag: spec.profile_tag,
    length_km: spec.length_km,
    baseline_lap_s: roundTo(totalBaseline, 3),
    predicted_lap_s: roundTo(totalPredicted, 3),
    total_delta_s: roundTo(totalPredicted - totalBaseline, 3),
    vmax_kmh: roundTo(vmaxMs * 3.6, 1),
    drs_lap_gain_s: roundTo(drsGainTotal, 3),
    peak_lateral_g: roundTo(peakLatGMax, 2),
    porpoising_penalty_s: roundTo(totalPorpoisePen, 3),
    balance_penalty_s: roundTo(totalBalancePen, 3),
    recommended_front_wing_deg: spec.recommended_front_wing_deg,
    recommended_rear_wing_deg: spec.recommended_rear_wing_deg,
    recommended_ride_height_mm: spec.recommended_ride_height_mm,
    recommended_rake_deg: spec.recommended_rake_deg,
    sectors: sectorsOut,
  };
}

export function runLapSim(req: AeroSetup, circuitId: CircuitId): LapSimResult {
  const aeroSnapshot = evaluateAero(req);
  const allCircuits = [
    simulateCircuit(req, "monza"),
    simulateCircuit(req, "monaco"),
    simulateCircuit(req, "silverstone"),
  ];
  const selectedCircuit = allCircuits.find((c) => c.circuit_id === circuitId) ?? allCircuits[2];
  return {
    selected_circuit: selectedCircuit,
    all_circuits: allCircuits,
    aero_snapshot: aeroSnapshot,
  };
}

export function exportFiaSetup(
  req: AeroSetup,
  circuitId: CircuitId,
  teamName = "Vortex Works Aero Division",
  sessionLabel = "FP2-AERO-BASELINE",
  notes = "",
): ExportSetupResult {
  const aero = evaluateAero(req);
  const circuitPred = simulateCircuit(req, circuitId);
  const checks: FiaCheckItem[] = [];

  let rhStatus: ComplianceStatus;
  let rhDetail: string;
  if (req.ride_height_mm < STALL_THRESHOLD_MM) {
    rhStatus = "FAIL";
    rhDetail =
      "Underfloor ride height below 18.0 mm critical Venturi stall threshold; high plank wear and TD039 AOM breach risk.";
  } else if (req.ride_height_mm < 20.0) {
    rhStatus = "WARN";
    rhDetail = "Operating within narrow peak suction margin (18.0-20.0 mm); monitor high-speed kerb compression.";
  } else {
    rhStatus = "PASS";
    rhDetail = "Attached Venturi ground-effect flow with safe plank clearance.";
  }
  checks.push({
    code: "FIA-TD039-RH",
    parameter: "Minimum Ride Height & Porpoising Guard",
    measured: `${req.ride_height_mm.toFixed(1)} mm (AOM Index ${aero.porpoising_index.toFixed(1)})`,
    limit: ">= 18.0 mm / AOM < 60",
    status: rhStatus,
    detail: rhDetail,
  });

  let balStatus: ComplianceStatus;
  let balDetail: string;
  if (aero.front_balance_pct >= 42.5 && aero.front_balance_pct <= 47.5) {
    balStatus = "PASS";
    balDetail = "Neutral front/rear aerodynamic balance inside target stability window.";
  } else if (aero.front_balance_pct >= 40.0 && aero.front_balance_pct <= 49.5) {
    balStatus = "WARN";
    balDetail = "Off-neutral aero balance; driver feedback required on high-speed entry.";
  } else {
    balStatus = "FAIL";
    balDetail = "Extreme aerodynamic balance shift; risk of snap oversteer or terminal understeer.";
  }
  checks.push({
    code: "FIA-BAL-COP",
    parameter: "Front / Rear Aerodynamic Balance",
    measured: `${aero.front_balance_pct.toFixed(2)}% F / ${aero.rear_balance_pct.toFixed(2)}% R`,
    limit: "42.5% - 47.5% Front",
    status: balStatus,
    detail: balDetail,
  });

  checks.push({
    code: "FIA-ART3.10-DRS",
    parameter: "Rear Wing DRS Flap Delta",
    measured: req.drs_open ? "OPEN (-22.0% CD / -14.0% CL)" : "CLOSED (Nominal Slot)",
    limit: "85 mm max slot gap / -22% CD",
    status: "PASS",
    detail: "DRS actuation geometry compliant with FIA Article 3.10 slot opening tolerance.",
  });

  let ldStatus: ComplianceStatus;
  let ldDetail: string;
  if (aero.l_over_d >= 3.2) {
    ldStatus = "PASS";
    ldDetail = "High aerodynamic efficiency envelope achieved across operating speed.";
  } else if (aero.l_over_d >= 2.7) {
    ldStatus = "WARN";
    ldDetail = "Elevated drag trim; verify circuit-specific straight-line speed trade-off.";
  } else {
    ldStatus = "FAIL";
    ldDetail = "Severe efficiency loss below 2.7 L/D threshold.";
  }
  checks.push({
    code: "FIA-EFF-LD",
    parameter: "Aerodynamic Efficiency (L/D)",
    measured: `${aero.l_over_d.toFixed(3)} (CL ${aero.cl_total.toFixed(3)} / CD ${aero.cd_total.toFixed(3)})`,
    limit: ">= 3.20 Nominal",
    status: ldStatus,
    detail: ldDetail,
  });

  const rakeStatus: ComplianceStatus = req.rake_deg <= 2.0 ? "PASS" : "WARN";
  checks.push({
    code: "FIA-ART3.5-FLOOR",
    parameter: "Chassis Rake & Reference Area",
    measured: `Rake ${req.rake_deg.toFixed(2)} deg | Area ${req.frontal_area_m2.toFixed(2)} m^2`,
    limit: "Rake <= 2.0 deg recommended",
    status: rakeStatus,
    detail:
      rakeStatus === "PASS"
        ? "Underfloor Venturi expansion angle within nominal diffuser stability window."
        : "High rake exceeds 2.0 deg; diffuser rear edge seal sensitivity elevated.",
  });

  const statuses = checks.map((c) => c.status);
  let overall: ComplianceStatus = "PASS";
  if (statuses.includes("FAIL")) {
    overall = "FAIL";
  } else if (statuses.includes("WARN")) {
    overall = "WARN";
  }

  const canonical =
    `vortex-v3|${teamName}|${sessionLabel}|${circuitId}|` +
    `${req.speed_kmh.toFixed(2)}|${req.ride_height_mm.toFixed(2)}|${req.front_wing_deg.toFixed(2)}|` +
    `${req.rear_wing_deg.toFixed(2)}|${req.rake_deg.toFixed(2)}|${req.drs_open ? 1 : 0}|` +
    `${req.air_density.toFixed(4)}|${req.yaw_deg.toFixed(2)}|${req.frontal_area_m2.toFixed(3)}`;

  const sha = sha256Hex(canonical);
  const certId = `FIA-VTX-${circuitId.toUpperCase().slice(0, 3)}-${sha.slice(0, 8).toUpperCase()}`;

  const csvLines = [
    "parameter,value,unit",
    `certificate_id,${certId},id`,
    `circuit_id,${circuitId},track`,
    `speed,${aero.speed_kmh.toFixed(2)},km/h`,
    `dynamic_pressure_q,${aero.dynamic_pressure_pa.toFixed(2)},Pa`,
    `reynolds_number,${aero.reynolds_number.toFixed(1)},dimensionless`,
    `ride_height,${aero.ride_height_mm.toFixed(2)},mm`,
    `front_wing_deg,${req.front_wing_deg.toFixed(2)},deg`,
    `rear_wing_deg,${req.rear_wing_deg.toFixed(2)},deg`,
    `rake_deg,${req.rake_deg.toFixed(2)},deg`,
    `drs_open,${req.drs_open ? "true" : "false"},bool`,
    `cl_total,${aero.cl_total.toFixed(4)},coeff`,
    `cd_total,${aero.cd_total.toFixed(4)},coeff`,
    `cd0_parasitic,${aero.cd0_parasitic.toFixed(4)},coeff`,
    `cd_induced,${aero.cd_induced.toFixed(4)},coeff`,
    `l_over_d,${aero.l_over_d.toFixed(4)},ratio`,
    `downforce,${aero.downforce_n.toFixed(2)},N`,
    `drag,${aero.drag_n.toFixed(2)},N`,
    `front_balance,${aero.front_balance_pct.toFixed(2)},pct`,
    `porpoising_index,${aero.porpoising_index.toFixed(2)},index`,
    `predicted_lap_time,${circuitPred.predicted_lap_s.toFixed(3)},s`,
    `lap_delta_vs_baseline,${circuitPred.total_delta_s.toFixed(3)},s`,
    `vmax_trap,${circuitPred.vmax_kmh.toFixed(1)},km/h`,
    `fia_overall_status,${overall},status`,
  ];

  return {
    certificate_id: certId,
    setup_fingerprint_sha256: sha,
    fia_overall_status: overall,
    team_name: teamName,
    session_label: sessionLabel,
    circuit_id: circuitId,
    notes,
    compliance_checks: checks,
    aero_snapshot: aero,
    circuit_prediction: circuitPred,
    csv_telemetry: `${csvLines.join("\n")}\n`,
  };
}
