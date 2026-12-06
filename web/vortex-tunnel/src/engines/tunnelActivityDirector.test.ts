import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { DisposableRegistry, createBrushedMetalPbr, createForgedCarbonPbr } from "../graphics";
import { buildLivingTunnelActors } from "../graphics/livingTunnelActors";
import {
  TUNNEL_ACTIVITY_PHASES,
  advanceTunnelDirector,
  createInitialTunnelDirectorState,
  evaluateTunnelChoreography,
  getNextPhase,
  getPhaseDescriptor,
  selectTunnelPhase,
  stepTunnelPhase,
  toggleTunnelAutoCycle,
} from "./tunnelActivityDirector";

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

describe("Wave 18 Wind Tunnel Activity Director", () => {
  it("defines 4 distinct bilingual phases with zero emojis", () => {
    expect(TUNNEL_ACTIVITY_PHASES).toHaveLength(4);
    const ids = TUNNEL_ACTIVITY_PHASES.map((p) => p.id);
    expect(ids).toEqual([
      "laminar_smoke",
      "high_aoa_sweep",
      "piv_laser_scan",
      "mach_validation",
    ]);

    for (const p of TUNNEL_ACTIVITY_PHASES) {
      expect(p.labelEn.trim().length).toBeGreaterThan(0);
      expect(p.labelVi.trim().length).toBeGreaterThan(0);
      expect(p.captionEn.trim().length).toBeGreaterThan(0);
      expect(p.captionVi.trim().length).toBeGreaterThan(0);
      expect(EMOJI_RE.test(p.labelEn)).toBe(false);
      expect(EMOJI_RE.test(p.labelVi)).toBe(false);
      expect(EMOJI_RE.test(p.captionEn)).toBe(false);
      expect(EMOJI_RE.test(p.captionVi)).toBe(false);
    }
  });

  it("handles manual phase selection, auto-cycle toggle, and circular stepping", () => {
    let st = createInitialTunnelDirectorState("laminar_smoke", true);
    expect(st.phase).toBe("laminar_smoke");
    expect(st.autoCycle).toBe(true);

    st = selectTunnelPhase(st, "high_aoa_sweep");
    expect(st.phase).toBe("high_aoa_sweep");
    expect(st.previousPhase).toBe("laminar_smoke");
    expect(st.autoCycle).toBe(false);
    expect(st.transitionBlend).toBe(0);

    st = toggleTunnelAutoCycle(st);
    expect(st.autoCycle).toBe(true);

    st = stepTunnelPhase(st, 1, false);
    expect(st.phase).toBe("piv_laser_scan");
    expect(st.autoCycle).toBe(true);

    expect(getNextPhase("mach_validation", 1)).toBe("laminar_smoke");
    expect(getNextPhase("laminar_smoke", -1)).toBe("mach_validation");
  });

  it("clamps large dt spikes and auto-cycles smoothly across all 4 phases", () => {
    let st = createInitialTunnelDirectorState("laminar_smoke", true);

    // Passing huge dt (e.g. tab switch 10s) must be clamped to <= 0.05s per tick
    st = advanceTunnelDirector(st, 10.0);
    expect(st.phaseElapsedSec).toBeCloseTo(0.05, 5);
    expect(st.totalElapsedSec).toBeCloseTo(0.05, 5);
    expect(st.phase).toBe("laminar_smoke");

    // Step smoothly through Phase 1 duration (7.5s) -> transitions to Phase 2
    const dur1 = getPhaseDescriptor("laminar_smoke").durationSec;
    const steps = Math.ceil((dur1 + 0.1) / 0.05);
    for (let i = 0; i < steps; i++) {
      st = advanceTunnelDirector(st, 0.05);
    }
    expect(st.phase).toBe("high_aoa_sweep");
    expect(st.previousPhase).toBe("laminar_smoke");
  });

  it("evaluates physically coherent choreography kinematics for every phase", () => {
    // Phase 1: Laminar Smoke -> neutral sting, high laminar smoke, zero PIV laser
    const f1 = evaluateTunnelChoreography(createInitialTunnelDirectorState("laminar_smoke", false));
    expect(f1.smokeIntensity).toBeGreaterThanOrEqual(0.9);
    expect(f1.stingPitchRad).toBeCloseTo(0, 4);
    expect(f1.pivLaserIntensity).toBe(0);

    // Phase 2: High-AoA Sweep -> hydraulic sting lifts & pitches nose-up, vortex rings at peak
    let st2 = selectTunnelPhase(createInitialTunnelDirectorState("laminar_smoke", false), "high_aoa_sweep");
    for (let i = 0; i < 30; i++) st2 = advanceTunnelDirector(st2, 0.05);
    const f2 = evaluateTunnelChoreography(st2);
    expect(f2.stingPitchRad).toBeGreaterThan(0.08);
    expect(f2.stingLiftM).toBeGreaterThan(0.18);
    expect(f2.stingExtendRatio).toBeGreaterThan(0.95);
    expect(f2.vortexRingIntensity).toBeGreaterThan(0.9);

    // Phase 3: PIV Laser Scan -> emerald laser sheet active and sweeping across wake
    let st3 = selectTunnelPhase(st2, "piv_laser_scan");
    for (let i = 0; i < 30; i++) st3 = advanceTunnelDirector(st3, 0.05);
    const f3 = evaluateTunnelChoreography(st3);
    expect(f3.pivLaserIntensity).toBeGreaterThan(0.95);
    expect(f3.pivGridIntensity).toBeGreaterThan(0.95);
    expect(f3.pivLaserX).toBeGreaterThanOrEqual(-2.8);
    expect(f3.pivLaserX).toBeLessThanOrEqual(2.1);

    // Phase 4: Mach Validation -> Mach shock cone & emerald sign-off halo active
    let st4 = selectTunnelPhase(st3, "mach_validation");
    for (let i = 0; i < 30; i++) st4 = advanceTunnelDirector(st4, 0.05);
    const f4 = evaluateTunnelChoreography(st4);
    expect(f4.machConeIntensity).toBeGreaterThan(0.95);
    expect(f4.validationHaloIntensity).toBeGreaterThan(0.95);
    expect(f4.galleryBezelHex).toBe("#34d399");
  });

  it("constructs Living Tunnel 3D actors with ZERO PointLights and clean DisposableRegistry cleanup", () => {
    const reg = new DisposableRegistry();
    const brushedTitanium = createBrushedMetalPbr({ size: 128, preset: "brushed-titanium", registry: reg });
    const forgedCarbon = createForgedCarbonPbr({ size: 128, pattern: "forged", registry: reg });
    const actors = buildLivingTunnelActors({ brushedTitanium, forgedCarbon }, reg);

    let pointLightCount = 0;
    let meshCount = 0;
    actors.root.traverse((obj) => {
      if (obj instanceof THREE.PointLight) pointLightCount += 1;
      if (obj instanceof THREE.Mesh) meshCount += 1;
    });

    expect(pointLightCount).toBe(0);
    expect(meshCount).toBeGreaterThan(25);

    // Exercise update across all 4 phases
    let st = createInitialTunnelDirectorState("laminar_smoke", false);
    for (const desc of TUNNEL_ACTIVITY_PHASES) {
      st = selectTunnelPhase(st, desc.id);
      for (let i = 0; i < 20; i++) st = advanceTunnelDirector(st, 0.05);
      const frame = evaluateTunnelChoreography(st);
      actors.update(frame, 0.016, st.totalElapsedSec, 1.0, false);
    }

    expect(actors.validationHaloGroup.visible).toBe(true);
    expect(reg.count).toBeGreaterThan(30);
    reg.disposeAll();
    expect(reg.count).toBe(0);
  });
});
