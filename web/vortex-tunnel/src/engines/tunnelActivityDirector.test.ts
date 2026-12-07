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
const FORBIDDEN_HUMAN_RE = /engineer|aerodynamicist|human|person|gallery|kỹ sư|ky su/i;

describe("Wave 21A Context-Authentic F1 Wind-Tunnel Activity Director & Robotics", () => {
  it("defines 4 distinct bilingual phases with zero emojis and zero human-actor references", () => {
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
      expect(FORBIDDEN_HUMAN_RE.test(p.labelEn)).toBe(false);
      expect(FORBIDDEN_HUMAN_RE.test(p.labelVi)).toBe(false);
      expect(FORBIDDEN_HUMAN_RE.test(p.captionEn)).toBe(false);
      expect(FORBIDDEN_HUMAN_RE.test(p.captionVi)).toBe(false);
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

  it("evaluates physically coherent robotic gantry & Laser-PIV kinematics with strict car-clearance safety", () => {
    // Phase 1: Front-Wing Ground-Effect -> neutral sting, Pitot gantry behind front wing strictly outboard
    const f1 = evaluateTunnelChoreography(createInitialTunnelDirectorState("laminar_smoke", false));
    expect(f1.smokeIntensity).toBeGreaterThanOrEqual(1.0);
    expect(f1.stingPitchRad).toBeCloseTo(0, 4);
    expect(f1.pitotGantryX).toBeGreaterThan(0.3);
    expect(f1.pitotGantryHeadZ).toBeLessThanOrEqual(-1.2);
    expect(f1.pivLaserIntensity).toBeGreaterThan(0.2);

    // Phase 2: Pitot-Rake Traverse -> gantry sweeps behind rear wing, hydraulic sting lifts & pitches nose-up
    let st2 = selectTunnelPhase(createInitialTunnelDirectorState("laminar_smoke", false), "high_aoa_sweep");
    for (let i = 0; i < 30; i++) {
      st2 = advanceTunnelDirector(st2, 0.05);
      const midFrame = evaluateTunnelChoreography(st2);
      // Invariant: whenever Pitot gantry X is alongside car body (x > -2.28), head Z MUST stay strictly outboard!
      if (midFrame.pitotGantryX > -2.28) {
        expect(midFrame.pitotGantryHeadZ).toBeLessThanOrEqual(-1.18);
      }
    }
    const f2 = evaluateTunnelChoreography(st2);
    expect(f2.pitotGantryX).toBeLessThan(-2.35);
    expect(f2.pitotTipGoldMix).toBeGreaterThan(0.95);
    expect(f2.stingPitchRad).toBeGreaterThan(0.08);
    expect(f2.stingLiftM).toBeGreaterThan(0.18);
    expect(f2.stingExtendRatio).toBeGreaterThan(0.95);
    expect(f2.vortexRingIntensity).toBeGreaterThan(0.9);

    // Phase 3: Laser-PIV Diffuser -> emerald 532nm laser sheet at peak scanning rear diffuser vortex
    let st3 = selectTunnelPhase(st2, "piv_laser_scan");
    for (let i = 0; i < 30; i++) st3 = advanceTunnelDirector(st3, 0.05);
    const f3 = evaluateTunnelChoreography(st3);
    expect(f3.pivLaserIntensity).toBeGreaterThan(0.95);
    expect(f3.pivGridIntensity).toBeGreaterThan(0.95);
    expect(f3.pivLaserX).toBeGreaterThanOrEqual(-2.9);
    expect(f3.pivLaserX).toBeLessThanOrEqual(-0.6);

    // Phase 4: Full Wind Tunnel -> Mach pressure contour & emerald validation halo active
    let st4 = selectTunnelPhase(st3, "mach_validation");
    for (let i = 0; i < 30; i++) st4 = advanceTunnelDirector(st4, 0.05);
    const f4 = evaluateTunnelChoreography(st4);
    expect(f4.machConeIntensity).toBeGreaterThan(0.95);
    expect(f4.validationHaloIntensity).toBeGreaterThan(0.95);
    expect(f4.rigAccentHex).toBe("#34d399");
  });

  it("constructs non-human F1 robotic instrumentation with ZERO human nodes, ZERO PointLights & clean disposal", () => {
    const reg = new DisposableRegistry();
    const brushedTitanium = createBrushedMetalPbr({ size: 128, preset: "brushed-titanium", registry: reg });
    const forgedCarbon = createForgedCarbonPbr({ size: 128, pattern: "forged", registry: reg });
    const actors = buildLivingTunnelActors({ brushedTitanium, forgedCarbon }, reg);

    let pointLightCount = 0;
    let meshCount = 0;
    const nodeNames: string[] = [];
    actors.root.traverse((obj) => {
      if (obj.name) nodeNames.push(obj.name);
      if (obj instanceof THREE.PointLight) pointLightCount += 1;
      if (obj instanceof THREE.Mesh) meshCount += 1;
    });

    expect(pointLightCount).toBe(0);
    expect(meshCount).toBeGreaterThan(25);

    // Assert zero cartoon human figures or observation booth nodes exist
    for (const name of nodeNames) {
      expect(FORBIDDEN_HUMAN_RE.test(name), `Forbidden human/gallery node found: ${name}`).toBe(false);
    }

    // Assert domain-authentic non-human robotic instrumentation actors exist
    expect(actors.pitotGantryGroup.name).toBe("overhead-pitot-rake-robotic-gantry");
    expect(actors.pivLaserGroup.name).toBe("automated-laser-piv-emitter");
    expect(actors.stereoPivWallRig.name).toBe("stereo-piv-wall-camera-rig");
    expect(actors.smokeRakeGroup.name).toBe("motorized-smoke-streamline-rake");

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
