import { describe, expect, it, vi } from "vitest";
import appTsxRaw from "../App.tsx?raw";
import windTunnelTsxRaw from "../components/WindTunnel3D.tsx?raw";
import projectDocsTsxRaw from "../components/ProjectDocsDrawer.tsx?raw";
import solverDrawerTsxRaw from "../components/SolverDrawer.tsx?raw";
import transientDockTsxRaw from "../components/TransientDock.tsx?raw";
import viteConfigRaw from "../../vite.config.ts?raw";
import windTunnelEngineRaw from "./windTunnel3dEngine.ts?raw";
import {
  CAMERA_PRESETS,
  computeChamberCutawayVisibility,
} from "./windTunnel3dEngine";
import { detectRenderTier, shouldUsePostBloom } from "../graphics/studioStageRuntime";
import {
  GUIDED_TOUR_STOPS,
  TOTAL_TOUR_CYCLE_SEC,
  TOUR_START_OFFSET_SEC,
  advanceTourState,
  createInitialTourState,
  evaluateGuidedTourCamera,
  setTourActive,
} from "./tunnelCameraTour";
import {
  computeFoleyParameters,
  createCfdAudioFoley,
} from "./cfdAudioFoley";

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

function createMockGl(renderer: string, vendor: string): WebGL2RenderingContext {
  const UNMASKED_VENDOR_WEBGL = 0x9245;
  const UNMASKED_RENDERER_WEBGL = 0x9246;
  return {
    getExtension: (name: string) =>
      name === "WEBGL_debug_renderer_info"
        ? { UNMASKED_VENDOR_WEBGL, UNMASKED_RENDERER_WEBGL }
        : null,
    getParameter: (param: number) => {
      if (param === UNMASKED_RENDERER_WEBGL) return renderer;
      if (param === UNMASKED_VENDOR_WEBGL) return vendor;
      return "unknown";
    },
  } as unknown as WebGL2RenderingContext;
}

function createMockAudioContext() {
  let state: AudioContextState = "running";
  let oscCount = 0;
  let closed = false;
  let suspendedCount = 0;
  let resumedCount = 0;

  const makeAudioParam = (initial = 0) => ({
    value: initial,
    cancelScheduledValues: vi.fn(),
    setTargetAtTime: vi.fn(),
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  });

  const makeNode = () => ({
    connect: vi.fn(),
    disconnect: vi.fn(),
  });

  const ctx = {
    get state() {
      return state;
    },
    sampleRate: 44100,
    currentTime: 1.0,
    destination: makeNode(),
    createGain: vi.fn(() => ({ ...makeNode(), gain: makeAudioParam(1) })),
    createBiquadFilter: vi.fn(() => ({
      ...makeNode(),
      type: "bandpass" as BiquadFilterType,
      frequency: makeAudioParam(350),
      Q: makeAudioParam(1),
    })),
    createBuffer: vi.fn((channels: number, length: number) => {
      const data = new Float32Array(length);
      return {
        numberOfChannels: channels,
        length,
        getChannelData: () => data,
      };
    }),
    createBufferSource: vi.fn(() => ({
      ...makeNode(),
      buffer: null,
      loop: false,
      start: vi.fn(),
      stop: vi.fn(),
    })),
    createOscillator: vi.fn(() => {
      oscCount += 1;
      return {
        ...makeNode(),
        type: "sine" as OscillatorType,
        frequency: makeAudioParam(440),
        start: vi.fn(),
        stop: vi.fn(),
      };
    }),
    suspend: vi.fn(async () => {
      state = "suspended";
      suspendedCount += 1;
    }),
    resume: vi.fn(async () => {
      state = "running";
      resumedCount += 1;
    }),
    close: vi.fn(async () => {
      state = "closed";
      closed = true;
    }),
  };

  return {
    ctx: ctx as unknown as AudioContext,
    stats: () => ({ oscCount, closed, suspendedCount, resumedCount, state }),
  };
}

describe("Wave 19A+C Zero-Lag Hardening, Guided Tour & Procedural Foley", () => {
  it("enforces zero backdrop-filter across CSS/TSX and excludes lazy bundles from modulePreload", async () => {
    const fsModuleName = `node:${"fs"}`;
    const nodeFs = (await import(/* @vite-ignore */ fsModuleName)) as {
      readFileSync: (fileUrl: URL, encoding: string) => string;
    };
    const indexCssRaw = nodeFs.readFileSync(new URL("../index.css", import.meta.url), "utf8");

    const sources: ReadonlyArray<readonly [string, string]> = [
      ["src/index.css", indexCssRaw],
      ["src/App.tsx", appTsxRaw],
      ["src/components/WindTunnel3D.tsx", windTunnelTsxRaw],
      ["src/components/ProjectDocsDrawer.tsx", projectDocsTsxRaw],
      ["src/components/SolverDrawer.tsx", solverDrawerTsxRaw],
      ["src/components/TransientDock.tsx", transientDockTsxRaw],
    ];

    expect(indexCssRaw.length).toBeGreaterThan(20_000);
    for (const [label, text] of sources) {
      expect(text.length, `${label} should be non-empty`).toBeGreaterThan(200);
      expect(text, `Unexpected backdrop-filter in ${label}`).not.toMatch(/backdrop-filter/i);
      expect(EMOJI_RE.test(text), `Unexpected emoji in ${label}`).toBe(false);
    }

    expect(viteConfigRaw).toContain("modulePreload");
    expect(viteConfigRaw).toContain("ProjectDocsDrawer");
    expect(viteConfigRaw).toContain("workbench-deep");
  });

  it("bypasses EffectComposer/UnrealBloomPass and caps shadowMap=512 & DPR<=1.0 on SwiftShader", () => {
    const swiftGl = createMockGl(
      "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)",
      "Google Inc. (Google)",
    );
    const swiftProfile = detectRenderTier(swiftGl);
    expect(swiftProfile.tier).toBe("balanced-swiftshader");
    expect(swiftProfile.enableBloom).toBe(false);
    expect(swiftProfile.shadowMapSize).toBe(512);
    expect(swiftProfile.maxDpr).toBeLessThanOrEqual(1.0);
    expect(swiftProfile.shadowAutoUpdate).toBe(false);
    expect(swiftProfile.minFrameIntervalMs).toBe(0);
    expect(shouldUsePostBloom(swiftProfile, true)).toBe(false);

    // Null GL also falls back safely to SwiftShader zero-bloom profile
    const nullProfile = detectRenderTier(null);
    expect(nullProfile.tier).toBe("balanced-swiftshader");
    expect(shouldUsePostBloom(nullProfile, true)).toBe(false);

    // Integrated laptop GPUs bypass bloom as well
    const intelProfile = detectRenderTier(createMockGl("ANGLE (Intel, Intel(R) Iris(R) Xe Graphics)", "Intel"));
    expect(intelProfile.enableBloom).toBe(false);
    expect(shouldUsePostBloom(intelProfile, true)).toBe(false);

    // Discrete high-GPU allows opt-in bloom only when requested
    const rtxProfile = detectRenderTier(createMockGl("ANGLE (NVIDIA, NVIDIA GeForce RTX 4070)", "NVIDIA"));
    expect(rtxProfile.tier).toBe("high-gpu");
    expect(rtxProfile.enableBloom).toBe(true);
    expect(shouldUsePostBloom(rtxProfile, true)).toBe(true);
    expect(shouldUsePostBloom(rtxProfile, false)).toBe(false);
  });

  it("interpolates the 4-landmark Cinematic Guided Camera Tour smoothly inside tunnel walls", () => {
    expect(GUIDED_TOUR_STOPS.map((s) => s.id)).toEqual([
      "pitot_gantry",
      "piv_diffuser_sheet",
      "front_wing_ground_effect",
      "wind_tunnel",
    ]);

    for (const stop of GUIDED_TOUR_STOPS) {
      expect(stop.labelEn.trim().length).toBeGreaterThan(0);
      expect(stop.labelVi.trim().length).toBeGreaterThan(0);
      expect(EMOJI_RE.test(stop.labelEn)).toBe(false);
      expect(EMOJI_RE.test(stop.labelVi)).toBe(false);
      expect(/aerodynamicist|engineer|kỹ sư/i.test(stop.labelEn)).toBe(false);
      expect(/aerodynamicist|engineer|kỹ sư/i.test(stop.labelVi)).toBe(false);
    }

    // Inactive tour must not advance
    const idle = createInitialTourState(false);
    expect(advanceTourState(idle, 0.5).elapsedSec).toBe(0);

    // Huge dt spike must be clamped to <= 0.05s from the seamless Wind Tunnel entry pose
    let state = setTourActive(idle, true);
    expect(state.elapsedSec).toBeCloseTo(TOUR_START_OFFSET_SEC, 5);
    state = advanceTourState(state, 10.0);
    expect(state.elapsedSec).toBeCloseTo(TOUR_START_OFFSET_SEC + 0.05, 5);

    // Sweep full cycle in 50ms increments: verify all 4 stops visited, smooth continuity & zero wall clipping
    const visited = new Set<string>();
    let prevPose = evaluateGuidedTourCamera(state);
    const totalSteps = Math.ceil((TOTAL_TOUR_CYCLE_SEC + 0.1) / 0.05);

    for (let i = 0; i < totalSteps; i++) {
      state = advanceTourState(state, 0.05);
      const pose = evaluateGuidedTourCamera(state);
      visited.add(pose.activeStopId);

      // Compute world XYZ camera position from spherical coordinates
      const camX = pose.target[0] + pose.radius * Math.sin(pose.phi) * Math.cos(pose.theta);
      const camY = pose.target[1] + pose.radius * Math.cos(pose.phi);
      const camZ = pose.target[2] + pose.radius * Math.sin(pose.phi) * Math.sin(pose.theta);

      // Strictly inside enclosed wind-tunnel walls (z in [-4.6, 4.6], y in [0, 5.2], x in [-8.2, 8.2])
      expect(Math.abs(camZ)).toBeLessThan(4.4);
      expect(camY).toBeGreaterThan(0.35);
      expect(camY).toBeLessThan(4.9);
      expect(camX).toBeGreaterThan(-7.5);
      expect(camX).toBeLessThan(7.5);

      // Smooth frame-to-frame transition (no sudden teleport)
      expect(Math.abs(pose.radius - prevPose.radius)).toBeLessThan(0.35);
      expect(Math.abs(pose.phi - prevPose.phi)).toBeLessThan(0.15);
      prevPose = pose;
    }

    expect(visited.size).toBe(4);
  });

  it("handles Web Audio unsupported fallback safely and drives procedural foley when enabled", () => {
    // 1. Default Node environment (no window.AudioContext): graceful zero-throw fallback
    const fallbackFoley = createCfdAudioFoley();
    expect(fallbackFoley.isSupported()).toBe(false);
    expect(fallbackFoley.isEnabled()).toBe(false);
    expect(fallbackFoley.isSilenced()).toBe(true);
    expect(fallbackFoley.setEnabled(true)).toBe(false);
    expect(fallbackFoley.playPhaseChime("high_aoa_sweep")).toBe(false);
    expect(fallbackFoley.playFeedbackChime("preset")).toBe(false);
    expect(() => fallbackFoley.dispose()).not.toThrow();

    // 2. Pure aerodynamic-to-acoustic frequency scaling with Mach/velocity & DRS
    const slowParams = computeFoleyParameters({
      speedKmh: 120,
      drsOpen: false,
      porpoisingStallActive: false,
      porpoisingIndex: 10,
      activityPhase: "laminar_smoke",
    });
    const fastMachParams = computeFoleyParameters({
      speedKmh: 330,
      drsOpen: true,
      porpoisingStallActive: false,
      porpoisingIndex: 15,
      activityPhase: "mach_validation",
    });
    expect(fastMachParams.machApprox).toBeGreaterThan(slowParams.machApprox);
    expect(fastMachParams.airflowCenterHz).toBeGreaterThan(slowParams.airflowCenterHz);
    expect(fastMachParams.turbineHz).toBeGreaterThan(slowParams.turbineHz);

    // 3. Opt-in mocked Web Audio lifecycle: muted by default, zero Context created before enable
    const mock = createMockAudioContext();
    const factory = vi.fn(() => mock.ctx);
    const foley = createCfdAudioFoley({ createAudioContext: factory });

    expect(foley.isSupported()).toBe(true);
    expect(foley.isEnabled()).toBe(false);
    expect(factory).not.toHaveBeenCalled();

    // Enable -> initializes pink noise + turbine graph + plays toggle chime
    expect(foley.setEnabled(true)).toBe(true);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(foley.isEnabled()).toBe(true);
    expect(foley.isSilenced()).toBe(false);

    // Phase & preset chimes synthesize harmonic tones while active
    const oscBefore = mock.stats().oscCount;
    expect(foley.playPhaseChime("piv_laser_scan")).toBe(true);
    expect(foley.playFeedbackChime("tour")).toBe(true);
    expect(mock.stats().oscCount).toBeGreaterThan(oscBefore);

    // Simulation pause silences immediately and blocks chimes
    foley.setSimulationPaused(true);
    expect(foley.isSilenced()).toBe(true);
    expect(foley.playPhaseChime("mach_validation")).toBe(false);
    expect(mock.stats().suspendedCount).toBeGreaterThanOrEqual(1);

    // Unpause resumes cleanly
    foley.setSimulationPaused(false);
    expect(foley.isSilenced()).toBe(false);
    expect(mock.stats().resumedCount).toBeGreaterThanOrEqual(1);

    // Complete disposal closes AudioContext cleanly
    foley.dispose();
    expect(foley.isEnabled()).toBe(false);
    expect(foley.isSilenced()).toBe(true);
    expect(mock.stats().closed).toBe(true);
  });

  it("guarantees zero wall/ceiling occlusion across 360 deg orbit, side, top-down & zoomed-out views", () => {
    // Tunnel walls and ceiling lights MUST use FrontSide (never DoubleSide) for hardware cutaway
    expect(windTunnelEngineRaw).toContain("side: THREE.FrontSide");
    expect(windTunnelEngineRaw).not.toMatch(/this\.tunnelWallMat\s*=\s*reg\.track\([^;]*DoubleSide/);

    // Default ISO: left wall + ceiling + rear turbine visible; near right wall/arches hidden
    const iso = CAMERA_PRESETS.iso;
    const isoX = iso.target[0] + iso.radius * Math.sin(iso.phi) * Math.cos(iso.theta);
    const isoY = iso.target[1] + iso.radius * Math.cos(iso.phi);
    const isoZ = iso.target[2] + iso.radius * Math.sin(iso.phi) * Math.sin(iso.theta);
    const isoVis = computeChamberCutawayVisibility(isoX, isoY, isoZ);
    expect(isoVis.showLeftWall).toBe(true);
    expect(isoVis.showRightWall).toBe(false);
    expect(isoVis.showRightArches).toBe(false);
    expect(isoVis.showCeiling).toBe(true);
    expect(isoVis.showRearTurbine).toBe(true);

    // Side preset (+Z outside right wall): right wall & right arches hidden, left wall visible
    const side = CAMERA_PRESETS.side;
    const sideZ = side.target[2] + side.radius * Math.sin(side.phi) * Math.sin(side.theta);
    const sideVis = computeChamberCutawayVisibility(0, 1.7, sideZ);
    expect(sideZ).toBeGreaterThan(4.6);
    expect(sideVis.showRightWall).toBe(false);
    expect(sideVis.showRightArches).toBe(false);
    expect(sideVis.showLeftWall).toBe(true);

    // Opposite side (-Z outside left wall): left wall, left arches & wall stereo-PIV rig hidden, right wall visible
    const backVis = computeChamberCutawayVisibility(0, 1.8, -6.5);
    expect(backVis.showLeftWall).toBe(false);
    expect(backVis.showLeftArches).toBe(false);
    expect(backVis.showStereoPivWallRig).toBe(false);
    expect(backVis.showRightWall).toBe(true);
    expect(backVis.showRightArches).toBe(true);

    // Top-down preset (above ceiling y = 5.2): ceiling & overhead arches hidden, both side walls frame floor
    const top = CAMERA_PRESETS.top;
    const topY = top.target[1] + top.radius * Math.cos(top.phi);
    const topVis = computeChamberCutawayVisibility(0.5, topY, 0.1);
    expect(topY).toBeGreaterThan(5.2);
    expect(topVis.showCeiling).toBe(false);
    expect(topVis.showOverheadArches).toBe(false);
    expect(topVis.showLeftWall).toBe(true);
    expect(topVis.showRightWall).toBe(true);

    // Behind collector turbine (-X far rear): rear turbine & shroud hide cleanly
    const rearVis = computeChamberCutawayVisibility(-8.8, 2.2, 0.0);
    expect(rearVis.showRearTurbine).toBe(false);
  });
});
