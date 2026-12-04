import { describe, expect, it } from "vitest";
import goldenRaw from "../../../../tests/golden_vectors.json";
import {
  BASELINE_SETUP,
  compareSetupsAB,
  computeComponentBreakdown,
  computeRakeFromRideHeights,
  computeRearRideHeightMm,
  evaluateAero,
  evaluateTransientFrame,
  exportFiaSetup,
  generateAeroMapCsv,
  generateOpenFoamControlDict,
  generateTechnicalReportMd,
  optimizeAeroSetup,
  samplePitotRake,
  simulateCircuit,
  type AeroSetup,
  type CircuitId,
  type OptimizeObjective,
} from "./aeroPhysics";
import { probeApiMode, shouldEnableLiveApi, solveAeroWithParity } from "./apiClient";

interface GoldenFile {
  version: string;
  evaluate_vectors: Array<{
    id: string;
    circuit_id: CircuitId;
    setup: AeroSetup;
    expected: {
      dynamic_pressure_pa: number;
      cl_total: number;
      cd_total: number;
      l_over_d: number;
      downforce_n: number;
      drag_n: number;
      front_balance_pct: number;
      porpoising_index: number;
      porpoising_stall_active: boolean;
      underfloor_suction_cp_min: number;
      stall_regime: string;
      predicted_lap_s: number;
      vmax_kmh: number;
      certificate_id: string;
      setup_fingerprint_sha256: string;
      fia_overall_status: string;
      component_cl_sum: number;
      component_cd_sum: number;
      venturi_floor_cl: number;
      rear_wing_cd: number;
    };
  }>;
  pitot_vectors: Array<{
    id: string;
    request: AeroSetup & { x_m: number; y_m: number; z_m: number };
    expected: {
      local_velocity_ms: number;
      velocity_ratio: number;
      local_cp: number;
      total_pressure_loss_pa: number;
      turbulence_intensity_pct: number;
      vorticity_s_inv: number;
      wake_zone: string;
    };
  }>;
  optimize_vectors: Array<{
    id: string;
    request: AeroSetup & {
      circuit_id: CircuitId;
      objective: OptimizeObjective;
      balance_min_pct: number;
      balance_max_pct: number;
      min_ride_height_mm: number;
      max_porpoising_index: number;
      min_cl: number;
      max_cd: number;
    };
    expected: {
      feasible_count: number;
      evaluated_count: number;
      optimal_front_wing_deg: number;
      optimal_rear_wing_deg: number;
      optimal_ride_height_mm: number;
      optimal_rake_deg: number;
      optimal_cl: number;
      optimal_cd: number;
      optimal_l_over_d: number;
      optimal_lap_s: number;
      pareto_count: number;
    };
  }>;
}

const GOLDEN = goldenRaw as unknown as GoldenFile;

describe("Cross-Language Golden Vectors Parity (TS Twin == Python FastAPI)", () => {
  for (const vec of GOLDEN.evaluate_vectors) {
    it(`matches Python solver for evaluate/components/lap/FIA vector [${vec.id}]`, () => {
      const ev = evaluateAero(vec.setup);
      const comp = computeComponentBreakdown(vec.setup);
      const sim = simulateCircuit(vec.setup, vec.circuit_id);
      const fia = exportFiaSetup(vec.setup, vec.circuit_id);
      const exp = vec.expected;

      expect(ev.dynamic_pressure_pa).toBeCloseTo(exp.dynamic_pressure_pa, 2);
      expect(ev.cl_total).toBeCloseTo(exp.cl_total, 4);
      expect(ev.cd_total).toBeCloseTo(exp.cd_total, 4);
      expect(ev.l_over_d).toBeCloseTo(exp.l_over_d, 4);
      expect(ev.downforce_n).toBeCloseTo(exp.downforce_n, 1);
      expect(ev.drag_n).toBeCloseTo(exp.drag_n, 1);
      expect(ev.front_balance_pct).toBeCloseTo(exp.front_balance_pct, 2);
      expect(ev.porpoising_index).toBeCloseTo(exp.porpoising_index, 2);
      expect(ev.porpoising_stall_active).toBe(exp.porpoising_stall_active);
      expect(ev.underfloor_suction_cp_min).toBeCloseTo(exp.underfloor_suction_cp_min, 3);
      expect(ev.stall_regime).toBe(exp.stall_regime);
      expect(sim.predicted_lap_s).toBeCloseTo(exp.predicted_lap_s, 3);
      expect(sim.vmax_kmh).toBeCloseTo(exp.vmax_kmh, 1);
      expect(fia.certificate_id).toBe(exp.certificate_id);
      expect(fia.setup_fingerprint_sha256).toBe(exp.setup_fingerprint_sha256);
      expect(fia.fia_overall_status).toBe(exp.fia_overall_status);

      expect(comp.components).toHaveLength(6);
      const clSum = comp.components.reduce((acc, c) => acc + c.cl_contrib, 0);
      const cdSum = comp.components.reduce((acc, c) => acc + c.cd_contrib, 0);
      expect(clSum).toBeCloseTo(exp.component_cl_sum, 3);
      expect(cdSum).toBeCloseTo(exp.component_cd_sum, 3);
      expect(comp.components.find((c) => c.component_id === "venturi_floor")!.cl_contrib).toBeCloseTo(
        exp.venturi_floor_cl,
        4,
      );
      expect(comp.components.find((c) => c.component_id === "rear_wing")!.cd_contrib).toBeCloseTo(exp.rear_wing_cd, 4);
    });
  }

  for (const vec of GOLDEN.pitot_vectors) {
    it(`matches Python Pitot-Rake spatial probe vector [${vec.id}]`, () => {
      const { x_m, y_m, z_m, ...setup } = vec.request;
      const res = samplePitotRake(setup, x_m, y_m, z_m);
      const exp = vec.expected;

      expect(res.local_velocity_ms).toBeCloseTo(exp.local_velocity_ms, 3);
      expect(res.velocity_ratio).toBeCloseTo(exp.velocity_ratio, 4);
      expect(res.local_cp).toBeCloseTo(exp.local_cp, 3);
      expect(res.total_pressure_loss_pa).toBeCloseTo(exp.total_pressure_loss_pa, 1);
      expect(res.turbulence_intensity_pct).toBeCloseTo(exp.turbulence_intensity_pct, 2);
      expect(res.vorticity_s_inv).toBeCloseTo(exp.vorticity_s_inv, 2);
      expect(res.wake_zone).toBe(exp.wake_zone);
    });
  }

  for (const vec of GOLDEN.optimize_vectors) {
    it(`matches Python Constrained Optimizer vector [${vec.id}]`, () => {
      const {
        circuit_id,
        objective,
        balance_min_pct,
        balance_max_pct,
        min_ride_height_mm,
        max_porpoising_index,
        min_cl,
        max_cd,
        ...setup
      } = vec.request;
      const res = optimizeAeroSetup(setup, {
        circuit_id,
        objective,
        balance_min_pct,
        balance_max_pct,
        min_ride_height_mm,
        max_porpoising_index,
        min_cl,
        max_cd,
      });
      const exp = vec.expected;

      expect(res.feasible_count).toBe(exp.feasible_count);
      expect(res.evaluated_count).toBe(exp.evaluated_count);
      expect(res.optimal_setup.front_wing_deg).toBe(exp.optimal_front_wing_deg);
      expect(res.optimal_setup.rear_wing_deg).toBe(exp.optimal_rear_wing_deg);
      expect(res.optimal_setup.ride_height_mm).toBe(exp.optimal_ride_height_mm);
      expect(res.optimal_setup.rake_deg).toBe(exp.optimal_rake_deg);
      expect(res.optimal_aero.cl_total).toBeCloseTo(exp.optimal_cl, 4);
      expect(res.optimal_aero.cd_total).toBeCloseTo(exp.optimal_cd, 4);
      expect(res.optimal_aero.l_over_d).toBeCloseTo(exp.optimal_l_over_d, 4);
      expect(res.optimal_lap_s).toBeCloseTo(exp.optimal_lap_s, 3);
      expect(res.pareto_frontier).toHaveLength(exp.pareto_count);
    });
  }
});

describe("Wave 11 Deep Workbench Engines: A/B Diff, Transient Scrubber, Standards Export & Zero-Error API Client", () => {
  it("computes exact A/B diff between baseline and Monza Low-Drag candidate", () => {
    const monza: AeroSetup = {
      ...BASELINE_SETUP,
      front_wing_deg: 3.5,
      rear_wing_deg: 4.0,
      ride_height_mm: 21.5,
      drs_open: true,
    };
    const diff = compareSetupsAB(BASELINE_SETUP, monza, "monza");
    expect(diff.delta_cd).toBeLessThan(0);
    expect(diff.delta_lap_s).toBeLessThan(-0.5);
    expect(diff.delta_vmax_kmh).toBeGreaterThan(15);
  });

  it("evaluates 0..12s transient cornering/compression/DRS timeline with yaw up to 11+ deg and speed up to 340 km/h", () => {
    const frames = [0, 1.2, 4.0, 7.8, 11.8].map((t) => evaluateTransientFrame(t, BASELINE_SETUP));
    const apex = frames[2];
    const straight = frames[4];
    expect(apex.setup.yaw_deg).toBeGreaterThan(9.5);
    expect(apex.setup.yaw_deg).toBeLessThanOrEqual(12.0);
    expect(straight.setup.speed_kmh).toBeGreaterThan(335);
    expect(straight.setup.drs_open).toBe(true);
    expect(straight.rear_ride_height_mm).toBeGreaterThan(straight.setup.ride_height_mm);
  });

  it("converts front/rear ride height and chassis rake consistently", () => {
    const rear = computeRearRideHeightMm(22.0, 1.0);
    expect(rear).toBeGreaterThan(80.0);
    const recoveredRake = computeRakeFromRideHeights(22.0, rear);
    expect(recoveredRake).toBeCloseTo(1.0, 1);
  });

  it("exports valid OpenFOAM controlDict, 2D Aero Map CSV, and Branded Technical Report MD", () => {
    const foam = generateOpenFoamControlDict(BASELINE_SETUP, "silverstone");
    expect(foam).toContain("FoamFile");
    expect(foam).toContain("forceCoeffs1");
    expect(foam).toContain("magUInf");
    expect(foam).toContain("Aref            1.480;");

    const mapCsv = generateAeroMapCsv(BASELINE_SETUP);
    const lines = mapCsv.trim().split("\n");
    expect(lines).toHaveLength(25);
    expect(lines[0]).toContain("ride_height_mm,speed_kmh");

    const md = generateTechnicalReportMd(BASELINE_SETUP, "silverstone", "Vortex Works", "Q3", "Baseline");
    expect(md).toContain("TECHNICAL HOMOLOGATION");
    expect(md).toContain("6-Assembly Component Aero Breakdown");
    expect(md).toContain("FIA-VTX-SIL-");
  });

  it("never enables blind localhost Live API calls on static hosts unless ?api=live is set", async () => {
    expect(shouldEnableLiveApi({ hostname: "tvt987.github.io", search: "" })).toBe(false);
    expect(shouldEnableLiveApi({ hostname: "127.0.0.1", search: "" })).toBe(false);
    expect(shouldEnableLiveApi({ hostname: "localhost", search: "?api=live" })).toBe(true);
    expect(await probeApiMode()).toBe("deterministic-twin");
    const snap = await solveAeroWithParity(BASELINE_SETUP, "silverstone");
    expect(snap.mode).toBe("deterministic-twin");
    expect(snap.components.components).toHaveLength(6);
  });
});
