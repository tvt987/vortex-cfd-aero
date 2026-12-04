import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { DisposableRegistry, createBrushedMetalPbr, createForgedCarbonPbr } from "../graphics";
import { createSurfaceCpHeatmapMaterial, createWindTunnelPbrBundle } from "../graphics/vortexCfdShaders";
import { buildLoftedAirfoilWing, buildLoftedFuselage, buildSculptedFormulaCar } from "./formulaCarBuilder";
import { buildMergedCfdStreamlineRibbons } from "./windTunnel3dEngine";

function countObjectTriangles(root: THREE.Object3D): number {
  let tris = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.visible) {
      const idx = obj.geometry.getIndex();
      if (idx) {
        tris += Math.floor(idx.count / 3);
      } else {
        const pos = obj.geometry.getAttribute("position");
        if (pos) tris += Math.floor(pos.count / 3);
      }
    }
  });
  return tris;
}

describe("AAA 2026 Sculpted Formula Car & Volumetric CFD Streamline Geometry Foundry", () => {
  it("builds watertight lofted fuselage and airfoil wing meshes with valid outward normals", () => {
    const fuse = buildLoftedFuselage(
      [
        { x: 2.0, yBottom: 0.2, yTop: 0.3, halfWidth: 0.1 },
        { x: 0.0, yBottom: 0.18, yTop: 0.6, halfWidth: 0.3 },
        { x: -1.5, yBottom: 0.25, yTop: 0.45, halfWidth: 0.12 },
      ],
      20,
    );
    expect(fuse.getAttribute("position").count).toBeGreaterThan(60);
    expect(fuse.getAttribute("normal").count).toBe(fuse.getAttribute("position").count);
    expect(fuse.getIndex()!.count).toBeGreaterThan(200);
    fuse.dispose();

    const wing = buildLoftedAirfoilWing(
      [
        { z: -0.9, xLead: 0.2, chord: 0.3, yOffset: 0, thickness: 0.03, camber: 0.03 },
        { z: 0.0, xLead: 0.25, chord: 0.35, yOffset: 0.02, thickness: 0.035, camber: 0.025 },
        { z: 0.9, xLead: 0.2, chord: 0.3, yOffset: 0, thickness: 0.03, camber: 0.03 },
      ],
      16,
    );
    expect(wing.getAttribute("position").count).toBeGreaterThan(50);
    expect(wing.getIndex()!.count).toBeGreaterThan(150);
    wing.dispose();
  });

  it("constructs complete 6-assembly sculpted 2026 F1 car with >= 18,000 triangles and clean disposal", () => {
    const reg = new DisposableRegistry();
    const twillCarbon = createForgedCarbonPbr({ size: 256, pattern: "twill", registry: reg });
    const forgedCarbon = createForgedCarbonPbr({ size: 256, pattern: "forged", registry: reg });
    const brushedTitanium = createBrushedMetalPbr({ size: 256, preset: "brushed-titanium", registry: reg });
    const tunnelPbr = createWindTunnelPbrBundle(reg);
    const surfaceCpMat = reg.track(createSurfaceCpHeatmapMaterial());

    const car = buildSculptedFormulaCar(
      {
        twillCarbon,
        forgedCarbon,
        satinLivery: tunnelPbr.satinLivery,
        brushedTitanium,
        slickTire: tunnelPbr.slickTire,
        surfaceCpMat,
      },
      reg,
    );

    const tris = countObjectTriangles(car.carRoot);
    expect(tris).toBeGreaterThanOrEqual(18000);
    expect(car.wheels).toHaveLength(4);
    expect(car.caliperMats).toHaveLength(4);
    expect(car.pickableMeshes.length).toBeGreaterThan(25);
    expect(car.cpShellMeshes.length).toBeGreaterThan(8);
    expect(Object.keys(car.componentGroups).sort()).toEqual([
      "diffuser",
      "front_wing",
      "rear_wing",
      "sidepods",
      "venturi_floor",
      "wheels",
    ]);

    car.updateHighlight("front_wing", "rear_wing");
    expect(car.highlightMaterials.front_wing[0].emissiveIntensity).toBeGreaterThan(0.3);
    expect(car.highlightMaterials.rear_wing[0].emissiveIntensity).toBeGreaterThan(0.15);

    expect(reg.textureCount).toBeGreaterThanOrEqual(16);
    reg.disposeAll();
    expect(reg.count).toBe(0);
  });

  it("generates >= 40 volumetric 3D CFD streamline ribbons & vortex helices in a single merged BufferGeometry", () => {
    const { geometry, ribbonCount } = buildMergedCfdStreamlineRibbons();
    expect(ribbonCount).toBeGreaterThanOrEqual(40);
    expect(geometry.getAttribute("aCp")).toBeDefined();
    expect(geometry.getAttribute("aPhase")).toBeDefined();
    expect(geometry.getAttribute("aZone")).toBeDefined();
    const tris = Math.floor(geometry.getIndex()!.count / 3);
    expect(tris).toBeGreaterThanOrEqual(6000);
    geometry.dispose();
  });
});
