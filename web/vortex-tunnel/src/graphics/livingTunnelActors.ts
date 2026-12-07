/**
 * Wave 21A Context-Authentic Non-Human Interactive Actors — F1 Wind-Tunnel Robotics Builder
 * Builds and animates domain-authentic Formula 1 aerodynamic wind-tunnel instrumentation
 * (ZERO cartoon human figures, ZERO observation booth boxes):
 *   1. PRIMARY ACTOR — Articulated Overhead 5-Hole Pitot-Static Aero-Rake Robotic Gantry:
 *      Ceiling-suspended carbon-fiber & anodized-orange CNC traverse rail, motorized X-axis
 *      servo carriage, analytic 2-DOF IK twin-spar carbon robotic arm, and 5x3 (15-probe)
 *      5-Hole Kiel/Pitot-Static aero-rake array with glowing cyan/gold pressure-sensor tips
 *      and live holographic pressure-matrix veil synced to active CFD phase.
 *   2. SECONDARY ACTOR A — Automated 532nm Laser-PIV Optical Sheet Emitter & Wall Stereo-PIV
 *      Camera Array: Overhead centerline Nd:YAG optical traverse projecting a crisp emerald
 *      laser sheet across the rear diffuser vortex + wall-mounted dual-lens stereo cameras
 *      smoothly tracking the live laser X coordinate.
 *   3. SECONDARY ACTOR B — Motorized 9-Nozzle Smoke-Streamline Rake Comb:
 *      Anodized-orange CNC elevator mast & 3x3 airfoil nozzle comb pulsing 9 dense custom GLSL
 *      laminar/vortex smoke ribbons that flash emerald at the exact 532nm PIV laser intersection.
 *   4. Hydraulic Angle-of-Attack (AoA) Sting Actuator, Counter-Rotating Wingtip Vortex Rings,
 *      Volumetric Mach Shock Cone & Emerald Test-Bay Validation Perimeter Halo.
 *
 * ZERO PointLights, ZERO per-frame allocations, 100% tracked in DisposableRegistry.
 */

import * as THREE from "three";
import type { DisposableRegistry, PbrTextureStack } from "./proceduralPbrFoundry";
import { mergeGeometriesSimple } from "../engines/formulaCarBuilder";
import {
  GANTRY_RAIL_Z,
  GANTRY_SHOULDER_Y,
  type TunnelChoreographyFrame,
} from "../engines/tunnelActivityDirector";

export interface LivingTunnelMaterials {
  brushedTitanium: PbrTextureStack;
  forgedCarbon: PbrTextureStack;
}

export interface LivingTunnelActorsHandle {
  readonly root: THREE.Group;
  readonly pitotGantryGroup: THREE.Group;
  readonly pitotCeilingPylons: THREE.Group;
  readonly pivCeilingRail: THREE.Mesh;
  readonly stereoPivWallRig: THREE.Group;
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
 * Custom GLSL ShaderMaterial for the 9-stream Motorized Smoke-Streamline Rake ribbons:
 * - Follows motorized comb elevation smoothly near the nozzle emergence
 * - Vertex AoA pitch lift + trailing wake helical vortex swirl in Pitot-Rake / High-AoA Sweep
 * - Razor-sharp 532nm emerald PIV laser-sheet scattering flash at exact uPivLaserX intersection!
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
      uRakeLiftY: { value: 0.0 },
      uPivLaserX: { value: -2.18 },
      uPivLaserIntensity: { value: 0.34 },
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
      uniform float uRakeLiftY;

      void main() {
        vUv = uv;
        vStreamIdx = aStreamIdx;
        vPhase = aPhase;

        vec3 pos = position;
        float nozzleAttach = 1.0 - smoothstep(0.0, 0.35, vUv.x);
        pos.y += uRakeLiftY * (0.45 + 0.55 * nozzleAttach);

        // Distance downstream from smoke rake (x = +2.50 -> -3.85)
        float downMask = smoothstep(2.45, -0.4, pos.x);
        float wakeMask = smoothstep(-0.6, -2.5, pos.x);
        vWakeMask = wakeMask;

        // Smooth AoA deflection curve lifting smoke plumes over pitched test vehicle
        float aoaLift = uAoAPitch * (1.25 * downMask + 1.45 * wakeMask);
        pos.y += aoaLift;

        // Energetic helical vortex shedding in wake during High-AoA / Pitot-Rake Traverse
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
        float crossCore = 1.0 - abs(vUv.y - 0.5) * 2.0;
        crossCore = pow(max(crossCore, 0.0), 1.42);

        float flowScroll = vUv.x * 7.8 - uTime * (1.7 + uSpeedNorm * 2.4) + vPhase * 6.283;
        float wisp = 0.52 + 0.48 * sin(flowScroll);
        float finePulse = 0.72 + 0.28 * sin(flowScroll * 2.3 + vStreamIdx);

        float edgeFade = smoothstep(0.0, 0.035, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));

        vec3 colLaminar = mix(vec3(0.38, 0.94, 1.0), vec3(0.94, 0.99, 1.0), crossCore * 0.65);
        vec3 colVortex = mix(vec3(0.18, 0.86, 1.0), vec3(1.0, 0.64, 0.20), vWakeMask * 0.80 + uTurbulence * 0.20);
        vec3 colEmerald = mix(vec3(0.16, 0.95, 0.74), vec3(0.82, 1.0, 0.94), crossCore * 0.55);

        vec3 baseCol = uColorMix < 0.5
          ? mix(colLaminar, colVortex, uColorMix * 2.0)
          : mix(colVortex, colEmerald, (uColorMix - 0.5) * 2.0);

        // Razor-sharp 532nm emerald PIV laser scattering flash where sheet slices smoke plumes
        float laserDist = abs(vWorldPos.x - uPivLaserX);
        float laserHit = exp(-laserDist * laserDist * 30.0) * uPivLaserIntensity;
        baseCol = mix(baseCol, vec3(0.28, 1.0, 0.66) * 1.45, clamp(laserHit, 0.0, 1.0));

        if (uLightTheme > 0.5) {
          baseCol *= 0.70;
        }

        float alpha = crossCore * edgeFade * (0.35 + 0.50 * wisp * finePulse) * uSmokeIntensity;
        alpha = clamp(alpha + laserHit * 0.48 * crossCore, 0.0, 0.94);

        gl_FragColor = vec4(baseCol, alpha);
      }
    `,
  });
  mat.userData.tvtCustomShader = "smoke-rake-plumes";
  return registry.track(mat);
}

/**
 * Custom GLSL ShaderMaterial for the 5-Hole Pitot-Static Aero-Rake Live Pressure Matrix Veil:
 * Renders crisp 5x3 telemetry cells & pulsing wake-vorticity iso-contours inside the carbon rake.
 */
function createPitotWakeMatrixMaterial(registry: DisposableRegistry): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.72 },
      uGoldMix: { value: 0.22 },
      uTurbulence: { value: 0.1 },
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
      uniform float uGoldMix;
      uniform float uTurbulence;

      void main() {
        // 3 columns x 5 rows sensor grid matching the 15 physical 5-hole Pitot needles
        vec2 grid = abs(fract(vec2(vUv.x * 3.0, vUv.y * 5.0) - 0.5) - 0.5);
        float lineMask = 1.0 - smoothstep(0.02, 0.075, min(grid.x, grid.y));

        // Swirling pressure-differential heatmap sampled inside the rake frame
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float swirl = sin(r * 7.5 - uTime * (3.2 + uTurbulence * 4.0) + atan(p.y, p.x) * 2.0);
        float contour = smoothstep(0.45, 0.92, 0.5 + 0.5 * swirl) * (1.0 - smoothstep(0.55, 1.05, r));

        float borderFade =
          smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x)) *
          smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));

        vec3 cyanCol = vec3(0.16, 0.92, 1.0);
        vec3 goldCol = vec3(1.0, 0.64, 0.14);
        vec3 col = mix(cyanCol, goldCol, clamp(uGoldMix * 0.80 + contour * 0.35, 0.0, 1.0));

        float frameEdge = max(
          1.0 - smoothstep(0.0, 0.045, min(vUv.x, 1.0 - vUv.x)),
          1.0 - smoothstep(0.0, 0.045, min(vUv.y, 1.0 - vUv.y))
        );
        float alpha = ((lineMask * 0.36 + contour * 0.42 + 0.09) * borderFade + frameEdge * 0.52) * uIntensity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
      }
    `,
  });
  mat.userData.tvtCustomShader = "pitot-wake-matrix";
  return registry.track(mat);
}

/**
 * Custom GLSL ShaderMaterial for the sweeping 532nm Emerald Laser-PIV Optical Sheet.
 */
function createPivLaserSheetMaterial(registry: DisposableRegistry): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.34 },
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
        // Collimated optical fan widening cleanly from overhead Nd:YAG lens (v=1) to rolling belt (v=0)
        float halfWidth = mix(0.49, 0.06, vUv.y);
        float xNorm = abs(vUv.x - 0.5) / max(halfWidth, 0.001);
        float beamMask = 1.0 - smoothstep(0.72, 1.0, xNorm);
        float edgeRim = smoothstep(0.76, 0.93, xNorm) * (1.0 - smoothstep(0.93, 1.0, xNorm));

        // Seeded PIV particle scintillation + diffuser vortex highlight band near floor
        float scan = 0.74 + 0.26 * sin(vUv.y * 48.0 - uTime * 9.5);
        float spark = 0.80 + 0.20 * sin(vUv.x * 78.0 + vUv.y * 42.0 + uTime * 11.5);
        float floorBoost = exp(-vUv.y * 8.5) * 0.88;
        float diffuserBand = exp(-pow((vUv.y - 0.18) * 6.8, 2.0)) * 0.52;

        vec3 col = mix(
          vec3(0.06, 0.95, 0.58),
          vec3(0.72, 1.0, 0.88),
          floorBoost + diffuserBand + edgeRim * 0.65 + (1.0 - xNorm) * 0.28
        );
        float alpha = (beamMask * (0.34 * scan * spark + floorBoost * 0.55 + diffuserBand * 0.44) + edgeRim * 0.36) * uIntensity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.90));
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

        vec3 cyanAmber = mix(vec3(0.14, 0.84, 1.0), vec3(0.98, 0.62, 0.18), contourBand * 0.55);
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
 * Builds the 9-stream merged smoke-rake BufferGeometry originating directly at each nozzle tip.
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
    const centerFactor = Math.exp(-(z0 * z0) / 0.28);
    const crestY = Math.max(y0 + 0.05, 0.34 + centerFactor * 0.72 + (y0 - 0.32) * 0.52);
    const rearY = Math.max(y0 + 0.12, 0.58 + centerFactor * 0.50);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(nozzle.x, y0, z0),
      new THREE.Vector3(2.12, y0 + 0.04 + centerFactor * 0.07, z0 * 0.98),
      new THREE.Vector3(1.08, Math.max(y0 + 0.08, crestY * 0.78), z0 * 1.02),
      new THREE.Vector3(-0.05, crestY, z0 * 0.94),
      new THREE.Vector3(-1.25, Math.max(y0 + 0.10, crestY - 0.08), z0 * 0.88),
      new THREE.Vector3(-2.35, rearY, z0 * 0.84),
      new THREE.Vector3(-3.82, rearY + 0.20, z0 * 0.90),
    ]);

    const halfW = 0.023;
    const phase = (idx * 0.15) % 1.0;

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

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Master Wave 21A Context-Authentic Wind-Tunnel Instrumentation Builder.
 */
export function buildLivingTunnelActors(
  mats: LivingTunnelMaterials,
  registry: DisposableRegistry,
): LivingTunnelActorsHandle {
  const root = new THREE.Group();
  root.name = "wave21-f1-wind-tunnel-instrumentation";

  // Shared Motorsport-Grade PBR Materials (ZERO PointLights, calibrated for Studio + Schlieren!)
  const titaniumMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#9fb0c4",
      map: mats.brushedTitanium.map,
      normalMap: mats.brushedTitanium.normalMap,
      roughnessMap: mats.brushedTitanium.roughnessMap,
      metalness: 0.88,
      roughness: 0.24,
      envMapIntensity: 1.45,
    }),
  );
  const chromeRamMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#e2edf8",
      metalness: 0.96,
      roughness: 0.10,
      envMapIntensity: 1.65,
    }),
  );
  const carbonHousingMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#1b2535",
      map: mats.forgedCarbon.map,
      normalMap: mats.forgedCarbon.normalMap,
      roughnessMap: mats.forgedCarbon.roughnessMap,
      metalness: 0.46,
      roughness: 0.38,
      envMapIntensity: 1.35,
    }),
  );
  const anodizedOrangeMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#f97316",
      emissive: "#4a1704",
      emissiveIntensity: 0.22,
      metalness: 0.78,
      roughness: 0.22,
      envMapIntensity: 1.55,
    }),
  );
  const darkBilletMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#0f172a",
      metalness: 0.65,
      roughness: 0.40,
      envMapIntensity: 1.2,
    }),
  );

  // =========================================================================
  // 1. PRIMARY ACTOR: ARTICULATED OVERHEAD 5-HOLE PITOT-STATIC AERO-RAKE ROBOTIC GANTRY
  // =========================================================================
  const pitotGantryGroup = new THREE.Group();
  pitotGantryGroup.name = "overhead-pitot-rake-robotic-gantry";
  root.add(pitotGantryGroup);

  const gantryStatusLedMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#22d3ee").multiplyScalar(1.45),
      toneMapped: false,
    }),
  );
  const pitotTipPrimaryMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#22d3ee").multiplyScalar(1.75),
      toneMapped: false,
    }),
  );
  const pitotTipAccentMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#fbbf24").multiplyScalar(1.75),
      toneMapped: false,
    }),
  );

  // 1a. Fixed Ceiling-Suspended Longitudinal Traverse Track (y = 2.26m, z = -1.62m)
  const railCarbonGeos: THREE.BufferGeometry[] = [];
  const railTitaniumGeos: THREE.BufferGeometry[] = [];
  const railChromeGeos: THREE.BufferGeometry[] = [];
  const railOrangeGeos: THREE.BufferGeometry[] = [];

  // Main 6.1m carbon structural gantry spine beam
  const mainBeam = new THREE.BoxGeometry(6.15, 0.14, 0.18);
  mainBeam.translate(-0.38, 2.26, GANTRY_RAIL_Z);
  railCarbonGeos.push(mainBeam);

  // Twin gleaming chrome cylindrical linear guide rails (upper & lower face)
  for (const dy of [-0.095, 0.095]) {
    const guideRod = new THREE.CylinderGeometry(0.020, 0.020, 6.08, 12);
    guideRod.rotateZ(Math.PI / 2);
    guideRod.translate(-0.38, 2.26 + dy, GANTRY_RAIL_Z + 0.095);
    railChromeGeos.push(guideRod);
  }

  // Precision machined titanium rack rail along the front face
  const rackStrip = new THREE.BoxGeometry(6.02, 0.036, 0.028);
  rackStrip.translate(-0.38, 2.26, GANTRY_RAIL_Z + 0.102);
  railTitaniumGeos.push(rackStrip);

  // Anodized-orange CNC end-stop bumper blocks at both rail ends
  for (const ex of [-3.44, 2.68]) {
    const endStop = new THREE.BoxGeometry(0.11, 0.24, 0.26);
    endStop.translate(ex, 2.26, GANTRY_RAIL_Z + 0.02);
    railOrangeGeos.push(endStop);
  }

  // 3 Ceiling Suspension A-Frame Drop-Pylon Trusses rising to tunnel ceiling (y = 5.10m)
  // Grouped separately so Top-Down / -Z side cutaway cleanly hides tall overhead struts!
  const pitotCeilingPylons = new THREE.Group();
  pitotCeilingPylons.name = "pitot-gantry-ceiling-pylons";
  const pylonCarbonGeos: THREE.BufferGeometry[] = [];
  const pylonTiGeos: THREE.BufferGeometry[] = [];
  for (const px of [-2.95, -0.55, 1.85]) {
    for (const dx of [-0.14, 0.14]) {
      const strut = new THREE.CylinderGeometry(0.028, 0.034, 2.86, 10);
      strut.translate(px + dx, 3.70, GANTRY_RAIL_Z);
      pylonCarbonGeos.push(strut);
    }
    // Diagonal titanium cross-braces stiffening the ceiling pylon
    for (const braceY of [2.95, 3.85, 4.65]) {
      const cross = new THREE.CylinderGeometry(0.014, 0.014, 0.34, 8);
      cross.rotateZ(Math.PI / 2);
      cross.translate(px, braceY, GANTRY_RAIL_Z);
      pylonTiGeos.push(cross);
    }
    // Anodized-orange CNC clamp saddle anchoring beam to ceiling pylon
    const clampSaddle = new THREE.BoxGeometry(0.38, 0.12, 0.24);
    clampSaddle.translate(px, 2.38, GANTRY_RAIL_Z);
    railOrangeGeos.push(clampSaddle);
  }
  const pylonCarbonMesh = new THREE.Mesh(
    registry.track(mergeGeometriesSimple(pylonCarbonGeos)),
    carbonHousingMat,
  );
  pylonCarbonMesh.castShadow = true;
  pitotCeilingPylons.add(pylonCarbonMesh);
  pitotCeilingPylons.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(pylonTiGeos)), titaniumMat),
  );
  pitotGantryGroup.add(pitotCeilingPylons);

  const railCarbonMesh = new THREE.Mesh(
    registry.track(mergeGeometriesSimple(railCarbonGeos)),
    carbonHousingMat,
  );
  railCarbonMesh.castShadow = true;
  pitotGantryGroup.add(railCarbonMesh);
  pitotGantryGroup.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(railTitaniumGeos)), titaniumMat),
  );
  pitotGantryGroup.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(railChromeGeos)), chromeRamMat),
  );
  pitotGantryGroup.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(railOrangeGeos)), anodizedOrangeMat),
  );

  // 1b. Motorized X-Axis Servo Carriage (slides smoothly along gantry X)
  const gantryCarriageGroup = new THREE.Group();
  gantryCarriageGroup.name = "pitot-gantry-carriage";
  gantryCarriageGroup.position.set(0.66, 2.26, GANTRY_RAIL_Z);
  pitotGantryGroup.add(gantryCarriageGroup);

  const carriageCarbonGeos: THREE.BufferGeometry[] = [];
  const carriageBody = new THREE.BoxGeometry(0.56, 0.24, 0.34);
  carriageBody.translate(0, 0.0, 0.03);
  carriageCarbonGeos.push(carriageBody);
  const topDriveBox = new THREE.BoxGeometry(0.40, 0.12, 0.24);
  topDriveBox.translate(0, 0.18, 0.02);
  carriageCarbonGeos.push(topDriveBox);
  const carriageCarbonMesh = new THREE.Mesh(
    registry.track(mergeGeometriesSimple(carriageCarbonGeos)),
    carbonHousingMat,
  );
  carriageCarbonMesh.castShadow = true;
  gantryCarriageGroup.add(carriageCarbonMesh);

  // Anodized-orange CNC servo cheek plates & shoulder turret collar
  const carriageOrangeGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-0.28, 0.28]) {
    const cheek = new THREE.BoxGeometry(0.055, 0.27, 0.37);
    cheek.translate(sx, 0, 0.03);
    carriageOrangeGeos.push(cheek);
  }
  const shoulderTurret = new THREE.CylinderGeometry(0.105, 0.095, 0.13, 18);
  shoulderTurret.translate(0, -0.15, 0.04);
  carriageOrangeGeos.push(shoulderTurret);
  gantryCarriageGroup.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(carriageOrangeGeos)), anodizedOrangeMat),
  );

  // Twin brushed-titanium brushless servo motor cans on carriage top
  const carriageTiGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-0.14, 0.14]) {
    const servoCan = new THREE.CylinderGeometry(0.055, 0.055, 0.20, 14);
    servoCan.rotateZ(Math.PI / 2);
    servoCan.translate(sx, 0.22, 0.14);
    carriageTiGeos.push(servoCan);
  }
  gantryCarriageGroup.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(carriageTiGeos)), titaniumMat),
  );

  // Phase-synced glowing telemetry LED strip on front of carriage
  const carriageLed = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.46, 0.032, 0.024)),
    gantryStatusLedMat,
  );
  carriageLed.position.set(0, 0.04, 0.21);
  gantryCarriageGroup.add(carriageLed);

  // 1c. Analytic 2-Link Planar IK Articulated Carbon Arm (L1 = 0.96m, L2 = 0.94m)
  const ARM_L1 = 0.96;
  const ARM_L2 = 0.94;

  const gantryUpperArmPivot = new THREE.Group();
  gantryUpperArmPivot.name = "pitot-gantry-upper-arm";
  gantryUpperArmPivot.position.set(0, GANTRY_SHOULDER_Y - 2.26, 0.04); // world y = 2.12
  gantryCarriageGroup.add(gantryUpperArmPivot);

  // Shoulder horizontal harmonic-drive axle drum (anodized orange)
  const shoulderDrumGeo = registry.track(new THREE.CylinderGeometry(0.082, 0.082, 0.22, 18));
  shoulderDrumGeo.rotateZ(Math.PI / 2);
  gantryUpperArmPivot.add(new THREE.Mesh(shoulderDrumGeo, anodizedOrangeMat));

  // Upper twin-spar forged-carbon airfoil boom (y = 0 -> -ARM_L1)
  const upperCarbonGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-0.068, 0.068]) {
    const spar = new THREE.BoxGeometry(0.042, ARM_L1, 0.095);
    spar.translate(sx, -ARM_L1 * 0.5, 0);
    upperCarbonGeos.push(spar);
  }
  const upperArmMesh = new THREE.Mesh(
    registry.track(mergeGeometriesSimple(upperCarbonGeos)),
    carbonHousingMat,
  );
  upperArmMesh.castShadow = true;
  gantryUpperArmPivot.add(upperArmMesh);

  // Titanium stiffening cross-ribs + anodized-orange counterbalance damper along upper arm
  const upperTiGeos: THREE.BufferGeometry[] = [];
  for (const ry of [-0.22, -0.48, -0.74]) {
    const rib = new THREE.CylinderGeometry(0.016, 0.016, 0.16, 10);
    rib.rotateZ(Math.PI / 2);
    rib.translate(0, ry, 0);
    upperTiGeos.push(rib);
  }
  gantryUpperArmPivot.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(upperTiGeos)), titaniumMat),
  );

  const damperCyl = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.026, 0.026, 0.58, 12)),
    anodizedOrangeMat,
  );
  damperCyl.position.set(0, -0.42, 0.068);
  gantryUpperArmPivot.add(damperCyl);

  // Elbow Harmonic-Drive Knuckle Pivot (at bottom of upper arm y = -ARM_L1)
  const gantryElbowPivot = new THREE.Group();
  gantryElbowPivot.name = "pitot-gantry-elbow";
  gantryElbowPivot.position.set(0, -ARM_L1, 0);
  gantryUpperArmPivot.add(gantryElbowPivot);

  const elbowDrumGeo = registry.track(new THREE.CylinderGeometry(0.076, 0.076, 0.21, 18));
  elbowDrumGeo.rotateZ(Math.PI / 2);
  gantryElbowPivot.add(new THREE.Mesh(elbowDrumGeo, anodizedOrangeMat));

  // Glowing cyan/gold rotary encoder rings flanking elbow joint
  const encoderGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-0.112, 0.112]) {
    const ring = new THREE.TorusGeometry(0.056, 0.009, 8, 22);
    ring.rotateY(Math.PI / 2);
    ring.translate(sx, 0, 0);
    encoderGeos.push(ring);
  }
  gantryElbowPivot.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(encoderGeos)), gantryStatusLedMat),
  );

  // Lower tapered forged-carbon forearm boom (y = 0 -> -ARM_L2)
  const forearmCarbonGeos: THREE.BufferGeometry[] = [];
  const forearmMain = new THREE.CylinderGeometry(0.044, 0.032, ARM_L2, 12);
  forearmMain.scale(1.55, 1.0, 0.72); // streamlined airfoil cross-section!
  forearmMain.translate(0, -ARM_L2 * 0.5, 0);
  forearmCarbonGeos.push(forearmMain);
  const forearmMesh = new THREE.Mesh(
    registry.track(mergeGeometriesSimple(forearmCarbonGeos)),
    carbonHousingMat,
  );
  forearmMesh.castShadow = true;
  gantryElbowPivot.add(forearmMesh);

  // Anodized-orange umbilical pressure conduit & titanium collar clamps on forearm
  const forearmAccentGeos: THREE.BufferGeometry[] = [];
  const conduit = new THREE.CylinderGeometry(0.014, 0.014, ARM_L2 * 0.88, 10);
  conduit.translate(-0.045, -ARM_L2 * 0.5, -0.028);
  forearmAccentGeos.push(conduit);
  for (const cy of [-0.26, -0.58]) {
    const collar = new THREE.BoxGeometry(0.11, 0.032, 0.085);
    collar.translate(0, cy, 0);
    forearmAccentGeos.push(collar);
  }
  gantryElbowPivot.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(forearmAccentGeos)), anodizedOrangeMat),
  );

  // 1d. Wrist Servo Pivot & 5-Hole Pitot-Static Aero-Rake Grid (15 Glowing Pressure Sensors!)
  const gantryWristPivot = new THREE.Group();
  gantryWristPivot.name = "pitot-gantry-wrist";
  gantryWristPivot.position.set(0, -ARM_L2, 0);
  gantryElbowPivot.add(gantryWristPivot);

  const wristBlock = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.14, 0.11, 0.14)),
    anodizedOrangeMat,
  );
  gantryWristPivot.add(wristBlock);

  const pitotRakeHeadGroup = new THREE.Group();
  pitotRakeHeadGroup.name = "five-hole-pitot-static-aero-rake";
  gantryWristPivot.add(pitotRakeHeadGroup);

  const rakeCarbonGeos: THREE.BufferGeometry[] = [];
  const rakeOrangeGeos: THREE.BufferGeometry[] = [];
  const rakeTiGeos: THREE.BufferGeometry[] = [];
  const tipPrimaryGeos: THREE.BufferGeometry[] = [];
  const tipAccentGeos: THREE.BufferGeometry[] = [];

  // 3 streamlined vertical carbon aero-rake struts spanning z = -0.26, 0.0, +0.26
  const rakeCols = [-0.26, 0.0, 0.26] as const;
  const rakeRows = [-0.28, -0.14, 0.0, 0.14, 0.28] as const;

  for (const cz of rakeCols) {
    const strut = new THREE.CylinderGeometry(0.015, 0.015, 0.72, 10);
    strut.scale(1.8, 1.0, 0.55);
    strut.translate(0.04, 0, cz);
    rakeCarbonGeos.push(strut);
  }
  // Top & bottom carbon aerodynamic end-bars framing the 5x3 rake
  for (const ty of [-0.36, 0.36]) {
    const bar = new THREE.BoxGeometry(0.056, 0.026, 0.58);
    bar.translate(0.04, ty, 0);
    rakeCarbonGeos.push(bar);
    // Anodized-orange CNC corner brackets
    for (const cz of [-0.27, 0.27]) {
      const corner = new THREE.BoxGeometry(0.072, 0.044, 0.046);
      corner.translate(0.04, ty, cz);
      rakeOrangeGeos.push(corner);
    }
  }
  // Miniature ESP-64HD Pressure-Transducer Multiplexer Pod behind center strut
  const muxPod = new THREE.BoxGeometry(0.14, 0.22, 0.14);
  muxPod.translate(-0.08, 0.0, 0.0);
  rakeCarbonGeos.push(muxPod);
  const muxPlate = new THREE.BoxGeometry(0.025, 0.18, 0.16);
  muxPlate.translate(-0.155, 0.0, 0.0);
  rakeOrangeGeos.push(muxPlate);

  // 15 Precision 5-Hole Kiel/Pitot-Static Probe Needles pointing upstream (+X) into airflow!
  let tipIdx = 0;
  for (const ry of rakeRows) {
    for (const cz of rakeCols) {
      // Machined titanium Pitot needle barrel + Kiel shroud
      const needle = new THREE.CylinderGeometry(0.007, 0.010, 0.24, 8);
      needle.rotateZ(Math.PI / 2);
      needle.translate(0.16, ry, cz);
      rakeTiGeos.push(needle);

      const shroud = new THREE.CylinderGeometry(0.016, 0.014, 0.048, 10);
      shroud.rotateZ(Math.PI / 2);
      shroud.translate(0.255, ry, cz);
      rakeTiGeos.push(shroud);

      // Glowing 5-hole pressure-sensor tip + stagnation micro-ring (alternating primary/accent)
      const tipSphere = new THREE.SphereGeometry(0.019, 10, 8);
      tipSphere.translate(0.292, ry, cz);
      const tipRing = new THREE.TorusGeometry(0.025, 0.0045, 6, 16);
      tipRing.rotateY(Math.PI / 2);
      tipRing.translate(0.278, ry, cz);

      if (tipIdx % 2 === 0) {
        tipPrimaryGeos.push(tipSphere, tipRing);
      } else {
        tipAccentGeos.push(tipSphere, tipRing);
      }
      tipIdx += 1;
    }
  }

  pitotRakeHeadGroup.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(rakeCarbonGeos)), carbonHousingMat),
  );
  pitotRakeHeadGroup.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(rakeOrangeGeos)), anodizedOrangeMat),
  );
  pitotRakeHeadGroup.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(rakeTiGeos)), titaniumMat),
  );
  pitotRakeHeadGroup.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(tipPrimaryGeos)), pitotTipPrimaryMat),
  );
  pitotRakeHeadGroup.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(tipAccentGeos)), pitotTipAccentMat),
  );

  // Live Holographic Wake-Pressure Matrix Veil stretched across the 5x3 rake frame
  const pitotWakeMatrixMat = createPitotWakeMatrixMaterial(registry);
  const pitotWakeGridMesh = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(0.54, 0.70)),
    pitotWakeMatrixMat,
  );
  pitotWakeGridMesh.rotation.y = Math.PI / 2;
  pitotWakeGridMesh.position.set(0.14, 0, 0);
  pitotWakeGridMesh.renderOrder = 6;
  pitotRakeHeadGroup.add(pitotWakeGridMesh);

  // =========================================================================
  // 2. SECONDARY ACTOR A: MOTORIZED 9-NOZZLE SMOKE-STREAMLINE RAKE COMB
  // =========================================================================
  const smokeRakeGroup = new THREE.Group();
  smokeRakeGroup.name = "motorized-smoke-streamline-rake";
  root.add(smokeRakeGroup);

  const nozzleLedMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#67e8f9").multiplyScalar(1.55),
      toneMapped: false,
    }),
  );

  // Fixed floor transverse rail & streamlined vertical mast at x = +2.56, z = -1.14
  const rakeFixedTiGeos: THREE.BufferGeometry[] = [];
  const rakeFixedOrangeGeos: THREE.BufferGeometry[] = [];

  const railBase = new THREE.BoxGeometry(0.18, 0.048, 2.48);
  railBase.translate(2.58, 0.024, -0.06);
  rakeFixedTiGeos.push(railBase);

  const mastBase = new THREE.BoxGeometry(0.30, 0.16, 0.30);
  mastBase.translate(2.58, 0.10, -1.14);
  rakeFixedOrangeGeos.push(mastBase);

  const mastPillar = new THREE.CylinderGeometry(0.044, 0.058, 1.48, 12);
  mastPillar.scale(1.65, 1.0, 0.65);
  mastPillar.translate(2.58, 0.84, -1.14);
  rakeFixedTiGeos.push(mastPillar);

  // Vertical chrome actuator lead-screw alongside mast
  const leadScrew = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.015, 0.015, 1.38, 10)),
    chromeRamMat,
  );
  leadScrew.position.set(2.65, 0.82, -1.14);
  smokeRakeGroup.add(leadScrew);

  const rakeFixedMesh = new THREE.Mesh(
    registry.track(mergeGeometriesSimple(rakeFixedTiGeos)),
    titaniumMat,
  );
  rakeFixedMesh.castShadow = true;
  smokeRakeGroup.add(rakeFixedMesh);
  smokeRakeGroup.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(rakeFixedOrangeGeos)), anodizedOrangeMat),
  );

  // Motorized Vertical Comb Assembly (translates smoothly along Y with frame.smokeRakeLiftY)
  const smokeCombPivot = new THREE.Group();
  smokeCombPivot.name = "smoke-rake-motorized-comb";
  smokeRakeGroup.add(smokeCombPivot);

  const combTiGeos: THREE.BufferGeometry[] = [];
  const combOrangeGeos: THREE.BufferGeometry[] = [];
  const nozzleTipGeos: THREE.BufferGeometry[] = [];

  // Anodized-orange CNC elevator collar riding mast
  const elevatorCollar = new THREE.BoxGeometry(0.18, 0.16, 0.20);
  elevatorCollar.translate(2.58, 1.24, -1.14);
  combOrangeGeos.push(elevatorCollar);

  // Cantilever overhead distribution boom reaching across freestream
  const topArm = new THREE.CylinderGeometry(0.028, 0.034, 2.02, 10);
  topArm.rotateX(Math.PI / 2);
  topArm.translate(2.56, 1.24, -0.18);
  combTiGeos.push(topArm);

  // 3 vertical airfoil smoke-comb spines at z = -0.48, 0.0, +0.48
  const combSpinesZ = [-0.48, 0.0, 0.48] as const;
  for (const sz of combSpinesZ) {
    const spine = new THREE.CylinderGeometry(0.018, 0.022, 1.06, 10);
    spine.scale(1.65, 1.0, 0.55);
    spine.translate(2.54, 0.72, sz);
    combTiGeos.push(spine);

    const mountClamp = new THREE.BoxGeometry(0.068, 0.055, 0.055);
    mountClamp.translate(2.54, 1.24, sz);
    combOrangeGeos.push(mountClamp);
  }

  // 9 precision smoke injector nozzles (3 vertical tiers x 3 spanwise spines)
  const nozzleCoords: readonly [number, number, number][] = [
    [2.50, 0.22, -0.48],
    [2.50, 0.50, -0.48],
    [2.50, 0.78, -0.48],
    [2.50, 0.24, 0.0],
    [2.50, 0.52, 0.0],
    [2.50, 0.82, 0.0],
    [2.50, 0.22, 0.48],
    [2.50, 0.50, 0.48],
    [2.50, 0.78, 0.48],
  ];
  const nozzleVectors = nozzleCoords.map(([x, y, z]) => new THREE.Vector3(x, y, z));

  for (const [nx, ny, nz] of nozzleCoords) {
    const barrel = new THREE.CylinderGeometry(0.010, 0.014, 0.16, 8);
    barrel.rotateZ(Math.PI / 2);
    barrel.translate(nx + 0.06, ny, nz);
    combTiGeos.push(barrel);

    const glowTip = new THREE.SphereGeometry(0.025, 10, 8);
    glowTip.translate(nx - 0.02, ny, nz);
    nozzleTipGeos.push(glowTip);
  }

  const combMesh = new THREE.Mesh(
    registry.track(mergeGeometriesSimple(combTiGeos)),
    titaniumMat,
  );
  combMesh.castShadow = true;
  smokeCombPivot.add(combMesh);
  smokeCombPivot.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(combOrangeGeos)), anodizedOrangeMat),
  );
  smokeCombPivot.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(nozzleTipGeos)), nozzleLedMat),
  );

  // 9-Stream Custom GLSL Animated Smoke-Rake Plumes (1 draw call!)
  const smokePlumeMat = createSmokeRakePlumeMaterial(registry);
  const smokePlumeGeo = registry.track(buildSmokeRakePlumesGeometry(nozzleVectors));
  const smokePlumeMesh = new THREE.Mesh(smokePlumeGeo, smokePlumeMat);
  smokePlumeMesh.renderOrder = 5;
  smokePlumeMesh.frustumCulled = false;
  smokeRakeGroup.add(smokePlumeMesh);

  // =========================================================================
  // 3. SECONDARY ACTOR B: AUTOMATED 532nm LASER-PIV OPTICAL SHEET EMITTER
  //    + WALL-MOUNTED STEREO-PIV HIGH-SPEED CAMERA ARRAY
  // =========================================================================
  const pivLaserGroup = new THREE.Group();
  pivLaserGroup.name = "automated-laser-piv-emitter";
  root.add(pivLaserGroup);

  const pivEmitterLedMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#34d399").multiplyScalar(1.75),
      toneMapped: false,
    }),
  );

  // Ceiling-suspended centerline optical PIV traverse rail (y = 2.46m, z = 0.0 — framed cleanly below top HUD!)
  const pivRailGeos: THREE.BufferGeometry[] = [];
  const pivRailBeam = new THREE.BoxGeometry(5.5, 0.075, 0.15);
  pivRailBeam.translate(-0.45, 2.46, 0);
  pivRailGeos.push(pivRailBeam);
  for (const cx of [-2.95, -0.55, 1.85]) {
    const hanger = new THREE.CylinderGeometry(0.024, 0.028, 2.64, 8);
    hanger.translate(cx, 3.79, 0);
    pivRailGeos.push(hanger);
  }
  const pivCeilingRail = new THREE.Mesh(
    registry.track(mergeGeometriesSimple(pivRailGeos)),
    carbonHousingMat,
  );
  pivCeilingRail.name = "piv-ceiling-traverse-rail";
  pivLaserGroup.add(pivCeilingRail);

  // Motorized Nd:YAG 532nm Optical Sheet Emitter Head
  const pivHeadGroup = new THREE.Group();
  pivHeadGroup.name = "piv-ndyag-optical-head";
  pivHeadGroup.position.set(-2.18, 2.38, 0);
  pivLaserGroup.add(pivHeadGroup);

  const emitterHousing = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.38, 0.16, 0.28)),
    carbonHousingMat,
  );
  pivHeadGroup.add(emitterHousing);

  const emitterCollar = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.085, 0.105, 0.11, 16)),
    anodizedOrangeMat,
  );
  emitterCollar.position.set(0, -0.11, 0);
  pivHeadGroup.add(emitterCollar);

  const emitterLensRing = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.078, 0.013, 8, 24)),
    pivEmitterLedMat,
  );
  emitterLensRing.rotation.x = Math.PI / 2;
  emitterLensRing.position.set(0, -0.168, 0);
  pivHeadGroup.add(emitterLensRing);

  // Sweeping 532nm Emerald Laser Fan Sheet Curtain
  const pivLaserMat = createPivLaserSheetMaterial(registry);
  const laserSheetPlane = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(3.2, 2.37)),
    pivLaserMat,
  );
  laserSheetPlane.rotation.y = Math.PI / 2;
  laserSheetPlane.position.set(0, -1.185, 0);
  laserSheetPlane.renderOrder = 7;
  pivHeadGroup.add(laserSheetPlane);

  // Razor-sharp emerald floor laser intersection bar
  const floorLaserLineMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#34d399").multiplyScalar(1.95),
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const floorLaserLine = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(0.075, 3.18)),
    floorLaserLineMat,
  );
  floorLaserLine.rotation.x = -Math.PI / 2;
  floorLaserLine.position.set(0, -2.368, 0);
  pivHeadGroup.add(floorLaserLine);

  // Rear-Diffuser Optical Vortex Target Ring hovering inside the 532nm laser sheet
  const pivVortexRingMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#6ee7b7").multiplyScalar(1.75),
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const pivVortexTargetRing = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.46, 0.014, 8, 32)),
    pivVortexRingMat,
  );
  pivVortexTargetRing.rotation.y = Math.PI / 2;
  pivVortexTargetRing.position.set(0, -1.84, 0); // world y = 0.54m (diffuser/rear-wing wake core)
  pivHeadGroup.add(pivVortexTargetRing);

  // Floor Laser-Velocimetry PIV Calibration Grid
  const pivGridMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#22d3ee").multiplyScalar(1.2),
      transparent: true,
      opacity: 0.28,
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

  // 3b. Tunnel-Wall Mounted Stereo-PIV High-Speed Optical Camera Rig (ZERO humans, ZERO booth!)
  const stereoPivWallRig = new THREE.Group();
  stereoPivWallRig.name = "stereo-piv-wall-camera-rig";
  stereoPivWallRig.position.set(-1.35, 1.56, -4.18);
  root.add(stereoPivWallRig);

  const wallRailGeos: THREE.BufferGeometry[] = [];
  const wallBar = new THREE.BoxGeometry(2.15, 0.14, 0.16);
  wallRailGeos.push(wallBar);
  for (const sx of [-0.96, 0.96]) {
    const wallBracket = new THREE.BoxGeometry(0.14, 0.34, 0.34);
    wallBracket.translate(sx, 0, -0.14);
    wallRailGeos.push(wallBracket);
  }
  stereoPivWallRig.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(wallRailGeos)), carbonHousingMat),
  );

  // Sync LED status bar on wall rail
  const stereoWallLed = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(1.72, 0.028, 0.022)),
    pivEmitterLedMat,
  );
  stereoWallLed.position.set(0, 0.0, 0.09);
  stereoPivWallRig.add(stereoWallLed);

  const buildStereoCameraPod = (xPos: number): THREE.Group => {
    const camGimbal = new THREE.Group();
    camGimbal.position.set(xPos, 0.0, 0.24);
    stereoPivWallRig.add(camGimbal);

    const yoke = new THREE.Mesh(
      registry.track(new THREE.BoxGeometry(0.18, 0.22, 0.12)),
      anodizedOrangeMat,
    );
    yoke.position.set(0, 0, -0.06);
    camGimbal.add(yoke);

    const body = new THREE.Mesh(
      registry.track(new THREE.BoxGeometry(0.20, 0.18, 0.28)),
      darkBilletMat,
    );
    body.position.set(0, 0, 0.06);
    camGimbal.add(body);

    const barrelGeo = registry.track(new THREE.CylinderGeometry(0.062, 0.072, 0.22, 16));
    barrelGeo.rotateX(Math.PI / 2);
    const barrel = new THREE.Mesh(barrelGeo, titaniumMat);
    barrel.position.set(0, 0, 0.24);
    camGimbal.add(barrel);

    const lensRing = new THREE.Mesh(
      registry.track(new THREE.TorusGeometry(0.058, 0.008, 8, 20)),
      pivEmitterLedMat,
    );
    lensRing.position.set(0, 0, 0.352);
    camGimbal.add(lensRing);

    return camGimbal;
  };

  const stereoCamLeft = buildStereoCameraPod(-0.68);
  const stereoCamRight = buildStereoCameraPod(0.68);

  // =========================================================================
  // 4. GLEAMING HYDRAULIC ANGLE-OF-ATTACK (AoA) STING ACTUATOR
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

  const stingBaseGeos: THREE.BufferGeometry[] = [];
  const rearBase = new THREE.BoxGeometry(0.64, 0.14, 0.58);
  rearBase.translate(-2.68, 0.07, 0);
  stingBaseGeos.push(rearBase);

  const rearBarrel = new THREE.CylinderGeometry(0.105, 0.128, 0.48, 16);
  rearBarrel.rotateZ(-0.24);
  rearBarrel.translate(-2.62, 0.30, 0);
  stingBaseGeos.push(rearBarrel);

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
  stingBoomPivot.add(
    new THREE.Mesh(registry.track(mergeGeometriesSimple(boomGeos)), titaniumMat),
  );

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
  // 5. WINGTIP VORTEX SWIRL ALERT RINGS (Counter-Rotating Halos)
  // =========================================================================
  const vortexRingsGroup = new THREE.Group();
  vortexRingsGroup.name = "wingtip-vortex-alert-rings";
  root.add(vortexRingsGroup);

  const vortexRingMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#f97316").multiplyScalar(1.65),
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
    const tipGrp = new THREE.Group();
    tipGrp.position.set(-2.18, 1.02, side * 0.58);
    tipGrp.rotation.y = Math.PI / 2;
    const outerArc = new THREE.Mesh(ringArcGeo, vortexRingMat);
    const innerArc = new THREE.Mesh(ringInnerGeo, vortexCoreMat);
    innerArc.rotation.z = Math.PI;
    tipGrp.add(outerArc, innerArc);
    vortexRingsGroup.add(tipGrp);
    vortexSpinners.push({ mesh: tipGrp, side, speedMul: 1.0 });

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
  // 6. SUPERSONIC MACH SHOCK CONE & EMERALD VALIDATION PERIMETER HALO
  // =========================================================================
  const machConeMat = createMachShockConeMaterial(registry);
  const machConeGeo = registry.track(new THREE.ConeGeometry(1.92, 4.95, 36, 1, true));
  machConeGeo.rotateZ(-Math.PI / 2);
  const machConeMesh = new THREE.Mesh(machConeGeo, machConeMat);
  machConeMesh.position.set(0.02, 0.62, 0);
  machConeMesh.renderOrder = 6;
  root.add(machConeMesh);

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

  // Pre-allocated scratch colors for ZERO per-frame allocations!
  const scratchColorA = new THREE.Color();
  const scratchColorB = new THREE.Color();
  const scratchColorC = new THREE.Color();
  const cyanColor = new THREE.Color("#22d3ee");
  const goldColor = new THREE.Color("#fbbf24");
  const orangeColor = new THREE.Color("#f97316");
  const emeraldColor = new THREE.Color("#34d399");

  const update = (
    frame: TunnelChoreographyFrame,
    dt: number,
    elapsedSec: number,
    speedNorm: number,
    isLightTheme: boolean,
  ): void => {
    const clampedDt = Math.min(0.05, Math.max(0, dt));

    // 1. PRIMARY ACTOR: Overhead 5-Hole Pitot-Static Aero-Rake Robotic Gantry (2-Link Analytic IK)
    gantryCarriageGroup.position.x = frame.pitotGantryX;
    const dy = clamp(GANTRY_SHOULDER_Y - frame.pitotGantryHeadY, 0.35, ARM_L1 + ARM_L2 - 0.08);
    const dz = clamp(frame.pitotGantryHeadZ - (GANTRY_RAIL_Z + 0.04), 0.20, 1.38);
    const dist = clamp(Math.hypot(dy, dz), 0.32, ARM_L1 + ARM_L2 - 0.04);

    const phiTarget = Math.atan2(dz, dy);
    const cosAlpha = clamp(
      (ARM_L1 * ARM_L1 + dist * dist - ARM_L2 * ARM_L2) / (2 * ARM_L1 * dist),
      -1,
      1,
    );
    const alpha = Math.acos(cosAlpha);
    const theta1 = phiTarget - alpha; // bows elbow cleanly outward (-Z) away from car!

    const cosBeta = clamp(
      (ARM_L1 * ARM_L1 + ARM_L2 * ARM_L2 - dist * dist) / (2 * ARM_L1 * ARM_L2),
      -1,
      1,
    );
    const elbowBend = Math.PI - Math.acos(cosBeta);

    gantryUpperArmPivot.rotation.x = -theta1;
    gantryElbowPivot.rotation.x = -elbowBend;
    gantryWristPivot.rotation.x = theta1 + elbowBend; // keeps 5-hole Pitot rake strictly plumb vertical!
    pitotRakeHeadGroup.rotation.y = frame.pitotRakeYawRad;

    // Sync gantry telemetry LED strip & glowing cyan/gold 5-hole Pitot pressure-sensor tips!
    scratchColorA.set(frame.rigAccentHex);
    const gantryPulse = 1.25 + 0.30 * Math.sin(elapsedSec * 4.2);
    gantryStatusLedMat.color.copy(scratchColorA).multiplyScalar(gantryPulse);

    const tipWaveA = 0.5 + 0.5 * Math.sin(elapsedSec * 5.2);
    const tipWaveB = 0.5 + 0.5 * Math.cos(elapsedSec * 4.6 + 1.1);
    scratchColorB.copy(cyanColor).lerp(goldColor, frame.pitotTipGoldMix * 0.85);
    scratchColorC.copy(goldColor).lerp(cyanColor, (1 - frame.pitotTipGoldMix) * 0.65);
    if (frame.validationHaloIntensity > 0.35) {
      scratchColorB.lerp(emeraldColor, frame.validationHaloIntensity * 0.55);
    }
    pitotTipPrimaryMat.color.copy(scratchColorB).multiplyScalar(1.45 + tipWaveA * 0.55);
    pitotTipAccentMat.color.copy(scratchColorC).multiplyScalar(1.45 + tipWaveB * 0.55);

    pitotWakeMatrixMat.uniforms.uTime.value = elapsedSec;
    pitotWakeMatrixMat.uniforms.uIntensity.value = frame.pitotWakeGridIntensity;
    pitotWakeMatrixMat.uniforms.uGoldMix.value = frame.pitotTipGoldMix;
    pitotWakeMatrixMat.uniforms.uTurbulence.value = frame.smokeTurbulence;

    // 2. SECONDARY ACTOR A: Motorized 9-Nozzle Smoke-Streamline Rake + GLSL Ribbons
    smokeCombPivot.position.y = frame.smokeRakeLiftY;
    smokePlumeMat.uniforms.uTime.value = elapsedSec;
    smokePlumeMat.uniforms.uSpeedNorm.value = speedNorm;
    smokePlumeMat.uniforms.uSmokeIntensity.value = frame.smokeIntensity;
    smokePlumeMat.uniforms.uTurbulence.value = frame.smokeTurbulence;
    smokePlumeMat.uniforms.uColorMix.value = frame.smokeColorMix;
    smokePlumeMat.uniforms.uAoAPitch.value = frame.stingPitchRad;
    smokePlumeMat.uniforms.uRakeLiftY.value = frame.smokeRakeLiftY;
    smokePlumeMat.uniforms.uPivLaserX.value = frame.pivLaserX;
    smokePlumeMat.uniforms.uPivLaserIntensity.value = frame.pivLaserIntensity;
    smokePlumeMat.uniforms.uLightTheme.value = isLightTheme ? 1.0 : 0.0;

    scratchColorB.copy(cyanColor).lerp(orangeColor, Math.min(1, frame.smokeTurbulence));
    if (frame.pivLaserIntensity > 0.45 || frame.validationHaloIntensity > 0.35) {
      scratchColorB.lerp(
        emeraldColor,
        Math.max(frame.pivLaserIntensity * 0.75, frame.validationHaloIntensity),
      );
    }
    nozzleLedMat.color.copy(scratchColorB).multiplyScalar(1.38 + frame.smokeIntensity * 0.25);

    // 3. SECONDARY ACTOR B: Automated 532nm Laser-PIV Sheet Emitter & Stereo-PIV Wall Optics
    const pivInt = frame.pivLaserIntensity;
    pivHeadGroup.position.x = frame.pivLaserX;
    laserSheetPlane.visible = pivInt > 0.02;
    floorLaserLine.visible = pivInt > 0.02;
    pivVortexTargetRing.visible = pivInt > 0.18;
    pivLaserMat.uniforms.uTime.value = elapsedSec;
    pivLaserMat.uniforms.uIntensity.value = pivInt;
    floorLaserLineMat.opacity = pivInt * 0.88;
    pivVortexRingMat.opacity = pivInt * (0.42 + 0.18 * Math.sin(elapsedSec * 5.8));
    pivVortexTargetRing.rotation.z += 2.2 * clampedDt;

    pivEmitterLedMat.color
      .copy(emeraldColor)
      .multiplyScalar(1.25 + pivInt * 0.75 + 0.2 * Math.sin(elapsedSec * 6.0));

    // Stereo-PIV high-speed wall cameras smoothly converge on live laser X coordinate!
    const targetDxLeft = frame.pivLaserX - (-1.35 - 0.68);
    const targetDxRight = frame.pivLaserX - (-1.35 + 0.68);
    const camDepthZ = 4.18;
    stereoCamLeft.rotation.y = Math.atan2(targetDxLeft, camDepthZ);
    stereoCamRight.rotation.y = Math.atan2(targetDxRight, camDepthZ);

    pivGridMat.opacity = frame.pivGridIntensity * (0.28 + 0.10 * Math.sin(elapsedSec * 3.0));
    pivGridMat.color
      .copy(cyanColor)
      .lerp(emeraldColor, Math.max(pivInt, frame.validationHaloIntensity))
      .multiplyScalar(1.15);

    // 4. Hydraulic AoA Sting Actuator articulation
    const ext = frame.stingExtendRatio;
    stingBoomPivot.position.y = 0.48 + frame.stingLiftM * 0.72;
    stingBoomPivot.rotation.z = frame.stingPitchRad * 0.85;
    rearPitchRam.position.y = 0.40 + ext * 0.22;

    const frontRamH = Math.max(
      0.03,
      frame.stingLiftM + 0.86 * Math.sin(frame.stingPitchRad) + 0.08,
    );
    frontChromeRam.scale.y = frontRamH;
    frontChromeRam.position.y = frontRamH * 0.5 + 0.01;
    frontChromeRam.visible = frame.stingLiftM > 0.015;

    const rearRamH = Math.max(
      0.03,
      frame.stingLiftM - 0.82 * Math.sin(frame.stingPitchRad) + 0.08,
    );
    rearChromeRam.scale.y = rearRamH;
    rearChromeRam.position.y = rearRamH * 0.5 + 0.01;
    rearChromeRam.visible = frame.stingLiftM > 0.015;

    stingCollarLedMat.color.copy(scratchColorA).multiplyScalar(1.35 + ext * 0.55);

    // 5. Counter-Rotating Wingtip Vortex Swirl Alert Rings
    const vInt = frame.vortexRingIntensity;
    vortexRingsGroup.visible = vInt > 0.05;
    vortexRingsGroup.position.y = frame.stingLiftM * 0.32;
    vortexRingMat.opacity = vInt * (0.78 + 0.16 * Math.sin(elapsedSec * 6.0));
    vortexCoreMat.opacity = vInt * (0.68 + 0.18 * Math.cos(elapsedSec * 5.2));
    vortexRingMat.color
      .copy(cyanColor)
      .lerp(orangeColor, Math.min(1, vInt * 1.15))
      .multiplyScalar(1.65);

    for (const sp of vortexSpinners) {
      sp.mesh.rotation.z += sp.side * frame.vortexSpinRate * sp.speedMul * clampedDt;
    }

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
    pitotGantryGroup,
    pitotCeilingPylons,
    pivCeilingRail,
    stereoPivWallRig,
    smokeRakeGroup,
    stingGroup,
    pivLaserGroup,
    vortexRingsGroup,
    machConeMesh,
    validationHaloGroup,
    update,
  };
}
