import * as THREE from "three";
import type { AeroComponentId, AeroEvaluateResult, AeroSetup } from "../physics/aeroPhysics";
import {
  AtelierSoftboxPMREM,
  ObsidianLabPMREM,
  StudioStageRuntime,
  HoverCalloutManager,
  createBrushedMetalPbr,
  createForgedCarbonPbr,
  createOpticalBreadboardPbr,
  createVolumetricFieldMaterial,
  dampValue,
  type ProjectedCalloutPin,
  type TvtStageMetrics,
} from "../graphics";
import {
  createAeroSectionSliceMaterial,
  createCfdStreamlineRibbonMaterial,
  createSurfaceCpHeatmapMaterial,
  createWindTunnelFloorFieldMaterial,
  createWindTunnelPbrBundle,
} from "../graphics/vortexCfdShaders";
import {
  buildSculptedFormulaCar,
  mergeGeometriesSimple,
  type FormulaCarAssembly,
} from "./formulaCarBuilder";
import {
  buildLivingTunnelActors,
  type LivingTunnelActorsHandle,
} from "../graphics/livingTunnelActors";
import {
  advanceTunnelDirector,
  createInitialTunnelDirectorState,
  evaluateTunnelChoreography,
  selectTunnelPhase,
  type TunnelActivityPhaseId,
  type TunnelDirectorState,
} from "./tunnelActivityDirector";
import {
  advanceTourState,
  createInitialTourState,
  evaluateGuidedTourCamera,
  setTourActive,
  type GuidedTourState,
  type GuidedTourStopId,
} from "./tunnelCameraTour";

export type CameraMode = "iso" | "diffuser" | "side" | "top" | "vortex";
export type TunnelLightingMode = "studio" | "schlieren";
export type SectionSliceMode = "off" | "longitudinal" | "lateral";

export interface WindTunnelSceneState {
  setup: AeroSetup;
  aero: AeroEvaluateResult;
  cameraMode: CameraMode;
  lightingMode: TunnelLightingMode;
  showStreamlines: boolean;
  showCpHeatmap: boolean;
  sectionMode: SectionSliceMode;
  sectionPos: number; // -0.9..+0.9 for longitudinal Z, -2.2..+2.2 for lateral X
  pitotActive: boolean;
  pitotPos: readonly [number, number, number];
  selectedComponent: AeroComponentId | null;
  hoveredComponent: AeroComponentId | null;
  paused: boolean;
  abGhostDrsDelta: number; // -1..+1 visual A/B diff indicator
  activityPhase: TunnelActivityPhaseId;
  activityAutoCycle: boolean;
  tourActive: boolean;
}

export interface CameraPreset {
  theta: number;
  phi: number;
  radius: number;
  target: [number, number, number];
}

export const CAMERA_PRESETS: Record<CameraMode, CameraPreset> = {
  iso: { theta: 0.74, phi: 1.21, radius: 7.20, target: [-0.24, 0.74, -0.22] },
  diffuser: { theta: 2.54, phi: 1.34, radius: 4.90, target: [-1.15, 0.48, 0.0] },
  side: { theta: Math.PI / 2, phi: 1.40, radius: 6.40, target: [-0.10, 0.62, 0.0] },
  top: { theta: Math.PI / 2, phi: 0.14, radius: 7.90, target: [-0.20, 0.36, -0.10] },
  vortex: { theta: 2.86, phi: 1.22, radius: 5.35, target: [-1.75, 0.66, 0.0] },
};

export interface ChamberCutawayVisibility {
  readonly showLeftWall: boolean;
  readonly showRightWall: boolean;
  readonly showCeiling: boolean;
  readonly showLeftArches: boolean;
  readonly showRightArches: boolean;
  readonly showOverheadArches: boolean;
  readonly showStereoPivWallRig: boolean;
  readonly showRearTurbine: boolean;
}

/**
 * Computes architectural one-way cutaway visibility for the enclosed rolling-road
 * wind-tunnel chamber so dragging 360° around or orbiting above the F1 car NEVER
 * lets a near wall, arch column, ceiling plenum, wall-mounted camera rig, or rear
 * collector shroud obstruct the camera's sightline while keeping far walls solid.
 */
export function computeChamberCutawayVisibility(
  camX: number,
  camY: number,
  camZ: number,
): ChamberCutawayVisibility {
  return {
    showRightWall: camZ < 3.4,
    showLeftWall: camZ > -3.4,
    showCeiling: camY < 4.05,
    showRightArches: camZ < 3.1,
    showLeftArches: camZ > -3.1,
    showOverheadArches: camY < 3.95,
    showStereoPivWallRig: camZ > -2.9,
    showRearTurbine: camX > -6.1,
  };
}

interface RibbonPathSpec {
  points: THREE.Vector3[];
  cpStart: number;
  cpMid: number;
  cpEnd: number;
  width: number;
  phase: number;
  zone: number; // 0=upper, 1=underfloor, 2=drs, 3=vortex, 4=outwash
}

/**
 * Merges 44 curved 3D volumetric CFD streamline ribbons & counter-rotating wingtip
 * vortex helices into ONE draw call with per-vertex aCp, aPhase, and aZone attributes.
 */
export function buildMergedCfdStreamlineRibbons(): {
  geometry: THREE.BufferGeometry;
  ribbonCount: number;
} {
  const specs: RibbonPathSpec[] = [];

  // 1. Upper Canopy & Sidepod Undercut Ribbons (12 lanes across Z)
  const upperLanes: Array<{ z: number; crestY: number; cpMid: number }> = [
    { z: -0.78, crestY: 0.62, cpMid: -0.65 },
    { z: -0.58, crestY: 0.68, cpMid: -0.92 },
    { z: -0.42, crestY: 0.72, cpMid: -1.15 },
    { z: -0.26, crestY: 0.88, cpMid: -0.82 },
    { z: -0.14, crestY: 1.04, cpMid: -0.55 },
    { z: -0.05, crestY: 1.12, cpMid: -0.35 },
    { z: 0.05, crestY: 1.12, cpMid: -0.35 },
    { z: 0.14, crestY: 1.04, cpMid: -0.55 },
    { z: 0.26, crestY: 0.88, cpMid: -0.82 },
    { z: 0.42, crestY: 0.72, cpMid: -1.15 },
    { z: 0.58, crestY: 0.68, cpMid: -0.92 },
    { z: 0.78, crestY: 0.62, cpMid: -0.65 },
  ];
  upperLanes.forEach((lane, i) => {
    const isPod = Math.abs(lane.z) > 0.3 && Math.abs(lane.z) < 0.7;
    specs.push({
      points: [
        new THREE.Vector3(3.9, 0.38 + (isPod ? 0.06 : 0.0), lane.z),
        new THREE.Vector3(2.35, 0.34, lane.z * 1.02),
        new THREE.Vector3(1.15, lane.crestY - 0.16, lane.z * (isPod ? 1.08 : 0.94)),
        new THREE.Vector3(0.05, lane.crestY, lane.z * (isPod ? 1.10 : 0.90)),
        new THREE.Vector3(-0.95, isPod ? 0.56 : lane.crestY - 0.08, lane.z * (isPod ? 0.78 : 0.84)),
        new THREE.Vector3(-2.10, isPod ? 0.68 : 1.05, lane.z * 0.76),
        new THREE.Vector3(-4.15, isPod ? 0.92 : 1.24, lane.z * 0.80),
      ],
      cpStart: 0.55,
      cpMid: lane.cpMid,
      cpEnd: -0.42,
      width: 0.022,
      phase: (i * 0.13) % 1,
      zone: 0,
    });
  });

  // 2. Underfloor Venturi Ground-Effect Suction Ribbons (10 dense lanes diving under floor & up diffuser)
  const floorZs = [-0.62, -0.48, -0.36, -0.22, -0.09, 0.09, 0.22, 0.36, 0.48, 0.62];
  floorZs.forEach((z, i) => {
    specs.push({
      points: [
        new THREE.Vector3(3.9, 0.15, z),
        new THREE.Vector3(2.2, 0.10, z * 0.98),
        new THREE.Vector3(0.95, 0.065, z * 0.92),
        new THREE.Vector3(-0.15, 0.055, z * 0.88),
        new THREE.Vector3(-1.25, 0.085, z * 0.94),
        new THREE.Vector3(-2.08, 0.35, z * 1.02),
        new THREE.Vector3(-3.15, 0.54, z * 1.12),
        new THREE.Vector3(-4.25, 0.68, z * 1.18),
      ],
      cpStart: 0.35,
      cpMid: -2.55,
      cpEnd: -0.95,
      width: 0.025,
      phase: (i * 0.17 + 0.07) % 1,
      zone: 1,
    });
  });

  // 3. Front-Wing Outwash Vortex Ribbons curling around front tires (8 lanes)
  for (const side of [-1, 1] as const) {
    for (let k = 0; k < 4; k++) {
      const yBase = 0.16 + k * 0.075;
      const zBase = side * (0.72 + k * 0.07);
      specs.push({
        points: [
          new THREE.Vector3(3.75, yBase + 0.04, zBase * 0.94),
          new THREE.Vector3(2.15, yBase, zBase),
          new THREE.Vector3(1.38, yBase + 0.08, zBase + side * 0.28),
          new THREE.Vector3(0.20, yBase + 0.05, zBase + side * 0.36),
          new THREE.Vector3(-1.35, yBase + 0.12, zBase + side * 0.32),
          new THREE.Vector3(-3.65, yBase + 0.24, zBase + side * 0.44),
        ],
        cpStart: 0.68,
        cpMid: -1.35,
        cpEnd: -0.35,
        width: 0.020,
        phase: (k * 0.24 + (side > 0 ? 0.1 : 0.55)) % 1,
        zone: 4,
      });
    }
  }

  // 4. Rear-Wing Mainplane & Active DRS Slot Jet Ribbons (6 lanes)
  const drsZs = [-0.42, -0.25, -0.08, 0.08, 0.25, 0.42];
  drsZs.forEach((z, i) => {
    specs.push({
      points: [
        new THREE.Vector3(3.6, 0.72, z),
        new THREE.Vector3(1.5, 0.80, z),
        new THREE.Vector3(-0.35, 1.06, z),
        new THREE.Vector3(-1.55, 0.94, z),
        new THREE.Vector3(-2.12, 0.95, z),
        new THREE.Vector3(-3.15, 1.18, z),
        new THREE.Vector3(-4.35, 1.38, z),
      ],
      cpStart: 0.2,
      cpMid: -1.45,
      cpEnd: -0.75,
      width: 0.022,
      phase: (i * 0.19 + 0.22) % 1,
      zone: 2,
    });
  });

  // 5. Counter-Rotating Rear-Wingtip & Floor-Edge Helical Vortex Ribbons (8 interlocking helices!)
  for (const side of [-1, 1] as const) {
    for (let strand = 0; strand < 4; strand++) {
      const isUpperTip = strand < 2;
      const strandAngleOffset = (strand % 2) * Math.PI;
      const pts: THREE.Vector3[] = [];
      const steps = 24;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const x = isUpperTip ? -1.96 - u * 2.55 : -1.05 - u * 3.15;
        const rad = (isUpperTip ? 0.045 : 0.035) + u * (isUpperTip ? 0.17 : 0.12);
        const theta = u * Math.PI * 5.2 * side + strandAngleOffset;
        const y0 = isUpperTip ? 0.94 + u * 0.20 : 0.20 + u * 0.24;
        const z0 = side * (isUpperTip ? 0.56 : 0.78);
        pts.push(new THREE.Vector3(x, y0 + Math.sin(theta) * rad, z0 + Math.cos(theta) * rad));
      }
      specs.push({
        points: pts,
        cpStart: -1.1,
        cpMid: -2.15,
        cpEnd: -0.85,
        width: isUpperTip ? 0.022 : 0.018,
        phase: (strand * 0.26 + (side > 0 ? 0.0 : 0.45)) % 1,
        zone: 3,
      });
    }
  }

  // Extrude each CatmullRom path into a sleek crossed-pair ribbon (two orthogonal quads per segment
  // so ribbons maintain full volumetric thickness from BOTH side and top camera angles!)
  const positions: number[] = [];
  const uvs: number[] = [];
  const aCp: number[] = [];
  const aPhase: number[] = [];
  const aZone: number[] = [];
  const indices: number[] = [];

  const segs = 38;
  const upRef = new THREE.Vector3(0, 1, 0);
  const altRef = new THREE.Vector3(0, 0, 1);
  const tangent = new THREE.Vector3();
  const sideVec = new THREE.Vector3();
  const binorm = new THREE.Vector3();
  const p = new THREE.Vector3();

  let vertCursor = 0;

  for (const sp of specs) {
    const curve = new THREE.CatmullRomCurve3(sp.points);
    const halfW = sp.width * 0.5;

    // Build 2 crossed ribbon sheets (horizontal + vertical) for full 3D visibility from any angle
    for (let sheet = 0; sheet < 2; sheet++) {
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        curve.getPoint(u, p);
        curve.getTangent(u, tangent).normalize();

        const ref = Math.abs(tangent.y) > 0.9 ? altRef : upRef;
        sideVec.crossVectors(tangent, ref).normalize();
        binorm.crossVectors(sideVec, tangent).normalize();

        const offsetDir = sheet === 0 ? sideVec : binorm;
        // Smooth longitudinal Cp interpolation
        const cp =
          u < 0.5
            ? sp.cpStart + (sp.cpMid - sp.cpStart) * (u * 2.0)
            : sp.cpMid + (sp.cpEnd - sp.cpMid) * ((u - 0.5) * 2.0);

        // Left & right ribbon edge vertices
        positions.push(
          p.x - offsetDir.x * halfW,
          p.y - offsetDir.y * halfW,
          p.z - offsetDir.z * halfW,
          p.x + offsetDir.x * halfW,
          p.y + offsetDir.y * halfW,
          p.z + offsetDir.z * halfW,
        );
        uvs.push(u, 0, u, 1);
        aCp.push(cp, cp);
        aPhase.push(sp.phase, sp.phase);
        aZone.push(sp.zone, sp.zone);
      }

      for (let i = 0; i < segs; i++) {
        const a = vertCursor + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
      vertCursor += (segs + 1) * 2;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("aCp", new THREE.Float32BufferAttribute(aCp, 1));
  geometry.setAttribute("aPhase", new THREE.Float32BufferAttribute(aPhase, 1));
  geometry.setAttribute("aZone", new THREE.Float32BufferAttribute(aZone, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return { geometry, ribbonCount: specs.length };
}

export interface WindTunnelEngineCallbacks {
  onSelectComponent: (cid: AeroComponentId | null) => void;
  onHoverComponent: (cid: AeroComponentId | null) => void;
  onMovePitot: (pos: readonly [number, number, number]) => void;
  onCalloutsUpdate?: (pins: ProjectedCalloutPin[]) => void;
  onMetricsUpdate?: (metrics: TvtStageMetrics) => void;
  onActivityPhaseChange?: (phase: TunnelActivityPhaseId) => void;
  onTourStopChange?: (stop: GuidedTourStopId) => void;
  onTourCancel?: () => void;
}

export class WindTunnel3DEngine {
  public readonly runtime: StudioStageRuntime;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly car: FormulaCarAssembly;
  public readonly livingActors: LivingTunnelActorsHandle;
  public readonly ribbonCount: number;

  private readonly obsidianPmrem: ObsidianLabPMREM;
  private readonly atelierPmrem: AtelierSoftboxPMREM;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly tunnelWallMat: THREE.MeshStandardMaterial;
  private readonly tunnelArchMat: THREE.MeshStandardMaterial;
  private readonly tunnelFloorMat: THREE.MeshStandardMaterial;
  private readonly rollingBeltMat: THREE.MeshStandardMaterial;
  private readonly ceilingLightMat: THREE.MeshBasicMaterial;
  private readonly leftWallMesh: THREE.Mesh;
  private readonly rightWallMesh: THREE.Mesh;
  private readonly ceilingMesh: THREE.Mesh;
  private readonly leftArchesMesh: THREE.Mesh;
  private readonly rightArchesMesh: THREE.Mesh;
  private readonly overheadArchesMesh: THREE.Mesh;
  private readonly ceilingLightsMesh: THREE.Mesh;
  private readonly collectorShroudMesh: THREE.Mesh;
  private readonly collectorRingMesh: THREE.Mesh;
  private readonly turbineFanGroup: THREE.Group;
  private readonly streamlineMesh: THREE.Mesh;
  private readonly streamlineMat: THREE.ShaderMaterial;
  private readonly surfaceCpMat: THREE.ShaderMaterial;
  private readonly sectionSliceMesh: THREE.Mesh;
  private readonly sectionSliceMat: THREE.ShaderMaterial;
  private readonly floorFieldMat: THREE.ShaderMaterial;
  private readonly collectorFieldMat: THREE.ShaderMaterial;
  private readonly pitotRakeGroup: THREE.Group;
  private readonly pitotHitPlane: THREE.Mesh;
  private readonly calloutManager = new HoverCalloutManager();
  private readonly callbacks: WindTunnelEngineCallbacks;

  private state: WindTunnelSceneState;
  private directorState: TunnelDirectorState;
  private tourState: GuidedTourState;
  private lastTourStopId: GuidedTourStopId | null = null;
  private orbitTarget: CameraPreset = { ...CAMERA_PRESETS.iso, target: [...CAMERA_PRESETS.iso.target] };
  private orbitCurrent: CameraPreset = { ...CAMERA_PRESETS.iso, target: [...CAMERA_PRESETS.iso.target] };
  private drsAngleCur = 0;
  private fwAngleCur = 0;
  private beltScrollOffset = 0;
  private isDragging = false;
  private isPanning = false;
  private dragMovedPx = 0;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private readonly activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist = 0;
  private lastAppliedLighting: TunnelLightingMode | null = null;
  private lastHoveredId: AeroComponentId | null = null;
  private lastCalloutSig = "";
  private lastRaycastMs = 0;
  private cachedRect: DOMRect | null = null;
  private cachedRectMs = 0;
  private shadowDebounceId: number | null = null;
  private frameCounter = 0;
  private disposed = false;

  public constructor(
    container: HTMLElement,
    initialState: WindTunnelSceneState,
    callbacks: WindTunnelEngineCallbacks,
  ) {
    this.state = initialState;
    this.callbacks = callbacks;
    this.directorState = createInitialTunnelDirectorState(
      initialState.activityPhase,
      initialState.activityAutoCycle,
    );
    this.tourState = createInitialTourState(initialState.tourActive);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#090e18");
    this.scene.fog = new THREE.Fog("#090e18", 14.5, 32.0);

    const w = Math.max(container.clientWidth, 640);
    const h = Math.max(container.clientHeight, 480);
    this.camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 48);

    this.runtime = new StudioStageRuntime({
      container,
      scene: this.scene,
      camera: this.camera,
      hasRaycast: true,
      enablePostBloomOnHighGpu: true,
      bloomOptions: { strength: 0.24, radius: 0.42, threshold: 1.08, resolutionScale: 0.5 },
    });

    const reg = this.runtime.registry;

    // Pre-bake primary PMREM IBL rig ONCE; reuse across lighting modes with dynamic exposure/tint (0ms switch!)
    this.obsidianPmrem = new ObsidianLabPMREM(this.runtime.renderer);
    this.atelierPmrem = this.obsidianPmrem as unknown as AtelierSoftboxPMREM;
    reg.track(this.obsidianPmrem);

    // Procedural PBR Foundry Stacks (256x256 tileable maps -> 4x faster T=0 boot!)
    const twillCarbon = createForgedCarbonPbr({ size: 256, pattern: "twill", repeatX: 4, repeatY: 4, registry: reg });
    const forgedCarbon = createForgedCarbonPbr({ size: 256, pattern: "forged", repeatX: 3, repeatY: 3, registry: reg });
    const brushedTitanium = createBrushedMetalPbr({
      size: 256,
      preset: "brushed-titanium",
      flutedRibs: 0,
      repeatX: 2,
      repeatY: 2,
      registry: reg,
    });
    const acousticWalls = createOpticalBreadboardPbr({
      size: 256,
      holesPerTile: 12,
      repeatX: 6,
      repeatY: 3,
      registry: reg,
    });
    const tunnelPbr = createWindTunnelPbrBundle(reg);

    // Custom GLSL Shaders (5 distinct custom shaders registered!)
    this.streamlineMat = reg.track(createCfdStreamlineRibbonMaterial());
    this.surfaceCpMat = reg.track(createSurfaceCpHeatmapMaterial());
    this.sectionSliceMat = reg.track(createAeroSectionSliceMaterial());
    this.floorFieldMat = reg.track(createWindTunnelFloorFieldMaterial());
    this.collectorFieldMat = reg.track(
      createVolumetricFieldMaterial({
        mode: "fresnel-barrier",
        primaryColorHex: "#06b6d4",
        accentColorHex: "#38bdf8",
        opacity: 0.34,
        additive: true,
      }),
    );

    // Photometric Studio Wind-Tunnel Lighting Rig
    this.hemiLight = new THREE.HemisphereLight("#c8e2ff", "#1a2333", 0.95);
    this.scene.add(this.hemiLight);

    const shadowRes = this.runtime.tierProfile.shadowMapSize;
    this.keyLight = new THREE.DirectionalLight("#f5f9ff", 2.45);
    this.keyLight.position.set(4.8, 7.6, 4.4);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.keyLight.shadow.camera.near = 1.0;
    this.keyLight.shadow.camera.far = 22.0;
    this.keyLight.shadow.camera.left = -4.2;
    this.keyLight.shadow.camera.right = 4.2;
    this.keyLight.shadow.camera.top = 3.2;
    this.keyLight.shadow.camera.bottom = -3.2;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight("#93c5fd", 0.95);
    this.fillLight.position.set(-5.5, 4.2, 5.2);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight("#38bdf8", 1.35);
    this.rimLight.position.set(-6.2, 3.8, -4.8);
    this.scene.add(this.rimLight);

    // ========================================================================
    // ENCLOSED ROLLING-ROAD WIND TUNNEL CHAMBER (ZERO VOID!)
    // ========================================================================
    this.tunnelFloorMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: "#1b2434",
        map: brushedTitanium.map,
        normalMap: brushedTitanium.normalMap,
        roughnessMap: brushedTitanium.roughnessMap,
        metalness: 0.72,
        roughness: 0.38,
      }),
    );
    const outerFloorGeo = reg.track(new THREE.PlaneGeometry(24, 14));
    const outerFloor = new THREE.Mesh(outerFloorGeo, this.tunnelFloorMat);
    outerFloor.rotation.x = -Math.PI / 2;
    outerFloor.receiveShadow = true;
    this.scene.add(outerFloor);

    // Calibrated Rolling-Road Stainless-Steel Conveyor Belt
    this.rollingBeltMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: "#8fa0b5",
        map: tunnelPbr.rollingRoad.map,
        normalMap: tunnelPbr.rollingRoad.normalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
        roughnessMap: tunnelPbr.rollingRoad.roughnessMap,
        metalnessMap: tunnelPbr.rollingRoad.metalnessMap,
        metalness: 0.56,
        roughness: 0.56,
      }),
    );
    const beltGeo = reg.track(new THREE.PlaneGeometry(11.6, 3.1));
    const beltMesh = new THREE.Mesh(beltGeo, this.rollingBeltMat);
    beltMesh.rotation.x = -Math.PI / 2;
    beltMesh.position.y = 0.003;
    beltMesh.receiveShadow = true;
    this.scene.add(beltMesh);

    // Boundary-layer floor suction slot grate ahead of front wing (x = +3.1)
    const blSlotGeo = reg.track(new THREE.PlaneGeometry(0.42, 3.04));
    const blSlotMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: "#0b111d",
        map: acousticWalls.map,
        normalMap: acousticWalls.normalMap,
        roughness: 0.6,
        metalness: 0.8,
      }),
    );
    const blSlot = new THREE.Mesh(blSlotGeo, blSlotMat);
    blSlot.rotation.x = -Math.PI / 2;
    blSlot.position.set(3.15, 0.005, 0);
    this.scene.add(blSlot);

    // Custom GLSL Rolling-Road Venturi Suction & PIV Optical Laser Grid Field
    const floorFieldGeo = reg.track(new THREE.PlaneGeometry(11.2, 3.4));
    const floorFieldMesh = new THREE.Mesh(floorFieldGeo, this.floorFieldMat);
    floorFieldMesh.rotation.x = -Math.PI / 2;
    floorFieldMesh.position.y = 0.008;
    floorFieldMesh.renderOrder = 1;
    this.scene.add(floorFieldMesh);

    // Enclosed Perforated Acoustic Tunnel Side Walls & Ceiling Plenum
    // Architectural ONE-WAY FrontSide culling + dynamic camera-side cutaway so orbiting 360° or
    // overhead NEVER puts an opaque wall, arch pillar, or ceiling slab in front of the camera!
    this.tunnelWallMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: "#334155",
        map: acousticWalls.map,
        normalMap: acousticWalls.normalMap,
        roughnessMap: acousticWalls.roughnessMap,
        metalnessMap: acousticWalls.metalnessMap,
        metalness: 0.68,
        roughness: 0.44,
        side: THREE.FrontSide,
      }),
    );
    const wallSideGeo = reg.track(new THREE.PlaneGeometry(20, 5.2));
    this.leftWallMesh = new THREE.Mesh(wallSideGeo, this.tunnelWallMat);
    this.leftWallMesh.position.set(0, 2.6, -4.6);
    this.leftWallMesh.receiveShadow = true;
    this.scene.add(this.leftWallMesh);

    this.rightWallMesh = new THREE.Mesh(wallSideGeo, this.tunnelWallMat);
    this.rightWallMesh.position.set(0, 2.6, 4.6);
    this.rightWallMesh.rotation.y = Math.PI;
    this.rightWallMesh.receiveShadow = true;
    this.scene.add(this.rightWallMesh);

    this.ceilingMesh = new THREE.Mesh(reg.track(new THREE.PlaneGeometry(20, 9.4)), this.tunnelWallMat);
    this.ceilingMesh.rotation.x = Math.PI / 2;
    this.ceilingMesh.position.set(0, 5.2, 0);
    this.scene.add(this.ceilingMesh);

    // Sculpted Curved Chamfered Structural Wind-Tunnel Portal Arches
    // Split into left columns, right columns, and overhead spans for seamless zero-obstruction cutaway!
    this.tunnelArchMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: "#64748b",
        map: brushedTitanium.map,
        normalMap: brushedTitanium.normalMap,
        roughnessMap: brushedTitanium.roughnessMap,
        metalness: 0.84,
        roughness: 0.30,
      }),
    );
    this.ceilingLightMat = reg.track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#e8f7ff").multiplyScalar(1.55),
        side: THREE.FrontSide,
        toneMapped: false,
      }),
    );

    const leftArchGeos: THREE.BufferGeometry[] = [];
    const rightArchGeos: THREE.BufferGeometry[] = [];
    const overheadArchGeos: THREE.BufferGeometry[] = [];
    const lightBarGeos: THREE.BufferGeometry[] = [];
    for (let x = -7.2; x <= 7.2; x += 2.4) {
      const leftLegCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, 0.0, -4.52),
        new THREE.Vector3(x, 1.9, -4.50),
        new THREE.Vector3(x, 3.65, -4.44),
      ]);
      leftArchGeos.push(new THREE.TubeGeometry(leftLegCurve, 10, 0.095, 8, false));

      const rightLegCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, 0.0, 4.52),
        new THREE.Vector3(x, 1.9, 4.50),
        new THREE.Vector3(x, 3.65, 4.44),
      ]);
      rightArchGeos.push(new THREE.TubeGeometry(rightLegCurve, 10, 0.095, 8, false));

      const roofSpanCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, 3.60, -4.45),
        new THREE.Vector3(x, 5.05, -3.2),
        new THREE.Vector3(x, 5.12, 0.0),
        new THREE.Vector3(x, 5.05, 3.2),
        new THREE.Vector3(x, 3.60, 4.45),
      ]);
      overheadArchGeos.push(new THREE.TubeGeometry(roofSpanCurve, 18, 0.095, 8, false));

      // Overhead longitudinal softbox LED diffuser bars
      if (x < 6.0) {
        for (const zStrip of [-1.45, 0.0, 1.45]) {
          const stripGeo = new THREE.PlaneGeometry(2.05, 0.24);
          stripGeo.rotateX(Math.PI / 2);
          stripGeo.translate(x + 1.2, 4.96, zStrip);
          lightBarGeos.push(stripGeo);
        }
      }
    }
    this.leftArchesMesh = new THREE.Mesh(reg.track(mergeGeometriesSimple(leftArchGeos)), this.tunnelArchMat);
    this.scene.add(this.leftArchesMesh);
    this.rightArchesMesh = new THREE.Mesh(reg.track(mergeGeometriesSimple(rightArchGeos)), this.tunnelArchMat);
    this.scene.add(this.rightArchesMesh);
    this.overheadArchesMesh = new THREE.Mesh(reg.track(mergeGeometriesSimple(overheadArchGeos)), this.tunnelArchMat);
    this.scene.add(this.overheadArchesMesh);
    this.ceilingLightsMesh = new THREE.Mesh(reg.track(mergeGeometriesSimple(lightBarGeos)), this.ceilingLightMat);
    this.scene.add(this.ceilingLightsMesh);

    // Downstream Collector Nozzle Shroud + Colossal 12-Blade Wind-Tunnel Turbine Fan (x = -8.4)
    const shroudGeo = reg.track(new THREE.TorusGeometry(3.45, 0.34, 14, 48));
    shroudGeo.rotateY(Math.PI / 2);
    this.collectorShroudMesh = new THREE.Mesh(shroudGeo, this.tunnelArchMat);
    this.collectorShroudMesh.position.set(-8.2, 2.45, 0);
    this.scene.add(this.collectorShroudMesh);

    // Optical PIV Collector Velocity Field Ring (VolumetricFieldGLSL active custom shader!)
    const collectorRingGeo = reg.track(new THREE.CylinderGeometry(3.15, 3.15, 0.48, 40, 1, true));
    collectorRingGeo.rotateZ(Math.PI / 2);
    this.collectorRingMesh = new THREE.Mesh(collectorRingGeo, this.collectorFieldMat);
    this.collectorRingMesh.position.set(-8.05, 2.45, 0);
    this.scene.add(this.collectorRingMesh);

    this.turbineFanGroup = new THREE.Group();
    this.turbineFanGroup.position.set(-8.55, 2.45, 0);
    const hubGeo = reg.track(new THREE.CylinderGeometry(0.65, 0.82, 0.65, 24));
    hubGeo.rotateZ(Math.PI / 2);
    this.turbineFanGroup.add(new THREE.Mesh(hubGeo, this.tunnelArchMat));

    // Merge all 12 twisted turbine blades into 1 draw call
    const bladeGeos: THREE.BufferGeometry[] = [];
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0.62, -0.22);
    bladeShape.quadraticCurveTo(1.85, -0.28, 3.18, -0.14);
    bladeShape.lineTo(3.22, 0.14);
    bladeShape.quadraticCurveTo(1.85, 0.24, 0.62, 0.16);
    bladeShape.closePath();
    for (let b = 0; b < 12; b++) {
      const bg = new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.055,
        bevelEnabled: true,
        bevelSize: 0.012,
        bevelThickness: 0.012,
        bevelSegments: 1,
      });
      bg.rotateY(Math.PI / 2);
      bg.rotateX(0.32); // Aerodynamic blade pitch
      bg.rotateX((b / 12) * Math.PI * 2);
      bladeGeos.push(bg);
    }
    const fanBladesMesh = new THREE.Mesh(reg.track(mergeGeometriesSimple(bladeGeos)), this.tunnelArchMat);
    this.turbineFanGroup.add(fanBladesMesh);
    this.scene.add(this.turbineFanGroup);

    // ========================================================================
    // SCULPTED 2026 GROUND-EFFECT FORMULA AERO CAR
    // ========================================================================
    this.car = buildSculptedFormulaCar(
      {
        twillCarbon,
        forgedCarbon,
        satinLivery: tunnelPbr.satinLivery,
        brushedTitanium,
        slickTire: tunnelPbr.slickTire,
        surfaceCpMat: this.surfaceCpMat,
      },
      reg,
    );
    this.scene.add(this.car.carRoot);

    // ========================================================================
    // WAVE 21A CONTEXT-AUTHENTIC F1 WIND-TUNNEL ROBOTIC INSTRUMENTATION
    // (OVERHEAD 5-HOLE PITOT-RAKE GANTRY, 532nm LASER-PIV SHEET + STEREO RIG,
    // MOTORIZED 9-NOZZLE SMOKE-STREAMLINE RAKE & HYDRAULIC AoA STING)
    // ========================================================================
    this.livingActors = buildLivingTunnelActors(
      {
        brushedTitanium,
        forgedCarbon,
      },
      reg,
    );
    this.scene.add(this.livingActors.root);

    // ========================================================================
    // 44 VOLUMETRIC 3D CFD STREAMLINE RIBBONS & WINGTIP VORTEX HELICES
    // ========================================================================
    const ribbons = buildMergedCfdStreamlineRibbons();
    this.ribbonCount = ribbons.ribbonCount;
    reg.track(ribbons.geometry);
    this.streamlineMesh = new THREE.Mesh(ribbons.geometry, this.streamlineMat);
    this.streamlineMesh.renderOrder = 4;
    this.streamlineMesh.frustumCulled = false;
    this.scene.add(this.streamlineMesh);

    // ========================================================================
    // INTERACTIVE 3D LONGITUDINAL / LATERAL AERO SECTION-PLANE SLICE
    // ========================================================================
    const sliceGeo = reg.track(new THREE.PlaneGeometry(5.8, 1.85));
    this.sectionSliceMesh = new THREE.Mesh(sliceGeo, this.sectionSliceMat);
    this.sectionSliceMesh.position.set(-0.15, 0.94, 0.0);
    this.sectionSliceMesh.visible = initialState.sectionMode !== "off";
    this.sectionSliceMesh.renderOrder = 5;
    this.scene.add(this.sectionSliceMesh);

    // ========================================================================
    // INTERACTIVE 3D TITANIUM KIEL-PROBE PITOT AERO RAKE
    // ========================================================================
    this.pitotRakeGroup = new THREE.Group();
    const rakeGeos: THREE.BufferGeometry[] = [];
    const mastGeo = new THREE.CylinderGeometry(0.014, 0.018, 1.35, 10);
    mastGeo.translate(0, 0.675, 0);
    rakeGeos.push(mastGeo);
    for (const hSensor of [0.12, 0.34, 0.56, 0.80, 1.05]) {
      const needle = new THREE.CylinderGeometry(0.005, 0.008, 0.24, 8);
      needle.rotateZ(Math.PI / 2);
      needle.translate(0.11, hSensor, 0);
      rakeGeos.push(needle);
    }
    const rakeMesh = new THREE.Mesh(reg.track(mergeGeometriesSimple(rakeGeos)), this.tunnelArchMat);
    this.pitotRakeGroup.add(rakeMesh);

    const probeTipMat = reg.track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#22d3ee").multiplyScalar(1.8),
        toneMapped: false,
      }),
    );
    const probeTip = new THREE.Mesh(reg.track(new THREE.SphereGeometry(0.042, 14, 14)), probeTipMat);
    probeTip.name = "pitot-active-tip";
    this.pitotRakeGroup.add(probeTip);

    const probeRing = new THREE.Mesh(reg.track(new THREE.TorusGeometry(0.095, 0.010, 8, 24)), probeTipMat);
    probeRing.rotation.y = Math.PI / 2;
    probeRing.name = "pitot-active-ring";
    this.pitotRakeGroup.add(probeRing);

    this.pitotRakeGroup.visible = initialState.pitotActive;
    this.scene.add(this.pitotRakeGroup);

    // Invisible Pitot raycast plane for 3D click placement inside the tunnel wake
    this.pitotHitPlane = new THREE.Mesh(
      reg.track(new THREE.PlaneGeometry(7.2, 2.2)),
      reg.track(new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })),
    );
    this.pitotHitPlane.position.set(-0.5, 0.9, 0);
    this.scene.add(this.pitotHitPlane);

    // Apply initial lighting & camera immediately
    this.applyLightingMode(initialState.lightingMode);
    this.applyStateVisuals(0.016, 0);
    this.attachPointerControls();

    // Precompile shaders once & start StudioStageRuntime loop
    this.runtime.precompileShaders();
    this.runtime.renderSingleFrame(0.016);
    this.runtime.start((dt, elapsedSec) => {
      this.onFrame(dt, elapsedSec);
    });
  }

  private scheduleShadowInvalidation(): void {
    if (this.disposed || typeof window === "undefined") return;
    if (this.shadowDebounceId !== null) {
      window.clearTimeout(this.shadowDebounceId);
    }
    this.shadowDebounceId = window.setTimeout(() => {
      this.shadowDebounceId = null;
      if (!this.disposed) {
        this.runtime.invalidateShadows();
        this.runtime.requestImmediateFrame();
      }
    }, 180);
  }

  public setState(next: WindTunnelSceneState): void {
    const camChanged = next.cameraMode !== this.state.cameraMode;
    const lightingChanged = next.lightingMode !== this.state.lightingMode;
    const phaseChanged = next.activityPhase !== this.directorState.phase;
    const autoChanged = next.activityAutoCycle !== this.directorState.autoCycle;
    const tourChanged = next.tourActive !== this.tourState.active;
    const geometryMutated =
      next.setup.drs_open !== this.state.setup.drs_open ||
      next.setup.ride_height_mm !== this.state.setup.ride_height_mm ||
      next.setup.yaw_deg !== this.state.setup.yaw_deg ||
      next.sectionMode !== this.state.sectionMode ||
      next.showCpHeatmap !== this.state.showCpHeatmap ||
      phaseChanged;

    this.state = next;

    if (tourChanged) {
      this.tourState = setTourActive(this.tourState, next.tourActive);
      if (next.tourActive) {
        const pose = evaluateGuidedTourCamera(this.tourState);
        this.lastTourStopId = pose.activeStopId;
        this.callbacks.onTourStopChange?.(pose.activeStopId);
      } else {
        this.lastTourStopId = null;
      }
    }

    if (phaseChanged) {
      this.directorState = selectTunnelPhase(
        this.directorState,
        next.activityPhase,
        !next.activityAutoCycle,
      );
    } else if (autoChanged) {
      this.directorState = {
        ...this.directorState,
        autoCycle: next.activityAutoCycle,
      };
    }

    if (camChanged && !next.tourActive) {
      this.jumpCameraPreset(next.cameraMode);
    }
    if (lightingChanged) {
      this.applyLightingMode(next.lightingMode);
    }
    if (geometryMutated) {
      this.scheduleShadowInvalidation();
    }

    this.car.updateHighlight(next.selectedComponent, next.hoveredComponent);
    this.runtime.requestImmediateFrame();
  }

  public jumpCameraPreset(mode: CameraMode): void {
    const p = CAMERA_PRESETS[mode];
    this.orbitTarget = {
      theta: p.theta,
      phi: p.phi,
      radius: p.radius,
      target: [...p.target] as [number, number, number],
    };
    this.runtime.requestImmediateFrame();
  }

  public zoomBy(deltaRadius: number): void {
    if (this.tourState.active) {
      this.tourState = setTourActive(this.tourState, false);
      this.callbacks.onTourCancel?.();
    }
    this.orbitTarget.radius = Math.max(2.6, Math.min(10.5, this.orbitTarget.radius + deltaRadius));
    this.runtime.requestImmediateFrame();
  }

  private applyLightingMode(mode: TunnelLightingMode): void {
    if (this.lastAppliedLighting === mode) return;
    this.lastAppliedLighting = mode;

    if (mode === "studio") {
      this.obsidianPmrem.applyToScene(this.scene, 1.18);
      (this.scene.background as THREE.Color).set("#090e18");
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.set("#090e18");
      }
      this.runtime.renderer.toneMappingExposure = 1.12;
      this.hemiLight.color.set("#c8e2ff");
      this.hemiLight.groundColor.set("#1a2333");
      this.hemiLight.intensity = 1.05;
      this.keyLight.color.set("#f5f9ff");
      this.keyLight.intensity = 2.55;
      this.keyLight.position.set(4.8, 7.6, 4.4);
      this.rimLight.color.set("#38bdf8");
      this.rimLight.intensity = 1.45;
      this.tunnelWallMat.color.set("#334155");
      this.tunnelArchMat.color.set("#64748b");
      this.tunnelFloorMat.color.set("#1c2638");
      this.rollingBeltMat.color.set("#8fa0b5");
      this.streamlineMat.blending = THREE.NormalBlending;
      this.streamlineMat.uniforms.uLightTheme.value = 0.0;
      this.floorFieldMat.uniforms.uLightTheme.value = 0.0;
    } else {
      // Clinical Alpine Schlieren Daylight Inspection Mode (massive visual contrast!)
      this.atelierPmrem.applyToScene(this.scene, 1.08);
      (this.scene.background as THREE.Color).set("#dce7f4");
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.set("#dce7f4");
      }
      this.runtime.renderer.toneMappingExposure = 1.02;
      this.hemiLight.color.set("#ffffff");
      this.hemiLight.groundColor.set("#9fb3ca");
      this.hemiLight.intensity = 1.65;
      this.keyLight.color.set("#fff8eb");
      this.keyLight.intensity = 2.85;
      this.keyLight.position.set(-4.6, 8.2, 5.2);
      this.rimLight.color.set("#0284c7");
      this.rimLight.intensity = 1.1;
      this.tunnelWallMat.color.set("#cbd8e8");
      this.tunnelArchMat.color.set("#94a3b8");
      this.tunnelFloorMat.color.set("#b8c8dc");
      this.rollingBeltMat.color.set("#e2eaf4");
      this.streamlineMat.blending = THREE.NormalBlending;
      this.streamlineMat.uniforms.uLightTheme.value = 1.0;
      this.floorFieldMat.uniforms.uLightTheme.value = 1.0;
    }
    this.runtime.invalidateShadows();
  }

  private applyStateVisuals(dt: number, elapsedSec: number): void {
    const {
      setup,
      aero,
      showStreamlines,
      showCpHeatmap,
      sectionMode,
      sectionPos,
      pitotActive,
      pitotPos,
      paused,
    } = this.state;

    const animDt = paused ? 0 : dt;
    const speedNorm = setup.speed_kmh / 280.0;
    const stalled = aero.porpoising_stall_active;
    const stallSev = stalled ? Math.min(1.0, Math.max(0.0, (18.0 - setup.ride_height_mm) / 3.0)) : 0.0;

    // 1. Cinematic Guided Camera Tour & Exponentially damped orbital camera
    if (this.tourState.active) {
      this.tourState = advanceTourState(this.tourState, animDt);
      const pose = evaluateGuidedTourCamera(this.tourState);
      this.orbitTarget.theta = pose.theta;
      this.orbitTarget.phi = pose.phi;
      this.orbitTarget.radius = pose.radius;
      this.orbitTarget.target[0] = pose.target[0];
      this.orbitTarget.target[1] = pose.target[1];
      this.orbitTarget.target[2] = pose.target[2];
      if (pose.activeStopId !== this.lastTourStopId) {
        this.lastTourStopId = pose.activeStopId;
        this.callbacks.onTourStopChange?.(pose.activeStopId);
      }
    }

    const alpha = animDt > 0 ? 1 - Math.exp(-(this.tourState.active ? 5.2 : 12.5) * animDt) : 0.45;
    let thetaDelta = this.orbitTarget.theta - this.orbitCurrent.theta;
    if (this.tourState.active) {
      thetaDelta = ((thetaDelta + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (thetaDelta < -Math.PI) thetaDelta += Math.PI * 2;
    }
    this.orbitCurrent.theta += thetaDelta * alpha;
    this.orbitCurrent.phi += (this.orbitTarget.phi - this.orbitCurrent.phi) * alpha;
    this.orbitCurrent.radius += (this.orbitTarget.radius - this.orbitCurrent.radius) * alpha;
    this.orbitCurrent.target[0] += (this.orbitTarget.target[0] - this.orbitCurrent.target[0]) * alpha;
    this.orbitCurrent.target[1] += (this.orbitTarget.target[1] - this.orbitCurrent.target[1]) * alpha;
    this.orbitCurrent.target[2] += (this.orbitTarget.target[2] - this.orbitCurrent.target[2]) * alpha;

    const { theta, phi, radius, target } = this.orbitCurrent;
    const camX = target[0] + radius * Math.sin(phi) * Math.cos(theta);
    const camY = target[1] + radius * Math.cos(phi);
    const camZ = target[2] + radius * Math.sin(phi) * Math.sin(theta);
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(target[0], target[1], target[2]);

    // Dynamic architectural one-way cutaway so near walls, arch pillars, ceiling, wall camera rig,
    // or rear collector shroud NEVER block the sightline at any 360° orbit, top-down, or zoom distance!
    const cutaway = computeChamberCutawayVisibility(camX, camY, camZ);
    this.leftWallMesh.visible = cutaway.showLeftWall;
    this.rightWallMesh.visible = cutaway.showRightWall;
    this.ceilingMesh.visible = cutaway.showCeiling;
    this.ceilingLightsMesh.visible = cutaway.showCeiling;
    this.leftArchesMesh.visible = cutaway.showLeftArches;
    this.rightArchesMesh.visible = cutaway.showRightArches;
    this.overheadArchesMesh.visible = cutaway.showOverheadArches;
    this.livingActors.stereoPivWallRig.visible = cutaway.showStereoPivWallRig;
    this.livingActors.pitotCeilingPylons.visible = cutaway.showCeiling && cutaway.showLeftArches;
    this.livingActors.pivCeilingRail.visible = cutaway.showCeiling;
    this.collectorShroudMesh.visible = cutaway.showRearTurbine;
    this.collectorRingMesh.visible = cutaway.showRearTurbine;
    this.turbineFanGroup.visible = cutaway.showRearTurbine;

    // 1b. Advance Wave 18 Living World Activity Director & evaluate smooth choreography
    const prevDirectorPhase = this.directorState.phase;
    this.directorState = advanceTunnelDirector(this.directorState, animDt);
    if (this.directorState.phase !== prevDirectorPhase) {
      this.callbacks.onActivityPhaseChange?.(this.directorState.phase);
      this.scheduleShadowInvalidation();
    }
    const choreo = evaluateTunnelChoreography(this.directorState);

    // 2. Car ride height, floor rake, yaw, hydraulic AoA sting lift/pitch, and Venturi porpoising bounce
    const rideLift = ((setup.ride_height_mm - 15.0) / 45.0) * 0.14;
    const porpoiseBounce = stalled
      ? Math.sin(elapsedSec * aero.porpoising_freq_hz * Math.PI * 2) * 0.028
      : Math.sin(elapsedSec * 3.2) * 0.0018;
    this.car.chassisGroup.position.y = rideLift + porpoiseBounce;
    this.car.chassisGroup.rotation.z = -((setup.rake_deg * Math.PI) / 180) * 1.35;
    this.car.carRoot.position.y = choreo.stingLiftM;
    this.car.carRoot.rotation.z = choreo.stingPitchRad;
    this.car.carRoot.rotation.y = (setup.yaw_deg * Math.PI) / 180;

    // 2b. Update Robotic Wind-Tunnel Instrumentation (Pitot-Rake Gantry, Laser-PIV + Stereo Optics, Smoke-Rake, AoA Sting)
    this.livingActors.update(
      choreo,
      animDt,
      elapsedSec,
      speedNorm,
      this.state.lightingMode === "schlieren",
    );

    // 3. Articulated Front Wing Cascade & Active DRS Rear Wing Flap
    const targetFw = -((setup.front_wing_deg - 8.5) * Math.PI) / 180 * 0.9;
    this.fwAngleCur = animDt > 0 ? dampValue(this.fwAngleCur, targetFw, 11.0, animDt) : targetFw;
    this.car.fwFlapPivot.rotation.z = this.fwAngleCur;

    const targetDrs = setup.drs_open ? -0.58 : ((setup.rear_wing_deg - 12.0) * Math.PI) / 180 * 0.45;
    this.drsAngleCur = animDt > 0 ? dampValue(this.drsAngleCur, targetDrs, 12.0, animDt) : targetDrs;
    this.car.drsPivot.rotation.z = this.drsAngleCur;

    // 4. Rolling road belt texture scroll, spinning slick wheels, glowing calipers & 12-blade turbine fan
    if (animDt > 0) {
      const wheelOmega = (aero.velocity_ms / 0.36) * 0.32;
      for (const w of this.car.wheels) {
        w.rotation.z += wheelOmega * animDt;
      }
      this.beltScrollOffset = (this.beltScrollOffset + speedNorm * animDt * 1.45) % 100;
      if (this.rollingBeltMat.map) {
        this.rollingBeltMat.map.offset.x = -this.beltScrollOffset;
        this.rollingBeltMat.normalMap!.offset.x = -this.beltScrollOffset;
        this.rollingBeltMat.roughnessMap!.offset.x = -this.beltScrollOffset;
      }
      this.turbineFanGroup.rotation.x += (1.8 + speedNorm * 4.2) * animDt;
    }

    const brakeHeat = Math.min(1.8, 0.35 + (setup.speed_kmh / 340.0) * 1.15);
    for (const cm of this.car.caliperMats) {
      cm.emissiveIntensity = brakeHeat;
    }

    // 5. Update Surface Cp Heatmap GLSL uniforms (16 live stations)
    const cpU = this.surfaceCpMat.uniforms.uCpUpper.value as number[];
    const cpL = this.surfaceCpMat.uniforms.uCpLower.value as number[];
    for (let i = 0; i < 16; i++) {
      const st = aero.cp_profile[i];
      if (st) {
        cpU[i] = st.cp_upper;
        cpL[i] = st.cp_lower;
      }
    }
    this.surfaceCpMat.uniforms.uTime.value = elapsedSec;
    this.surfaceCpMat.uniforms.uStallSeverity.value = stallSev;
    for (const shell of this.car.cpShellMeshes) {
      shell.visible = showCpHeatmap;
    }

    // 6. Update 44 Volumetric 3D Streamline Ribbons GLSL uniforms
    this.streamlineMesh.visible = showStreamlines;
    this.streamlineMat.uniforms.uTime.value = elapsedSec;
    this.streamlineMat.uniforms.uSpeedNorm.value = speedNorm;
    this.streamlineMat.uniforms.uStallSeverity.value = stallSev;
    this.streamlineMat.uniforms.uDrsOpen.value = setup.drs_open ? 1.0 : 0.0;
    this.streamlineMat.uniforms.uPorpoiseFreq.value = aero.porpoising_freq_hz;
    this.streamlineMat.uniforms.uYawRad.value = (setup.yaw_deg * Math.PI) / 180;

    // 7. Update Interactive 3D Section-Plane Slice GLSL
    this.sectionSliceMesh.visible = sectionMode !== "off";
    if (sectionMode === "longitudinal") {
      this.sectionSliceMesh.rotation.set(0, 0, 0);
      this.sectionSliceMesh.scale.set(1.0, 1.0, 1.0);
      this.sectionSliceMesh.position.set(-0.15, 0.94, sectionPos);
      this.sectionSliceMat.uniforms.uSliceMode.value = 0;
    } else if (sectionMode === "lateral") {
      this.sectionSliceMesh.rotation.set(0, Math.PI / 2, 0);
      this.sectionSliceMesh.scale.set(0.56, 1.0, 1.0);
      this.sectionSliceMesh.position.set(sectionPos, 0.94, 0.0);
      this.sectionSliceMat.uniforms.uSliceMode.value = 1;
    }
    this.sectionSliceMat.uniforms.uTime.value = elapsedSec;
    this.sectionSliceMat.uniforms.uSlicePos.value = sectionPos;
    this.sectionSliceMat.uniforms.uRideHeightMm.value = setup.ride_height_mm;
    this.sectionSliceMat.uniforms.uRakeDeg.value = setup.rake_deg;
    this.sectionSliceMat.uniforms.uFrontWingDeg.value = setup.front_wing_deg;
    this.sectionSliceMat.uniforms.uRearWingDeg.value = setup.rear_wing_deg;
    this.sectionSliceMat.uniforms.uDrsOpen.value = setup.drs_open ? 1.0 : 0.0;
    this.sectionSliceMat.uniforms.uSpeedNorm.value = speedNorm;
    this.sectionSliceMat.uniforms.uStallSeverity.value = stallSev;
    this.sectionSliceMat.uniforms.uCpMin.value = aero.underfloor_suction_cp_min;

    // 8. Update Rolling-Road Venturi Suction & Optical Collector Field GLSL
    this.floorFieldMat.uniforms.uTime.value = elapsedSec;
    this.floorFieldMat.uniforms.uBeltOffset.value = this.beltScrollOffset;
    this.floorFieldMat.uniforms.uCpMin.value = aero.underfloor_suction_cp_min;
    this.floorFieldMat.uniforms.uStallSeverity.value = stallSev;
    this.floorFieldMat.uniforms.uYawRad.value = (setup.yaw_deg * Math.PI) / 180;
    this.collectorFieldMat.uniforms.uTime.value = elapsedSec;

    // 9. Update 3D Titanium Kiel-Probe Pitot Aero Rake position
    this.pitotRakeGroup.visible = pitotActive;
    if (pitotActive) {
      this.pitotRakeGroup.position.set(pitotPos[0], 0.0, pitotPos[2]);
      const tip = this.pitotRakeGroup.getObjectByName("pitot-active-tip");
      const ring = this.pitotRakeGroup.getObjectByName("pitot-active-ring");
      if (tip) tip.position.set(0.22, pitotPos[1], 0);
      if (ring) ring.position.set(0.22, pitotPos[1], 0);
    }
  }

  private onFrame(dt: number, elapsedSec: number): void {
    this.applyStateVisuals(dt, elapsedSec);

    this.frameCounter += 1;
    if (this.frameCounter === 1 || this.frameCounter % 6 === 0) {
      this.projectCalloutPins();
    }
    if (this.frameCounter === 2 || this.frameCounter % 90 === 0) {
      const m = this.runtime.publishTelemetrySnapshot();
      this.callbacks.onMetricsUpdate?.(m);
    }
  }

  private projectCalloutPins(): void {
    if (!this.callbacks.onCalloutsUpdate) return;
    const hovered = this.state.hoveredComponent;
    const selected = this.state.selectedComponent;
    if (!hovered && !selected) {
      if (this.lastCalloutSig !== "") {
        this.lastCalloutSig = "";
        this.callbacks.onCalloutsUpdate([]);
      }
      return;
    }
    const nowMs = performance.now();
    const rect = this.getCanvasRect(nowMs);
    if (rect.width < 10 || rect.height < 10) return;

    const anchors = (Object.keys(this.car.componentAnchors) as AeroComponentId[]).map((id) => ({
      id,
      worldPos: this.car.componentAnchors[id],
      title: id.replace("_", " ").toUpperCase(),
      widthPx: 168,
      heightPx: 44,
    }));

    const pins = this.calloutManager.projectVisiblePins(
      anchors,
      {
        hoveredId: hovered,
        selectedId: selected,
      },
      this.camera,
      rect.width,
      rect.height,
    );
    const sig = pins
      .map((p) => `${p.id}:${p.role}:${Math.round(p.cardX / 2)}:${Math.round(p.cardY / 2)}`)
      .join("|");
    if (sig !== this.lastCalloutSig) {
      this.lastCalloutSig = sig;
      this.callbacks.onCalloutsUpdate(pins);
    }
  }

  private getCanvasRect(nowMs: number): DOMRect {
    if (!this.cachedRect || nowMs - this.cachedRectMs > 250) {
      this.cachedRect = this.runtime.renderer.domElement.getBoundingClientRect();
      this.cachedRectMs = nowMs;
    }
    return this.cachedRect;
  }

  private computeNdc(ev: PointerEvent, nowMs: number): THREE.Vector2 {
    const rect = this.getCanvasRect(nowMs);
    this.runtime.scratch.vec2A.set(
      ((ev.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1,
      -((ev.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1,
    );
    return this.runtime.scratch.vec2A;
  }

  private pickComponent(ev: PointerEvent, nowMs: number): AeroComponentId | null {
    const ndc = this.computeNdc(ev, nowMs);
    const rc = this.runtime.scratch.raycaster;
    rc.setFromCamera(ndc, this.camera);
    const hits = rc.intersectObjects(this.car.pickableMeshes, false);
    if (hits.length > 0) {
      const cid = hits[0].object.userData.componentId as AeroComponentId | undefined;
      return cid ?? null;
    }
    return null;
  }

  private pickPitotCoordinate(ev: PointerEvent, nowMs: number): readonly [number, number, number] | null {
    const ndc = this.computeNdc(ev, nowMs);
    const rc = this.runtime.scratch.raycaster;
    rc.setFromCamera(ndc, this.camera);
    const hits = rc.intersectObject(this.pitotHitPlane, false);
    if (hits.length > 0) {
      const pt = hits[0].point;
      return [
        Math.max(-3.4, Math.min(2.6, Math.round(pt.x * 100) / 100)),
        Math.max(0.06, Math.min(1.45, Math.round(pt.y * 100) / 100)),
        Math.max(-1.1, Math.min(1.1, Math.round(pt.z * 100) / 100)),
      ];
    }
    return null;
  }

  private readonly onContextMenu = (ev: MouseEvent): void => {
    ev.preventDefault();
  };

  private readonly onPointerDown = (ev: PointerEvent): void => {
    this.activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      this.isDragging = false;
      this.isPanning = false;
      this.runtime.renderer.domElement.setPointerCapture(ev.pointerId);
      return;
    }
    this.isDragging = true;
    this.isPanning = ev.button === 2 || ev.button === 1 || ev.shiftKey;
    this.dragMovedPx = 0;
    this.pointerDownX = ev.clientX;
    this.pointerDownY = ev.clientY;
    this.lastPointerX = ev.clientX;
    this.lastPointerY = ev.clientY;
    this.runtime.renderer.domElement.style.cursor = "grabbing";
    this.runtime.renderer.domElement.setPointerCapture(ev.pointerId);
  };

  private readonly onPointerMove = (ev: PointerEvent): void => {
    if (this.activePointers.has(ev.pointerId)) {
      this.activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    }

    // Smooth 2-finger pinch-to-zoom on touchscreens
    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (this.lastPinchDist > 0) {
        const delta = (this.lastPinchDist - dist) * 0.018;
        this.zoomBy(delta);
      }
      this.lastPinchDist = dist;
      return;
    }

    if (this.isDragging) {
      const dx = ev.clientX - this.lastPointerX;
      const dy = ev.clientY - this.lastPointerY;
      this.lastPointerX = ev.clientX;
      this.lastPointerY = ev.clientY;
      this.dragMovedPx = Math.hypot(ev.clientX - this.pointerDownX, ev.clientY - this.pointerDownY);
      if (this.dragMovedPx >= 4 && this.tourState.active) {
        this.tourState = setTourActive(this.tourState, false);
        this.callbacks.onTourCancel?.();
      }
      if (this.isPanning) {
        const panScale = this.orbitCurrent.radius * 0.0014;
        const theta = this.orbitCurrent.theta;
        const rightX = Math.sin(theta);
        const rightZ = -Math.cos(theta);
        this.orbitTarget.target[0] = Math.max(
          -2.5,
          Math.min(2.5, this.orbitTarget.target[0] - dx * rightX * panScale),
        );
        this.orbitTarget.target[2] = Math.max(
          -1.6,
          Math.min(1.6, this.orbitTarget.target[2] - dx * rightZ * panScale),
        );
        this.orbitTarget.target[1] = Math.max(
          0.22,
          Math.min(1.85, this.orbitTarget.target[1] + dy * panScale),
        );
      } else {
        // Natural OrbitControls turntable feel: drag right -> car turns right (+theta); drag down -> tilt overhead (-phi)
        this.orbitTarget.theta += dx * 0.0072;
        this.orbitTarget.phi = Math.max(0.14, Math.min(1.50, this.orbitTarget.phi - dy * 0.0058));
      }
      if (this.state.paused) {
        this.runtime.requestImmediateFrame();
      }
      return;
    }

    const nowMs = performance.now();
    if (nowMs - this.lastRaycastMs < 45) {
      return;
    }
    this.lastRaycastMs = nowMs;

    // Hover raycast highlight (throttled <= 22Hz, cached rect, ref-deduped)
    const hovered = this.pickComponent(ev, nowMs);
    if (hovered !== this.lastHoveredId) {
      this.lastHoveredId = hovered;
      this.callbacks.onHoverComponent(hovered);
      this.runtime.renderer.domElement.style.cursor = hovered
        ? "pointer"
        : this.state.pitotActive
          ? "crosshair"
          : "grab";
    }
  };

  private readonly onPointerUp = (ev: PointerEvent): void => {
    this.activePointers.delete(ev.pointerId);
    if (this.activePointers.size < 2) {
      this.lastPinchDist = 0;
    }
    const wasClick = this.isDragging && !this.isPanning && this.dragMovedPx < 6;
    this.isDragging = false;
    this.isPanning = false;
    this.runtime.renderer.domElement.style.cursor = this.state.pitotActive ? "crosshair" : "grab";
    if (this.runtime.renderer.domElement.hasPointerCapture(ev.pointerId)) {
      this.runtime.renderer.domElement.releasePointerCapture(ev.pointerId);
    }

    if (wasClick) {
      const nowMs = performance.now();
      if (this.state.pitotActive) {
        const pt = this.pickPitotCoordinate(ev, nowMs);
        if (pt) {
          this.callbacks.onMovePitot(pt);
          return;
        }
      }
      const picked = this.pickComponent(ev, nowMs);
      this.callbacks.onSelectComponent(picked);
    }
  };

  private readonly onWheel = (ev: WheelEvent): void => {
    // Desktop cockpit is locked 100vh (no outer page scroll), so direct mouse-wheel zooms cleanly!
    // Narrow mobile/tablet stacked layouts still require modifier key so page scroll is never trapped.
    const isDesktopCockpit = typeof window !== "undefined" && window.innerWidth >= 960;
    if (!isDesktopCockpit && !(ev.ctrlKey || ev.metaKey || ev.altKey)) return;
    ev.preventDefault();
    this.zoomBy(ev.deltaY * 0.0038);
  };

  private attachPointerControls(): void {
    const el = this.runtime.renderer.domElement;
    el.addEventListener("pointerdown", this.onPointerDown);
    el.addEventListener("pointermove", this.onPointerMove);
    el.addEventListener("pointerup", this.onPointerUp);
    el.addEventListener("pointercancel", this.onPointerUp);
    el.addEventListener("contextmenu", this.onContextMenu);
    el.addEventListener("wheel", this.onWheel, { passive: false });
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.shadowDebounceId !== null && typeof window !== "undefined") {
      window.clearTimeout(this.shadowDebounceId);
      this.shadowDebounceId = null;
    }
    const el = this.runtime.renderer.domElement;
    el.removeEventListener("pointerdown", this.onPointerDown);
    el.removeEventListener("pointermove", this.onPointerMove);
    el.removeEventListener("pointerup", this.onPointerUp);
    el.removeEventListener("pointercancel", this.onPointerUp);
    el.removeEventListener("contextmenu", this.onContextMenu);
    el.removeEventListener("wheel", this.onWheel);
    this.runtime.dispose();
  }
}
