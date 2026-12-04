import * as THREE from "three";
import type { AeroComponentId } from "../physics/aeroPhysics";
import type { DisposableRegistry, PbrTextureStack } from "../graphics/proceduralPbrFoundry";

export interface FormulaCarMaterials {
  twillCarbon: PbrTextureStack;
  forgedCarbon: PbrTextureStack;
  satinLivery: PbrTextureStack;
  brushedTitanium: PbrTextureStack;
  slickTire: PbrTextureStack;
  surfaceCpMat: THREE.ShaderMaterial;
}

export interface FormulaCarAssembly {
  carRoot: THREE.Group;
  chassisGroup: THREE.Group;
  fwFlapPivot: THREE.Group;
  drsPivot: THREE.Group;
  wheels: THREE.Group[];
  caliperMats: THREE.MeshStandardMaterial[];
  componentGroups: Record<AeroComponentId, THREE.Group>;
  componentAnchors: Record<AeroComponentId, readonly [number, number, number]>;
  pickableMeshes: THREE.Object3D[];
  cpShellMeshes: THREE.Mesh[];
  highlightMaterials: Record<AeroComponentId, THREE.MeshStandardMaterial[]>;
  updateHighlight: (selected: AeroComponentId | null, hovered: AeroComponentId | null) => void;
}

interface FuselageStation {
  x: number;
  yBottom: number;
  yTop: number;
  halfWidth: number;
  flatBottom?: number;
  crownPower?: number;
  zOffset?: number;
}

/**
 * Watertight multi-station longitudinal lofter (+X front to -X rear) with exact
 * outward-facing normals and smooth UVs.
 */
export function buildLoftedFuselage(
  stations: readonly FuselageStation[],
  radialSegs = 28,
): THREE.BufferGeometry {
  const nS = stations.length;
  const ringPts = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < nS; i++) {
    const st = stations[i];
    const u = i / Math.max(nS - 1, 1);
    const cy = (st.yTop + st.yBottom) * 0.5;
    const ry = Math.max((st.yTop - st.yBottom) * 0.5, 0.004);
    const rz = Math.max(st.halfWidth, 0.004);
    const zOff = st.zOffset ?? 0;
    const flat = st.flatBottom ?? 0.35;
    const crown = st.crownPower ?? 0.85;

    for (let j = 0; j < ringPts; j++) {
      const v = j / radialSegs;
      const theta = v * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Super-ellipse cross-section: flatter keel underside, sleek aerodynamic upper crown
      const signY = sinT >= 0 ? 1 : -1;
      const expY = sinT >= 0 ? crown : 1.0 - flat * 0.45;
      const yLocal = signY * Math.pow(Math.abs(sinT), expY) * ry;
      // Slightly wider shoulder lower down for Formula monocoque / undercut silhouette
      const shoulderPinch = sinT > 0.1 ? 1.0 - 0.14 * sinT : 1.0 + 0.06 * Math.abs(sinT);
      const zLocal = cosT * rz * shoulderPinch;

      positions.push(st.x, cy + yLocal, zOff + zLocal);
      uvs.push(u * 2.5, v);
    }
  }

  for (let i = 0; i < nS - 1; i++) {
    const rowA = i * ringPts;
    const rowB = (i + 1) * ringPts;
    for (let j = 0; j < radialSegs; j++) {
      const a = rowA + j;
      const b = rowA + j + 1;
      const c = rowB + j;
      const d = rowB + j + 1;
      // Verified outward winding: (b - a) x (c - a) points radially outward
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Front cap (i = 0)
  const frontCenterIdx = positions.length / 3;
  const s0 = stations[0];
  positions.push(s0.x + 0.015, (s0.yTop + s0.yBottom) * 0.5, s0.zOffset ?? 0);
  uvs.push(0, 0.5);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(frontCenterIdx, j + 1, j);
  }

  // Rear cap (i = nS - 1)
  const rearCenterIdx = positions.length / 3;
  const sLast = stations[nS - 1];
  const lastRow = (nS - 1) * ringPts;
  positions.push(sLast.x - 0.01, (sLast.yTop + sLast.yBottom) * 0.5, sLast.zOffset ?? 0);
  uvs.push(2.5, 0.5);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(rearCenterIdx, lastRow + j, lastRow + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface AirfoilSpanStation {
  z: number;
  xLead: number;
  chord: number;
  yOffset: number;
  thickness: number;
  camber: number;
  twistRad?: number;
}

/**
 * Watertight spanwise cambered NACA-style airfoil wing lofter (-Z to +Z).
 * Generates authentic spoon-curved Formula 1 front wing, cascade flaps, beam wing & DRS planes.
 */
export function buildLoftedAirfoilWing(
  stations: readonly AirfoilSpanStation[],
  profileSteps = 20,
): THREE.BufferGeometry {
  const nS = stations.length;
  const ringPts = profileSteps + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < nS; i++) {
    const st = stations[i];
    const u = i / Math.max(nS - 1, 1);
    const twist = st.twistRad ?? 0;
    const cosTw = Math.cos(twist);
    const sinTw = Math.sin(twist);

    for (let j = 0; j < ringPts; j++) {
      const v = j / profileSteps;
      // Parameterize airfoil smoothly around leading edge (+X) -> top -> trailing edge (-X) -> bottom -> leading edge
      const angle = v * Math.PI * 2;
      const chordFrac = 0.5 * (1 - Math.cos(angle)); // 0 at LE, 1 at TE
      const isUpper = angle <= Math.PI;

      // NACA 4-digit thickness distribution (crisp rounded LE, razor TE)
      const yt =
        5.0 *
        st.thickness *
        (0.2969 * Math.sqrt(Math.max(chordFrac, 1e-5)) -
          0.126 * chordFrac -
          0.3516 * chordFrac * chordFrac +
          0.2843 * chordFrac * chordFrac * chordFrac -
          0.1015 * chordFrac * chordFrac * chordFrac * chordFrac);

      // Inverted motorsport downforce camber (negative camber arches downward for suction on underside)
      const yc = -st.camber * 4.0 * chordFrac * (1.0 - chordFrac);

      const localX = -chordFrac * st.chord;
      const localY = yc + (isUpper ? yt : -yt);

      // Apply local incidence twist about quarter-chord
      const pivotX = -0.25 * st.chord;
      const rx = localX - pivotX;
      const rotX = pivotX + rx * cosTw - localY * sinTw;
      const rotY = rx * sinTw + localY * cosTw;

      positions.push(st.xLead + rotX, st.yOffset + rotY, st.z);
      uvs.push(u * 2.0, v);
    }
  }

  for (let i = 0; i < nS - 1; i++) {
    const rowA = i * ringPts;
    const rowB = (i + 1) * ringPts;
    for (let j = 0; j < profileSteps; j++) {
      const a = rowA + j;
      const b = rowA + j + 1;
      const c = rowB + j;
      const d = rowB + j + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Left & right wingtip caps
  const leftCapIdx = positions.length / 3;
  const sL = stations[0];
  positions.push(sL.xLead - sL.chord * 0.45, sL.yOffset, sL.z);
  uvs.push(0, 0.5);
  for (let j = 0; j < profileSteps; j++) {
    indices.push(leftCapIdx, j + 1, j);
  }

  const rightCapIdx = positions.length / 3;
  const sR = stations[nS - 1];
  const lastRow = (nS - 1) * ringPts;
  positions.push(sR.xLead - sR.chord * 0.45, sR.yOffset, sR.z);
  uvs.push(2.0, 0.5);
  for (let j = 0; j < profileSteps; j++) {
    indices.push(rightCapIdx, lastRow + j, lastRow + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an authentic rounded-shoulder 18-inch Formula 1 slick tire via LatheGeometry.
 */
function buildSlickTireGeometry(outerRadius: number, rimRadius: number, width: number): THREE.BufferGeometry {
  const halfW = width * 0.5;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rimRadius, -halfW * 0.86),
    new THREE.Vector2(rimRadius + (outerRadius - rimRadius) * 0.35, -halfW * 0.96),
    new THREE.Vector2(outerRadius * 0.90, -halfW),
    new THREE.Vector2(outerRadius * 0.975, -halfW * 0.92),
    new THREE.Vector2(outerRadius, -halfW * 0.72),
    new THREE.Vector2(outerRadius * 1.004, 0),
    new THREE.Vector2(outerRadius, halfW * 0.72),
    new THREE.Vector2(outerRadius * 0.975, halfW * 0.92),
    new THREE.Vector2(outerRadius * 0.90, halfW),
    new THREE.Vector2(rimRadius + (outerRadius - rimRadius) * 0.35, halfW * 0.96),
    new THREE.Vector2(rimRadius, halfW * 0.86),
  ];
  const lathe = new THREE.LatheGeometry(pts, 36);
  // Rotate so wheel axis lies along Z
  lathe.rotateX(Math.PI / 2);
  return lathe;
}

function buildSculptedEndplateGeo(
  points: readonly [number, number][],
  thickness: number,
  bevel = 0.008,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return geo;
}

function buildTubeArm(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  radius: number,
  midSag = 0,
): THREE.BufferGeometry {
  const start = new THREE.Vector3(a[0], a[1], a[2]);
  const end = new THREE.Vector3(b[0], b[1], b[2]);
  const mid = start.clone().lerp(end, 0.5);
  mid.y += midSag;
  const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
  return new THREE.TubeGeometry(curve, 12, radius, 8, false);
}

/** Lightweight zero-dependency BufferGeometry merger to keep WebGL drawCalls <= 110. */
export function mergeGeometriesSimple(geos: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertexOffset = 0;

  for (const raw of geos) {
    const g = raw.index ? raw : raw;
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position;
    const nrm = g.attributes.normal;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
      uvs.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    const idx = g.getIndex();
    if (idx) {
      for (let i = 0; i < idx.count; i++) {
        indices.push(idx.getX(i) + vertexOffset);
      }
    } else {
      for (let i = 0; i < pos.count; i++) {
        indices.push(i + vertexOffset);
      }
    }
    vertexOffset += pos.count;
    raw.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  out.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  out.setIndex(indices);
  return out;
}

/**
 * Builds the complete AAA Sculpted 2026 Ground-Effect Formula Aero Car:
 * - Zero Lego boxes: lofted monocoque, undercut Coke-bottle sidepods, arched multi-element
 *   front wing, Venturi floor & diffuser tunnels, titanium halo + driver helmet, active DRS
 *   dual-plane rear wing, 10-spoke center-lock wheels w/ Pirelli slicks & glowing calipers.
 */
export function buildSculptedFormulaCar(
  mats: FormulaCarMaterials,
  registry: DisposableRegistry,
): FormulaCarAssembly {
  const carRoot = new THREE.Group();
  carRoot.name = "vortex-2026-formula-car";
  const chassisGroup = new THREE.Group();
  carRoot.add(chassisGroup);

  const componentGroups: Record<AeroComponentId, THREE.Group> = {
    front_wing: new THREE.Group(),
    sidepods: new THREE.Group(),
    venturi_floor: new THREE.Group(),
    diffuser: new THREE.Group(),
    rear_wing: new THREE.Group(),
    wheels: new THREE.Group(),
  };

  const componentAnchors: Record<AeroComponentId, readonly [number, number, number]> = {
    front_wing: [2.14, 0.24, 0.0],
    sidepods: [-0.20, 0.52, 0.56],
    venturi_floor: [0.15, 0.16, 0.68],
    diffuser: [-1.85, 0.30, 0.0],
    rear_wing: [-2.08, 0.95, 0.0],
    wheels: [1.38, 0.38, 0.88],
  };

  chassisGroup.add(componentGroups.front_wing);
  chassisGroup.add(componentGroups.sidepods);
  chassisGroup.add(componentGroups.venturi_floor);
  chassisGroup.add(componentGroups.diffuser);
  chassisGroup.add(componentGroups.rear_wing);
  carRoot.add(componentGroups.wheels);

  // Per-component physical materials (so hovering/selecting highlights cleanly without mutating sibling assemblies)
  const makeLiveryMat = (tint = "#ffffff", metalness = 0.78, roughness = 0.24) =>
    registry.track(
      new THREE.MeshPhysicalMaterial({
        color: tint,
        map: mats.satinLivery.map,
        normalMap: mats.satinLivery.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: mats.satinLivery.roughnessMap,
        metalnessMap: mats.satinLivery.metalnessMap,
        metalness,
        roughness,
        clearcoat: 1.0,
        clearcoatRoughness: 0.07,
        envMapIntensity: 1.35,
      }),
    );

  const makeCarbonMat = (forged = false) => {
    const stack = forged ? mats.forgedCarbon : mats.twillCarbon;
    return registry.track(
      new THREE.MeshPhysicalMaterial({
        color: "#d4dce8",
        map: stack.map,
        normalMap: stack.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: stack.roughnessMap,
        metalnessMap: stack.metalnessMap,
        metalness: 0.45,
        roughness: 0.32,
        clearcoat: 0.65,
        clearcoatRoughness: 0.18,
        envMapIntensity: 1.2,
      }),
    );
  };

  const makeAccentMat = (hex: string) =>
    registry.track(
      new THREE.MeshPhysicalMaterial({
        color: hex,
        metalness: 0.55,
        roughness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.4,
      }),
    );

  const titaniumMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#d5dde8",
      map: mats.brushedTitanium.map,
      normalMap: mats.brushedTitanium.normalMap,
      roughnessMap: mats.brushedTitanium.roughnessMap,
      metalnessMap: mats.brushedTitanium.metalnessMap,
      metalness: 0.92,
      roughness: 0.24,
      envMapIntensity: 1.35,
    }),
  );

  const fwLiveryMat = makeLiveryMat("#eef6ff", 0.72, 0.22);
  const fwCarbonMat = makeCarbonMat(false);
  const fwAccentMat = makeAccentMat("#06b6d4");

  const sidepodLiveryMat = makeLiveryMat("#ffffff", 0.80, 0.20);
  const sidepodCarbonMat = makeCarbonMat(true);
  const sidepodStripeMat = makeAccentMat("#22d3ee");

  const floorCarbonMat = makeCarbonMat(false);
  const floorAccentMat = makeAccentMat("#0ea5e9");

  const diffuserCarbonMat = makeCarbonMat(true);
  const rwLiveryMat = makeLiveryMat("#e8f2ff", 0.75, 0.22);
  const rwCarbonMat = makeCarbonMat(false);
  const rwDrsAccentMat = makeAccentMat("#06b6d4");

  const tireMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#c8d0dc",
      map: mats.slickTire.map,
      normalMap: mats.slickTire.normalMap,
      roughnessMap: mats.slickTire.roughnessMap,
      roughness: 0.82,
      metalness: 0.08,
    }),
  );
  const rimMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#bcc6d4",
      map: mats.brushedTitanium.map,
      roughnessMap: mats.brushedTitanium.roughnessMap,
      metalness: 0.92,
      roughness: 0.26,
      envMapIntensity: 1.35,
    }),
  );
  const pirelliStripeMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#22d3ee",
      emissive: "#0891b2",
      emissiveIntensity: 0.55,
      roughness: 0.32,
      metalness: 0.2,
    }),
  );
  const centerLockMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#e11d48",
      metalness: 0.88,
      roughness: 0.22,
    }),
  );
  const rotorMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#3f4652",
      metalness: 0.82,
      roughness: 0.44,
    }),
  );
  const darkRecessMat = registry.track(
    new THREE.MeshStandardMaterial({ color: "#090d14", roughness: 0.88, metalness: 0.15 }),
  );
  const helmetMat = registry.track(
    new THREE.MeshPhysicalMaterial({
      color: "#f8fafc",
      metalness: 0.42,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.5,
    }),
  );
  const visorMat = registry.track(
    new THREE.MeshPhysicalMaterial({
      color: "#0ea5e9",
      emissive: "#0369a1",
      emissiveIntensity: 0.35,
      metalness: 0.95,
      roughness: 0.06,
      clearcoat: 1.0,
    }),
  );
  const rainLightMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: "#ef4444",
      emissive: "#ff1f3d",
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
  );

  const highlightMaterials: Record<AeroComponentId, THREE.MeshStandardMaterial[]> = {
    front_wing: [fwLiveryMat, fwCarbonMat, fwAccentMat],
    sidepods: [sidepodLiveryMat, sidepodCarbonMat, sidepodStripeMat],
    venturi_floor: [floorCarbonMat, floorAccentMat],
    diffuser: [diffuserCarbonMat],
    rear_wing: [rwLiveryMat, rwCarbonMat, rwDrsAccentMat],
    wheels: [rimMat, pirelliStripeMat],
  };

  const pickableMeshes: THREE.Object3D[] = [];
  const cpShellMeshes: THREE.Mesh[] = [];

  const registerMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cid: AeroComponentId,
    opts?: { castShadow?: boolean; receiveShadow?: boolean; addCpShell?: boolean },
  ): THREE.Mesh => {
    registry.track(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = opts?.castShadow ?? true;
    mesh.receiveShadow = opts?.receiveShadow ?? true;
    mesh.userData.componentId = cid;
    parent.add(mesh);
    pickableMeshes.push(mesh);

    if (opts?.addCpShell) {
      const cpOverlay = new THREE.Mesh(geo, mats.surfaceCpMat);
      cpOverlay.scale.set(1.003, 1.005, 1.003);
      cpOverlay.visible = false;
      cpOverlay.renderOrder = 3;
      cpOverlay.userData.componentId = cid;
      parent.add(cpOverlay);
      cpShellMeshes.push(cpOverlay);
    }
    return mesh;
  };

  // ==========================================================================
  // 1. SCULPTED MONOCOQUE, NEEDLE NOSECONE, COCKPIT, HELMET, HALO & SIDEPODS
  // ==========================================================================
  const fuselageStations: FuselageStation[] = [
    { x: 2.38, yBottom: 0.20, yTop: 0.245, halfWidth: 0.055, flatBottom: 0.5, crownPower: 0.75 },
    { x: 2.15, yBottom: 0.21, yTop: 0.295, halfWidth: 0.098, flatBottom: 0.5, crownPower: 0.78 },
    { x: 1.82, yBottom: 0.23, yTop: 0.375, halfWidth: 0.145, flatBottom: 0.5, crownPower: 0.80 },
    { x: 1.42, yBottom: 0.24, yTop: 0.465, halfWidth: 0.195, flatBottom: 0.55, crownPower: 0.82 },
    { x: 1.02, yBottom: 0.22, yTop: 0.535, halfWidth: 0.245, flatBottom: 0.6, crownPower: 0.82 },
    { x: 0.62, yBottom: 0.19, yTop: 0.595, halfWidth: 0.285, flatBottom: 0.65, crownPower: 0.85 },
    { x: 0.22, yBottom: 0.18, yTop: 0.575, halfWidth: 0.305, flatBottom: 0.65, crownPower: 0.90 },
    { x: -0.14, yBottom: 0.18, yTop: 0.645, halfWidth: 0.295, flatBottom: 0.65, crownPower: 0.85 },
    { x: -0.34, yBottom: 0.19, yTop: 0.955, halfWidth: 0.245, flatBottom: 0.6, crownPower: 0.72 },
    { x: -0.68, yBottom: 0.20, yTop: 0.885, halfWidth: 0.235, flatBottom: 0.55, crownPower: 0.76 },
    { x: -1.12, yBottom: 0.22, yTop: 0.725, halfWidth: 0.195, flatBottom: 0.5, crownPower: 0.80 },
    { x: -1.52, yBottom: 0.25, yTop: 0.565, halfWidth: 0.135, flatBottom: 0.45, crownPower: 0.82 },
    { x: -1.86, yBottom: 0.30, yTop: 0.455, halfWidth: 0.088, flatBottom: 0.4, crownPower: 0.85 },
  ];
  registerMesh(
    componentGroups.sidepods,
    buildLoftedFuselage(fuselageStations, 30),
    sidepodLiveryMat,
    "sidepods",
    { addCpShell: true },
  );

  // Sculpted dorsal shark-fin spine tapering from airbox roll-hoop to rear wing pylon
  const sharkFinGeo = buildSculptedEndplateGeo(
    [
      [-0.38, 0.94],
      [-0.55, 0.93],
      [-1.42, 0.82],
      [-1.74, 0.68],
      [-1.74, 0.45],
      [-1.12, 0.68],
      [-0.38, 0.84],
    ],
    0.022,
    0.005,
  );
  registerMesh(componentGroups.sidepods, sharkFinGeo, sidepodCarbonMat, "sidepods", { addCpShell: true });

  // Overhead roll-hoop airbox intake scoop & T-Cam broadcast pod
  const airboxIntakeGeo = registry.track(new THREE.CylinderGeometry(0.082, 0.095, 0.16, 18));
  airboxIntakeGeo.rotateZ(Math.PI / 2);
  const airboxIntake = new THREE.Mesh(airboxIntakeGeo, darkRecessMat);
  airboxIntake.position.set(-0.27, 0.87, 0);
  componentGroups.sidepods.add(airboxIntake);

  const tCamStem = new THREE.Mesh(registry.track(new THREE.CylinderGeometry(0.012, 0.015, 0.11, 10)), sidepodCarbonMat);
  tCamStem.position.set(-0.33, 1.00, 0);
  componentGroups.sidepods.add(tCamStem);
  const tCamBar = new THREE.Mesh(
    buildSculptedEndplateGeo(
      [
        [-0.03, -0.018],
        [0.04, -0.018],
        [0.04, 0.018],
        [-0.03, 0.018],
      ],
      0.24,
      0.004,
    ),
    sidepodStripeMat,
  );
  tCamBar.position.set(-0.33, 1.055, 0);
  componentGroups.sidepods.add(tCamBar);

  // Recessed cockpit tub surround, steering silhouette, driver helmet + iridescent visor
  const cockpitRecessGeo = buildLoftedFuselage(
    [
      { x: 0.46, yBottom: 0.48, yTop: 0.59, halfWidth: 0.18 },
      { x: 0.14, yBottom: 0.46, yTop: 0.61, halfWidth: 0.21 },
      { x: -0.14, yBottom: 0.49, yTop: 0.63, halfWidth: 0.18 },
    ],
    18,
  );
  const cockpitRecess = new THREE.Mesh(cockpitRecessGeo, darkRecessMat);
  componentGroups.sidepods.add(cockpitRecess);

  const helmetPts = [
    new THREE.Vector2(0.01, -0.10),
    new THREE.Vector2(0.115, -0.08),
    new THREE.Vector2(0.132, -0.01),
    new THREE.Vector2(0.125, 0.065),
    new THREE.Vector2(0.092, 0.115),
    new THREE.Vector2(0.038, 0.135),
    new THREE.Vector2(0.0, 0.140),
  ];
  const helmetGeo = registry.track(new THREE.LatheGeometry(helmetPts, 24));
  const helmetMesh = new THREE.Mesh(helmetGeo, helmetMat);
  helmetMesh.position.set(0.04, 0.65, 0);
  helmetMesh.scale.set(1.12, 0.96, 0.96);
  helmetMesh.castShadow = true;
  helmetMesh.userData.componentId = "sidepods";
  componentGroups.sidepods.add(helmetMesh);
  pickableMeshes.push(helmetMesh);

  const visorGeo = registry.track(
    new THREE.SphereGeometry(0.128, 20, 12, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.34, Math.PI * 0.24),
  );
  const visorMesh = new THREE.Mesh(visorGeo, visorMat);
  visorMesh.position.set(0.055, 0.655, 0);
  visorMesh.scale.set(1.13, 0.96, 0.97);
  componentGroups.sidepods.add(visorMesh);

  // Authentic curved Titanium Halo (TubeGeometry hoop + sculpted airfoil front central pylon)
  const haloCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.14, 0.68, -0.23),
    new THREE.Vector3(0.08, 0.775, -0.22),
    new THREE.Vector3(0.36, 0.79, -0.14),
    new THREE.Vector3(0.51, 0.775, 0.0),
    new THREE.Vector3(0.36, 0.79, 0.14),
    new THREE.Vector3(0.08, 0.775, 0.22),
    new THREE.Vector3(-0.14, 0.68, 0.23),
  ]);
  registerMesh(
    componentGroups.sidepods,
    new THREE.TubeGeometry(haloCurve, 32, 0.024, 12, false),
    titaniumMat,
    "sidepods",
  );
  const haloPylonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.60, 0.56, 0),
    new THREE.Vector3(0.56, 0.67, 0),
    new THREE.Vector3(0.51, 0.775, 0),
  ]);
  registerMesh(
    componentGroups.sidepods,
    new THREE.TubeGeometry(haloPylonCurve, 12, 0.018, 10, false),
    titaniumMat,
    "sidepods",
  );

  // Sculpted Undercut Downwash Sidepods + Coke-Bottle Taper (Left & Right)
  for (const side of [-1, 1] as const) {
    const podStations: FuselageStation[] = [
      { x: 0.62, yBottom: 0.33, yTop: 0.54, halfWidth: 0.17, zOffset: side * 0.43, flatBottom: 0.35, crownPower: 0.80 },
      { x: 0.45, yBottom: 0.27, yTop: 0.57, halfWidth: 0.24, zOffset: side * 0.47, flatBottom: 0.40, crownPower: 0.78 },
      { x: 0.12, yBottom: 0.21, yTop: 0.575, halfWidth: 0.275, zOffset: side * 0.49, flatBottom: 0.45, crownPower: 0.78 },
      { x: -0.28, yBottom: 0.19, yTop: 0.535, halfWidth: 0.255, zOffset: side * 0.47, flatBottom: 0.50, crownPower: 0.80 },
      { x: -0.72, yBottom: 0.20, yTop: 0.455, halfWidth: 0.205, zOffset: side * 0.41, flatBottom: 0.50, crownPower: 0.84 },
      { x: -1.16, yBottom: 0.22, yTop: 0.395, halfWidth: 0.145, zOffset: side * 0.31, flatBottom: 0.45, crownPower: 0.85 },
      { x: -1.56, yBottom: 0.25, yTop: 0.365, halfWidth: 0.095, zOffset: side * 0.20, flatBottom: 0.40, crownPower: 0.85 },
    ];
    registerMesh(
      componentGroups.sidepods,
      buildLoftedFuselage(podStations, 24),
      sidepodLiveryMat,
      "sidepods",
      { addCpShell: true },
    );

    // Overbite shark-mouth carbon radiator inlet lip + recessed intake mesh
    const inletLipGeo = buildLoftedFuselage(
      [
        { x: 0.67, yBottom: 0.37, yTop: 0.545, halfWidth: 0.165, zOffset: side * 0.435 },
        { x: 0.59, yBottom: 0.34, yTop: 0.535, halfWidth: 0.185, zOffset: side * 0.44 },
      ],
      18,
    );
    registerMesh(componentGroups.sidepods, inletLipGeo, sidepodCarbonMat, "sidepods");

    const radMesh = new THREE.Mesh(
      registry.track(new THREE.PlaneGeometry(0.28, 0.13)),
      darkRecessMat,
    );
    radMesh.rotation.y = Math.PI / 2;
    radMesh.position.set(0.64, 0.45, side * 0.435);
    componentGroups.sidepods.add(radMesh);

    // Aerodynamic wing-mirror + swan-neck stalk
    registerMesh(
      componentGroups.sidepods,
      buildTubeArm([0.46, 0.56, side * 0.29], [0.44, 0.66, side * 0.54], 0.011, 0.025),
      sidepodCarbonMat,
      "sidepods",
    );
    const mirrorGeo = buildLoftedFuselage(
      [
        { x: 0.49, yBottom: 0.64, yTop: 0.68, halfWidth: 0.055, zOffset: side * 0.55 },
        { x: 0.39, yBottom: 0.645, yTop: 0.685, halfWidth: 0.072, zOffset: side * 0.55 },
      ],
      14,
    );
    registerMesh(componentGroups.sidepods, mirrorGeo, sidepodStripeMat, "sidepods");

    // Luminous cyan speed accent shoulder blade along sidepod crest
    const stripeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.56, 0.555, side * 0.44),
      new THREE.Vector3(0.05, 0.582, side * 0.52),
      new THREE.Vector3(-0.68, 0.468, side * 0.44),
      new THREE.Vector3(-1.38, 0.378, side * 0.26),
    ]);
    registerMesh(
      componentGroups.sidepods,
      new THREE.TubeGeometry(stripeCurve, 24, 0.012, 8, false),
      sidepodStripeMat,
      "sidepods",
    );
  }

  // Central rear exhaust tailpipe (LatheGeometry titanium sleeve)
  const exhaustGeo = registry.track(new THREE.CylinderGeometry(0.048, 0.056, 0.24, 18, 1, true));
  exhaustGeo.rotateZ(Math.PI / 2);
  const exhaustMesh = new THREE.Mesh(exhaustGeo, titaniumMat);
  exhaustMesh.position.set(-1.92, 0.40, 0);
  componentGroups.sidepods.add(exhaustMesh);

  // ==========================================================================
  // 2. MULTI-ELEMENT ARCHED 2026 FRONT WING & CURVED ENDPLATES
  // ==========================================================================
  const frontWingGroup = new THREE.Group();
  frontWingGroup.position.set(2.14, 0.145, 0);
  componentGroups.front_wing.add(frontWingGroup);

  // Spoon-arched mainplane (higher in center for Venturi floor feed, lower outboard for ground effect)
  const fwMainStations: AirfoilSpanStation[] = [
    { z: -0.96, xLead: 0.14, chord: 0.30, yOffset: -0.025, thickness: 0.036, camber: 0.028, twistRad: 0.05 },
    { z: -0.64, xLead: 0.20, chord: 0.33, yOffset: -0.018, thickness: 0.038, camber: 0.032, twistRad: 0.04 },
    { z: -0.26, xLead: 0.26, chord: 0.35, yOffset: 0.018, thickness: 0.042, camber: 0.026, twistRad: 0.02 },
    { z: 0.0, xLead: 0.28, chord: 0.36, yOffset: 0.035, thickness: 0.044, camber: 0.022, twistRad: 0.01 },
    { z: 0.26, xLead: 0.26, chord: 0.35, yOffset: 0.018, thickness: 0.042, camber: 0.026, twistRad: 0.02 },
    { z: 0.64, xLead: 0.20, chord: 0.33, yOffset: -0.018, thickness: 0.038, camber: 0.032, twistRad: 0.04 },
    { z: 0.96, xLead: 0.14, chord: 0.30, yOffset: -0.025, thickness: 0.036, camber: 0.028, twistRad: 0.05 },
  ];
  registerMesh(
    frontWingGroup,
    buildLoftedAirfoilWing(fwMainStations, 20),
    fwCarbonMat,
    "front_wing",
    { addCpShell: true },
  );

  // Articulated 3-element cascade flap assembly (pitches dynamically with front_wing_deg)
  const fwFlapPivot = new THREE.Group();
  fwFlapPivot.position.set(-0.08, 0.045, 0);
  frontWingGroup.add(fwFlapPivot);

  const fwFlap1Stations: AirfoilSpanStation[] = [
    { z: -0.92, xLead: 0.06, chord: 0.16, yOffset: -0.012, thickness: 0.022, camber: 0.022, twistRad: 0.14 },
    { z: -0.45, xLead: 0.10, chord: 0.18, yOffset: 0.018, thickness: 0.024, camber: 0.024, twistRad: 0.12 },
    { z: 0.0, xLead: 0.12, chord: 0.16, yOffset: 0.036, thickness: 0.022, camber: 0.016, twistRad: 0.06 },
    { z: 0.45, xLead: 0.10, chord: 0.18, yOffset: 0.018, thickness: 0.024, camber: 0.024, twistRad: 0.12 },
    { z: 0.92, xLead: 0.06, chord: 0.16, yOffset: -0.012, thickness: 0.022, camber: 0.022, twistRad: 0.14 },
  ];
  registerMesh(
    fwFlapPivot,
    buildLoftedAirfoilWing(fwFlap1Stations, 18),
    fwLiveryMat,
    "front_wing",
    { addCpShell: true },
  );

  const fwFlap2Stations: AirfoilSpanStation[] = [
    { z: -0.88, xLead: -0.06, chord: 0.14, yOffset: 0.032, thickness: 0.019, camber: 0.020, twistRad: 0.24 },
    { z: -0.42, xLead: -0.03, chord: 0.16, yOffset: 0.062, thickness: 0.020, camber: 0.022, twistRad: 0.22 },
    { z: 0.0, xLead: -0.02, chord: 0.13, yOffset: 0.068, thickness: 0.018, camber: 0.012, twistRad: 0.10 },
    { z: 0.42, xLead: -0.03, chord: 0.16, yOffset: 0.062, thickness: 0.020, camber: 0.022, twistRad: 0.22 },
    { z: 0.88, xLead: -0.06, chord: 0.14, yOffset: 0.032, thickness: 0.019, camber: 0.020, twistRad: 0.24 },
  ];
  registerMesh(
    fwFlapPivot,
    buildLoftedAirfoilWing(fwFlap2Stations, 16),
    fwAccentMat,
    "front_wing",
    { addCpShell: true },
  );

  // Curved swept front-wing endplates + outboard diveplanes + twin nose pylons
  const fwEndplateGeo = buildSculptedEndplateGeo(
    [
      [0.18, -0.04],
      [0.06, 0.06],
      [-0.08, 0.23],
      [-0.27, 0.25],
      [-0.31, 0.12],
      [-0.28, -0.04],
    ],
    0.024,
    0.006,
  );
  const fwDiveplaneGeo = buildSculptedEndplateGeo(
    [
      [0.04, 0.02],
      [-0.22, 0.09],
      [-0.24, 0.125],
      [0.02, 0.052],
    ],
    0.055,
    0.004,
  );
  for (const side of [-1, 1] as const) {
    const ep = registerMesh(frontWingGroup, fwEndplateGeo.clone(), fwCarbonMat, "front_wing", { addCpShell: true });
    ep.position.set(0, 0, side * 0.965);
    ep.rotation.y = side * -0.08;

    const dive = registerMesh(frontWingGroup, fwDiveplaneGeo.clone(), fwAccentMat, "front_wing");
    dive.position.set(-0.02, 0.04, side * 0.99);

    const pylonGeo = buildSculptedEndplateGeo(
      [
        [0.12, 0.03],
        [0.08, 0.12],
        [-0.08, 0.12],
        [-0.12, 0.02],
      ],
      0.016,
      0.003,
    );
    const pylon = registerMesh(frontWingGroup, pylonGeo, fwCarbonMat, "front_wing");
    pylon.position.set(0.08, 0.01, side * 0.065);
  }

  // ==========================================================================
  // 3. VENTURI GROUND-EFFECT UNDERFLOOR, BIB & SCALLOPED FLOOR-EDGE FENCES
  // ==========================================================================
  const floorShape = new THREE.Shape();
  floorShape.moveTo(1.06, 0.18);
  floorShape.lineTo(0.86, 0.64);
  floorShape.lineTo(0.45, 0.77);
  floorShape.lineTo(-0.92, 0.75);
  floorShape.lineTo(-1.18, 0.62);
  floorShape.lineTo(-1.55, 0.56);
  floorShape.lineTo(-1.55, -0.56);
  floorShape.lineTo(-1.18, -0.62);
  floorShape.lineTo(-0.92, -0.75);
  floorShape.lineTo(0.45, -0.77);
  floorShape.lineTo(0.86, -0.64);
  floorShape.lineTo(1.06, -0.18);
  floorShape.closePath();

  const floorGeo = new THREE.ExtrudeGeometry(floorShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.012,
    bevelThickness: 0.010,
  });
  floorGeo.rotateX(Math.PI / 2);
  floorGeo.translate(0, 0.165, 0);
  registerMesh(componentGroups.venturi_floor, floorGeo, floorCarbonMat, "venturi_floor", { addCpShell: true });

  // Curved S-swept Venturi Inlet Fences & Floor-Edge Scroll Wings (merged for minimal draw calls)
  const fenceGeos: THREE.BufferGeometry[] = [];
  const edgeGeos: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    for (const [idx, zStart] of [0.24, 0.48].entries()) {
      const fenceCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.92, 0.155, side * zStart),
        new THREE.Vector3(0.68, 0.165, side * (zStart + 0.08)),
        new THREE.Vector3(0.38, 0.160, side * (zStart + 0.16)),
      ]);
      const fenceTube = new THREE.TubeGeometry(fenceCurve, 14, 0.018 - idx * 0.002, 8, false);
      fenceTube.scale(1, 2.8, 0.55);
      fenceGeos.push(fenceTube);
    }

    const edgeBladeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.55, 0.175, side * 0.775),
      new THREE.Vector3(-0.15, 0.185, side * 0.785),
      new THREE.Vector3(-0.92, 0.178, side * 0.765),
    ]);
    edgeGeos.push(new THREE.TubeGeometry(edgeBladeCurve, 20, 0.014, 8, false));
  }
  registerMesh(componentGroups.venturi_floor, mergeGeometriesSimple(fenceGeos), floorCarbonMat, "venturi_floor");
  registerMesh(componentGroups.venturi_floor, mergeGeometriesSimple(edgeGeos), floorAccentMat, "venturi_floor");

  // ==========================================================================
  // 4. TWIN-TUNNEL UPSWEPT DIFFUSER, STRAKES, RAIN LIGHT & BEAM WING
  // ==========================================================================
  const diffuserRoofStations: AirfoilSpanStation[] = [
    { z: -0.56, xLead: -1.24, chord: 0.90, yOffset: 0.25, thickness: 0.025, camber: -0.055, twistRad: -0.25 },
    { z: -0.28, xLead: -1.22, chord: 0.94, yOffset: 0.29, thickness: 0.028, camber: -0.068, twistRad: -0.27 },
    { z: 0.0, xLead: -1.20, chord: 0.92, yOffset: 0.24, thickness: 0.032, camber: -0.042, twistRad: -0.22 },
    { z: 0.28, xLead: -1.22, chord: 0.94, yOffset: 0.29, thickness: 0.028, camber: -0.068, twistRad: -0.27 },
    { z: 0.56, xLead: -1.24, chord: 0.90, yOffset: 0.25, thickness: 0.025, camber: -0.055, twistRad: -0.25 },
  ];
  registerMesh(
    componentGroups.diffuser,
    buildLoftedAirfoilWing(diffuserRoofStations, 18),
    diffuserCarbonMat,
    "diffuser",
    { addCpShell: true },
  );

  // 4 Vertical Diffuser Tunnel Strakes (merged into 1 draw call)
  const strakeGeos: THREE.BufferGeometry[] = [];
  for (const zOff of [-0.52, -0.18, 0.18, 0.52]) {
    const g = buildSculptedEndplateGeo(
      [
        [-1.32, 0.13],
        [-2.14, 0.15],
        [-2.14, 0.39],
        [-1.32, 0.22],
      ],
      0.018,
      0.004,
    );
    g.translate(0, 0, zOff);
    strakeGeos.push(g);
  }
  registerMesh(componentGroups.diffuser, mergeGeometriesSimple(strakeGeos), diffuserCarbonMat, "diffuser");

  // Rear crash structure & glowing FIA crimson LED rain-light
  const crashStruct = registerMesh(
    componentGroups.diffuser,
    buildLoftedFuselage(
      [
        { x: -1.55, yBottom: 0.20, yTop: 0.34, halfWidth: 0.085 },
        { x: -2.14, yBottom: 0.24, yTop: 0.35, halfWidth: 0.048 },
      ],
      14,
    ),
    diffuserCarbonMat,
    "diffuser",
  );
  crashStruct.name = "rear-crash-structure";

  const rainLight = new THREE.Mesh(
    buildSculptedEndplateGeo(
      [
        [-0.01, -0.042],
        [0.01, -0.042],
        [0.01, 0.042],
        [-0.01, 0.042],
      ],
      0.048,
      0.003,
    ),
    rainLightMat,
  );
  rainLight.position.set(-2.155, 0.295, 0);
  componentGroups.diffuser.add(rainLight);

  // Dual-plane lower Beam Wing coupling diffuser upwash into rear wing
  const beamWingStations: AirfoilSpanStation[] = [
    { z: -0.50, xLead: -1.86, chord: 0.26, yOffset: 0.44, thickness: 0.024, camber: 0.028, twistRad: 0.22 },
    { z: 0.0, xLead: -1.82, chord: 0.28, yOffset: 0.47, thickness: 0.026, camber: 0.032, twistRad: 0.24 },
    { z: 0.50, xLead: -1.86, chord: 0.26, yOffset: 0.44, thickness: 0.024, camber: 0.028, twistRad: 0.22 },
  ];
  registerMesh(
    componentGroups.diffuser,
    buildLoftedAirfoilWing(beamWingStations, 16),
    diffuserCarbonMat,
    "diffuser",
    { addCpShell: true },
  );

  // ==========================================================================
  // 5. ACTIVE-DRS DUAL-PLANE REAR WING, SWAN-NECK PYLON & CURVED ENDPLATES
  // ==========================================================================
  const rearWingGroup = new THREE.Group();
  rearWingGroup.position.set(-2.02, 0.80, 0);
  componentGroups.rear_wing.add(rearWingGroup);

  // Sculpted curved Swan-Neck central pylon + DRS actuator pod
  const swanNeckGeo = buildSculptedEndplateGeo(
    [
      [0.24, -0.42],
      [0.18, -0.06],
      [0.21, 0.13],
      [0.04, 0.16],
      [-0.04, 0.08],
      [0.07, 0.05],
      [0.10, -0.42],
    ],
    0.028,
    0.005,
  );
  registerMesh(rearWingGroup, swanNeckGeo, rwCarbonMat, "rear_wing");

  const drsPodGeo = buildLoftedFuselage(
    [
      { x: 0.14, yBottom: 0.07, yTop: 0.16, halfWidth: 0.038 },
      { x: -0.08, yBottom: 0.09, yTop: 0.18, halfWidth: 0.042 },
      { x: -0.22, yBottom: 0.11, yTop: 0.16, halfWidth: 0.022 },
    ],
    14,
  );
  registerMesh(rearWingGroup, drsPodGeo, rwCarbonMat, "rear_wing");

  // Spoon-profile Rear Wing Mainplane
  const rwMainStations: AirfoilSpanStation[] = [
    { z: -0.53, xLead: 0.14, chord: 0.34, yOffset: 0.04, thickness: 0.036, camber: 0.042, twistRad: 0.14 },
    { z: -0.25, xLead: 0.16, chord: 0.38, yOffset: -0.02, thickness: 0.040, camber: 0.052, twistRad: 0.18 },
    { z: 0.0, xLead: 0.17, chord: 0.40, yOffset: -0.035, thickness: 0.042, camber: 0.056, twistRad: 0.19 },
    { z: 0.25, xLead: 0.16, chord: 0.38, yOffset: -0.02, thickness: 0.040, camber: 0.052, twistRad: 0.18 },
    { z: 0.53, xLead: 0.14, chord: 0.34, yOffset: 0.04, thickness: 0.036, camber: 0.042, twistRad: 0.14 },
  ];
  registerMesh(
    rearWingGroup,
    buildLoftedAirfoilWing(rwMainStations, 20),
    rwLiveryMat,
    "rear_wing",
    { addCpShell: true },
  );

  // Active Upper DRS Flap Pivot (rotates +32 deg around rear-top hinge to open 85mm slot!)
  const drsPivot = new THREE.Group();
  drsPivot.position.set(-0.20, 0.17, 0);
  rearWingGroup.add(drsPivot);

  const drsFlapStations: AirfoilSpanStation[] = [
    { z: -0.51, xLead: 0.22, chord: 0.24, yOffset: -0.02, thickness: 0.024, camber: 0.032, twistRad: 0.42 },
    { z: 0.0, xLead: 0.23, chord: 0.26, yOffset: -0.035, thickness: 0.026, camber: 0.038, twistRad: 0.45 },
    { z: 0.51, xLead: 0.22, chord: 0.24, yOffset: -0.02, thickness: 0.024, camber: 0.032, twistRad: 0.42 },
  ];
  registerMesh(
    drsPivot,
    buildLoftedAirfoilWing(drsFlapStations, 18),
    rwDrsAccentMat,
    "rear_wing",
    { addCpShell: true },
  );

  // Swept Curved 2026 Rear Wing Endplates
  const rwEndplateGeo = buildSculptedEndplateGeo(
    [
      [0.24, 0.22],
      [-0.26, 0.23],
      [-0.30, 0.04],
      [-0.24, -0.36],
      [-0.08, -0.44],
      [0.12, -0.36],
      [0.16, -0.10],
    ],
    0.024,
    0.007,
  );
  for (const side of [-1, 1] as const) {
    const rwEp = registerMesh(rearWingGroup, rwEndplateGeo.clone(), rwCarbonMat, "rear_wing", { addCpShell: true });
    rwEp.position.set(0, 0, side * 0.545);
  }

  // ==========================================================================
  // 6. 18-INCH PIRELLI SLICKS, 10-SPOKE FORGED RIMS, VENTED ROTORS, GLOWING
  //    CALIPERS, OVER-WHEEL WINGLETS & CARBON DOUBLE-WISHBONE SUSPENSION
  // ==========================================================================
  const wheels: THREE.Group[] = [];
  const caliperMats: THREE.MeshStandardMaterial[] = [];

  const wheelSpecs: Array<{
    x: number;
    y: number;
    z: number;
    width: number;
    isFront: boolean;
    side: -1 | 1;
  }> = [
    { x: 1.40, y: 0.355, z: 0.86, width: 0.34, isFront: true, side: 1 },
    { x: 1.40, y: 0.355, z: -0.86, width: 0.34, isFront: true, side: -1 },
    { x: -1.56, y: 0.365, z: 0.88, width: 0.41, isFront: false, side: 1 },
    { x: -1.56, y: 0.365, z: -0.88, width: 0.41, isFront: false, side: -1 },
  ];

  // Shared caliper geometry & hub geometries
  const caliperGeo = buildSculptedEndplateGeo(
    [
      [0.04, -0.095],
      [0.145, -0.082],
      [0.165, 0.0],
      [0.145, 0.082],
      [0.04, 0.095],
      [0.08, 0.0],
    ],
    0.072,
    0.008,
  );
  registry.track(caliperGeo);

  const frontBrowGeo = buildSculptedEndplateGeo(
    [
      [0.24, 0.34],
      [0.05, 0.41],
      [-0.22, 0.36],
      [-0.28, 0.24],
      [-0.20, 0.28],
      [0.04, 0.36],
      [0.22, 0.30],
    ],
    0.032,
    0.005,
  );
  registry.track(frontBrowGeo);

  for (const ws of wheelSpecs) {
    const outerR = ws.y;
    const rimR = outerR * 0.61;

    // Stationary upright assembly (caliper + brake duct + front wheel wake winglet)
    const uprightGroup = new THREE.Group();
    uprightGroup.position.set(ws.x, ws.y, ws.z);
    componentGroups.wheels.add(uprightGroup);

    const calMat = registry.track(
      new THREE.MeshStandardMaterial({
        color: "#ea580c",
        emissive: "#ff4500",
        emissiveIntensity: 0.65,
        metalness: 0.72,
        roughness: 0.28,
      }),
    );
    caliperMats.push(calMat);

    const caliper = new THREE.Mesh(caliperGeo, calMat);
    caliper.position.set(-0.02, 0, -ws.side * (ws.width * 0.14));
    caliper.rotation.z = ws.isFront ? 0.35 : -0.35;
    caliper.userData.componentId = "wheels";
    uprightGroup.add(caliper);

    // 2026 Over-wheel wake deflector brow on front uprights
    if (ws.isFront) {
      const brow = new THREE.Mesh(frontBrowGeo, floorCarbonMat);
      brow.position.set(0.02, 0.02, -ws.side * (ws.width * 0.56));
      brow.castShadow = true;
      brow.userData.componentId = "wheels";
      uprightGroup.add(brow);
      pickableMeshes.push(brow);
    }

    // Rotating wheel group (slick tire + 10-spoke magnesium rim + vented carbon rotor + Pirelli stripe + center-lock nut)
    const spinGroup = new THREE.Group();
    spinGroup.position.set(ws.x, ws.y, ws.z);
    componentGroups.wheels.add(spinGroup);

    registerMesh(spinGroup, buildSlickTireGeometry(outerR, rimR, ws.width), tireMat, "wheels");

    // Outer metallic barrel lip
    const barrelGeo = new THREE.TorusGeometry(rimR, 0.016, 10, 32);
    const barrel = registerMesh(spinGroup, barrelGeo, rimMat, "wheels", { castShadow: false });
    barrel.position.z = ws.side * (ws.width * 0.44);

    // Inner hub drum + vented carbon-ceramic brake rotor disc
    const rotorGeo = new THREE.CylinderGeometry(rimR * 0.84, rimR * 0.84, 0.036, 28);
    rotorGeo.rotateX(Math.PI / 2);
    const rotor = registerMesh(spinGroup, rotorGeo, rotorMat, "wheels", { castShadow: false });
    rotor.position.z = -ws.side * (ws.width * 0.12);

    // 10 Sculpted Forged Magnesium Wheel Spokes (built in one clean merged BufferGeometry per wheel -> 1 draw call!)
    const spokePositions: number[] = [];
    const spokeNormals: number[] = [];
    const spokeUvs: number[] = [];
    const spokeIndices: number[] = [];
    let vOff = 0;
    const spokeGeoBase = new THREE.CylinderGeometry(0.011, 0.015, rimR * 0.88, 6);
    const tmpPos = spokeGeoBase.attributes.position;
    const tmpNrm = spokeGeoBase.attributes.normal;
    const tmpUv = spokeGeoBase.attributes.uv;
    const tmpIdx = spokeGeoBase.getIndex()!;
    const rotMat = new THREE.Matrix4();
    const nrmMat = new THREE.Matrix3();
    const vTmp = new THREE.Vector3();

    for (let s = 0; s < 10; s++) {
      const ang = (s / 10) * Math.PI * 2;
      const midR = rimR * 0.48;
      rotMat.makeRotationZ(ang);
      rotMat.setPosition(Math.cos(ang + Math.PI / 2) * midR, Math.sin(ang + Math.PI / 2) * midR, ws.side * (ws.width * 0.34));
      nrmMat.getNormalMatrix(rotMat);
      for (let k = 0; k < tmpPos.count; k++) {
        vTmp.fromBufferAttribute(tmpPos, k).applyMatrix4(rotMat);
        spokePositions.push(vTmp.x, vTmp.y, vTmp.z);
        vTmp.fromBufferAttribute(tmpNrm, k).applyMatrix3(nrmMat).normalize();
        spokeNormals.push(vTmp.x, vTmp.y, vTmp.z);
        spokeUvs.push(tmpUv.getX(k), tmpUv.getY(k));
      }
      for (let k = 0; k < tmpIdx.count; k++) {
        spokeIndices.push(tmpIdx.getX(k) + vOff);
      }
      vOff += tmpPos.count;
    }
    spokeGeoBase.dispose();
    const mergedSpokesGeo = new THREE.BufferGeometry();
    mergedSpokesGeo.setAttribute("position", new THREE.Float32BufferAttribute(spokePositions, 3));
    mergedSpokesGeo.setAttribute("normal", new THREE.Float32BufferAttribute(spokeNormals, 3));
    mergedSpokesGeo.setAttribute("uv", new THREE.Float32BufferAttribute(spokeUvs, 2));
    mergedSpokesGeo.setIndex(spokeIndices);
    registerMesh(spinGroup, mergedSpokesGeo, rimMat, "wheels", { castShadow: false });

    // Anodized crimson Center-Lock Wheel Nut
    const nutGeo = new THREE.CylinderGeometry(0.036, 0.046, 0.075, 6);
    nutGeo.rotateX(Math.PI / 2);
    const nut = registerMesh(spinGroup, nutGeo, centerLockMat, "wheels", { castShadow: false });
    nut.position.z = ws.side * (ws.width * 0.38);

    // Vivid Pirelli-style Sidewall Compound Stripe Ring
    const stripeGeo = new THREE.TorusGeometry(outerR * 0.78, 0.011, 8, 36);
    const stripe = registerMesh(spinGroup, stripeGeo, pirelliStripeMat, "wheels", { castShadow: false });
    stripe.position.z = ws.side * (ws.width * 0.495);

    wheels.push(spinGroup);

    // Double-Wishbone + Pushrod Aerodynamic Carbon Suspension Arms (merged per corner -> 1 draw call!)
    const tubZ = ws.side * (ws.isFront ? 0.18 : 0.15);
    const upZ = ws.side * (Math.abs(ws.z) - ws.width * 0.46);
    const armGeos: THREE.BufferGeometry[] = [
      buildTubeArm([ws.x + 0.18, ws.y + 0.07, tubZ], [ws.x, ws.y + 0.085, upZ], 0.013),
      buildTubeArm([ws.x - 0.22, ws.y + 0.06, tubZ], [ws.x, ws.y + 0.085, upZ], 0.013),
      buildTubeArm([ws.x + 0.15, ws.y - 0.10, tubZ], [ws.x, ws.y - 0.095, upZ], 0.014),
      buildTubeArm([ws.x - 0.20, ws.y - 0.10, tubZ], [ws.x, ws.y - 0.095, upZ], 0.014),
      buildTubeArm([ws.x + (ws.isFront ? -0.04 : 0.16), ws.y + 0.12, tubZ], [ws.x, ws.y - 0.06, upZ], 0.011),
    ];
    registerMesh(componentGroups.wheels, mergeGeometriesSimple(armGeos), floorCarbonMat, "wheels", { castShadow: false });
  }

  const updateHighlight = (selected: AeroComponentId | null, hovered: AeroComponentId | null) => {
    const ids: AeroComponentId[] = ["front_wing", "sidepods", "venturi_floor", "diffuser", "rear_wing", "wheels"];
    for (const id of ids) {
      const isSelected = id === selected;
      const isHovered = id === hovered;
      const list = highlightMaterials[id];
      for (const m of list) {
        if (isSelected) {
          m.emissive.setHex(0x0ea5e9);
          m.emissiveIntensity = 0.42;
        } else if (isHovered) {
          m.emissive.setHex(0x38bdf8);
          m.emissiveIntensity = 0.22;
        } else if (m === pirelliStripeMat) {
          m.emissive.setHex(0x0891b2);
          m.emissiveIntensity = 0.55;
        } else {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0.0;
        }
      }
    }
  };

  return {
    carRoot,
    chassisGroup,
    fwFlapPivot,
    drsPivot,
    wheels,
    caliperMats,
    componentGroups,
    componentAnchors,
    pickableMeshes,
    cpShellMeshes,
    highlightMaterials,
    updateHighlight,
  };
}
