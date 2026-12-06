/**
 * Wave 18 Living World & Interactive Actors — 3D Wind Tunnel Living Actors Builder
 * Builds and animates:
 * 1. Illuminated Wind-Tunnel Observation Gallery + Sculpted 3D Chief Aerodynamics Engineer
 *    (open bright smiling face, 3D eyes/catchlights, arched brows, back-tilted hair,
 *    acoustic aviation headset, navy flight-test polo & telemetry jacket, dual OLED screens)
 * 2. Articulated Titanium Smoke-Rake Injector Mast & 7-Stream Custom GLSL Smoke Plumes
 * 3. Gleaming Hydraulic Angle-of-Attack (AoA) Sting Actuator & Underbody Telescoping Rams
 * 4. Phase-Synced Wingtip Vortex Alert Rings, Emerald PIV Laser Sheet, Floor Calibration Grid,
 *    and Volumetric Supersonic Mach Shock Cone / Validation Sign-Off Halo.
 *
 * ZERO PointLights, ZERO per-frame allocations, 100% tracked in DisposableRegistry.
 */

import * as THREE from "three";
import type { DisposableRegistry, PbrTextureStack } from "./proceduralPbrFoundry";
import { mergeGeometriesSimple } from "../engines/formulaCarBuilder";
import type { TunnelChoreographyFrame } from "../engines/tunnelActivityDirector";

export interface LivingTunnelMaterials {
  brushedTitanium: PbrTextureStack;
  forgedCarbon: PbrTextureStack;
}

export interface LivingTunnelActorsHandle {
  readonly root: THREE.Group;
  readonly galleryGroup: THREE.Group;
  readonly engineerRoot: THREE.Group;
  readonly smokeRakeGroup: THREE.Group;
  readonly stingGroup: THREE.Group;
  readonly pivLaserGroup: THREE.Group;
  readonly vortexRingsGroup: THREE.Group;
  readonly machConeMesh: THREE.Mesh;
  readonly validationHaloGroup: THREE.Group;
  update: (
    frame: TunnelChoreographyFrame,
    dt: number,
    elapsedSec: number,
    speedNorm: number,
    isLightTheme: boolean,
  ) => void;
}

/**
 * Generates crisp procedural OLED telemetry display CanvasTexture (zero external URLs, CSP-safe).
 */
function createTelemetryScreenTexture(
  variant: "polar" | "piv",
  registry: DisposableRegistry,
): THREE.Texture {
  if (typeof document === "undefined") {
    const fallback = new THREE.DataTexture(new Uint8Array([14, 34, 58, 255]), 1, 1, THREE.RGBAFormat);
    fallback.needsUpdate = true;
    return registry.track(fallback);
  }

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    const fallback = new THREE.DataTexture(new Uint8Array([14, 34, 58, 255]), 1, 1, THREE.RGBAFormat);
    fallback.needsUpdate = true;
    return registry.track(fallback);
  }

  // Deep motorsport telemetry console backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, 320);
  bg.addColorStop(0, "#071426");
  bg.addColorStop(1, "#0b1e36");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 320);

  // Subtle metric grid
  ctx.strokeStyle = "rgba(56, 189, 248, 0.16)";
  ctx.lineWidth = 1;
  for (let x = 24; x < 512; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 46);
    ctx.lineTo(x, 286);
    ctx.stroke();
  }
  for (let y = 56; y < 290; y += 36) {
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(492, y);
    ctx.stroke();
  }

  // Top header bar
  ctx.fillStyle = variant === "polar" ? "rgba(34, 211, 238, 0.22)" : "rgba(16, 185, 129, 0.22)";
  ctx.fillRect(14, 12, 484, 30);
  ctx.fillStyle = variant === "polar" ? "#67e8f9" : "#6ee7b7";
  ctx.font = "bold 16px monospace";
  ctx.fillText(
    variant === "polar" ? "LIFT / DRAG POLAR  |  MACH 0.84" : "PIV LASER VELOCIMETRY  |  AOA MAP",
    24,
    33,
  );

  if (variant === "polar") {
    // Primary Cl/Cd polar curve (cyan)
    ctx.strokeStyle = "#22d3ee";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(36, 252);
    ctx.bezierCurveTo(140, 230, 240, 145, 456, 76);
    ctx.stroke();

    // Secondary DRS open curve (amber)
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(36, 266);
    ctx.bezierCurveTo(160, 248, 280, 184, 460, 122);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active operating marker
    ctx.fillStyle = "#34d399";
    ctx.beginPath();
    ctx.arc(312, 132, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();

    // KPI readout pills at bottom
    const chips = [
      { k: "CL", v: "3.42", c: "#22d3ee" },
      { k: "CD", v: "0.89", c: "#fbbf24" },
      { k: "L/D", v: "3.84", c: "#34d399" },
      { k: "Cp_min", v: "-2.74", c: "#38bdf8" },
    ];
    chips.forEach((ch, i) => {
      const bx = 20 + i * 120;
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(bx, 258, 110, 44);
      ctx.strokeStyle = ch.c;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, 258, 110, 44);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "bold 11px monospace";
      ctx.fillText(ch.k, bx + 8, 274);
      ctx.fillStyle = ch.c;
      ctx.font = "bold 17px monospace";
      ctx.fillText(ch.v, bx + 8, 294);
    });
  } else {
    // PIV velocity field heatmap gradient blob
    const heat = ctx.createRadialGradient(246, 155, 16, 246, 155, 175);
    heat.addColorStop(0, "rgba(16, 185, 129, 0.72)");
    heat.addColorStop(0.45, "rgba(34, 211, 238, 0.42)");
    heat.addColorStop(0.8, "rgba(245, 158, 11, 0.25)");
    heat.addColorStop(1, "rgba(7, 20, 38, 0.0)");
    ctx.fillStyle = heat;
    ctx.fillRect(24, 54, 464, 196);

    // Crisp velocity vector field arrows
    ctx.strokeStyle = "#6ee7b7";
    ctx.lineWidth = 2;
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 10; col++) {
        const vx = 44 + col * 44;
        const vy = 74 + row * 38;
        const swirl = Math.sin(col * 0.55 + row * 0.7) * 8;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        ctx.lineTo(vx + 24, vy + swirl);
        ctx.lineTo(vx + 18, vy + swirl - 4);
        ctx.moveTo(vx + 24, vy + swirl);
        ctx.lineTo(vx + 18, vy + swirl + 4);
        ctx.stroke();
      }
    }

    // Bottom status bar
    ctx.fillStyle = "rgba(16, 185, 129, 0.2)";
    ctx.fillRect(20, 260, 472, 42);
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(20, 260, 472, 42);
    ctx.fillStyle = "#a7f3d0";
    ctx.font = "bold 15px monospace";
    ctx.fillText("WAKE VORTICITY LOCKED  |  532nm PIV SYNC OK", 34, 286);
  }

  // Outer crisp screen frame border
  ctx.strokeStyle = variant === "polar" ? "#22d3ee" : "#34d399";
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 508, 316);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return registry.track(tex);
}

/**
 * Custom GLSL ShaderMaterial for the 7-stream Titanium Smoke-Rake ribbons:
 * - Animated laminar wisps gliding from the upstream rake nozzles
 * - Vertex AoA pitch lift + trailing wake helical vortex swirl in High-AoA Sweep
 * - Dynamic emerald laser-sheet scattering highlight at exact uPivLaserX intersection!
 */
function createSmokeRakePlumeMaterial(registry: DisposableRegistry): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSpeedNorm: { value: 1.0 },
      uSmokeIntensity: { value: 1.0 },
      uTurbulence: { value: 0.08 },
      uColorMix: { value: 0.0 },
      uAoAPitch: { value: 0.0 },
      uPivLaserX: { value: 0.0 },
      uPivLaserIntensity: { value: 0.0 },
      uLightTheme: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aStreamIdx;
      attribute float aPhase;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vStreamIdx;
      varying float vPhase;
      varying float vWakeMask;

      uniform float uTime;
      uniform float uSpeedNorm;
      uniform float uTurbulence;
      uniform float uAoAPitch;

      void main() {
        vUv = uv;
        vStreamIdx = aStreamIdx;
        vPhase = aPhase;

        vec3 pos = position;
        // Distance downstream from smoke rake (x = +2.84 -> -3.85)
        float downMask = smoothstep(2.65, -0.4, pos.x);
        float wakeMask = smoothstep(-0.6, -2.5, pos.x);
        vWakeMask = wakeMask;

        // Smooth AoA deflection curve lifting smoke plumes over pitched test vehicle
        float aoaLift = uAoAPitch * (1.25 * downMask + 1.45 * wakeMask);
        pos.y += aoaLift;

        // Energetic helical vortex shedding in wake during High-AoA Sweep
        float swirlFreq = 5.4 + uSpeedNorm * 2.2;
        float theta = pos.x * 2.6 + uTime * swirlFreq + aStreamIdx * 1.15;
        float amp = uTurbulence * (0.016 * downMask + 0.095 * wakeMask);
        pos.y += sin(theta) * amp;
        pos.z += cos(theta) * amp * 1.15;

        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vStreamIdx;
      varying float vPhase;
      varying float vWakeMask;

      uniform float uTime;
      uniform float uSpeedNorm;
      uniform float uSmokeIntensity;
      uniform float uTurbulence;
      uniform float uColorMix;
      uniform float uPivLaserX;
      uniform float uPivLaserIntensity;
      uniform float uLightTheme;

      void main() {
        // Soft ribbon cross-section gaussian core
        float crossCore = 1.0 - abs(vUv.y - 0.5) * 2.0;
        crossCore = pow(max(crossCore, 0.0), 1.45);

        // Smooth longitudinal flow pulses gliding from nozzle (u=0) -> wake (u=1)
        float flowScroll = vUv.x * 7.5 - uTime * (1.6 + uSpeedNorm * 2.3) + vPhase * 6.283;
        float wisp = 0.52 + 0.48 * sin(flowScroll);
        float finePulse = 0.72 + 0.28 * sin(flowScroll * 2.3 + vStreamIdx);

        // Fade smoothly right at nozzle emergence & far wake tail
        float edgeFade = smoothstep(0.0, 0.04, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));

        // Base smoke palette: crisp cyan-white laminar -> amber-cyan high-AoA -> emerald PIV/validated
        vec3 colLaminar = mix(vec3(0.42, 0.94, 1.0), vec3(0.92, 0.99, 1.0), crossCore * 0.65);
        vec3 colVortex = mix(vec3(0.18, 0.85, 1.0), vec3(1.0, 0.72, 0.24), vWakeMask * 0.78 + uTurbulence * 0.22);
        vec3 colEmerald = mix(vec3(0.16, 0.95, 0.74), vec3(0.82, 1.0, 0.94), crossCore * 0.55);

        vec3 baseCol = uColorMix < 0.5
          ? mix(colLaminar, colVortex, uColorMix * 2.0)
          : mix(colVortex, colEmerald, (uColorMix - 0.5) * 2.0);

        // Razor-sharp 532nm emerald PIV laser intersection flash on smoke ribbons!
        float laserDist = abs(vWorldPos.x - uPivLaserX);
        float laserHit = exp(-laserDist * laserDist * 28.0) * uPivLaserIntensity;
        baseCol = mix(baseCol, vec3(0.28, 1.0, 0.66) * 1.45, clamp(laserHit, 0.0, 1.0));

        // Darken slightly in light Schlieren theme for crisp readability
        if (uLightTheme > 0.5) {
          baseCol *= 0.72;
        }

        float alpha = crossCore * edgeFade * (0.34 + 0.52 * wisp * finePulse) * uSmokeIntensity;
        alpha = clamp(alpha + laserHit * 0.45 * crossCore, 0.0, 0.94);

        gl_FragColor = vec4(baseCol, alpha);
      }
    `,
  });
  mat.userData.tvtCustomShader = "smoke-rake-plumes";
  return registry.track(mat);
}

/**
 * Custom GLSL ShaderMaterial for the sweeping 532nm Emerald PIV Laser Sheet.
 */
function createPivLaserSheetMaterial(registry: DisposableRegistry): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uIntensity;

      void main() {
        // Fan cone shape widening from top emitter (v=1) to rolling-road deck (v=0)
        float halfWidth = mix(0.49, 0.08, vUv.y);
        float xNorm = abs(vUv.x - 0.5) / max(halfWidth, 0.001);
        float beamMask = 1.0 - smoothstep(0.65, 1.0, xNorm);

        // High-frequency PIV seeded particle scintillation & scanline shimmer
        float scan = 0.72 + 0.28 * sin(vUv.y * 46.0 - uTime * 9.0);
        float spark = 0.8 + 0.2 * sin(vUv.x * 75.0 + vUv.y * 40.0 + uTime * 11.0);
        float floorBoost = exp(-vUv.y * 9.5) * 0.75;

        vec3 col = mix(vec3(0.06, 0.92, 0.55), vec3(0.65, 1.0, 0.84), floorBoost + (1.0 - xNorm) * 0.28);
        float alpha = beamMask * (0.20 * scan * spark + floorBoost * 0.45) * uIntensity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.82));
      }
    `,
  });
  mat.userData.tvtCustomShader = "piv-laser-sheet";
  return registry.track(mat);
}

/**
 * Custom GLSL ShaderMaterial for the Supersonic Mach Shock Cone / Pressure Contour Envelope.
 */
function createMachShockConeMaterial(registry: DisposableRegistry): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uValidationMix: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      uniform float uTime;
      uniform float uIntensity;
      uniform float uValidationMix;

      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 2.1);
        float wave = 0.5 + 0.5 * sin(vUv.y * 28.0 + uTime * 5.2);
        float contourBand = smoothstep(0.76, 0.96, wave);
        float fadeEnds = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.82, 1.0, vUv.y));

        vec3 cyanAmber = mix(vec3(0.14, 0.84, 1.0), vec3(0.98, 0.68, 0.22), contourBand * 0.55);
        vec3 emeraldValid = mix(vec3(0.10, 0.90, 0.62), vec3(0.56, 1.0, 0.85), contourBand * 0.65);
        vec3 col = mix(cyanAmber, emeraldValid, uValidationMix);

        float alpha = (fresnel * 0.42 + contourBand * 0.18) * fadeEnds * uIntensity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.56));
      }
    `,
  });
  mat.userData.tvtCustomShader = "mach-shock-cone";
  return registry.track(mat);
}

/**
 * Builds the 7-stream merged smoke-rake BufferGeometry originating directly at each nozzle tip.
 */
function buildSmokeRakePlumesGeometry(
  nozzlePositions: readonly THREE.Vector3[],
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const aStreamIdx: number[] = [];
  const aPhase: number[] = [];
  const indices: number[] = [];

  const segs = 36;
  const upRef = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const sideVec = new THREE.Vector3();
  const binorm = new THREE.Vector3();
  const pt = new THREE.Vector3();

  let vertCursor = 0;

  nozzlePositions.forEach((nozzle, idx) => {
    const z0 = nozzle.z;
    const y0 = nozzle.y;
    // Shape each smoke stream around the Formula car profile (+X nose -> -X diffuser/rear wing)
    const centerFactor = Math.exp(-(z0 * z0) / 0.28);
    const crestY = Math.max(y0 + 0.06, 0.36 + centerFactor * 0.72 + (y0 - 0.35) * 0.48);
    const rearY = Math.max(y0 + 0.14, 0.62 + centerFactor * 0.50);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(nozzle.x, y0, z0),
      new THREE.Vector3(2.15, y0 + 0.05 + centerFactor * 0.08, z0 * 0.98),
      new THREE.Vector3(1.10, Math.max(y0 + 0.10, crestY * 0.78), z0 * 1.02),
      new THREE.Vector3(-0.05, crestY, z0 * 0.94),
      new THREE.Vector3(-1.25, Math.max(y0 + 0.12, crestY - 0.08), z0 * 0.88),
      new THREE.Vector3(-2.35, rearY, z0 * 0.84),
      new THREE.Vector3(-3.80, rearY + 0.22, z0 * 0.90),
    ]);

    const halfW = 0.024;
    const phase = (idx * 0.17) % 1.0;

    // Crossed ribbon pair so smoke streams stay volumetric from both side and top cameras
    for (let sheet = 0; sheet < 2; sheet++) {
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        curve.getPoint(u, pt);
        curve.getTangent(u, tangent).normalize();
        sideVec.crossVectors(tangent, upRef).normalize();
        binorm.crossVectors(sideVec, tangent).normalize();

        const dir = sheet === 0 ? sideVec : binorm;
        const spreadW = halfW * (0.75 + u * 0.85);

        positions.push(
          pt.x - dir.x * spreadW,
          pt.y - dir.y * spreadW,
          pt.z - dir.z * spreadW,
          pt.x + dir.x * spreadW,
          pt.y + dir.y * spreadW,
          pt.z + dir.z * spreadW,
        );
        uvs.push(u, 0, u, 1);
        aStreamIdx.push(idx, idx);
        aPhase.push(phase, phase);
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
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute("aStreamIdx", new THREE.Float32BufferAttribute(aStreamIdx, 1));
  geo.setAttribute("aPhase", new THREE.Float32BufferAttribute(aPhase, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the Sculpted 3D Chief Aerodynamics Engineer with guaranteed open bright smiling face,
 * back-tilted hair NEVER covering the forehead/eyes, distinct 3D eyes + catchlights,
 * arched eyebrows, acoustic aviation headset, navy flight-test polo & telemetry jacket,
 * and articulated head/arms/torso pivots.
 */
function buildChiefAeroEngineer(registry: DisposableRegistry): {
  root: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  eyeGroup: THREE.Group;
  leftShoulderPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  rightShoulderPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  headsetLedMat: THREE.MeshBasicMaterial;
} {
  const root = new THREE.Group();
  root.name = "chief-aerodynamics-engineer";

  // Calibrated PBR + subtle warm face luminance (ZERO PointLights!)
  const skinMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#f4cab0",
      emissive: "#52321e",
      emissiveIntensity: 0.24,
      roughness: 0.50,
      metalness: 0.02,
    }),
  );
  const hairMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#221a16",
      roughness: 0.72,
      metalness: 0.05,
    }),
  );
  const scleraMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#ffffff",
      emissive: "#e2ecf8",
      emissiveIntensity: 0.34,
      roughness: 0.18,
      metalness: 0.0,
    }),
  );
  const irisMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#1a2332",
      roughness: 0.15,
      metalness: 0.1,
    }),
  );
  const catchlightMat = registry.track(
    new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
  );
  const lipMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#c96c60",
      emissive: "#3a1612",
      emissiveIntensity: 0.18,
      roughness: 0.45,
      metalness: 0.0,
    }),
  );
  const poloMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#1e3f6e",
      emissive: "#0d1f3a",
      emissiveIntensity: 0.18,
      roughness: 0.62,
      metalness: 0.08,
    }),
  );
  const jacketMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#142640",
      emissive: "#0a1728",
      emissiveIntensity: 0.14,
      roughness: 0.46,
      metalness: 0.18,
    }),
  );
  const trimPipingMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#38bdf8",
      emissive: "#0ea5e9",
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.4,
    }),
  );
  const headsetMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#1e293b",
      roughness: 0.34,
      metalness: 0.62,
    }),
  );
  const headsetLedMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#22d3ee").multiplyScalar(1.35),
      toneMapped: false,
    }),
  );
  const badgeMat = registry.track(
    new THREE.MeshBasicMaterial({ color: "#e0f2fe" }),
  );

  // Seated pelvis & lap base (tucked cleanly behind telemetry console)
  const lowerGeos: THREE.BufferGeometry[] = [];
  const pelvisGeo = new THREE.CylinderGeometry(0.165, 0.185, 0.24, 14);
  pelvisGeo.translate(0, 0.46, -0.02);
  lowerGeos.push(pelvisGeo);
  for (const sx of [-0.095, 0.095]) {
    const thigh = new THREE.CylinderGeometry(0.072, 0.064, 0.38, 12);
    thigh.rotateX(Math.PI / 2);
    thigh.translate(sx, 0.42, 0.14);
    lowerGeos.push(thigh);
  }
  const lowerBody = new THREE.Mesh(registry.track(mergeGeometriesSimple(lowerGeos)), jacketMat);
  root.add(lowerBody);

  // Articulated upper torso pivot (for natural breathing & leaning toward monitors)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.56, -0.02);
  root.add(torsoPivot);

  // Navy Flight-Test Polo inner chest & folded collar
  const poloGeos: THREE.BufferGeometry[] = [];
  const chestCore = new THREE.CylinderGeometry(0.188, 0.155, 0.44, 16);
  chestCore.scale(1.16, 1.0, 0.72);
  chestCore.translate(0, 0.23, 0.01);
  poloGeos.push(chestCore);

  const collar = new THREE.CylinderGeometry(0.088, 0.105, 0.068, 16);
  collar.translate(0, 0.46, 0.0);
  poloGeos.push(collar);
  torsoPivot.add(new THREE.Mesh(registry.track(mergeGeometriesSimple(poloGeos)), poloMat));

  // Tailored open-front Telemetry Jacket flanks & structured shoulder pads
  const jacketGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const flank = new THREE.BoxGeometry(0.125, 0.43, 0.23);
    flank.translate(sx * 0.135, 0.225, -0.005);
    jacketGeos.push(flank);

    const lapel = new THREE.BoxGeometry(0.052, 0.32, 0.036);
    lapel.rotateZ(sx * -0.14);
    lapel.translate(sx * 0.082, 0.28, 0.122);
    jacketGeos.push(lapel);

    const shoulderPad = new THREE.SphereGeometry(0.072, 12, 10);
    shoulderPad.scale(1.05, 0.82, 0.90);
    shoulderPad.translate(sx * 0.188, 0.39, 0.0);
    jacketGeos.push(shoulderPad);
  }
  const backPanel = new THREE.BoxGeometry(0.36, 0.44, 0.08);
  backPanel.translate(0, 0.23, -0.10);
  jacketGeos.push(backPanel);
  torsoPivot.add(new THREE.Mesh(registry.track(mergeGeometriesSimple(jacketGeos)), jacketMat));

  // Cyan telemetry piping strips + laminated Aero Lead ID badge on left chest
  const pipingGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const strip = new THREE.BoxGeometry(0.016, 0.36, 0.016);
    strip.translate(sx * 0.108, 0.25, 0.128);
    pipingGeos.push(strip);
  }
  const zipLine = new THREE.BoxGeometry(0.018, 0.28, 0.014);
  zipLine.translate(0, 0.30, 0.136);
  pipingGeos.push(zipLine);
  torsoPivot.add(new THREE.Mesh(registry.track(mergeGeometriesSimple(pipingGeos)), trimPipingMat));

  const idBadge = new THREE.Mesh(registry.track(new THREE.BoxGeometry(0.068, 0.044, 0.010)), badgeMat);
  idBadge.position.set(0.12, 0.31, 0.132);
  torsoPivot.add(idBadge);

  // Sculpted neck
  const neck = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.052, 0.064, 0.105, 14)),
    skinMat,
  );
  neck.position.set(0, 0.495, 0.004);
  torsoPivot.add(neck);

  // =========================================================================
  // SCULPTED HEAD, OPEN BRIGHT SMILING FACE, BACK-TILTED HAIR & HEADSET
  // =========================================================================
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.625, 0.010);
  torsoPivot.add(headPivot);

  // Head cranium (smooth oval proportion)
  const craniumGeo = registry.track(new THREE.SphereGeometry(0.142, 22, 18));
  craniumGeo.scale(0.92, 1.06, 0.96);
  const headMesh = new THREE.Mesh(craniumGeo, skinMat);
  headPivot.add(headMesh);

  // Sculpted Nose (+Z face completely unobstructed!)
  const noseGeo = registry.track(new THREE.ConeGeometry(0.020, 0.048, 10));
  noseGeo.rotateX(Math.PI * 0.44);
  const noseMesh = new THREE.Mesh(noseGeo, skinMat);
  noseMesh.position.set(0, -0.010, 0.140);
  headPivot.add(noseMesh);

  // BACK-TILTED HAIR (CRITICAL: thetaLength = 0.46*PI <= 0.5*PI, tilted back rotX = -0.60, z = -0.045
  // so forehead, brows, eyes, nose, and smiling mouth at +Z are 100% OPEN & BRIGHT!)
  const hairCapGeo = new THREE.SphereGeometry(0.152, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.46);
  hairCapGeo.scale(0.95, 1.04, 0.98);
  hairCapGeo.rotateX(-0.62);
  hairCapGeo.translate(0, 0.032, -0.042);

  const hairBackGeo = new THREE.SphereGeometry(0.136, 16, 12);
  hairBackGeo.scale(0.95, 0.96, 0.85);
  hairBackGeo.translate(0, 0.002, -0.068);

  const leftTempleGeo = new THREE.SphereGeometry(0.056, 10, 8);
  leftTempleGeo.scale(0.55, 1.25, 0.92);
  leftTempleGeo.translate(-0.118, 0.022, -0.040);

  const rightTempleGeo = new THREE.SphereGeometry(0.056, 10, 8);
  rightTempleGeo.scale(0.55, 1.25, 0.92);
  rightTempleGeo.translate(0.118, 0.022, -0.040);

  const mergedHairGeo = registry.track(
    mergeGeometriesSimple([hairCapGeo, hairBackGeo, leftTempleGeo, rightTempleGeo]),
  );
  headPivot.add(new THREE.Mesh(mergedHairGeo, hairMat));

  // Distinct 3D Eyes (White Sclera + Dark Iris + Bright White Catchlight) inside blinking eyeGroup
  const eyeGroup = new THREE.Group();
  eyeGroup.position.set(0, 0.018, 0.122);
  headPivot.add(eyeGroup);

  const scleraGeo = registry.track(new THREE.SphereGeometry(0.021, 12, 10));
  const irisGeo = registry.track(new THREE.SphereGeometry(0.0128, 12, 10));
  const catchGeo = registry.track(new THREE.SphereGeometry(0.0052, 8, 8));

  for (const sx of [-1, 1]) {
    const ex = sx * 0.045;
    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.position.set(ex, 0, 0);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(ex, 0, 0.0135);
    eyeGroup.add(iris);

    const catchlight = new THREE.Mesh(catchGeo, catchlightMat);
    catchlight.position.set(ex + 0.0045, 0.0055, 0.0225);
    eyeGroup.add(catchlight);
  }

  // Expressive Arched Eyebrows
  const browGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const brow = new THREE.BoxGeometry(0.046, 0.011, 0.012);
    brow.rotateZ(sx * -0.14);
    brow.translate(sx * 0.046, 0.050, 0.126);
    browGeos.push(brow);
  }
  headPivot.add(new THREE.Mesh(registry.track(mergeGeometriesSimple(browGeos)), hairMat));

  // Warm Confident Smiling Mouth (upward-curved arc on +Z)
  const smileGeo = registry.track(new THREE.TorusGeometry(0.030, 0.0068, 8, 16, Math.PI * 0.78));
  const smileMesh = new THREE.Mesh(smileGeo, lipMat);
  smileMesh.rotation.z = Math.PI + Math.PI * 0.11; // opens upward into a genuine smile!
  smileMesh.position.set(0, -0.036, 0.130);
  headPivot.add(smileMesh);

  // Acoustic Aviation / Wind-Tunnel Telemetry Headset (over-head band + twin earcups + side boom mic)
  const headsetGeos: THREE.BufferGeometry[] = [];
  const bandGeo = new THREE.TorusGeometry(0.160, 0.014, 10, 24, Math.PI);
  bandGeo.translate(0, 0.016, -0.008);
  headsetGeos.push(bandGeo);

  for (const sx of [-1, 1]) {
    const cup = new THREE.CylinderGeometry(0.046, 0.044, 0.040, 16);
    cup.rotateZ(Math.PI / 2);
    cup.translate(sx * 0.144, 0.002, -0.008);
    headsetGeos.push(cup);
  }
  // Curved slender boom mic arm from left earcup to cheek corner (never blocks mouth!)
  const boomCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.144, -0.014, 0.002),
    new THREE.Vector3(-0.140, -0.042, 0.088),
    new THREE.Vector3(-0.072, -0.050, 0.138),
  ]);
  headsetGeos.push(new THREE.TubeGeometry(boomCurve, 12, 0.0055, 6, false));
  const micFoam = new THREE.SphereGeometry(0.013, 10, 8);
  micFoam.translate(-0.066, -0.050, 0.140);
  headsetGeos.push(micFoam);

  headPivot.add(new THREE.Mesh(registry.track(mergeGeometriesSimple(headsetGeos)), headsetMat));

  // Glowing cyan comms LED rings on headset earcups
  const ledRingGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const ring = new THREE.TorusGeometry(0.034, 0.0045, 8, 20);
    ring.rotateY(Math.PI / 2);
    ring.translate(sx * 0.165, 0.002, -0.008);
    ledRingGeos.push(ring);
  }
  headPivot.add(new THREE.Mesh(registry.track(mergeGeometriesSimple(ledRingGeos)), headsetLedMat));

  // =========================================================================
  // ARTICULATED LEFT & RIGHT ARMS + EXPRESSIVE HANDS
  // =========================================================================
  const buildArm = (side: -1 | 1) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * 0.20, 0.385, 0.005);
    torsoPivot.add(shoulderPivot);

    const upperArm = new THREE.Mesh(
      registry.track(new THREE.CylinderGeometry(0.054, 0.046, 0.26, 12)),
      jacketMat,
    );
    upperArm.position.set(0, -0.13, 0);
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.25, 0);
    shoulderPivot.add(elbowPivot);

    const forearm = new THREE.Mesh(
      registry.track(new THREE.CylinderGeometry(0.044, 0.036, 0.24, 12)),
      jacketMat,
    );
    forearm.position.set(0, -0.11, 0);
    elbowPivot.add(forearm);

    const cuff = new THREE.Mesh(
      registry.track(new THREE.CylinderGeometry(0.039, 0.039, 0.024, 12)),
      trimPipingMat,
    );
    cuff.position.set(0, -0.22, 0);
    elbowPivot.add(cuff);

    const hand = new THREE.Mesh(
      registry.track(new THREE.SphereGeometry(0.042, 12, 10)),
      skinMat,
    );
    hand.scale.set(0.85, 1.15, 0.65);
    hand.position.set(0, -0.265, 0.015);
    elbowPivot.add(hand);

    return { shoulderPivot, elbowPivot };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  return {
    root,
    torsoPivot,
    headPivot,
    eyeGroup,
    leftShoulderPivot: leftArm.shoulderPivot,
    leftElbowPivot: leftArm.elbowPivot,
    rightShoulderPivot: rightArm.shoulderPivot,
    rightElbowPivot: rightArm.elbowPivot,
    headsetLedMat,
  };
}

/**
 * Master Wave 18 Living World builder for Vortex CFD Aero Wind Tunnel.
 */
export function buildLivingTunnelActors(
  mats: LivingTunnelMaterials,
  registry: DisposableRegistry,
): LivingTunnelActorsHandle {
  const root = new THREE.Group();
  root.name = "wave18-living-tunnel-actors";

  // Shared high-craft PBR materials
  const titaniumMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#94a3b8",
      map: mats.brushedTitanium.map,
      normalMap: mats.brushedTitanium.normalMap,
      roughnessMap: mats.brushedTitanium.roughnessMap,
      metalness: 0.88,
      roughness: 0.24,
      envMapIntensity: 1.4,
    }),
  );
  const chromeRamMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#e2edf8",
      metalness: 0.96,
      roughness: 0.12,
      envMapIntensity: 1.65,
    }),
  );
  const carbonHousingMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#1e293b",
      map: mats.forgedCarbon.map,
      normalMap: mats.forgedCarbon.normalMap,
      roughnessMap: mats.forgedCarbon.roughnessMap,
      metalness: 0.42,
      roughness: 0.44,
    }),
  );
  const galleryInteriorMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#1a2942",
      emissive: "#0f213b",
      emissiveIntensity: 0.55,
      roughness: 0.62,
      metalness: 0.22,
    }),
  );
  const galleryGlassMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#93c5fd",
      transparent: true,
      opacity: 0.10,
      roughness: 0.08,
      metalness: 0.30,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const galleryBezelLedMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#22d3ee").multiplyScalar(1.35),
      toneMapped: false,
    }),
  );
  const gallerySoffitMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#e0f4ff").multiplyScalar(1.25),
      toneMapped: false,
    }),
  );

  // =========================================================================
  // 1. ILLUMINATED OBSERVATION GALLERY + DUAL TELEMETRY CONSOLE + CHIEF ENGINEER
  // =========================================================================
  const galleryGroup = new THREE.Group();
  galleryGroup.name = "illuminated-observation-gallery";
  // Positioned cleanly in -Z bay between portal arches x=-2.4 and x=0.0, angled toward car & ISO camera!
  galleryGroup.position.set(-1.18, 0.0, -2.66);
  galleryGroup.rotation.y = 0.26;
  root.add(galleryGroup);

  // Architectural plinth, side walls, roof hood & carbon desk (merged for low draw calls)
  const podCarbonGeos: THREE.BufferGeometry[] = [];
  const plinth = new THREE.BoxGeometry(2.06, 0.16, 1.10);
  plinth.translate(0, 0.08, 0);
  podCarbonGeos.push(plinth);

  const lowerWall = new THREE.BoxGeometry(2.02, 0.66, 0.12);
  lowerWall.translate(0, 0.49, 0.46);
  podCarbonGeos.push(lowerWall);

  const roofCap = new THREE.BoxGeometry(2.12, 0.14, 1.18);
  roofCap.translate(0, 2.04, 0.02);
  podCarbonGeos.push(roofCap);

  // Ergonomic telemetry console desk inside gallery
  const deskTop = new THREE.BoxGeometry(1.78, 0.06, 0.44);
  deskTop.translate(0, 0.80, 0.24);
  podCarbonGeos.push(deskTop);

  // High-back racing telemetry chair behind Engineer
  const seatBack = new THREE.BoxGeometry(0.46, 0.68, 0.09);
  seatBack.rotateX(-0.08);
  seatBack.translate(0, 0.96, -0.25);
  podCarbonGeos.push(seatBack);
  const seatPan = new THREE.BoxGeometry(0.48, 0.08, 0.44);
  seatPan.translate(0, 0.56, -0.06);
  podCarbonGeos.push(seatPan);

  const podCarbonMesh = new THREE.Mesh(
    registry.track(mergeGeometriesSimple(podCarbonGeos)),
    carbonHousingMat,
  );
  podCarbonMesh.castShadow = true;
  podCarbonMesh.receiveShadow = true;
  galleryGroup.add(podCarbonMesh);

  // Illuminated gallery interior backboard & side acoustics (gives warm contrast behind Engineer!)
  const interiorGeos: THREE.BufferGeometry[] = [];
  const backWall = new THREE.BoxGeometry(1.94, 1.82, 0.08);
  backWall.translate(0, 1.07, -0.50);
  interiorGeos.push(backWall);
  for (const sx of [-1, 1]) {
    const sideWall = new THREE.BoxGeometry(0.08, 1.82, 1.02);
    sideWall.translate(sx * 0.96, 1.07, -0.02);
    interiorGeos.push(sideWall);
  }
  galleryGroup.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(interiorGeos)), galleryInteriorMat),
  );

  // Brushed Titanium Window Mullion Frame & Console Bezels (merged -> 1 draw call!)
  const frameGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const post = new THREE.BoxGeometry(0.065, 1.24, 0.075);
    post.rotateX(-0.08);
    post.translate(sx * 0.98, 1.38, 0.51);
    frameGeos.push(post);
  }
  const topMullion = new THREE.BoxGeometry(2.04, 0.065, 0.085);
  topMullion.translate(0, 1.96, 0.56);
  frameGeos.push(topMullion);
  const botMullion = new THREE.BoxGeometry(2.04, 0.055, 0.085);
  botMullion.translate(0, 0.80, 0.46);
  frameGeos.push(botMullion);

  // Monitor stands flanking left & right of Engineer
  for (const sx of [-1, 1]) {
    const stand = new THREE.CylinderGeometry(0.022, 0.032, 0.18, 10);
    stand.translate(sx * 0.62, 0.90, 0.24);
    frameGeos.push(stand);
  }
  galleryGroup.add(new THREE.Mesh(registry.track(mergeGeometriesSimple(frameGeos)), titaniumMat));

  // Angled Smoked-Glass Observation Window (crystal-clear alpha so Engineer face pops!)
  const glassPane = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(1.90, 1.14)),
    galleryGlassMat,
  );
  glassPane.position.set(0, 1.38, 0.51);
  glassPane.rotation.x = -0.08;
  glassPane.renderOrder = 6;
  galleryGroup.add(glassPane);

  // Illuminated Interior Overhead Studio Soffit & Phase-Synced Top/Desk LED Bezel Bars
  const soffitStrip = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(1.78, 0.34)),
    gallerySoffitMat,
  );
  soffitStrip.rotation.x = Math.PI / 2;
  soffitStrip.position.set(0, 1.95, 0.06);
  galleryGroup.add(soffitStrip);

  const bezelLedGeos: THREE.BufferGeometry[] = [];
  const topLed = new THREE.BoxGeometry(1.98, 0.032, 0.036);
  topLed.translate(0, 2.02, 0.61);
  bezelLedGeos.push(topLed);
  const deskLed = new THREE.BoxGeometry(1.74, 0.022, 0.024);
  deskLed.translate(0, 0.82, 0.46);
  bezelLedGeos.push(deskLed);
  // Tactile illuminated console keyboard / Mach telemetry pad
  const padLed = new THREE.BoxGeometry(0.46, 0.012, 0.16);
  padLed.translate(0, 0.836, 0.22);
  bezelLedGeos.push(padLed);
  galleryGroup.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(bezelLedGeos)), galleryBezelLedMat),
  );

  // Dual Glowing Lift/Drag/Mach & PIV Telemetry Screens (angled flanking left & right of Engineer)
  const screenTexLeft = createTelemetryScreenTexture("polar", registry);
  const screenTexRight = createTelemetryScreenTexture("piv", registry);
  const screenMatLeft = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#ffffff",
      map: screenTexLeft,
      emissive: "#ffffff",
      emissiveMap: screenTexLeft,
      emissiveIntensity: 1.05,
      roughness: 0.22,
      metalness: 0.1,
      side: THREE.DoubleSide,
    }),
  );
  const screenMatRight = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#ffffff",
      map: screenTexRight,
      emissive: "#ffffff",
      emissiveMap: screenTexRight,
      emissiveIntensity: 1.05,
      roughness: 0.22,
      metalness: 0.1,
      side: THREE.DoubleSide,
    }),
  );

  const monitorGeo = registry.track(new THREE.BoxGeometry(0.48, 0.30, 0.022));
  const leftMonitor = new THREE.Mesh(monitorGeo, screenMatLeft);
  leftMonitor.position.set(-0.62, 1.04, 0.24);
  leftMonitor.rotation.set(-0.14, 0.24, 0);
  galleryGroup.add(leftMonitor);

  const rightMonitor = new THREE.Mesh(monitorGeo, screenMatRight);
  rightMonitor.position.set(0.62, 1.04, 0.24);
  rightMonitor.rotation.set(-0.14, -0.24, 0);
  galleryGroup.add(rightMonitor);

  // Mount Sculpted 3D Chief Aerodynamics Engineer centered between the two glowing monitors!
  const engineer = buildChiefAeroEngineer(registry);
  engineer.root.position.set(0, 0.16, -0.04);
  engineer.root.scale.setScalar(1.14);
  galleryGroup.add(engineer.root);

  // =========================================================================
  // 2. ARTICULATED TITANIUM SMOKE-RAKE INJECTOR MAST & 7-STREAM SMOKE PLUMES
  // =========================================================================
  const smokeRakeGroup = new THREE.Group();
  smokeRakeGroup.name = "titanium-smoke-rake-injector";
  root.add(smokeRakeGroup);

  const nozzleLedMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#67e8f9").multiplyScalar(1.5),
      toneMapped: false,
    }),
  );

  const rakeStructGeos: THREE.BufferGeometry[] = [];
  // Floor motorized transverse rail at x = +2.58 (clearly visible upstream of front wing!)
  const railBase = new THREE.BoxGeometry(0.16, 0.045, 2.38);
  railBase.translate(2.58, 0.022, -0.08);
  rakeStructGeos.push(railBase);

  // Vertical streamlined titanium mast standing cleanly on -Z side (z = -1.04) so nose/front wing stay 100% clear!
  const mastBase = new THREE.BoxGeometry(0.28, 0.16, 0.28);
  mastBase.translate(2.58, 0.10, -1.04);
  rakeStructGeos.push(mastBase);

  const mastPillar = new THREE.CylinderGeometry(0.044, 0.060, 1.38, 12);
  mastPillar.scale(1.65, 1.0, 0.65); // streamlined airfoil cross-section!
  mastPillar.translate(2.58, 0.78, -1.04);
  rakeStructGeos.push(mastPillar);

  // Articulated cantilever upper boom reaching across freestream at y = 1.24
  const topArm = new THREE.CylinderGeometry(0.028, 0.034, 1.88, 10);
  topArm.rotateX(Math.PI / 2);
  topArm.translate(2.58, 1.24, -0.12);
  rakeStructGeos.push(topArm);

  // Precision vertical aero smoke-comb airfoil spines suspended upstream at x = +2.54
  const combSpineLeft = new THREE.CylinderGeometry(0.018, 0.022, 0.98, 10);
  combSpineLeft.scale(1.6, 1.0, 0.55);
  combSpineLeft.translate(2.54, 0.74, -0.44);
  rakeStructGeos.push(combSpineLeft);

  const combSpineCenter = new THREE.CylinderGeometry(0.020, 0.022, 1.02, 10);
  combSpineCenter.scale(1.6, 1.0, 0.55);
  combSpineCenter.translate(2.54, 0.72, 0.0);
  rakeStructGeos.push(combSpineCenter);

  const combSpineRight = new THREE.CylinderGeometry(0.018, 0.022, 0.98, 10);
  combSpineRight.scale(1.6, 1.0, 0.55);
  combSpineRight.translate(2.54, 0.74, 0.44);
  rakeStructGeos.push(combSpineRight);

  // 7 precision smoke injector nozzle tips spanning height & width upstream of the Formula car
  const nozzleCoords: readonly [number, number, number][] = [
    [2.50, 0.24, -0.44],
    [2.50, 0.58, -0.44],
    [2.50, 0.28, 0.0],
    [2.50, 0.54, 0.0],
    [2.50, 0.84, 0.0],
    [2.50, 0.24, 0.44],
    [2.50, 0.58, 0.44],
  ];
  const nozzleVectors = nozzleCoords.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const nozzleTipGeos: THREE.BufferGeometry[] = [];

  for (const [nx, ny, nz] of nozzleCoords) {
    const barrel = new THREE.CylinderGeometry(0.010, 0.014, 0.16, 8);
    barrel.rotateZ(Math.PI / 2);
    barrel.translate(nx + 0.06, ny, nz);
    rakeStructGeos.push(barrel);

    const glowTip = new THREE.SphereGeometry(0.026, 10, 8);
    glowTip.translate(nx - 0.02, ny, nz);
    nozzleTipGeos.push(glowTip);
  }

  const rakeMesh = new THREE.Mesh(
    registry.track(mergeGeometriesSimple(rakeStructGeos)),
    titaniumMat,
  );
  rakeMesh.castShadow = true;
  smokeRakeGroup.add(rakeMesh);

  const nozzleTipsMesh = new THREE.Mesh(
    registry.track(mergeGeometriesSimple(nozzleTipGeos)),
    nozzleLedMat,
  );
  smokeRakeGroup.add(nozzleTipsMesh);

  // 7-Stream Custom GLSL Animated Smoke-Rake Plumes (1 draw call!)
  const smokePlumeMat = createSmokeRakePlumeMaterial(registry);
  const smokePlumeGeo = registry.track(buildSmokeRakePlumesGeometry(nozzleVectors));
  const smokePlumeMesh = new THREE.Mesh(smokePlumeGeo, smokePlumeMat);
  smokePlumeMesh.renderOrder = 5;
  smokePlumeMesh.frustumCulled = false;
  smokeRakeGroup.add(smokePlumeMesh);

  // =========================================================================
  // 3. GLEAMING HYDRAULIC ANGLE-OF-ATTACK (AoA) STING ACTUATOR
  // =========================================================================
  const stingGroup = new THREE.Group();
  stingGroup.name = "hydraulic-aoa-sting-actuator";
  root.add(stingGroup);

  const stingCollarLedMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#22d3ee").multiplyScalar(1.45),
      toneMapped: false,
    }),
  );

  // Heavy chamfered rear hydraulic floor anchor pedestal + recessed underbody collar rings
  const stingBaseGeos: THREE.BufferGeometry[] = [];
  const rearBase = new THREE.BoxGeometry(0.64, 0.14, 0.58);
  rearBase.translate(-2.68, 0.07, 0);
  stingBaseGeos.push(rearBase);

  const rearBarrel = new THREE.CylinderGeometry(0.105, 0.128, 0.48, 16);
  rearBarrel.rotateZ(-0.24);
  rearBarrel.translate(-2.62, 0.30, 0);
  stingBaseGeos.push(rearBarrel);

  // Twin recessed deck collar rings for underbody AoA lift rams (x = +0.86 & -0.82)
  for (const rx of [0.86, -0.82]) {
    const collarRing = new THREE.CylinderGeometry(0.135, 0.165, 0.05, 16);
    collarRing.translate(rx, 0.025, 0);
    stingBaseGeos.push(collarRing);
  }
  const stingBaseMesh = new THREE.Mesh(
    registry.track(mergeGeometriesSimple(stingBaseGeos)),
    carbonHousingMat,
  );
  stingBaseMesh.castShadow = true;
  stingGroup.add(stingBaseMesh);

  // Glowing hydraulic pressure collar status rings (cyan -> amber during High-AoA Sweep!)
  const collarLedGeos: THREE.BufferGeometry[] = [];
  const rearGlowCollar = new THREE.TorusGeometry(0.122, 0.020, 8, 24);
  rearGlowCollar.rotateX(Math.PI / 2);
  rearGlowCollar.rotateZ(-0.24);
  rearGlowCollar.translate(-2.56, 0.50, 0);
  collarLedGeos.push(rearGlowCollar);
  for (const rx of [0.86, -0.82]) {
    const deckRing = new THREE.TorusGeometry(0.145, 0.016, 8, 24);
    deckRing.rotateX(Math.PI / 2);
    deckRing.translate(rx, 0.052, 0);
    collarLedGeos.push(deckRing);
  }
  stingGroup.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(collarLedGeos)), stingCollarLedMat),
  );

  // Articulated rear hydraulic boom pivot that visibly tilts & extends in sync with AoA!
  const stingBoomPivot = new THREE.Group();
  stingBoomPivot.position.set(-2.54, 0.48, 0);
  stingGroup.add(stingBoomPivot);

  const boomGeos: THREE.BufferGeometry[] = [];
  const stingBoom = new THREE.CylinderGeometry(0.044, 0.068, 0.78, 12);
  stingBoom.rotateZ(Math.PI / 2);
  stingBoom.translate(0.36, 0, 0);
  boomGeos.push(stingBoom);

  const clevis = new THREE.SphereGeometry(0.082, 12, 10);
  boomGeos.push(clevis);
  const boomMesh = new THREE.Mesh(registry.track(mergeGeometriesSimple(boomGeos)), titaniumMat);
  stingBoomPivot.add(boomMesh);

  // Gleaming telescoping chrome hydraulic rams (front & rear underbody + rear pitch piston)
  const ramGeo = registry.track(new THREE.CylinderGeometry(0.052, 0.052, 1.0, 14));
  const frontChromeRam = new THREE.Mesh(ramGeo, chromeRamMat);
  frontChromeRam.position.set(0.86, 0.02, 0);
  frontChromeRam.scale.set(1, 0.04, 1);
  stingGroup.add(frontChromeRam);

  const rearChromeRam = new THREE.Mesh(ramGeo, chromeRamMat);
  rearChromeRam.position.set(-0.82, 0.02, 0);
  rearChromeRam.scale.set(1, 0.04, 1);
  stingGroup.add(rearChromeRam);

  const rearPitchRam = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.054, 0.054, 0.52, 14)),
    chromeRamMat,
  );
  rearPitchRam.rotation.z = -0.24;
  rearPitchRam.position.set(-2.56, 0.48, 0);
  stingGroup.add(rearPitchRam);

  // =========================================================================
  // 4. WINGTIP VORTEX SWIRL ALERT RINGS (Counter-Rotating Halos)
  // =========================================================================
  const vortexRingsGroup = new THREE.Group();
  vortexRingsGroup.name = "wingtip-vortex-alert-rings";
  root.add(vortexRingsGroup);

  const vortexRingMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#f59e0b").multiplyScalar(1.65),
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const vortexCoreMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#22d3ee").multiplyScalar(1.65),
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );

  const vortexSpinners: Array<{ mesh: THREE.Object3D; side: number; speedMul: number }> = [];
  const ringArcGeo = registry.track(new THREE.TorusGeometry(0.30, 0.022, 8, 28, Math.PI * 1.52));
  const ringInnerGeo = registry.track(new THREE.TorusGeometry(0.19, 0.015, 8, 22, Math.PI * 1.40));

  for (const side of [-1, 1] as const) {
    // Primary rear wingtip vortex ring
    const tipGrp = new THREE.Group();
    tipGrp.position.set(-2.18, 1.02, side * 0.58);
    tipGrp.rotation.y = Math.PI / 2;
    const outerArc = new THREE.Mesh(ringArcGeo, vortexRingMat);
    const innerArc = new THREE.Mesh(ringInnerGeo, vortexCoreMat);
    innerArc.rotation.z = Math.PI;
    tipGrp.add(outerArc, innerArc);
    vortexRingsGroup.add(tipGrp);
    vortexSpinners.push({ mesh: tipGrp, side, speedMul: 1.0 });

    // Downstream wake expansion vortex ring
    const wakeGrp = new THREE.Group();
    wakeGrp.position.set(-2.72, 1.12, side * 0.66);
    wakeGrp.rotation.y = Math.PI / 2;
    wakeGrp.scale.setScalar(1.28);
    const outerWake = new THREE.Mesh(ringArcGeo, vortexRingMat);
    const innerWake = new THREE.Mesh(ringInnerGeo, vortexCoreMat);
    innerWake.rotation.z = Math.PI * 0.7;
    wakeGrp.add(outerWake, innerWake);
    vortexRingsGroup.add(wakeGrp);
    vortexSpinners.push({ mesh: wakeGrp, side, speedMul: 0.78 });
  }

  // =========================================================================
  // 5. EMERALD PIV LASER-VELOCIMETRY SHEET + FLOOR CALIBRATION GRID
  // =========================================================================
  const pivLaserGroup = new THREE.Group();
  pivLaserGroup.name = "piv-laser-velocimetry-rig";
  root.add(pivLaserGroup);

  // Overhead optical PIV gantry rail
  const gantryRail = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(5.2, 0.06, 0.14)),
    carbonHousingMat,
  );
  gantryRail.position.set(-0.3, 3.12, 0);
  pivLaserGroup.add(gantryRail);

  // Sliding laser emitter head + vertical emerald laser sheet curtain
  const pivHeadGroup = new THREE.Group();
  pivHeadGroup.position.set(0, 3.06, 0);
  pivLaserGroup.add(pivHeadGroup);

  const emitterHead = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.24, 0.12, 0.22)),
    titaniumMat,
  );
  pivHeadGroup.add(emitterHead);

  const pivLaserMat = createPivLaserSheetMaterial(registry);
  const laserSheetPlane = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(3.2, 3.05)),
    pivLaserMat,
  );
  laserSheetPlane.rotation.y = Math.PI / 2;
  laserSheetPlane.position.set(0, -1.525, 0);
  laserSheetPlane.renderOrder = 7;
  pivHeadGroup.add(laserSheetPlane);

  // Razor-sharp emerald floor laser intersection bar
  const floorLaserLineMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#34d399").multiplyScalar(1.8),
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const floorLaserLine = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(0.055, 3.18)),
    floorLaserLineMat,
  );
  floorLaserLine.rotation.x = -Math.PI / 2;
  floorLaserLine.position.set(0, -3.046, 0);
  pivHeadGroup.add(floorLaserLine);

  // Floor Laser-Velocimetry PIV Calibration Grid (merged thin glowing crosshairs & metric lines)
  const pivGridMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#22d3ee").multiplyScalar(1.2),
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const gridGeos: THREE.BufferGeometry[] = [];
  for (let gx = -3.0; gx <= 3.0; gx += 0.75) {
    const tick = new THREE.PlaneGeometry(0.016, 2.86);
    tick.rotateX(-Math.PI / 2);
    tick.translate(gx, 0.012, 0);
    gridGeos.push(tick);
  }
  for (const gz of [-1.42, -0.71, 0.0, 0.71, 1.42]) {
    const rail = new THREE.PlaneGeometry(6.04, 0.014);
    rail.rotateX(-Math.PI / 2);
    rail.translate(0, 0.012, gz);
    gridGeos.push(rail);
  }
  const pivGridMesh = new THREE.Mesh(
    registry.track(mergeGeometriesSimple(gridGeos)),
    pivGridMat,
  );
  pivGridMesh.renderOrder = 2;
  pivLaserGroup.add(pivGridMesh);

  // =========================================================================
  // 6. SUPERSONIC MACH SHOCK CONE & EMERALD VALIDATION SIGN-OFF HALO
  // =========================================================================
  const machConeMat = createMachShockConeMaterial(registry);
  const machConeGeo = registry.track(new THREE.ConeGeometry(1.92, 4.95, 36, 1, true));
  // Align apex toward +X (nose) and open base sweeping toward -X (wake)
  machConeGeo.rotateZ(-Math.PI / 2);
  const machConeMesh = new THREE.Mesh(machConeGeo, machConeMat);
  machConeMesh.position.set(0.02, 0.62, 0);
  machConeMesh.renderOrder = 6;
  root.add(machConeMesh);

  // Emerald Validation Sign-Off Perimeter Halo framing the rolling road bay + vertical gate
  const validationHaloGroup = new THREE.Group();
  validationHaloGroup.name = "mach-validation-signoff-halo";
  root.add(validationHaloGroup);

  const validationHaloMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#34d399").multiplyScalar(1.6),
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );

  const haloGeos: THREE.BufferGeometry[] = [];
  // Floor test-bay perimeter sign-off bars
  for (const gz of [-1.56, 1.56]) {
    const sideBar = new THREE.PlaneGeometry(6.4, 0.065);
    sideBar.rotateX(-Math.PI / 2);
    sideBar.translate(-0.1, 0.016, gz);
    haloGeos.push(sideBar);
  }
  for (const gx of [-3.3, 3.1]) {
    const endBar = new THREE.PlaneGeometry(0.065, 3.18);
    endBar.rotateX(-Math.PI / 2);
    endBar.translate(gx, 0.016, 0);
    haloGeos.push(endBar);
  }
  // Sculpted verification arch ring encircling downstream test bay
  const verifyRing = new THREE.TorusGeometry(2.05, 0.028, 10, 48, Math.PI);
  verifyRing.rotateY(Math.PI / 2);
  verifyRing.translate(-2.35, 0.05, 0);
  haloGeos.push(verifyRing);

  const validationHaloMesh = new THREE.Mesh(
    registry.track(mergeGeometriesSimple(haloGeos)),
    validationHaloMat,
  );
  validationHaloMesh.renderOrder = 5;
  validationHaloGroup.add(validationHaloMesh);

  // Pre-allocated scratch colors for zero per-frame allocations!
  const scratchColorA = new THREE.Color();
  const scratchColorB = new THREE.Color();
  const cyanColor = new THREE.Color("#22d3ee");
  const amberColor = new THREE.Color("#f59e0b");
  const emeraldColor = new THREE.Color("#34d399");

  const update = (
    frame: TunnelChoreographyFrame,
    dt: number,
    elapsedSec: number,
    speedNorm: number,
    isLightTheme: boolean,
  ): void => {
    const clampedDt = Math.min(0.05, Math.max(0, dt));

    // 1. Chief Aerodynamics Engineer living posture, breathing, blinking & hand gestures
    engineer.torsoPivot.position.y = 0.56 + frame.engineerBreathY;
    engineer.torsoPivot.rotation.x = frame.engineerTorsoLean;
    engineer.headPivot.rotation.y = frame.engineerHeadYaw;
    engineer.headPivot.rotation.x = frame.engineerHeadPitch;
    engineer.eyeGroup.scale.y = frame.engineerBlinkScale;

    engineer.leftShoulderPivot.rotation.x = frame.engineerLeftArmPitch;
    engineer.leftShoulderPivot.rotation.z = 0.14 + frame.engineerLeftArmYaw * 0.4;
    engineer.leftElbowPivot.rotation.x = -0.82 - frame.engineerForearmWave * 0.45;

    engineer.rightShoulderPivot.rotation.x = frame.engineerRightArmPitch;
    engineer.rightShoulderPivot.rotation.z = -0.14 + frame.engineerRightArmYaw * 0.4;
    engineer.rightElbowPivot.rotation.x = -0.78 - frame.engineerForearmWave * 0.65;

    // Sync Observation Gallery bezel LED & headset comms ring to active test phase accent!
    scratchColorA.set(frame.galleryBezelHex);
    const pulse = 1.15 + 0.25 * Math.sin(elapsedSec * 3.4);
    galleryBezelLedMat.color.copy(scratchColorA).multiplyScalar(pulse);
    engineer.headsetLedMat.color.copy(scratchColorA).multiplyScalar(1.3);

    // Subtle console screen intensity boost in PIV & Validation phases
    const screenBoost = 0.95 + 0.35 * Math.max(frame.pivLaserIntensity, frame.validationHaloIntensity);
    screenMatLeft.emissiveIntensity = screenBoost;
    screenMatRight.emissiveIntensity = screenBoost;

    // 2. Smoke-Rake Plume custom GLSL shader uniforms & glowing injector nozzles
    smokePlumeMat.uniforms.uTime.value = elapsedSec;
    smokePlumeMat.uniforms.uSpeedNorm.value = speedNorm;
    smokePlumeMat.uniforms.uSmokeIntensity.value = frame.smokeIntensity;
    smokePlumeMat.uniforms.uTurbulence.value = frame.smokeTurbulence;
    smokePlumeMat.uniforms.uColorMix.value = frame.smokeColorMix;
    smokePlumeMat.uniforms.uAoAPitch.value = frame.stingPitchRad;
    smokePlumeMat.uniforms.uPivLaserX.value = frame.pivLaserX;
    smokePlumeMat.uniforms.uPivLaserIntensity.value = frame.pivLaserIntensity;
    smokePlumeMat.uniforms.uLightTheme.value = isLightTheme ? 1.0 : 0.0;

    scratchColorB.copy(cyanColor).lerp(amberColor, Math.min(1, frame.smokeTurbulence));
    if (frame.pivLaserIntensity > 0.3 || frame.validationHaloIntensity > 0.3) {
      scratchColorB.lerp(emeraldColor, Math.max(frame.pivLaserIntensity, frame.validationHaloIntensity));
    }
    nozzleLedMat.color.copy(scratchColorB).multiplyScalar(1.35 + frame.smokeIntensity * 0.25);

    // 3. Hydraulic AoA Sting Actuator articulation (boom elevation + chrome underbody telescoping rams!)
    const ext = frame.stingExtendRatio;
    stingBoomPivot.position.y = 0.48 + frame.stingLiftM * 0.72;
    stingBoomPivot.rotation.z = frame.stingPitchRad * 0.85;
    rearPitchRam.position.y = 0.40 + ext * 0.22;

    // Front & rear telescoping underbody chrome rams matching car nose-up AoA geometry!
    const frontRamH = Math.max(0.03, frame.stingLiftM + 0.86 * Math.sin(frame.stingPitchRad) + 0.08);
    frontChromeRam.scale.y = frontRamH;
    frontChromeRam.position.y = frontRamH * 0.5 + 0.01;
    frontChromeRam.visible = frame.stingLiftM > 0.015;

    const rearRamH = Math.max(0.03, frame.stingLiftM - 0.82 * Math.sin(frame.stingPitchRad) + 0.08);
    rearChromeRam.scale.y = rearRamH;
    rearChromeRam.position.y = rearRamH * 0.5 + 0.01;
    rearChromeRam.visible = frame.stingLiftM > 0.015;

    stingCollarLedMat.color.copy(scratchColorA).multiplyScalar(1.35 + ext * 0.55);

    // 4. Counter-Rotating Wingtip Vortex Swirl Alert Rings
    const vInt = frame.vortexRingIntensity;
    vortexRingsGroup.visible = vInt > 0.05;
    vortexRingsGroup.position.y = frame.stingLiftM * 0.32;
    vortexRingMat.opacity = vInt * (0.78 + 0.16 * Math.sin(elapsedSec * 6.0));
    vortexCoreMat.opacity = vInt * (0.68 + 0.18 * Math.cos(elapsedSec * 5.2));
    vortexRingMat.color
      .copy(cyanColor)
      .lerp(amberColor, Math.min(1, vInt * 1.15))
      .multiplyScalar(1.65);

    for (const sp of vortexSpinners) {
      sp.mesh.rotation.z += sp.side * frame.vortexSpinRate * sp.speedMul * clampedDt;
    }

    // 5. Emerald PIV Laser Sheet sweep + Floor Calibration Grid
    const pivInt = frame.pivLaserIntensity;
    pivHeadGroup.position.x = frame.pivLaserX;
    laserSheetPlane.visible = pivInt > 0.02;
    floorLaserLine.visible = pivInt > 0.02;
    pivLaserMat.uniforms.uTime.value = elapsedSec;
    pivLaserMat.uniforms.uIntensity.value = pivInt;
    floorLaserLineMat.opacity = pivInt * 0.85;

    pivGridMat.opacity = frame.pivGridIntensity * (0.28 + 0.10 * Math.sin(elapsedSec * 3.0));
    pivGridMat.color
      .copy(cyanColor)
      .lerp(emeraldColor, Math.max(pivInt, frame.validationHaloIntensity))
      .multiplyScalar(1.15);

    // 6. Supersonic Mach Shock Cone & Emerald Validation Sign-Off Halo
    const machInt = frame.machConeIntensity;
    machConeMesh.visible = machInt > 0.03;
    machConeMesh.position.y = 0.62 + frame.stingLiftM * 0.55;
    machConeMesh.rotation.z = frame.stingPitchRad * 0.6;
    machConeMat.uniforms.uTime.value = elapsedSec;
    machConeMat.uniforms.uIntensity.value = machInt;
    machConeMat.uniforms.uValidationMix.value = frame.validationHaloIntensity;

    const valInt = frame.validationHaloIntensity;
    validationHaloGroup.visible = valInt > 0.02;
    validationHaloMat.opacity = valInt * (0.52 + 0.18 * Math.sin(elapsedSec * 3.6));
  };

  return {
    root,
    galleryGroup,
    engineerRoot: engineer.root,
    smokeRakeGroup,
    stingGroup,
    pivLaserGroup,
    vortexRingsGroup,
    machConeMesh,
    validationHaloGroup,
    update,
  };
}
