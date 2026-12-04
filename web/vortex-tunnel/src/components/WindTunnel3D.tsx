import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { AeroEvaluateResult, AeroSetup } from "../physics/aeroPhysics";
import type { TranslationDict } from "../i18n/translations";
import { CameraIcon } from "./Icons";
import {
  clampFrameDelta,
  createFpsWindow,
  recordFpsFrame,
  shouldRunRenderLoop,
} from "../utils/studioMotion";

export type CameraMode = "iso" | "diffuser" | "side";

interface WindTunnel3DProps {
  setup: AeroSetup;
  aero: AeroEvaluateResult;
  paused?: boolean;
  onTogglePause?: () => void;
  resetSignal?: number;
  onResetCamera?: () => void;
  t: TranslationDict;
}

interface CameraPreset {
  theta: number;
  phi: number;
  radius: number;
  target: [number, number, number];
}

const CAMERA_PRESETS: Record<CameraMode, CameraPreset> = {
  iso: { theta: 0.64, phi: 1.18, radius: 6.45, target: [0.1, 0.42, 0] },
  diffuser: { theta: 2.58, phi: 1.41, radius: 4.95, target: [-0.75, 0.26, 0] },
  side: { theta: Math.PI / 2, phi: 1.44, radius: 6.1, target: [0.05, 0.46, 0] },
};

/** Crisp SVG Wind-Tunnel Side Schematic fallback if WebGL context is unavailable. */
const SvgWindTunnelFallback: React.FC<{
  setup: AeroSetup;
  aero: AeroEvaluateResult;
  showStreamlines: boolean;
  showCpMap: boolean;
  t: TranslationDict;
}> = ({ setup, aero, showStreamlines, showCpMap, t }) => {
  const stalled = aero.porpoising_stall_active;
  const rideOffsetPx = Math.round(((setup.ride_height_mm - 15) / 45) * 18);
  const carY = 178 - rideOffsetPx;
  const drsAngle = setup.drs_open ? 24 : -14;
  const fwAngle = -8 - setup.front_wing_deg * 0.85;
  const floorColor = stalled ? "#DC2626" : showCpMap ? "#0891B2" : "#1E293B";
  const bodyFill = showCpMap ? "url(#cpCarGrad)" : "#F8FAFC";

  return (
    <div className="svg-fallback-stage">
      <svg viewBox="0 0 880 340" className="responsive-svg" role="img" aria-label={t.svgFallbackMode}>
        <defs>
          <linearGradient id="tunnelBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E9F0F8" />
            <stop offset="80%" stopColor="#F6F9FC" />
            <stop offset="100%" stopColor="#DCE6F2" />
          </linearGradient>
          <linearGradient id="cpCarGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#DC2626" />
            <stop offset="22%" stopColor="#1D4ED8" />
            <stop offset="50%" stopColor="#0891B2" />
            <stop offset="82%" stopColor="#0EA5E9" />
            <stop offset="100%" stopColor={setup.drs_open ? "#60A5FA" : "#1D4ED8"} />
          </linearGradient>
        </defs>
        <rect width="880" height="340" fill="url(#tunnelBg)" />

        {/* Wind tunnel grid */}
        {[60, 120, 180, 240].map((y) => (
          <line key={y} x1="0" y1={y} x2="880" y2={y} stroke="#CBD5E1" strokeDasharray="4 6" strokeWidth="1" />
        ))}
        {/* Rolling road */}
        <rect x="0" y="274" width="880" height="66" fill="#D4E0EE" />
        <line x1="0" y1="274" x2="880" y2="274" stroke="#64748B" strokeWidth="2" />

        {/* Animated Streamlines */}
        {showStreamlines && (
          <g fill="none" strokeLinecap="round">
            <path
              d={`M 20 ${carY - 38} C 180 ${carY - 40}, 280 ${carY - 82}, 440 ${carY - 94} S 640 ${carY - 76}, 860 ${setup.drs_open ? carY - 74 : carY - 102}`}
              stroke="#1D4ED8"
              strokeWidth="2.4"
              strokeDasharray="10 6"
            />
            <path
              d={`M 20 ${carY - 10} C 160 ${carY - 12}, 250 ${carY - 46}, 430 ${carY - 58} S 630 ${carY - 56}, 860 ${setup.drs_open ? carY - 48 : carY - 82}`}
              stroke="#0891B2"
              strokeWidth="2.4"
              strokeDasharray="12 6"
            />
            <path
              d={`M 20 ${carY + 56} C 190 ${carY + 62}, 290 ${carY + 86}, 450 ${carY + 86} S 660 ${carY + 72}, 860 ${stalled ? carY + 52 : carY + 38}`}
              stroke={stalled ? "#DC2626" : "#0891B2"}
              strokeWidth="3.2"
              strokeDasharray={stalled ? "5 5" : "16 5"}
            />
          </g>
        )}

        {/* Underfloor Venturi Suction Zone */}
        <rect
          x="275"
          y={carY + 78}
          width="340"
          height={Math.max(8, 274 - (carY + 78))}
          fill={stalled ? "#DC2626" : "#0891B2"}
          fillOpacity={stalled ? "0.28" : "0.18"}
        />

        {/* Sculpted Car Profile */}
        <g transform={`translate(0, ${carY})`}>
          {/* Monocoque & Sidepod & Engine Cover */}
          <path
            d="M 170 68 L 280 42 L 390 22 L 485 16 L 590 30 L 668 58 L 650 76 L 235 76 Z"
            fill={bodyFill}
            stroke="#0F172A"
            strokeWidth="2"
          />
          {/* Halo */}
          <path d="M 380 28 C 405 8, 455 8, 474 22" fill="none" stroke="#0F172A" strokeWidth="5" strokeLinecap="round" />
          {/* Venturi Underfloor + Diffuser */}
          <path d="M 255 76 L 610 76 L 688 58 L 688 68 L 610 82 L 255 82 Z" fill={floorColor} />
          {/* Front Wing */}
          <g transform={`translate(178, 70) rotate(${fwAngle})`}>
            <rect x="-28" y="-5" width="54" height="10" rx="4" fill="#1D4ED8" stroke="#0F172A" strokeWidth="1.4" />
          </g>
          {/* Rear Wing Main & DRS Flap */}
          <rect x="654" y="18" width="12" height="54" fill="#0F172A" />
          <rect x="646" y="18" width="44" height="9" rx="3" fill="#1D4ED8" />
          <g transform={`translate(672, 11) rotate(${drsAngle})`}>
            <rect x="-22" y="-4" width="44" height="8" rx="3" fill={setup.drs_open ? "#0891B2" : "#0F172A"} />
          </g>
          {/* Wheels */}
          <circle cx="258" cy="68" r="28" fill="#1E293B" stroke="#0F172A" strokeWidth="3" />
          <circle cx="258" cy="68" r="13" fill="#CBD5E1" />
          <circle cx="606" cy="66" r="30" fill="#1E293B" stroke="#0F172A" strokeWidth="3" />
          <circle cx="606" cy="66" r="14" fill="#CBD5E1" />
        </g>

        {/* Ride Height Dimension Callout */}
        <line x1="445" y1={carY + 82} x2="445" y2="274" stroke={stalled ? "#DC2626" : "#0891B2"} strokeWidth="2" />
        <text x="455" y="294" className="svg-callout-label" fill={stalled ? "#DC2626" : "#0F172A"}>
          {`h_ride = ${setup.ride_height_mm.toFixed(1)} mm ${stalled ? "[STALL]" : "[ATTACHED]"}`}
        </text>
      </svg>
    </div>
  );
};

interface StreamlineItem {
  curve: THREE.CatmullRomCurve3;
  line: THREE.Line;
  tracer: THREE.Mesh;
  basePhase: number;
  zone: "upper" | "underfloor" | "drs" | "vortex";
  sideSign: number;
  yOffset: number;
}

const WindTunnel3D: React.FC<WindTunnel3DProps> = ({
  setup,
  aero,
  paused = false,
  onTogglePause,
  resetSignal = 0,
  onResetCamera,
  t,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const fpsPillRef = useRef<HTMLSpanElement | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>("iso");
  const [showStreamlines, setShowStreamlines] = useState<boolean>(true);
  const [showCpMap, setShowCpMap] = useState<boolean>(true);
  const [webglFailed, setWebglFailed] = useState<boolean>(false);

  // Latest reactive refs for 60fps Three.js loop without re-creating renderer
  const stateRef = useRef({
    setup,
    aero,
    showStreamlines,
    showCpMap,
    cameraMode,
  });
  stateRef.current = { setup, aero, showStreamlines, showCpMap, cameraMode };

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const labelsRef = useRef({ paused: t.hudPausedGpu, reduced: t.hudReducedGpu });
  labelsRef.current = { paused: t.hudPausedGpu, reduced: t.hudReducedGpu };

  const syncLoopRef = useRef<(() => void) | null>(null);
  const renderOnceRef = useRef<(() => void) | null>(null);

  const orbitTargetRef = useRef<CameraPreset>({
    ...CAMERA_PRESETS.iso,
    target: [...CAMERA_PRESETS.iso.target] as [number, number, number],
  });
  const orbitCurrentRef = useRef<CameraPreset>({
    ...CAMERA_PRESETS.iso,
    target: [...CAMERA_PRESETS.iso.target] as [number, number, number],
  });

  const handleCameraPreset = (mode: CameraMode) => {
    setCameraMode(mode);
    const p = CAMERA_PRESETS[mode];
    orbitTargetRef.current = {
      theta: p.theta,
      phi: p.phi,
      radius: p.radius,
      target: [...p.target] as [number, number, number],
    };
    renderOnceRef.current?.();
  };

  useEffect(() => {
    if (resetSignal > 0) {
      handleCameraPreset("iso");
    }
  }, [resetSignal]);

  useEffect(() => {
    syncLoopRef.current?.();
  }, [paused, t.hudPausedGpu, t.hudReducedGpu]);

  useEffect(() => {
    renderOnceRef.current?.();
  }, [setup, aero, showStreamlines, showCpMap]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    // Strict DOM lifecycle hygiene: replaceChildren()
    container.replaceChildren(renderer.domElement);

    // Alpine Wind-Tunnel Daylight Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#EDF2F8");
    scene.fog = new THREE.Fog("#EDF2F8", 13, 28);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);

    // Studio Wind-Tunnel Lighting
    const hemiLight = new THREE.HemisphereLight("#FFFFFF", "#CBD5E1", 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight("#FFFFFF", 1.35);
    keyLight.position.set(6, 9, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight("#BAE6FD", 0.7);
    rimLight.position.set(-7, 4, -5);
    scene.add(rimLight);

    // Wind-tunnel chamber floor & rolling-road conveyor
    const floorMat = new THREE.MeshStandardMaterial({
      color: "#E3ECF5",
      roughness: 0.72,
      metalness: 0.08,
    });
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(32, 22), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Rolling-road belt surface underneath car
    const beltMat = new THREE.MeshStandardMaterial({
      color: "#CBD7E6",
      roughness: 0.55,
      metalness: 0.12,
    });
    const beltMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 3.0), beltMat);
    beltMesh.rotation.x = -Math.PI / 2;
    beltMesh.position.y = 0.004;
    beltMesh.receiveShadow = true;
    scene.add(beltMesh);

    // Moving rolling-road calibration stripes
    const beltStripesGroup = new THREE.Group();
    const stripeMat = new THREE.MeshBasicMaterial({ color: "#94A3B8", transparent: true, opacity: 0.55 });
    const stripeGeo = new THREE.PlaneGeometry(0.06, 2.85);
    const stripes: THREE.Mesh[] = [];
    for (let i = -8; i <= 8; i++) {
      const m = new THREE.Mesh(stripeGeo, stripeMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(i * 0.7, 0.008, 0);
      beltStripesGroup.add(m);
      stripes.push(m);
    }
    scene.add(beltStripesGroup);

    // Architectural wind-tunnel structural ceiling arches (gives true test-section depth)
    const archMat = new THREE.MeshStandardMaterial({ color: "#D4DFEC", roughness: 0.6, metalness: 0.15 });
    const lightStripMat = new THREE.MeshBasicMaterial({ color: "#FFFFFF" });
    for (let x = -5; x <= 5; x += 2.5) {
      const leftCol = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.2, 0.14), archMat);
      leftCol.position.set(x, 2.1, -3.6);
      scene.add(leftCol);
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 7.2), archMat);
      topBeam.position.set(x, 4.2, 0);
      scene.add(topBeam);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 4.4), lightStripMat);
      strip.position.set(x, 4.12, 0);
      scene.add(strip);
    }

    // ==================== SCULPTURAL F1 / HYPERCAR ASSEMBLY ====================
    // Coordinate convention: +X = Front Nose (wind flows from +X to -X), +Y = Up, +Z = Right side
    const carRoot = new THREE.Group();
    scene.add(carRoot);

    const chassisGroup = new THREE.Group();
    carRoot.add(chassisGroup);

    // Materials with live Cp tint support
    const bodyBaseMat = new THREE.MeshStandardMaterial({ color: "#F8FAFC", roughness: 0.28, metalness: 0.22 });
    const carbonMat = new THREE.MeshStandardMaterial({ color: "#1E293B", roughness: 0.42, metalness: 0.35 });
    const fwMat = new THREE.MeshStandardMaterial({ color: "#1D4ED8", roughness: 0.25, metalness: 0.25 });
    const sidepodMat = new THREE.MeshStandardMaterial({ color: "#0891B2", roughness: 0.28, metalness: 0.22 });
    const floorAeroMat = new THREE.MeshStandardMaterial({ color: "#0F172A", roughness: 0.36, metalness: 0.3 });
    const diffuserMat = new THREE.MeshStandardMaterial({ color: "#0891B2", roughness: 0.3, metalness: 0.28 });
    const rwMainMat = new THREE.MeshStandardMaterial({ color: "#1D4ED8", roughness: 0.26, metalness: 0.24 });
    const drsFlapMat = new THREE.MeshStandardMaterial({ color: "#0284C7", roughness: 0.24, metalness: 0.28 });

    // 1. Nosecone & Main Monocoque
    const noseGeo = new THREE.ConeGeometry(0.24, 1.55, 16);
    noseGeo.rotateZ(-Math.PI / 2);
    noseGeo.scale(1, 0.52, 0.92);
    const noseMesh = new THREE.Mesh(noseGeo, bodyBaseMat);
    noseMesh.position.set(1.52, 0.36, 0);
    noseMesh.castShadow = true;
    chassisGroup.add(noseMesh);

    const tubMesh = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 0.52), bodyBaseMat);
    tubMesh.position.set(0.22, 0.43, 0);
    tubMesh.castShadow = true;
    chassisGroup.add(tubMesh);

    // Engine cover / Roll hoop / Airbox + Dorsal Shark Fin
    const airboxMesh = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.34, 0.34), bodyBaseMat);
    airboxMesh.position.set(-0.72, 0.66, 0);
    airboxMesh.castShadow = true;
    chassisGroup.add(airboxMesh);

    const sharkFinMesh = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.22, 0.025), fwMat);
    sharkFinMesh.position.set(-0.98, 0.88, 0);
    chassisGroup.add(sharkFinMesh);

    // Cockpit & Halo
    const cockpitMesh = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.34), carbonMat);
    cockpitMesh.position.set(0.18, 0.61, 0);
    chassisGroup.add(cockpitMesh);

    const haloGeo = new THREE.TorusGeometry(0.28, 0.028, 10, 24, Math.PI);
    const haloMesh = new THREE.Mesh(haloGeo, carbonMat);
    haloMesh.rotation.x = Math.PI / 2;
    haloMesh.rotation.z = -Math.PI / 2;
    haloMesh.position.set(0.18, 0.72, 0);
    chassisGroup.add(haloMesh);

    const haloPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 10), carbonMat);
    haloPillar.position.set(0.45, 0.65, 0);
    haloPillar.rotation.z = 0.28;
    chassisGroup.add(haloPillar);

    // 2. Sculpted Undercut Venturi Sidepods (Left & Right)
    for (const side of [-1, 1]) {
      const podOuter = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.28, 0.38), sidepodMat);
      podOuter.position.set(-0.24, 0.44, side * 0.45);
      podOuter.castShadow = true;
      chassisGroup.add(podOuter);

      // Tapered rear coke-bottle fairing
      const cokeBottle = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 0.22), sidepodMat);
      cokeBottle.position.set(-1.12, 0.42, side * 0.3);
      cokeBottle.rotation.y = side * -0.22;
      cokeBottle.castShadow = true;
      chassisGroup.add(cokeBottle);

      // Sidepod radiator inlet bezel
      const inletMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.32), carbonMat);
      inletMesh.position.set(0.56, 0.46, side * 0.45);
      chassisGroup.add(inletMesh);
    }

    // 3. Venturi Underfloor Plank, Floor Edge Fences & Twin Diffuser Tunnels
    const floorPlank = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.045, 1.38), floorAeroMat);
    floorPlank.position.set(-0.22, 0.16, 0);
    floorPlank.castShadow = true;
    chassisGroup.add(floorPlank);

    // Underfloor Venturi Inlet Strakes (visible underneath & front floor edge)
    for (const zOff of [-0.52, -0.24, 0.24, 0.52]) {
      const fence = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.11, 0.022), carbonMat);
      fence.position.set(0.86, 0.17, zOff);
      chassisGroup.add(fence);
    }

    // Rear Diffuser Upswept Expansion Ramp + Vertical Strakes
    const diffuserRamp = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 1.12), diffuserMat);
    diffuserRamp.position.set(-1.74, 0.26, 0);
    diffuserRamp.rotation.z = -0.26;
    diffuserRamp.castShadow = true;
    chassisGroup.add(diffuserRamp);

    for (const zOff of [-0.48, -0.18, 0.18, 0.48]) {
      const strake = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.19, 0.022), carbonMat);
      strake.position.set(-1.72, 0.21, zOff);
      chassisGroup.add(strake);
    }

    // Underfloor Venturi Suction Pressure Glow Plane (shows low-pressure cyan or stalled crimson under floor!)
    const suctionGlowMat = new THREE.MeshBasicMaterial({
      color: "#0891B2",
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
    });
    const suctionGlowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.3), suctionGlowMat);
    suctionGlowPlane.rotation.x = -Math.PI / 2;
    suctionGlowPlane.position.set(-0.25, 0.015, 0);
    scene.add(suctionGlowPlane);

    // 4. Multi-Element Front Wing (animated flap pitch following front_wing_deg)
    const frontWingGroup = new THREE.Group();
    frontWingGroup.position.set(2.14, 0.16, 0);
    chassisGroup.add(frontWingGroup);

    const fwMainPlane = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.032, 1.88), fwMat);
    fwMainPlane.castShadow = true;
    frontWingGroup.add(fwMainPlane);

    const fwFlapPivot = new THREE.Group();
    fwFlapPivot.position.set(-0.1, 0.055, 0);
    frontWingGroup.add(fwFlapPivot);

    const fwFlap1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.026, 1.76), fwMat);
    fwFlap1.position.set(0, 0.02, 0);
    fwFlapPivot.add(fwFlap1);

    const fwFlap2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 1.66), sidepodMat);
    fwFlap2.position.set(-0.1, 0.065, 0);
    fwFlapPivot.add(fwFlap2);

    for (const side of [-1, 1]) {
      const fwEndplate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.032), carbonMat);
      fwEndplate.position.set(-0.04, 0.09, side * 0.94);
      frontWingGroup.add(fwEndplate);
    }

    // 5. Multi-Element Rear Wing + Live DRS Flap Actuator
    const rearWingGroup = new THREE.Group();
    rearWingGroup.position.set(-2.06, 0.78, 0);
    chassisGroup.add(rearWingGroup);

    // Swan-neck central pylon
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.56, 0.04), carbonMat);
    pylon.position.set(0.14, -0.22, 0);
    rearWingGroup.add(pylon);

    // Beam wing
    const beamWing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.96), carbonMat);
    beamWing.position.set(0.04, -0.34, 0);
    beamWing.rotation.z = -0.22;
    rearWingGroup.add(beamWing);

    // Main plane
    const rwMain = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.036, 1.06), rwMainMat);
    rwMain.position.set(0, 0.02, 0);
    rwMain.castShadow = true;
    rearWingGroup.add(rwMain);

    // DRS Flap Pivot (rotates open cleanly when drs_open = true!)
    const drsPivot = new THREE.Group();
    drsPivot.position.set(-0.14, 0.14, 0);
    rearWingGroup.add(drsPivot);

    const drsFlapMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.032, 1.02), drsFlapMat);
    drsFlapMesh.position.set(0.06, 0.02, 0);
    drsFlapMesh.castShadow = true;
    drsPivot.add(drsFlapMesh);

    // Rear wing endplates
    for (const side of [-1, 1]) {
      const rwEndplate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.034), carbonMat);
      rwEndplate.position.set(-0.02, -0.04, side * 0.54);
      rwEndplate.castShadow = true;
      rearWingGroup.add(rwEndplate);
    }

    // 6. Four F1 Slick Wheels + Suspension Wishbones
    const wheels: THREE.Group[] = [];
    const tireMat = new THREE.MeshStandardMaterial({ color: "#1A222D", roughness: 0.78, metalness: 0.08 });
    const rimMat = new THREE.MeshStandardMaterial({ color: "#94A3B8", roughness: 0.3, metalness: 0.72 });
    const stripeTireMat = new THREE.MeshBasicMaterial({ color: "#0891B2" });

    const wheelCoords: Array<[number, number, number, number]> = [
      [1.36, 0.34, 0.84, 0.34],
      [1.36, 0.34, -0.84, 0.34],
      [-1.36, 0.36, 0.86, 0.42],
      [-1.36, 0.36, -0.86, 0.42],
    ];

    for (const [wx, wy, wz, wWidth] of wheelCoords) {
      const wGroup = new THREE.Group();
      wGroup.position.set(wx, wy, wz);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(wy, wy, wWidth, 24), tireMat);
      tire.rotation.x = Math.PI / 2;
      tire.castShadow = true;
      wGroup.add(tire);

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(wy * 0.55, wy * 0.55, wWidth + 0.014, 16), rimMat);
      rim.rotation.x = Math.PI / 2;
      wGroup.add(rim);

      const sidewallRing = new THREE.Mesh(
        new THREE.TorusGeometry(wy * 0.76, 0.012, 8, 24),
        stripeTireMat,
      );
      sidewallRing.position.z = wz > 0 ? wWidth * 0.51 : -wWidth * 0.51;
      wGroup.add(sidewallRing);

      // Spoke bar so wheel rotation is visibly crisp
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(wy * 0.9, 0.035, wWidth + 0.022), carbonMat);
      wGroup.add(spoke);

      carRoot.add(wGroup);
      wheels.push(wGroup);

      // Suspension wishbones linking chassis to upright
      const wishbone = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.032, Math.abs(wz) - 0.22), carbonMat);
      wishbone.position.set(wx, wy + 0.06, wz * 0.5);
      chassisGroup.add(wishbone);
    }

    // ==================== 3D AERODYNAMIC STREAMLINES & VORTICES ====================
    const streamlinesGroup = new THREE.Group();
    scene.add(streamlinesGroup);

    const streamlineItems: StreamlineItem[] = [];
    const tracerGeo = new THREE.SphereGeometry(0.038, 10, 10);

    const addStreamline = (
      points: THREE.Vector3[],
      colorHex: string,
      zone: StreamlineItem["zone"],
      sideSign: number,
      yOffset: number,
      phase: number,
    ) => {
      const curve = new THREE.CatmullRomCurve3(points);
      const sampled = curve.getPoints(48);
      const geo = new THREE.BufferGeometry().setFromPoints(sampled);
      const mat = new THREE.LineBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: zone === "underfloor" ? 0.85 : 0.62,
      });
      const line = new THREE.Line(geo, mat);
      streamlinesGroup.add(line);

      const tracerMat = new THREE.MeshBasicMaterial({ color: colorHex });
      const tracer = new THREE.Mesh(tracerGeo, tracerMat);
      streamlinesGroup.add(tracer);

      streamlineItems.push({ curve, line, tracer, basePhase: phase, zone, sideSign, yOffset });
    };

    // Upper laminar canopy streamlines (6 lanes across Z)
    const upperZs = [-0.68, -0.36, -0.1, 0.1, 0.36, 0.68];
    upperZs.forEach((z, idx) => {
      const liftY = Math.abs(z) < 0.25 ? 0.98 : 0.72;
      addStreamline(
        [
          new THREE.Vector3(3.8, 0.42, z),
          new THREE.Vector3(2.2, 0.34, z * 1.02),
          new THREE.Vector3(1.1, liftY - 0.14, z * 0.92),
          new THREE.Vector3(-0.1, liftY + 0.08, z * 0.85),
          new THREE.Vector3(-1.3, liftY - 0.05, z * 0.78),
          new THREE.Vector3(-2.15, 0.96, z * 0.72),
          new THREE.Vector3(-3.9, 1.18, z * 0.76),
        ],
        "#1D4ED8",
        "upper",
        z >= 0 ? 1 : -1,
        liftY,
        (idx * 0.17) % 1,
      );
    });

    // Underfloor Venturi Ground-Effect Suction Streamlines (6 lanes diving under floor & expanding out diffuser)
    const floorZs = [-0.52, -0.32, -0.12, 0.12, 0.32, 0.52];
    floorZs.forEach((z, idx) => {
      addStreamline(
        [
          new THREE.Vector3(3.8, 0.16, z),
          new THREE.Vector3(2.1, 0.11, z * 0.98),
          new THREE.Vector3(0.85, 0.075, z * 0.9),
          new THREE.Vector3(-0.2, 0.06, z * 0.86),
          new THREE.Vector3(-1.35, 0.1, z * 0.92),
          new THREE.Vector3(-2.05, 0.34, z * 1.05),
          new THREE.Vector3(-3.9, 0.54, z * 1.2),
        ],
        "#0891B2",
        "underfloor",
        z >= 0 ? 1 : -1,
        0.08,
        (idx * 0.19 + 0.08) % 1,
      );
    });

    // DRS Rear-Wing Slot Streamlines (3 lanes passing directly through rear wing slot!)
    [-0.3, 0, 0.3].forEach((z, idx) => {
      addStreamline(
        [
          new THREE.Vector3(3.6, 0.68, z),
          new THREE.Vector3(1.5, 0.74, z),
          new THREE.Vector3(-0.4, 0.98, z),
          new THREE.Vector3(-1.6, 0.92, z),
          new THREE.Vector3(-2.15, 0.94, z),
          new THREE.Vector3(-3.0, 1.12, z),
          new THREE.Vector3(-4.0, 1.32, z),
        ],
        "#0284C7",
        "drs",
        z >= 0 ? 1 : -1,
        0.95,
        (idx * 0.31) % 1,
      );
    });

    // Counter-rotating Wingtip Helical Vortices behind Rear Wing Endplates (Left & Right)
    for (const side of [-1, 1]) {
      const vortexPts: THREE.Vector3[] = [];
      for (let step = 0; step <= 18; step++) {
        const u = step / 18;
        const x = -2.02 - u * 2.15;
        const rad = 0.04 + u * 0.14;
        const angle = u * Math.PI * 3.6 * side;
        const y = 0.88 + u * 0.16 + Math.sin(angle) * rad;
        const z = side * 0.56 + Math.cos(angle) * rad;
        vortexPts.push(new THREE.Vector3(x, y, z));
      }
      addStreamline(vortexPts, "#1D4ED8", "vortex", side, 0.88, side > 0 ? 0.2 : 0.7);
    }

    // ==================== INTERACTIVE POINTER ORBIT + ZOOM ====================
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (ev: PointerEvent) => {
      isDragging = true;
      lastX = ev.clientX;
      lastY = ev.clientY;
      renderer.domElement.setPointerCapture(ev.pointerId);
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (!isDragging) return;
      const dx = ev.clientX - lastX;
      const dy = ev.clientY - lastY;
      lastX = ev.clientX;
      lastY = ev.clientY;
      orbitTargetRef.current.theta -= dx * 0.008;
      orbitTargetRef.current.phi = Math.max(0.32, Math.min(1.49, orbitTargetRef.current.phi - dy * 0.006));
      if (rafId === null) renderFrame(0, false);
    };

    const onPointerUp = (ev: PointerEvent) => {
      isDragging = false;
      if (renderer.domElement.hasPointerCapture(ev.pointerId)) {
        renderer.domElement.releasePointerCapture(ev.pointerId);
      }
    };

    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      orbitTargetRef.current.radius = Math.max(3.6, Math.min(10.5, orbitTargetRef.current.radius + ev.deltaY * 0.004));
      if (rafId === null) renderFrame(0, false);
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("wheel", onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 300);
      const h = Math.max(container.clientHeight, 300);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (rafId === null) renderFrame(0, false);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    // ==================== 60 / 120 HZ WAVE 9 LIFECYCLE LOOP ====================
    const reducedMotionQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    let prefersReducedMotion = reducedMotionQuery?.matches ?? false;
    let isDocHidden = typeof document !== "undefined" ? document.hidden : false;
    let isInViewport = true;
    let rafId: number | null = null;
    let simTime = 0;
    let prevTs: number | null = null;
    let drsAngleCur = 0;
    const fpsWindow = createFpsWindow(performance.now());
    const scratchPt = new THREE.Vector3();

    const colCobalt = new THREE.Color("#1D4ED8");
    const colCyan = new THREE.Color("#0891B2");
    const colCrimson = new THREE.Color("#DC2626");
    const colWhite = new THREE.Color("#F8FAFC");
    const colDrsCyan = new THREE.Color("#0EA5E9");

    const setFpsPillState = (text: string, state: "live" | "paused") => {
      const el = fpsPillRef.current;
      if (!el) return;
      el.textContent = text;
      el.dataset.state = state;
    };

    const renderFrame = (dt: number, advanceAnim: boolean) => {
      if (advanceAnim) {
        simTime += dt;
      }

      const { setup: curSetup, aero: curAero, showStreamlines: visLines, showCpMap: visCp } = stateRef.current;
      const speedNorm = curSetup.speed_kmh / 280.0;
      const stalled = curAero.porpoising_stall_active;

      // Smooth damped camera interpolation (frame-rate-independent exponential smoothing)
      const curO = orbitCurrentRef.current;
      const tgtO = orbitTargetRef.current;
      const lerpFactor = advanceAnim ? 1 - Math.exp(-7 * dt) : 1;
      curO.theta += (tgtO.theta - curO.theta) * lerpFactor;
      curO.phi += (tgtO.phi - curO.phi) * lerpFactor;
      curO.radius += (tgtO.radius - curO.radius) * lerpFactor;
      curO.target[0] += (tgtO.target[0] - curO.target[0]) * lerpFactor;
      curO.target[1] += (tgtO.target[1] - curO.target[1]) * lerpFactor;
      curO.target[2] += (tgtO.target[2] - curO.target[2]) * lerpFactor;

      camera.position.set(
        curO.target[0] + curO.radius * Math.sin(curO.phi) * Math.cos(curO.theta),
        curO.target[1] + curO.radius * Math.cos(curO.phi),
        curO.target[2] + curO.radius * Math.sin(curO.phi) * Math.sin(curO.theta),
      );
      camera.lookAt(curO.target[0], curO.target[1], curO.target[2]);

      // Ride height + Floor Rake + Live Porpoising Vertical Bounce (< 18 mm!)
      const rideLift = ((curSetup.ride_height_mm - 15.0) / 45.0) * 0.16;
      const porpoiseBounce = prefersReducedMotion
        ? 0
        : stalled
          ? Math.sin(simTime * curAero.porpoising_freq_hz * Math.PI * 2) * 0.032
          : Math.sin(simTime * 3.0) * 0.002;
      chassisGroup.position.y = rideLift + porpoiseBounce;
      chassisGroup.rotation.z = -(curSetup.rake_deg * Math.PI) / 180 * 1.4;
      carRoot.rotation.y = (curSetup.yaw_deg * Math.PI) / 180;

      // Front wing flap pitch actuation
      fwFlapPivot.rotation.z = -0.1 - (curSetup.front_wing_deg / 18.0) * 0.34;

      // Rear wing DRS smooth flap actuation
      const drsTargetAngle = curSetup.drs_open ? 0.56 : -0.22 - (curSetup.rear_wing_deg / 24.0) * 0.25;
      drsAngleCur += (drsTargetAngle - drsAngleCur) * (advanceAnim ? 1 - Math.exp(-10 * dt) : 1);
      drsPivot.rotation.z = drsAngleCur;
      rwMain.rotation.z = -0.08 - (curSetup.rear_wing_deg / 24.0) * 0.14;

      // Rotate wheels & scroll rolling-road belt stripes proportional to speed
      if (advanceAnim) {
        const wheelAngularVel = speedNorm * 14.0;
        for (const w of wheels) {
          w.rotation.z += wheelAngularVel * dt;
        }
        for (const s of stripes) {
          s.position.x -= speedNorm * 7.5 * dt;
          if (s.position.x < -5.6) s.position.x += 11.9;
        }
      }

      // Live Cp Surface Pressure Map tinting (crisp Cobalt -> Suction Cyan -> Stall Crimson, zero muddy violet)
      const suctionStrength = Math.min(1, Math.abs(curAero.underfloor_suction_cp_min) / 3.0);
      if (visCp) {
        fwMat.color.copy(curSetup.front_wing_deg > 14 ? colCrimson : colCobalt);
        sidepodMat.color.lerpColors(colCobalt, colCyan, suctionStrength);
        diffuserMat.color.copy(stalled ? colCrimson : colCyan);
        rwMainMat.color.copy(curSetup.rear_wing_deg > 19 ? colCrimson : colCobalt);
        drsFlapMat.color.copy(curSetup.drs_open ? colDrsCyan : colCobalt);
        bodyBaseMat.color.set("#F4F8FC");
      } else {
        fwMat.color.set("#1D4ED8");
        sidepodMat.color.set("#E2E8F0");
        diffuserMat.color.set("#334155");
        rwMainMat.color.set("#1D4ED8");
        drsFlapMat.color.set("#0F172A");
        bodyBaseMat.color.copy(colWhite);
      }

      // Underfloor suction glow pulse
      suctionGlowMat.color.copy(stalled ? colCrimson : colCyan);
      suctionGlowMat.opacity = stalled
        ? 0.22 + 0.18 * Math.abs(Math.sin(simTime * 11))
        : 0.12 + 0.26 * suctionStrength;

      // Streamlines & tracer particle velocity + stall/DRS visual response
      streamlinesGroup.visible = visLines;
      if (visLines) {
        for (const item of streamlineItems) {
          const rawPhase = item.basePhase + simTime * (0.42 * speedNorm);
          const wrapped = ((rawPhase % 1.0) + 1.0) % 1.0;
          const tVal = Math.max(0.0005, Math.min(0.9995, wrapped));
          item.curve.getPointAt(tVal, scratchPt);
          if (item.zone === "underfloor" && stalled) {
            scratchPt.y += Math.sin(simTime * 22 + tVal * 16) * 0.045;
          }
          if (item.zone === "drs" && curSetup.drs_open && scratchPt.x < -2.0) {
            scratchPt.y -= (Math.abs(scratchPt.x + 2.0) / 2.0) * 0.28;
          }
          item.tracer.position.copy(scratchPt);

          const lineMat = item.line.material as THREE.LineBasicMaterial;
          const tracerMat = item.tracer.material as THREE.MeshBasicMaterial;
          if (item.zone === "underfloor") {
            const c = stalled ? colCrimson : colCyan;
            lineMat.color.copy(c);
            tracerMat.color.copy(c);
          } else if (item.zone === "drs") {
            const c = curSetup.drs_open ? colDrsCyan : colCobalt;
            lineMat.color.copy(c);
            tracerMat.color.copy(c);
          } else if (item.zone === "vortex") {
            const c = curSetup.drs_open ? colDrsCyan : colCrimson;
            lineMat.color.copy(c);
            tracerMat.color.copy(c);
            lineMat.opacity = curSetup.drs_open ? 0.35 : 0.72;
          }
        }
      }

      renderer.render(scene, camera);
    };

    const animate = (now: number) => {
      if (
        !shouldRunRenderLoop({
          hidden: isDocHidden,
          inViewport: isInViewport,
          userPaused: pausedRef.current,
          reducedMotion: prefersReducedMotion,
        })
      ) {
        rafId = null;
        prevTs = null;
        return;
      }
      rafId = window.requestAnimationFrame(animate);
      const dt = prevTs === null ? 0 : Math.min(clampFrameDelta(now, prevTs, 0.05), 0.05);
      prevTs = now;

      renderFrame(dt, true);

      const fpsText = recordFpsFrame(fpsWindow, now, 500);
      if (fpsText) {
        setFpsPillState(fpsText, "live");
      }
    };

    const syncLoop = () => {
      const active = shouldRunRenderLoop({
        hidden: isDocHidden,
        inViewport: isInViewport,
        userPaused: pausedRef.current,
        reducedMotion: prefersReducedMotion,
      });
      if (active) {
        if (rafId === null) {
          prevTs = null;
          fpsWindow.frames = 0;
          fpsWindow.windowStartMs = performance.now();
          setFpsPillState(`${fpsWindow.lastFps} FPS | ${fpsWindow.lastFrameMs.toFixed(1)} ms`, "live");
          rafId = window.requestAnimationFrame(animate);
        }
      } else {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        prevTs = null;
        setFpsPillState(prefersReducedMotion ? labelsRef.current.reduced : labelsRef.current.paused, "paused");
        if (!isDocHidden && isInViewport) {
          renderFrame(0, false);
        }
      }
    };

    syncLoopRef.current = syncLoop;
    renderOnceRef.current = () => {
      if (rafId === null && !isDocHidden && isInViewport) {
        renderFrame(0, false);
      }
    };

    const onVisibilityChange = () => {
      isDocHidden = document.hidden;
      syncLoop();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[entries.length - 1];
          if (!entry) return;
          isInViewport = entry.isIntersecting;
          syncLoop();
        },
        { threshold: 0.05 },
      );
      intersectionObserver.observe(container);
    }

    const onReducedMotionChange = (ev: MediaQueryListEvent) => {
      prefersReducedMotion = ev.matches;
      syncLoop();
    };
    reducedMotionQuery?.addEventListener("change", onReducedMotionChange);

    renderFrame(0, false);
    syncLoop();

    return () => {
      syncLoopRef.current = null;
      renderOnceRef.current = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      intersectionObserver?.disconnect();
      reducedMotionQuery?.removeEventListener("change", onReducedMotionChange);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("wheel", onWheel);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      container.replaceChildren();
    };
  }, []);

  return (
    <div className="tunnel-viewport-card">
      <div className="tunnel-hud-top">
        <div className="camera-pills" role="group" aria-label="Wind tunnel camera views">
          <span className="camera-prefix">
            <CameraIcon size={14} />
          </span>
          <button
            type="button"
            className={`hud-btn ${cameraMode === "iso" ? "hud-btn-active" : ""}`}
            onClick={() => handleCameraPreset("iso")}
          >
            {t.camIso}
          </button>
          <button
            type="button"
            className={`hud-btn ${cameraMode === "diffuser" ? "hud-btn-active" : ""}`}
            onClick={() => handleCameraPreset("diffuser")}
          >
            {t.camDiffuser}
          </button>
          <button
            type="button"
            className={`hud-btn ${cameraMode === "side" ? "hud-btn-active" : ""}`}
            onClick={() => handleCameraPreset("side")}
          >
            {t.camSide}
          </button>
        </div>

        <div className="overlay-toggles">
          <button
            type="button"
            className={`hud-chip ${showStreamlines ? "hud-chip-on" : ""}`}
            onClick={() => setShowStreamlines((v) => !v)}
          >
            {t.toggleStreamlines}
          </button>
          <button
            type="button"
            className={`hud-chip ${showCpMap ? "hud-chip-on" : ""}`}
            onClick={() => setShowCpMap((v) => !v)}
          >
            {t.toggleCpMap}
          </button>
          {onTogglePause && (
            <button
              type="button"
              className={`hud-chip ${paused ? "hud-chip-on" : ""}`}
              onClick={onTogglePause}
              aria-pressed={paused}
              title="Space"
            >
              {paused ? t.hudPlay : t.hudPause}
            </button>
          )}
          <button
            type="button"
            className="hud-chip"
            onClick={() => {
              handleCameraPreset("iso");
              onResetCamera?.();
            }}
            title="R"
          >
            {t.hudResetCam}
          </button>
          {!webglFailed && (
            <span
              ref={fpsPillRef}
              className="stage-fps-pill"
              data-testid="stage-fps-pill"
              data-state="live"
              aria-live="off"
            >
              60 FPS | 16.7 ms
            </span>
          )}
          <span className="renderer-badge">{webglFailed ? t.svgFallbackMode : t.webglMode}</span>
        </div>
      </div>

      <div className="tunnel-canvas-wrap">
        {webglFailed ? (
          <SvgWindTunnelFallback
            setup={setup}
            aero={aero}
            showStreamlines={showStreamlines}
            showCpMap={showCpMap}
            t={t}
          />
        ) : (
          <div ref={hostRef} className="webgl-canvas-host" aria-label="3D Aerodynamic Wind Tunnel Viewport" />
        )}

        {/* Live Telemetry HUD Strip Overlay */}
        <div className="tunnel-hud-bottom">
          <div className="cp-scale-bar">
            <span className="cp-scale-label">Cp -2.8 SUCTION</span>
            <span className="cp-scale-gradient" />
            <span className="cp-scale-label">Cp +1.0 STAGNATION</span>
          </div>
          <div className="hud-live-badges">
            <span className={`hud-status-pill ${setup.drs_open ? "pill-cyan" : "pill-slate"}`}>
              {setup.drs_open ? t.drsOpenLabel : t.drsClosedLabel}
            </span>
            <span className={`hud-status-pill ${aero.porpoising_stall_active ? "pill-crimson" : "pill-emerald"}`}>
              {`h=${setup.ride_height_mm.toFixed(1)}mm | Cp_min ${aero.underfloor_suction_cp_min.toFixed(2)}`}
            </span>
            <span className="orbit-hint-text">{t.orbitHint}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WindTunnel3D;
