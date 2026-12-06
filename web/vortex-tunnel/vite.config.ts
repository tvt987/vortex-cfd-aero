import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/vortex-cfd-aero/",
  plugins: [react()],
  build: {
    target: "es2020",
    sourcemap: false,
    chunkSizeWarningLimit: 550,
    modulePreload: {
      resolveDependencies(_filename: string, deps: string[]) {
        return deps.filter(
          (dep) =>
            !dep.includes("ProjectDocsDrawer") &&
            !dep.includes("project-docs") &&
            !dep.includes("workbench-deep") &&
            !dep.includes("vendor-three") &&
            !dep.includes("graphics-aaa") &&
            !dep.includes("audio-foley"),
        );
      },
    },
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes("node_modules/three/examples/jsm/")) {
            return "vendor-three-post";
          }
          if (id.includes("node_modules/three")) {
            return "vendor-three";
          }
          if (
            id.includes("node_modules/react") ||
            id.includes("node_modules/react-dom") ||
            id.includes("node_modules/scheduler")
          ) {
            return "vendor-react";
          }
          if (
            id.includes("preload-helper") ||
            id.includes("/src/physics/") ||
            id.includes("/src/components/Icons")
          ) {
            return "aero-core";
          }
          if (id.includes("/src/components/ProjectDocsDrawer") || id.includes("/docs/")) {
            return "project-docs";
          }
          if (id.includes("/src/engines/cfdAudioFoley")) {
            return "audio-foley";
          }
          if (
            id.includes("/src/graphics/") ||
            id.includes("/src/engines/") ||
            id.includes("/src/components/WindTunnel3D")
          ) {
            return "graphics-aaa";
          }
          if (
            id.includes("/src/components/SolverDrawer") ||
            id.includes("/src/components/AeroTreeRail") ||
            id.includes("/src/components/TransientDock")
          ) {
            return "workbench-deep";
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
