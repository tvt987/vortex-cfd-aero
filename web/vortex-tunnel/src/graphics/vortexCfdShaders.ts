import * as THREE from "three";
import { DisposableRegistry, type PbrGeneratorOptions, type PbrTextureStack } from "./proceduralPbrFoundry";

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clampByte(v: number): number {
  const n = Math.round(clamp01(v) * 255);
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function hash2D(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}

function smoothNoise(u: number, v: number, freq: number, seed: number): number {
  const period = Math.max(1, Math.round(freq));
  const fx = u * period;
  const fy = v * period;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const n00 = hash2D(x0, y0, period, seed);
  const n10 = hash2D(x0 + 1, y0, period, seed);
  const n01 = hash2D(x0, y0 + 1, period, seed);
  const n11 = hash2D(x0 + 1, y0 + 1, period, seed);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function fbm(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    sum += amp * smoothNoise(u, v, freq, seed + i * 71);
    norm += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0.5;
}

function buildSobelNormal(height: Float32Array, size: number, strength: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(size * size * 4));
  const mask = size - 1;
  const sample = (x: number, y: number): number => height[((y & mask) * size) + (x & mask)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const inv = 1.0 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      out[idx] = clampByte(nx * inv * 0.5 + 0.5);
      out[idx + 1] = clampByte(ny * inv * 0.5 + 0.5);
      out[idx + 2] = clampByte(nz * inv * 0.5 + 0.5);
      out[idx + 3] = 255;
    }
  }
  return out;
}

function makeTex(
  data: Uint8Array<ArrayBuffer>,
  size: number,
  colorSpace: THREE.ColorSpace,
  rx: number,
  ry: number,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function buildStack(
  id: string,
  size: number,
  albedo: Uint8Array<ArrayBuffer>,
  height: Float32Array,
  rough: Uint8Array<ArrayBuffer>,
  metal: Uint8Array<ArrayBuffer> | undefined,
  opts: PbrGeneratorOptions,
  normalStrength: number,
): PbrTextureStack {
  const rx = opts.repeatX ?? 1;
  const ry = opts.repeatY ?? 1;
  const normal = buildSobelNormal(height, size, opts.normalStrength ?? normalStrength);
  const map = makeTex(albedo, size, THREE.SRGBColorSpace, rx, ry);
  const normalMap = makeTex(normal, size, THREE.NoColorSpace, rx, ry);
  const roughnessMap = makeTex(rough, size, THREE.NoColorSpace, rx, ry);
  const metalnessMap = metal ? makeTex(metal, size, THREE.NoColorSpace, rx, ry) : undefined;
  const all = metalnessMap ? [map, normalMap, roughnessMap, metalnessMap] : [map, normalMap, roughnessMap];
  opts.registry?.trackMany(all);

  const stack: PbrTextureStack = {
    id,
    size,
    map,
    normalMap,
    roughnessMap,
    metalnessMap,
    setRepeat(nx: number, ny: number): PbrTextureStack {
      for (const tex of all) tex.repeat.set(nx, ny);
      return stack;
    },
    dispose(): void {
      for (const tex of all) tex.dispose();
    },
  };
  return stack;
}

/**
 * Calibrated stainless-steel rolling-road wind-tunnel conveyor belt PBR stack:
 * directional brushed steel belt grain, rubber tire scrub tracks, and metric hash lines.
 */
export function createRollingRoadBeltPbr(options: PbrGeneratorOptions = {}): PbrTextureStack {
  const size = options.size ?? 512;
  const seed = options.seed ?? 1201;
  const albedo = new Uint8Array(new ArrayBuffer(size * size * 4));
  const rough = new Uint8Array(new ArrayBuffer(size * size * 4));
  const metal = new Uint8Array(new ArrayBuffer(size * size * 4));
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size; // lateral across belt (-Z..+Z)
    const distCenter = Math.abs(v - 0.5);
    const tireTrack = Math.exp(-Math.pow((distCenter - 0.255) / 0.055, 2));
    const centerLine = distCenter < 0.0055 ? 1.0 : 0.0;
    const edgeRail = distCenter > 0.455 ? 1.0 : 0.0;

    for (let x = 0; x < size; x++) {
      const u = x / size; // longitudinal along wind direction
      const microBrush = fbm(u * 1.5, v * 16.0, 8, 4, seed);
      const fineGrain = smoothNoise(u * 24, v * 48, 4, seed + 19);
      const stationTick = (u * 4) % 1 < 0.012 && distCenter > 0.34 && distCenter < 0.44 ? 1.0 : 0.0;
      const minorTick = (u * 16) % 1 < 0.008 && distCenter > 0.39 && distCenter < 0.44 ? 1.0 : 0.0;

      let r = 0.145 + microBrush * 0.055 + fineGrain * 0.015;
      let g = 0.162 + microBrush * 0.058 + fineGrain * 0.015;
      let b = 0.190 + microBrush * 0.065 + fineGrain * 0.018;
      let rg = 0.34 + (1 - microBrush) * 0.14;
      let mt = 0.72;
      let h = 0.52 + (microBrush - 0.5) * 0.14;

      // Rubber tire contact tracks (slightly darker and rougher)
      r *= 1 - tireTrack * 0.28;
      g *= 1 - tireTrack * 0.28;
      b *= 1 - tireTrack * 0.26;
      rg = clamp01(rg + tireTrack * 0.24);
      mt *= 1 - tireTrack * 0.38;

      if (edgeRail > 0.5) {
        r = 0.28;
        g = 0.31;
        b = 0.35;
        rg = 0.26;
        mt = 0.88;
        h = 0.78;
      }
      if (centerLine > 0.5) {
        r = 0.22;
        g = 0.78;
        b = 0.94;
        rg = 0.22;
        mt = 0.25;
        h = 0.62;
      }
      if (stationTick > 0.5 || minorTick > 0.5) {
        const s = stationTick > 0.5 ? 0.75 : 0.45;
        r += s * 0.52;
        g += s * 0.58;
        b += s * 0.64;
        rg = 0.24;
        h = 0.64;
      }

      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(r);
      albedo[idx + 1] = clampByte(g);
      albedo[idx + 2] = clampByte(b);
      albedo[idx + 3] = 255;

      const rb = clampByte(rg);
      rough[idx] = rough[idx + 1] = rough[idx + 2] = rb;
      rough[idx + 3] = 255;

      const mb = clampByte(mt);
      metal[idx] = metal[idx + 1] = metal[idx + 2] = mb;
      metal[idx + 3] = 255;

      height[y * size + x] = h;
    }
  }

  return buildStack("rolling-road-belt", size, albedo, height, rough, metal, options, 2.0);
}

/**
 * Anodized satin-metallic Formula livery paint PBR stack with metallic micro-flake
 * and crisp motorsport carbon-panel shutlines.
 */
export function createSatinLiveryPbr(options: PbrGeneratorOptions = {}): PbrTextureStack {
  const size = options.size ?? 512;
  const seed = options.seed ?? 1307;
  const albedo = new Uint8Array(new ArrayBuffer(size * size * 4));
  const rough = new Uint8Array(new ArrayBuffer(size * size * 4));
  const metal = new Uint8Array(new ArrayBuffer(size * size * 4));
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const flake = smoothNoise(u * 44, v * 44, 4, seed);
      const sheen = fbm(u * 2, v * 2, 4, 3, seed + 29);
      const panelU = (u * 2) % 1;
      const panelV = (v * 2) % 1;
      const seam = panelU < 0.005 || panelV < 0.005 ? 1.0 : 0.0;

      // Deep motorsport sapphire-cobalt titanium satin metallic
      const r = (0.075 + sheen * 0.04 + flake * 0.03) * (1 - seam * 0.65);
      const g = (0.245 + sheen * 0.08 + flake * 0.04) * (1 - seam * 0.65);
      const b = (0.525 + sheen * 0.12 + flake * 0.05) * (1 - seam * 0.65);

      const rg = clamp01(0.18 + flake * 0.09 + seam * 0.45);
      const mt = clamp01(0.76 + flake * 0.14 - seam * 0.5);
      const h = clamp01(0.60 + (flake - 0.5) * 0.05 - seam * 0.48);

      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(r);
      albedo[idx + 1] = clampByte(g);
      albedo[idx + 2] = clampByte(b);
      albedo[idx + 3] = 255;

      const rb = clampByte(rg);
      rough[idx] = rough[idx + 1] = rough[idx + 2] = rb;
      rough[idx + 3] = 255;

      const mb = clampByte(mt);
      metal[idx] = metal[idx + 1] = metal[idx + 2] = mb;
      metal[idx + 3] = 255;

      height[y * size + x] = h;
    }
  }

  return buildStack("satin-livery-metallic", size, albedo, height, rough, metal, options, 1.5);
}

/**
 * Scrubbed Formula 1 racing slick tire rubber PBR stack.
 */
export function createSlickTirePbr(options: PbrGeneratorOptions = {}): PbrTextureStack {
  const size = options.size ?? 256;
  const seed = options.seed ?? 1409;
  const albedo = new Uint8Array(new ArrayBuffer(size * size * 4));
  const rough = new Uint8Array(new ArrayBuffer(size * size * 4));
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const scrub = fbm(u * 14, v * 2.5, 6, 4, seed);
      const grain = smoothNoise(u * 32, v * 32, 4, seed + 37);
      const moldSeam = Math.abs(v - 0.5) < 0.01 ? 1.0 : 0.0;

      const base = 0.075 + scrub * 0.055 + grain * 0.02 + moldSeam * 0.025;
      const idx = (y * size + x) * 4;
      albedo[idx] = clampByte(base);
      albedo[idx + 1] = clampByte(base * 1.02);
      albedo[idx + 2] = clampByte(base * 1.06);
      albedo[idx + 3] = 255;

      const rb = clampByte(0.62 + (1 - scrub) * 0.24 - moldSeam * 0.12);
      rough[idx] = rough[idx + 1] = rough[idx + 2] = rb;
      rough[idx + 3] = 255;

      height[y * size + x] = clamp01(0.5 + (scrub - 0.5) * 0.26 + (grain - 0.5) * 0.12 + moldSeam * 0.22);
    }
  }

  return buildStack("f1-slick-tire", size, albedo, height, rough, undefined, options, 2.2);
}

// ============================================================================
// CUSTOM GLSL SHADER 1: CfdStreamlineRibbonGLSL
// Volumetric 3D CFD streamline ribbons & counter-rotating wingtip vortices
// dynamically colored by live velocity/Cp pressure with animated flow pulses.
// ============================================================================

export const CFD_STREAMLINE_VERTEX_SHADER = /* glsl */ `
  attribute float aCp;
  attribute float aPhase;
  attribute float aZone;

  uniform float uTime;
  uniform float uSpeedNorm;
  uniform float uStallSeverity;
  uniform float uDrsOpen;
  uniform float uPorpoiseFreq;
  uniform float uYawRad;

  varying vec2 vUv;
  varying float vCp;
  varying float vPhase;
  varying float vZone;
  varying float vSpeedBoost;

  void main() {
    vUv = uv;
    vCp = aCp;
    vPhase = aPhase;
    vZone = aZone;

    vec3 pos = position;

    // Crosswind yaw deflection downstream (car nose at +X, wake flows toward -X)
    float downstream = clamp((2.6 - pos.x) / 6.2, 0.0, 1.0);
    pos.z += sin(uYawRad) * downstream * 1.15;

    // Underfloor Venturi porpoising stall turbulence wave when ride height < 18mm
    if (aZone > 0.5 && aZone < 1.5 && uStallSeverity > 0.01) {
      float wave = sin(pos.x * 7.5 - uTime * uPorpoiseFreq * 4.5 + aPhase * 6.2831);
      float burst = smoothstep(0.15, 0.85, downstream);
      pos.y += wave * 0.065 * uStallSeverity * burst;
      pos.z += cos(pos.x * 5.2 - uTime * 8.0 + aPhase * 9.0) * 0.04 * uStallSeverity * burst;
    }

    // Rear-wing DRS slot stream straightens & drops wake upwash angle when DRS opens
    if (aZone > 1.5 && aZone < 2.5) {
      float wakeFactor = smoothstep(-1.7, -3.9, pos.x);
      pos.y -= uDrsOpen * 0.26 * wakeFactor;
    }

    // Wingtip helical vortices tighten at higher speed and loosen slightly under DRS
    if (aZone > 2.5 && aZone < 3.5) {
      float wakeFactor = smoothstep(-1.9, -4.3, pos.x);
      float spin = uTime * (4.5 + uSpeedNorm * 4.5) + pos.x * 2.4;
      float amp = 0.025 * (1.0 - 0.35 * uDrsOpen) * wakeFactor;
      pos.y += sin(spin) * amp;
      pos.z += cos(spin) * amp;
    }

    vSpeedBoost = clamp(1.0 + max(0.0, -aCp) * 0.42 + uDrsOpen * 0.22 * step(1.5, aZone), 0.7, 2.3);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const CFD_STREAMLINE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSpeedNorm;
  uniform float uStallSeverity;
  uniform float uDrsOpen;
  uniform float uOpacity;
  uniform float uLightTheme;

  varying vec2 vUv;
  varying float vCp;
  varying float vPhase;
  varying float vZone;
  varying float vSpeedBoost;

  // Scientific Aero Cp / Velocity colormap:
  // Cp -2.8 (ultra-fast Venturi suction) -> cyan/aqua
  // Cp -1.2 (accelerated flow)           -> electric azure
  // Cp  0.0 (freestream)                 -> cool sky/indigo
  // Cp +0.8 (stagnation / high pressure) -> amber-crimson
  vec3 aeroCpPalette(float cp) {
    float t = clamp((cp + 2.8) / 3.8, 0.0, 1.0);
    vec3 cSuction = vec3(0.02, 0.96, 0.88);
    vec3 cFast    = vec3(0.08, 0.62, 1.00);
    vec3 cNeutral = vec3(0.30, 0.48, 0.96);
    vec3 cWarm    = vec3(0.98, 0.66, 0.16);
    vec3 cStag    = vec3(0.96, 0.22, 0.24);
    if (t < 0.32) return mix(cSuction, cFast, t / 0.32);
    if (t < 0.62) return mix(cFast, cNeutral, (t - 0.32) / 0.30);
    if (t < 0.82) return mix(cNeutral, cWarm, (t - 0.62) / 0.20);
    return mix(cWarm, cStag, (t - 0.82) / 0.18);
  }

  void main() {
    float flowSpeed = (0.45 + 0.85 * uSpeedNorm) * vSpeedBoost;
    float p1 = fract(vUv.x * 2.4 - uTime * flowSpeed + vPhase);
    float p2 = fract(vUv.x * 4.8 - uTime * flowSpeed * 1.15 + vPhase * 1.7);

    // Sleek elongated aerodynamic comet pulse along the 3D ribbon (preserve rich Cp hue!)
    float pulse1 = smoothstep(0.0, 0.72, p1) * smoothstep(1.0, 0.84, p1);
    float pulse2 = smoothstep(0.0, 0.65, p2) * smoothstep(1.0, 0.88, p2);
    float pulse = clamp(pulse1 * 0.85 + pulse2 * 0.38, 0.0, 1.0);

    // Smooth cross-ribbon core profile and nose/tail longitudinal fade
    float across = pow(sin(clamp(vUv.y, 0.0, 1.0) * 3.14159265), 1.6);
    float endFade = smoothstep(0.0, 0.07, vUv.x) * smoothstep(1.0, 0.88, vUv.x);

    vec3 baseCol = aeroCpPalette(vCp);

    // Highlight rear wingtip vortex cores in vivid electric indigo-violet
    if (vZone > 2.5 && vZone < 3.5) {
      baseCol = mix(baseCol, vec3(0.42, 0.32, 1.00), 0.55 + 0.25 * (1.0 - uDrsOpen));
    }
    // Highlight underfloor Venturi suction jet in luminous turquoise-emerald
    if (vZone > 0.5 && vZone < 1.5) {
      baseCol = mix(baseCol, vec3(0.0, 0.92, 0.84), 0.45);
      if (uStallSeverity > 0.05) {
        float flash = 0.6 + 0.4 * sin(uTime * 14.0 + vUv.x * 16.0);
        baseCol = mix(baseCol, vec3(1.0, 0.14, 0.18), uStallSeverity * (0.65 + 0.30 * flash));
      }
    }
    // Highlight front-wing outwash streams in crisp amber-cyan gradient
    if (vZone > 3.5) {
      baseCol = mix(vec3(0.98, 0.54, 0.12), vec3(0.06, 0.76, 0.98), smoothstep(0.15, 0.65, vUv.x));
    }

    // Keep saturation razor-rich (avoid ACES HDR white washout!)
    vec3 glowCol = mix(baseCol, baseCol * 1.35 + vec3(0.14, 0.18, 0.20), pulse * 0.45);
    float brightness = mix(0.96, 0.84, uLightTheme) * (0.62 + pulse * 0.58);
    float alpha = across * endFade * (0.24 + pulse * 0.62) * uOpacity;

    if (alpha < 0.02) discard;
    gl_FragColor = vec4(glowCol * brightness, clamp(alpha, 0.0, 0.92));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createCfdStreamlineRibbonMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    vertexShader: CFD_STREAMLINE_VERTEX_SHADER,
    fragmentShader: CFD_STREAMLINE_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uSpeedNorm: { value: 1.0 },
      uStallSeverity: { value: 0.0 },
      uDrsOpen: { value: 0.0 },
      uPorpoiseFreq: { value: 0.0 },
      uYawRad: { value: 0.0 },
      uOpacity: { value: 0.82 },
      uLightTheme: { value: 0.0 },
    },
  });
  mat.userData.tvtCustomShader = "CfdStreamlineRibbonGLSL";
  return mat;
}

// ============================================================================
// CUSTOM GLSL SHADER 2: SurfaceCpHeatmapGLSL
// Live 16-station scientific Cp pressure heatmap conformal shell on the F1 car
// with crisp iso-bar contours, Fresnel curvature lighting & component focus.
// ============================================================================

export const SURFACE_CP_HEATMAP_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const SURFACE_CP_HEATMAP_FRAGMENT_SHADER = /* glsl */ `
  uniform float uCpUpper[16];
  uniform float uCpLower[16];
  uniform float uTime;
  uniform float uStallSeverity;
  uniform float uOpacity;
  uniform float uHighlightStrength;
  uniform vec3 uKeyLightDir;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;

  float sampleArray16(float arr[16], float xNorm) {
    float fIdx = clamp(xNorm, 0.0, 1.0) * 15.0;
    int i0 = int(floor(fIdx));
    int i1 = min(i0 + 1, 15);
    float frac = fIdx - float(i0);
    float v0 = 0.0;
    float v1 = 0.0;
    for (int i = 0; i < 16; i++) {
      if (i == i0) v0 = arr[i];
      if (i == i1) v1 = arr[i];
    }
    return mix(v0, v1, frac);
  }

  vec3 scientificCpColor(float cp) {
    // High-contrast Ansys Fluent / Star-CCM+ Aerodynamic Cp Jet/Turbo spectrum:
    // -2.6.. -1.2 deep violet-cyan suction -> -0.5 cobalt -> 0.0 emerald -> +0.45 amber -> +0.95 crimson stagnation
    float t = clamp((cp + 1.45) / 2.45, 0.0, 1.0);
    vec3 c0 = vec3(0.04, 0.22, 0.88);
    vec3 c1 = vec3(0.00, 0.78, 0.92);
    vec3 c2 = vec3(0.08, 0.82, 0.42);
    vec3 c3 = vec3(0.98, 0.68, 0.06);
    vec3 c4 = vec3(0.94, 0.12, 0.16);
    if (t < 0.26) return mix(c0, c1, t / 0.26);
    if (t < 0.52) return mix(c1, c2, (t - 0.26) / 0.26);
    if (t < 0.78) return mix(c2, c3, (t - 0.52) / 0.26);
    return mix(c3, c4, (t - 0.78) / 0.22);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uKeyLightDir);

    // Nose is at +2.38, rear diffuser exit is at -2.22 -> span = 4.60 m
    float xNorm = clamp((2.38 - vWorldPos.x) / 4.60, 0.0, 1.0);
    float cpU = sampleArray16(uCpUpper, xNorm);
    float cpL = sampleArray16(uCpLower, xNorm);

    // Lower floor & Venturi edge channels show intense deep cyan-cobalt negative Cp suction
    float floorEdgeMask = smoothstep(0.32, 0.14, vWorldPos.y) * smoothstep(0.20, 0.52, abs(vWorldPos.z));
    float lowerMask = max(smoothstep(0.25, -0.35, N.y) * smoothstep(0.55, 0.14, vWorldPos.y), floorEdgeMask * 0.72);
    float cp = mix(cpU - 0.38 * smoothstep(0.2, 0.75, xNorm), cpL * 0.68, lowerMask);

    // Physical aerodynamic surface curvature modulation:
    // Forward stagnation zones (+N.x) -> bright crimson/amber; accelerated sidepod/wing crests -> deep cyan/blue
    float stagBoost = pow(max(N.x, 0.0), 2.2) * 0.95;
    float accelDrop = pow(abs(N.z), 1.8) * 0.58 + smoothstep(0.45, 0.92, vWorldPos.y) * 0.35;
    cp = clamp(cp + stagBoost - accelDrop, -2.6, 1.05);

    vec3 col = scientificCpColor(cp);

    // Sharp scientific iso-bar pressure contour lines
    float contour = smoothstep(0.91, 0.985, abs(sin(cp * 15.708)));
    col = mix(col, vec3(0.04, 0.08, 0.14), contour * 0.55);

    // Pulsing stall turbulence on lower floor surfaces when h < 18mm
    if (uStallSeverity > 0.05 && lowerMask > 0.25) {
      float pulse = 0.5 + 0.5 * sin(uTime * 12.0 + vWorldPos.x * 10.0);
      col = mix(col, vec3(1.0, 0.12, 0.16), uStallSeverity * 0.65 * pulse);
    }

    // Studio shading & specular rim preserving sculpted car curvature
    float diff = 0.42 + 0.58 * max(dot(N, L), 0.0);
    vec3 H = normalize(V + L);
    float spec = pow(max(dot(N, H), 0.0), 64.0) * 0.28;
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);

    vec3 lit = col * diff + vec3(spec) + vec3(0.35, 0.85, 1.0) * fresnel * 0.18;
    lit += vec3(0.20, 0.85, 1.0) * uHighlightStrength * (0.28 + 0.55 * fresnel);

    gl_FragColor = vec4(lit, clamp(uOpacity, 0.0, 0.96));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSurfaceCpHeatmapMaterial(): THREE.ShaderMaterial {
  const defaultUpper = [0.92, 0.56, 0.42, 0.24, 0.14, 0.08, 0.04, -0.05, -0.1, -0.04, 0.06, 0.18, 0.62, 0.82, 0.05, -0.08];
  const defaultLower = [-0.35, -0.95, -0.58, -1.42, -2.02, -2.31, -2.10, -1.89, -1.66, -1.48, -0.97, -0.78, -0.90, -1.01, -0.21, -0.12];
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: SURFACE_CP_HEATMAP_VERTEX_SHADER,
    fragmentShader: SURFACE_CP_HEATMAP_FRAGMENT_SHADER,
    uniforms: {
      uCpUpper: { value: defaultUpper },
      uCpLower: { value: defaultLower },
      uTime: { value: 0 },
      uStallSeverity: { value: 0 },
      uOpacity: { value: 0.94 },
      uHighlightStrength: { value: 0.0 },
      uKeyLightDir: { value: new THREE.Vector3(0.45, 0.82, 0.35).normalize() },
    },
  });
  mat.userData.tvtCustomShader = "SurfaceCpHeatmapGLSL";
  return mat;
}

// ============================================================================
// CUSTOM GLSL SHADER 3: AeroSectionSliceGLSL
// Interactive 3D Longitudinal (Y-X) or Lateral (Y-Z) CFD Velocity/Cp Field Slice
// cutting right across the Venturi floor, sidepods, and rear wing wake!
// ============================================================================

export const AERO_SECTION_SLICE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const AERO_SECTION_SLICE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform int uSliceMode;      // 0 = longitudinal (Y-X), 1 = lateral (Y-Z)
  uniform float uSlicePos;     // Z offset (longitudinal) or X offset (lateral)
  uniform float uRideHeightMm;
  uniform float uRakeDeg;
  uniform float uFrontWingDeg;
  uniform float uRearWingDeg;
  uniform float uDrsOpen;
  uniform float uSpeedNorm;
  uniform float uStallSeverity;
  uniform float uCpMin;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  vec3 turboFieldColor(float t) {
    t = clamp(t, 0.0, 1.0);
    vec3 c0 = vec3(0.06, 0.14, 0.45);
    vec3 c1 = vec3(0.02, 0.72, 0.88);
    vec3 c2 = vec3(0.16, 0.90, 0.54);
    vec3 c3 = vec3(0.98, 0.76, 0.14);
    vec3 c4 = vec3(0.95, 0.18, 0.22);
    if (t < 0.25) return mix(c0, c1, t / 0.25);
    if (t < 0.55) return mix(c1, c2, (t - 0.25) / 0.30);
    if (t < 0.80) return mix(c2, c3, (t - 0.55) / 0.25);
    return mix(c3, c4, (t - 0.80) / 0.20);
  }

  void main() {
    // Laser perimeter frame around the interactive section slice
    float edgeX = min(vUv.x, 1.0 - vUv.x);
    float edgeY = min(vUv.y, 1.0 - vUv.y);
    float borderDist = min(edgeX, edgeY);
    float laserFrame = 1.0 - smoothstep(0.004, 0.014, borderDist);

    float x = vWorldPos.x;
    float y = vWorldPos.y;
    float z = vWorldPos.z;

    float rhNorm = clamp((uRideHeightMm - 15.0) / 45.0, 0.0, 1.0);
    float floorY = 0.09 + rhNorm * 0.14;
    float suctionIntensity = clamp(-uCpMin / 2.9, 0.25, 1.15);

    // Evaluate analytical 2D CFD field magnitude (normalized velocity ratio V/V_inf -> 0..1)
    float vRatio = 0.42;

    // 1. Underfloor Venturi throat high-velocity low-pressure jet
    float venturiX = exp(-pow((x + 0.18) / 1.15, 2.0));
    float venturiZ = exp(-pow(abs(z) / 0.68, 2.6));
    float venturiY = exp(-pow((y - floorY * 0.55) / max(floorY * 0.72, 0.06), 2.0));
    float venturiCore = venturiX * venturiZ * venturiY * suctionIntensity;

    // 2. Front wing suction lobe + stagnation nose bubble
    float fwSuction = exp(-pow((x - 2.05) / 0.42, 2.0)) * exp(-pow((y - 0.16) / 0.14, 2.0)) * (0.28 + uFrontWingDeg / 38.0);
    float noseStag = exp(-pow((x - 2.30) / 0.24, 2.0)) * exp(-pow((y - 0.34) / 0.16, 2.0)) * exp(-pow(z / 0.28, 2.0));

    // 3. Diffuser expansion upwash plume behind car
    float diffPlume = exp(-pow((x + 2.05) / 0.75, 2.0)) * exp(-pow((y - (0.34 + (uRakeDeg * 0.04))) / 0.26, 2.0)) * exp(-pow(z / 0.62, 2.0));

    // 4. Rear wing downforce suction & DRS jet relief
    float rwLoad = (0.32 + uRearWingDeg / 40.0) * (1.0 - 0.52 * uDrsOpen);
    float rwField = exp(-pow((x + 2.08) / 0.48, 2.0)) * exp(-pow((y - 0.86) / 0.22, 2.0)) * exp(-pow(z / 0.60, 2.0)) * rwLoad;

    // 5. Turbulent wake deficit behind wheels & diffuser
    float wakeDeficit = smoothstep(-0.6, -2.5, x) * exp(-pow((y - 0.45) / 0.46, 2.0)) * 0.22;

    // Combine velocity magnitude scalar
    vRatio = clamp(0.36 + venturiCore * 0.62 + fwSuction * 0.45 + diffPlume * 0.34 + rwField * 0.42 - noseStag * 0.34 - wakeDeficit, 0.04, 1.0);

    // Choked Venturi stall oscillation ripples when ride height < 18mm
    float stallRipple = 0.0;
    if (uStallSeverity > 0.02) {
      float wave = 0.5 + 0.5 * sin(x * 16.0 - uTime * 14.0 + y * 9.0);
      stallRipple = venturiX * venturiY * uStallSeverity * wave;
      vRatio = mix(vRatio, 0.98, stallRipple * 0.65);
    }

    vec3 fieldCol = turboFieldColor(vRatio);

    // Crisp engineering iso-velocity contours + subtle animated flow-line streaks
    float iso = smoothstep(0.89, 0.98, abs(sin(vRatio * 24.0)));
    float streakCoord = uSliceMode == 0 ? (x * 4.5 + uTime * (2.6 + uSpeedNorm * 2.2)) : (y * 12.0 - uTime * 3.0);
    float flowStreak = smoothstep(0.82, 0.99, sin(streakCoord)) * smoothstep(0.15, 0.85, vRatio);

    // Calibrated subtle metric grid on slice plane (analytic, zero fwidth extension dependency)
    vec2 gridCoord = uSliceMode == 0 ? vec2(x * 2.0, y * 4.0) : vec2(z * 4.0, y * 4.0);
    vec2 gFrac = abs(fract(gridCoord - 0.5) - 0.5);
    float gridLine = 1.0 - smoothstep(0.012, 0.036, min(gFrac.x, gFrac.y));

    vec3 col = fieldCol;
    col = mix(col, vec3(0.96, 0.99, 1.0), iso * 0.52 + flowStreak * 0.22);
    col = mix(col, vec3(0.62, 0.88, 1.0), gridLine * 0.16);

    // Stall alert color shift inside choked throat
    if (stallRipple > 0.15) {
      col = mix(col, vec3(1.0, 0.18, 0.20), stallRipple * 0.72);
    }

    // Glowing cyan/amber laser frame border
    vec3 frameCol = uStallSeverity > 0.05 ? vec3(1.0, 0.28, 0.24) : vec3(0.12, 0.90, 1.0);
    col = mix(col, frameCol * 1.4, laserFrame);

    // Edge-weighted alpha so section cutaway slice reads unmistakably across the Venturi floor & wake
    float fieldStrength = smoothstep(0.28, 0.84, vRatio) * 0.58 + 0.24;
    float alpha = clamp(max(fieldStrength + iso * 0.28 + gridLine * 0.10, laserFrame * 0.96), 0.0, 0.92);

    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createAeroSectionSliceMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: AERO_SECTION_SLICE_VERTEX_SHADER,
    fragmentShader: AERO_SECTION_SLICE_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uSliceMode: { value: 0 },
      uSlicePos: { value: 0.0 },
      uRideHeightMm: { value: 24.0 },
      uRakeDeg: { value: 0.8 },
      uFrontWingDeg: { value: 8.5 },
      uRearWingDeg: { value: 12.0 },
      uDrsOpen: { value: 0.0 },
      uSpeedNorm: { value: 1.0 },
      uStallSeverity: { value: 0.0 },
      uCpMin: { value: -2.31 },
    },
  });
  mat.userData.tvtCustomShader = "AeroSectionSliceGLSL";
  return mat;
}

// ============================================================================
// CUSTOM GLSL SHADER 4: WindTunnelFloorFieldGLSL
// Rolling-road Venturi twin-tunnel suction pressure footprint + optical PIV
// alignment laser grid synchronized live with speed, ride height & stall.
// ============================================================================

export const TUNNEL_FLOOR_FIELD_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const TUNNEL_FLOOR_FIELD_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uBeltOffset;
  uniform float uCpMin;
  uniform float uStallSeverity;
  uniform float uYawRad;
  uniform float uLightTheme;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    // Rotate sample coordinates into car yaw frame for exact underfloor registration
    float cy = cos(-uYawRad);
    float sy = sin(-uYawRad);
    vec2 carXZ = vec2(
      vWorldPos.x * cy - vWorldPos.z * sy,
      vWorldPos.x * sy + vWorldPos.z * cy
    );

    // Twin arched Venturi underfloor tunnels (left & right of central plank)
    float tunnelX = smoothstep(-1.95, -1.25, carXZ.x) * smoothstep(1.15, 0.55, carXZ.x);
    float leftTunnel = exp(-pow((carXZ.y - 0.34) / 0.24, 2.0));
    float rightTunnel = exp(-pow((carXZ.y + 0.34) / 0.24, 2.0));
    float throatPeak = exp(-pow((carXZ.x + 0.05) / 0.82, 2.0));
    float suctionMask = tunnelX * clamp(leftTunnel + rightTunnel, 0.0, 1.0) * (0.45 + 0.55 * throatPeak);

    float suctionGain = clamp(-uCpMin / 2.8, 0.2, 1.15);

    // Animated pressure wave flowing downstream under floor
    float flowWave = 0.78 + 0.22 * sin(carXZ.x * 8.5 + uBeltOffset * 10.0);
    float stallShock = uStallSeverity * (0.55 + 0.45 * sin(uTime * 15.0 + carXZ.x * 12.0));

    // PIV Optical Laser Calibration Grid on the rolling road (analytic smoothstep, zero fwidth dependency)
    vec2 gridP = vec2(vWorldPos.x * 2.0, vWorldPos.z * 2.0);
    vec2 gFrac = abs(fract(gridP - 0.5) - 0.5);
    float grid = (1.0 - smoothstep(0.010, 0.028, min(gFrac.x, gFrac.y))) * smoothstep(5.5, 1.4, length(vWorldPos.xz));

    // Moving belt transverse laser ticks
    float tick = smoothstep(0.955, 0.995, cos((vWorldPos.x + uBeltOffset) * 12.566)) *
      smoothstep(1.55, 1.15, abs(vWorldPos.z)) *
      smoothstep(0.85, 1.18, abs(vWorldPos.z));

    vec3 suctionCol = mix(
      vec3(0.04, 0.72, 0.96),
      vec3(0.08, 0.98, 0.86),
      clamp(suctionMask * suctionGain, 0.0, 1.0)
    );
    if (uStallSeverity > 0.05) {
      suctionCol = mix(suctionCol, vec3(1.0, 0.16, 0.20), clamp(stallShock * 0.9, 0.0, 0.95));
    }

    vec3 laserCol = mix(vec3(0.14, 0.76, 0.98), vec3(0.08, 0.36, 0.82), uLightTheme);

    vec3 col = suctionCol * suctionMask * suctionGain * flowWave * 0.92
      + laserCol * (grid * 0.14 + tick * 0.20);

    float alpha = clamp(
      suctionMask * (0.44 + 0.24 * uStallSeverity) + grid * 0.09 + tick * 0.15,
      0.0,
      0.70
    );

    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createWindTunnelFloorFieldMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: TUNNEL_FLOOR_FIELD_VERTEX_SHADER,
    fragmentShader: TUNNEL_FLOOR_FIELD_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uBeltOffset: { value: 0 },
      uCpMin: { value: -2.31 },
      uStallSeverity: { value: 0.0 },
      uYawRad: { value: 0.0 },
      uLightTheme: { value: 0.0 },
    },
  });
  mat.userData.tvtCustomShader = "WindTunnelFloorFieldGLSL";
  return mat;
}

export function createWindTunnelPbrBundle(registry: DisposableRegistry) {
  return {
    rollingRoad: createRollingRoadBeltPbr({ size: 512, repeatX: 3, repeatY: 1, registry }),
    satinLivery: createSatinLiveryPbr({ size: 512, repeatX: 2, repeatY: 2, registry }),
    slickTire: createSlickTirePbr({ size: 256, repeatX: 4, repeatY: 2, registry }),
  };
}
