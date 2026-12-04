import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/vortex-cfd-aero/",
  plugins: [react()],
  build: {
    target: "es2020",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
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
