import { describe, expect, it } from "vitest";
import {
  AERO_PRESETS,
  ASPECT_RATIO,
  BASELINE_SETUP,
  CHAR_LENGTH_M,
  DRS_DOWNFORCE_REDUCTION,
  DRS_DRAG_REDUCTION,
  GRAVITY_MS2,
  OSWALD_E,
  STALL_THRESHOLD_MM,
  computeDragPolar,
  evaluateAero,
  exportFiaSetup,
  runLapSim,
  sha256Hex,
  simulateCircuit,
  type AeroSetup,
} from "./aeroPhysics";

describe("Dynamic Pressure, Forces, Drag Polar & Reynolds Number", () => {
  it("computes exact dynamic pressure q = 0.5 * rho * v^2", () => {
    const res = evaluateAero({ ...BASELINE_SETUP, speed_kmh: 300, air_density: 1.225 });
    const v = 300 / 3.6;
    const expectedQ = 0.5 * 1.225 * v * v;
    expect(res.dynamic_pressure_pa).toBeCloseTo(expectedQ, 1);
    expect(res.velocity_ms).toBeCloseTo(v, 2);
  });

  it("scales dynamic pressure quadratically with speed", () => {
    const slow = evaluateAero({ ...BASELINE_SETUP, speed_kmh: 140 });
    const fast = evaluateAero({ ...BASELINE_SETUP, speed_kmh: 280 });
    expect(fast.dynamic_pressure_pa / slow.dynamic_pressure_pa).toBeCloseTo(4.0, 2);
  });

  it("scales dynamic pressure linearly with air density", () => {
    const highAlt = evaluateAero({ ...BASELINE_SETUP, air_density: 1.0 });
    const dense = evaluateAero({ ...BASELINE_SETUP, air_density: 1.25 });
    expect(dense.dynamic_pressure_pa / highAlt.dynamic_pressure_pa).toBeCloseTo(1.25, 2);
  });

  it("satisfies downforce equation F_L = q * A * C_L and kgf conversion", () => {
    const res = evaluateAero({ ...BASELINE_SETUP, speed_kmh: 260, frontal_area_m2: 1.54, air_density: 1.2 });
    const expectedFl = res.dynamic_pressure_pa * 1.54 * res.cl_total;
    expect(res.downforce_n).toBeCloseTo(expectedFl, 0);
    expect(res.downforce_kgf).toBeCloseTo(res.downforce_n / GRAVITY_MS2, 1);
  });

  it("satisfies drag force F_D = q * A * C_D and aerodynamic power equation", () => {
    const res = evaluateAero({ ...BASELINE_SETUP, speed_kmh: 320, frontal_area_m2: 1.48 });
    const expectedFd = res.dynamic_pressure_pa * 1.48 * res.cd_total;
    const expectedKw = (expectedFd * res.velocity_ms) / 1000;
    expect(res.drag_n).toBeCloseTo(expectedFd, 0);
    expect(res.aero_power_kw).toBeCloseTo(expectedKw, 1);
  });

  it("satisfies induced + parasitic drag polar CD = CD0 + CL^2 / (pi * e * AR)", () => {
    const res = evaluateAero({ ...BASELINE_SETUP, drs_open: false });
    const expectedCdi = (res.cl_closed * res.cl_closed) / (Math.PI * OSWALD_E * ASPECT_RATIO);
    expect(res.cd_induced).toBeCloseTo(expectedCdi, 3);
    expect(res.cd_closed).toBeCloseTo(res.cd0_parasitic + res.cd_induced, 3);
    expect(res.cd_total).toBeCloseTo(res.cd_closed, 4);
  });

  it("computes Reynolds number Re = rho * v * L / mu accurately", () => {
    const res = evaluateAero({ ...BASELINE_SETUP, speed_kmh: 252, air_density: 1.225 });
    const v = 252 / 3.6;
    const expectedRe = (1.225 * v * CHAR_LENGTH_M) / 1.81e-5;
    expect(res.reynolds_number).toBeCloseTo(expectedRe, -2);
    expect(res.reynolds_millions).toBeCloseTo(expectedRe / 1e6, 2);
  });

  it("computes aerodynamic efficiency L/D = CL / CD", () => {
    const res = evaluateAero(BASELINE_SETUP);
    expect(res.l_over_d).toBeCloseTo(res.cl_total / res.cd_total, 3);
    expect(res.l_over_d).toBeGreaterThan(3.2);
  });
});

describe("Venturi Ground-Effect Suction & Porpoising Stall (< 18 mm)", () => {
  it("increases underfloor Venturi suction monotonically from 60 mm down to 18 mm", () => {
    const heights = [60, 48, 36, 28, 22, 18];
    const floors = heights.map((h) => evaluateAero({ ...BASELINE_SETUP, ride_height_mm: h }).cl_floor);
    for (let i = 1; i < floors.length; i++) {
      expect(floors[i]).toBeGreaterThan(floors[i - 1]);
    }
  });

  it("keeps attached flow at exact 18.0 mm threshold", () => {
    const res = evaluateAero({ ...BASELINE_SETUP, ride_height_mm: 18.0 });
    expect(res.porpoising_stall_active).toBe(false);
    expect(res.stall_regime).toBe("PEAK_SUCTION_MARGIN");
    expect(res.stall_threshold_mm).toBe(STALL_THRESHOLD_MM);
  });

  it("triggers Venturi choking stall & porpoising oscillation strictly below 18.0 mm", () => {
    const at18 = evaluateAero({ ...BASELINE_SETUP, ride_height_mm: 18.0 });
    const at175 = evaluateAero({ ...BASELINE_SETUP, ride_height_mm: 17.5 });
    const at15 = evaluateAero({ ...BASELINE_SETUP, ride_height_mm: 15.0 });

    expect(at175.porpoising_stall_active).toBe(true);
    expect(at15.porpoising_stall_active).toBe(true);
    expect(at175.stall_regime).toBe("VENTURI_STALL_PORPOISING");
    expect(at15.cl_floor).toBeLessThan(at18.cl_floor * 0.65);
    expect(at15.porpoising_index).toBeGreaterThanOrEqual(85);
    expect(at15.porpoising_freq_hz).toBeGreaterThanOrEqual(6.0);
  });

  it("collapses underfloor suction Cp_min toward ambient during stall", () => {
    const attached = evaluateAero({ ...BASELINE_SETUP, ride_height_mm: 18.0 });
    const stalled = evaluateAero({ ...BASELINE_SETUP, ride_height_mm: 15.0 });
    expect(stalled.underfloor_suction_cp_min).toBeGreaterThan(attached.underfloor_suction_cp_min);
  });

  it("classifies all four ground-effect stall regimes correctly", () => {
    expect(evaluateAero({ ...BASELINE_SETUP, ride_height_mm: 16.5 }).stall_regime).toBe("VENTURI_STALL_PORPOISING");
    expect(evaluateAero({ ...BASELINE_SETUP, ride_height_mm: 20.5 }).stall_regime).toBe("PEAK_SUCTION_MARGIN");
    expect(evaluateAero({ ...BASELINE_SETUP, ride_height_mm: 28.0 }).stall_regime).toBe("OPTIMAL_GROUND_EFFECT");
    expect(evaluateAero({ ...BASELINE_SETUP, ride_height_mm: 52.0 }).stall_regime).toBe("HIGH_RIDE_LOW_SUCTION");
  });

  it("increases underfloor suction with moderate chassis rake angle", () => {
    const zeroRake = evaluateAero({ ...BASELINE_SETUP, rake_deg: 0.0 });
    const midRake = evaluateAero({ ...BASELINE_SETUP, rake_deg: 1.4 });
    expect(midRake.cl_floor).toBeGreaterThan(zeroRake.cl_floor);
  });

  it("reduces downforce and adds parasitic drag under crosswind yaw", () => {
    const zeroYaw = evaluateAero({ ...BASELINE_SETUP, yaw_deg: 0.0 });
    const highYaw = evaluateAero({ ...BASELINE_SETUP, yaw_deg: 8.0 });
    expect(highYaw.cl_total).toBeLessThan(zeroYaw.cl_total);
    expect(highYaw.cd0_parasitic).toBeGreaterThan(zeroYaw.cd0_parasitic);
  });
});

describe("DRS Rear-Wing Flap & Front/Rear Aero Balance", () => {
  it("applies exact -22% drag and -14% downforce when DRS is open", () => {
    const closed = evaluateAero({ ...BASELINE_SETUP, drs_open: false });
    const open = evaluateAero({ ...BASELINE_SETUP, drs_open: true });

    expect(open.cd_total).toBeCloseTo(closed.cd_total * (1 - DRS_DRAG_REDUCTION), 3);
    expect(open.cl_total).toBeCloseTo(closed.cl_total * (1 - DRS_DOWNFORCE_REDUCTION), 3);
    expect(open.drs_drag_reduction_pct).toBe(22);
    expect(open.drs_downforce_reduction_pct).toBe(14);
    expect(open.l_over_d).toBeGreaterThan(closed.l_over_d);
  });

  it("reports zero DRS percentages when DRS is closed", () => {
    const closed = evaluateAero({ ...BASELINE_SETUP, drs_open: false });
    expect(closed.drs_drag_reduction_pct).toBe(0);
    expect(closed.drs_downforce_reduction_pct).toBe(0);
  });

  it("shifts aero balance forward when DRS dumps rear wing downforce", () => {
    const closed = evaluateAero({ ...BASELINE_SETUP, drs_open: false });
    const open = evaluateAero({ ...BASELINE_SETUP, drs_open: true });
    expect(open.front_balance_pct).toBeGreaterThan(closed.front_balance_pct);
    expect(open.cl_rear).toBeLessThan(closed.cl_rear);
  });

  it("keeps front + rear aero balance summing to 100%", () => {
    const res = evaluateAero(BASELINE_SETUP);
    expect(res.front_balance_pct + res.rear_balance_pct).toBeCloseTo(100.0, 1);
  });

  it("shifts balance forward with higher front wing and rearward with higher rear wing", () => {
    const base = evaluateAero(BASELINE_SETUP);
    const highFront = evaluateAero({ ...BASELINE_SETUP, front_wing_deg: 16.5 });
    const highRear = evaluateAero({ ...BASELINE_SETUP, rear_wing_deg: 22.0 });
    expect(highFront.front_balance_pct).toBeGreaterThan(base.front_balance_pct);
    expect(highRear.front_balance_pct).toBeLessThan(base.front_balance_pct);
  });

  it("diagnoses UNDERSTEER_BIASED, BALANCED_NEUTRAL, and OVERSTEER_BIASED accurately", () => {
    const us = evaluateAero({ ...BASELINE_SETUP, front_wing_deg: 1.0, rear_wing_deg: 22.0 });
    const bal = evaluateAero({ ...BASELINE_SETUP, front_wing_deg: 8.5, rear_wing_deg: 12.0 });
    const os = evaluateAero({ ...BASELINE_SETUP, front_wing_deg: 17.5, rear_wing_deg: 1.0 });
    expect(us.balance_state).toBe("UNDERSTEER_BIASED");
    expect(bal.balance_state).toBe("BALANCED_NEUTRAL");
    expect(os.balance_state).toBe("OVERSTEER_BIASED");
  });

  it("clamps out-of-range numeric inputs safely without NaN or Infinity", () => {
    const res = evaluateAero({
      speed_kmh: 999,
      ride_height_mm: -10,
      front_wing_deg: 99,
      rear_wing_deg: -5,
      rake_deg: 10,
      drs_open: true,
      air_density: 0.1,
      yaw_deg: 45,
      frontal_area_m2: 0.2,
    });
    expect(Number.isFinite(res.cl_total)).toBe(true);
    expect(Number.isFinite(res.cd_total)).toBe(true);
    expect(res.ride_height_mm).toBe(15);
    expect(res.speed_kmh).toBe(380);
  });
});

describe("Surface Cp Profile & Drag Polar Sweeps", () => {
  it("produces 16 ordered longitudinal Cp stations with deep suction at Venturi throat", () => {
    const res = evaluateAero(BASELINE_SETUP);
    expect(res.cp_profile).toHaveLength(16);
    expect(res.cp_profile[0].x_norm).toBe(0);
    expect(res.cp_profile[15].x_norm).toBe(1);
    const throat = res.cp_profile.find((s) => s.zone.includes("Venturi Throat"));
    expect(throat).toBeDefined();
    expect(throat!.cp_lower).toBeLessThan(-2.0);
    expect(throat!.delta_cp).toBeGreaterThan(2.0);
  });

  it("reduces rear-wing flap Cp delta when DRS opens", () => {
    const closed = evaluateAero({ ...BASELINE_SETUP, drs_open: false });
    const open = evaluateAero({ ...BASELINE_SETUP, drs_open: true });
    const closedFlap = closed.cp_profile.find((s) => s.zone.includes("DRS Flap"))!;
    const openFlap = open.cp_profile.find((s) => s.zone.includes("DRS Flap"))!;
    expect(openFlap.delta_cp).toBeLessThan(closedFlap.delta_cp);
  });

  it("computes monotonic 13-point Drag Polar across rear wing 0..24 deg", () => {
    const polar = computeDragPolar(BASELINE_SETUP);
    expect(polar.polar_curve).toHaveLength(13);
    for (let i = 1; i < polar.polar_curve.length; i++) {
      expect(polar.polar_curve[i].rear_wing_deg).toBeGreaterThan(polar.polar_curve[i - 1].rear_wing_deg);
      expect(polar.polar_curve[i].cl_closed).toBeGreaterThan(polar.polar_curve[i - 1].cl_closed);
      expect(polar.polar_curve[i].cd_closed).toBeGreaterThan(polar.polar_curve[i - 1].cd_closed);
      expect(polar.polar_curve[i].cd_drs).toBeLessThan(polar.polar_curve[i].cd_closed);
    }
  });

  it("identifies the exact peak L/D point in the drag polar curve", () => {
    const polar = computeDragPolar(BASELINE_SETUP);
    const maxLd = Math.max(...polar.polar_curve.map((p) => p.l_over_d_closed));
    expect(polar.optimal_ld_point.l_over_d_closed).toBeCloseTo(maxLd, 4);
  });

  it("generates 22-point ride-height sweep from 15 mm to 60 mm peaking at 18 mm", () => {
    const polar = computeDragPolar(BASELINE_SETUP);
    expect(polar.ride_height_sweep).toHaveLength(22);
    expect(polar.ride_height_sweep[0].ride_height_mm).toBe(15);
    expect(polar.ride_height_sweep[21].ride_height_mm).toBe(60);
    const peak = polar.ride_height_sweep.reduce((best, p) => (p.cl_floor > best.cl_floor ? p : best));
    expect(peak.ride_height_mm).toBe(18);
  });

  it("marks every sweep point below 18 mm as stalled and >= 18 mm as attached", () => {
    const polar = computeDragPolar(BASELINE_SETUP);
    for (const pt of polar.ride_height_sweep) {
      expect(pt.porpoising_stall_active).toBe(pt.ride_height_mm < 18);
    }
  });
});

describe("Circuit Lap-Time Delta Solver (Monza, Monaco, Silverstone)", () => {
  it("calibrates baseline setup to 0.000 s delta across all three circuits", () => {
    const sim = runLapSim(BASELINE_SETUP, "silverstone");
    expect(sim.all_circuits).toHaveLength(3);
    for (const c of sim.all_circuits) {
      expect(c.total_delta_s).toBeCloseTo(0, 2);
      for (const sec of c.sectors) {
        expect(sec.delta_s).toBeCloseTo(0, 2);
      }
    }
  });

  it("makes Monza decisively faster with Low-Drag setup than High-Downforce setup", () => {
    const lowDrag: AeroSetup = { ...BASELINE_SETUP, front_wing_deg: 3.5, rear_wing_deg: 4.0, ride_height_mm: 21.5, rake_deg: 0.6 };
    const highDf: AeroSetup = { ...BASELINE_SETUP, front_wing_deg: 15.5, rear_wing_deg: 21.0, ride_height_mm: 22.0, rake_deg: 1.3 };
    const mLow = simulateCircuit(lowDrag, "monza");
    const mHigh = simulateCircuit(highDf, "monza");
    expect(mLow.predicted_lap_s).toBeLessThan(mHigh.predicted_lap_s - 0.5);
    expect(mLow.vmax_kmh).toBeGreaterThan(mHigh.vmax_kmh + 15);
  });

  it("makes Monaco decisively faster with High-Downforce setup than Low-Drag setup", () => {
    const lowDrag: AeroSetup = { ...BASELINE_SETUP, front_wing_deg: 3.5, rear_wing_deg: 4.0, ride_height_mm: 21.5, rake_deg: 0.6 };
    const highDf: AeroSetup = { ...BASELINE_SETUP, front_wing_deg: 15.5, rear_wing_deg: 21.0, ride_height_mm: 22.0, rake_deg: 1.3 };
    const mcLow = simulateCircuit(lowDrag, "monaco");
    const mcHigh = simulateCircuit(highDf, "monaco");
    expect(mcHigh.predicted_lap_s).toBeLessThan(mcLow.predicted_lap_s - 0.5);
    expect(mcHigh.peak_lateral_g).toBeGreaterThan(mcLow.peak_lateral_g);
  });

  it("makes Silverstone fastest with balanced high-L/D package over extremes", () => {
    const lowDrag: AeroSetup = { ...BASELINE_SETUP, front_wing_deg: 1.5, rear_wing_deg: 1.0, ride_height_mm: 30.0, rake_deg: 0.3 };
    const balanced: AeroSetup = { ...BASELINE_SETUP, front_wing_deg: 9.0, rear_wing_deg: 11.5, ride_height_mm: 20.0, rake_deg: 0.9 };
    const highDrag: AeroSetup = { ...BASELINE_SETUP, front_wing_deg: 17.5, rear_wing_deg: 24.0, ride_height_mm: 26.0, rake_deg: 1.5 };
    const sLow = simulateCircuit(lowDrag, "silverstone");
    const sBal = simulateCircuit(balanced, "silverstone");
    const sHigh = simulateCircuit(highDrag, "silverstone");
    expect(sBal.predicted_lap_s).toBeLessThan(sLow.predicted_lap_s);
    expect(sBal.predicted_lap_s).toBeLessThan(sHigh.predicted_lap_s);
  });

  it("penalizes lap times across all three circuits under porpoising stall (<18mm)", () => {
    const clean = { ...BASELINE_SETUP, ride_height_mm: 20.0 };
    const stalled = { ...BASELINE_SETUP, ride_height_mm: 15.5 };
    for (const cid of ["monza", "monaco", "silverstone"] as const) {
      const cClean = simulateCircuit(clean, cid);
      const cStall = simulateCircuit(stalled, cid);
      expect(cStall.predicted_lap_s).toBeGreaterThan(cClean.predicted_lap_s + 0.8);
      expect(cStall.porpoising_penalty_s).toBeGreaterThan(0.5);
    }
  });

  it("sums sector deltas consistently to total lap delta", () => {
    const sim = runLapSim({ ...BASELINE_SETUP, front_wing_deg: 12.0, rear_wing_deg: 15.0, ride_height_mm: 21.0 }, "monaco");
    for (const c of sim.all_circuits) {
      const secSum = c.sectors.reduce((acc, s) => acc + s.delta_s, 0);
      expect(secSum).toBeCloseTo(c.total_delta_s, 2);
    }
  });

  it("computes positive DRS lap-time gain on all circuits with largest gain at Monza", () => {
    const sim = runLapSim(BASELINE_SETUP, "monza");
    const monza = sim.all_circuits.find((c) => c.circuit_id === "monza")!;
    const monaco = sim.all_circuits.find((c) => c.circuit_id === "monaco")!;
    expect(monza.drs_lap_gain_s).toBeGreaterThan(monaco.drs_lap_gain_s);
    expect(monaco.drs_lap_gain_s).toBeGreaterThan(0);
  });
});

describe("FIA Homologation Export, SHA-256 & Presets", () => {
  it("computes standard NIST SHA-256 test vector accurately", () => {
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("produces PASS overall status for balanced baseline setup", () => {
    const rep = exportFiaSetup(BASELINE_SETUP, "silverstone");
    expect(rep.fia_overall_status).toBe("PASS");
    expect(rep.compliance_checks).toHaveLength(5);
    expect(rep.certificate_id.startsWith("FIA-VTX-SIL-")).toBe(true);
    expect(rep.setup_fingerprint_sha256).toHaveLength(64);
  });

  it("produces FAIL overall status when ride height drops below 18.0 mm", () => {
    const rep = exportFiaSetup({ ...BASELINE_SETUP, ride_height_mm: 16.0 }, "monza");
    expect(rep.fia_overall_status).toBe("FAIL");
    const rhCheck = rep.compliance_checks.find((c) => c.code === "FIA-TD039-RH");
    expect(rhCheck?.status).toBe("FAIL");
  });

  it("produces WARN status when operating in narrow 18.0-20.0 mm margin", () => {
    const rep = exportFiaSetup({ ...BASELINE_SETUP, ride_height_mm: 18.8 }, "silverstone");
    expect(rep.fia_overall_status).toBe("WARN");
  });

  it("produces WARN on high floor rake exceeding 2.0 deg", () => {
    const rep = exportFiaSetup({ ...BASELINE_SETUP, rake_deg: 2.3 }, "monaco");
    const floorCheck = rep.compliance_checks.find((c) => c.code === "FIA-ART3.5-FLOOR");
    expect(floorCheck?.status).toBe("WARN");
  });

  it("produces FAIL on extreme aerodynamic balance shift", () => {
    const rep = exportFiaSetup({ ...BASELINE_SETUP, front_wing_deg: 18.0, rear_wing_deg: 0.0, drs_open: true }, "monza");
    const balCheck = rep.compliance_checks.find((c) => c.code === "FIA-BAL-COP");
    expect(balCheck?.status).toBe("FAIL");
  });

  it("produces deterministic SHA-256 fingerprint and valid CSV telemetry rows", () => {
    const r1 = exportFiaSetup(BASELINE_SETUP, "monaco", "Team A", "Q3", "Fast");
    const r2 = exportFiaSetup(BASELINE_SETUP, "monaco", "Team A", "Q3", "Fast");
    const r3 = exportFiaSetup({ ...BASELINE_SETUP, rear_wing_deg: 15.0 }, "monaco", "Team A", "Q3", "Fast");
    expect(r1.setup_fingerprint_sha256).toBe(r2.setup_fingerprint_sha256);
    expect(r1.setup_fingerprint_sha256).not.toBe(r3.setup_fingerprint_sha256);
    expect(r1.csv_telemetry).toContain("parameter,value,unit");
    expect(r1.csv_telemetry).toContain("dynamic_pressure_q,");
    expect(r1.csv_telemetry).toContain("predicted_lap_time,");
  });

  it("evaluates all four built-in aero presets cleanly with expected stall signature", () => {
    expect(AERO_PRESETS).toHaveLength(4);
    for (const preset of AERO_PRESETS) {
      const res = evaluateAero(preset.setup);
      expect(res.downforce_n).toBeGreaterThan(0);
      expect(res.drag_n).toBeGreaterThan(0);
      if (preset.id === "porpoise_stall") {
        expect(res.porpoising_stall_active).toBe(true);
      } else {
        expect(res.porpoising_stall_active).toBe(false);
      }
    }
  });

  it("matches Python FastAPI baseline aerodynamic evaluation to 4 decimal places", () => {
    const res = evaluateAero(BASELINE_SETUP);
    expect(res.dynamic_pressure_pa).toBeCloseTo(3705.25, 2);
    expect(res.cl_total).toBeCloseTo(3.8746, 4);
    expect(res.cd_total).toBeCloseTo(1.036, 4);
    expect(res.l_over_d).toBeCloseTo(3.7401, 4);
    expect(res.front_balance_pct).toBeCloseTo(45.54, 2);
  });

  it("matches Python FastAPI FIA export SHA-256 fingerprint and certificate ID byte-for-byte", () => {
    const rep = exportFiaSetup(BASELINE_SETUP, "silverstone", "Vortex Works Aero Division", "FP2-AERO-BASELINE", "");
    expect(rep.setup_fingerprint_sha256).toBe("07409ffac5e4870e67ba3c269751e63b1956b03080409ed23f77655c922f92fe");
    expect(rep.certificate_id).toBe("FIA-VTX-SIL-07409FFA");
  });
});
