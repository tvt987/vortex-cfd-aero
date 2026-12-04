import {
  computeComponentBreakdown,
  computeDragPolar,
  evaluateAero,
  exportFiaSetup,
  optimizeAeroSetup,
  runLapSim,
  samplePitotRake,
  type AeroEvaluateResult,
  type AeroSetup,
  type CircuitId,
  type ComponentBreakdownResult,
  type DragPolarResult,
  type ExportSetupResult,
  type LapSimResult,
  type OptimizeAeroParams,
  type OptimizeAeroResult,
  type PitotProbeResult,
} from "./aeroPhysics";

export type ApiConnectionMode = "live" | "deterministic-twin";

/**
 * Determines whether same-origin Live FastAPI backend should be probed.
 * Strictly NEVER fires blind requests to http://localhost:8000 on static hosts
 * (GitHub Pages / ephemeral preview servers) to guarantee 0 failed requests & 0 CSP errors.
 */
export function shouldEnableLiveApi(loc?: { hostname?: string; search?: string; protocol?: string }): boolean {
  const target = loc ?? (typeof window !== "undefined" ? window.location : undefined);
  if (!target) return false;
  const search = target.search ?? "";
  if (/(?:\?|&)api=live(?:&|$)/i.test(search)) {
    return true;
  }
  return false;
}

async function postSameOriginJson<T>(path: string, payload: unknown, timeoutMs = 2200): Promise<T | null> {
  if (!shouldEnableLiveApi() || typeof fetch !== "function") {
    return null;
  }
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    return (await resp.json()) as T;
  } catch {
    return null;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export interface ApiSyncSnapshot {
  mode: ApiConnectionMode;
  aero: AeroEvaluateResult;
  components: ComponentBreakdownResult;
  polar: DragPolarResult;
  lapSim: LapSimResult;
}

export async function probeApiMode(): Promise<ApiConnectionMode> {
  if (!shouldEnableLiveApi() || typeof fetch !== "function") {
    return "deterministic-twin";
  }
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), 1600);
  try {
    const resp = await fetch("/health", { method: "GET", signal: controller.signal });
    return resp.ok ? "live" : "deterministic-twin";
  } catch {
    return "deterministic-twin";
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export async function solveAeroWithParity(setup: AeroSetup, circuitId: CircuitId): Promise<ApiSyncSnapshot> {
  if (shouldEnableLiveApi()) {
    const [aeroRes, compRes, polarRes, lapRes] = await Promise.all([
      postSameOriginJson<AeroEvaluateResult>("/api/v1/aero/evaluate", setup),
      postSameOriginJson<ComponentBreakdownResult>("/api/v1/aero/components", setup),
      postSameOriginJson<DragPolarResult>("/api/v1/aero/drag-polar", setup),
      postSameOriginJson<LapSimResult>("/api/v1/aero/lap-sim", { ...setup, circuit_id: circuitId }),
    ]);
    if (aeroRes && compRes && polarRes && lapRes) {
      return {
        mode: "live",
        aero: aeroRes,
        components: compRes,
        polar: polarRes,
        lapSim: lapRes,
      };
    }
  }
  return {
    mode: "deterministic-twin",
    aero: evaluateAero(setup),
    components: computeComponentBreakdown(setup),
    polar: computeDragPolar(setup),
    lapSim: runLapSim(setup, circuitId),
  };
}

export async function solvePitotProbeWithParity(
  setup: AeroSetup,
  xM: number,
  yM: number,
  zM: number,
): Promise<{ mode: ApiConnectionMode; data: PitotProbeResult }> {
  const remote = await postSameOriginJson<PitotProbeResult>("/api/v1/aero/pitot-probe", {
    ...setup,
    x_m: xM,
    y_m: yM,
    z_m: zM,
  });
  if (remote) return { mode: "live", data: remote };
  return { mode: "deterministic-twin", data: samplePitotRake(setup, xM, yM, zM) };
}

export async function solveOptimizeWithParity(
  setup: AeroSetup,
  params: OptimizeAeroParams,
): Promise<{ mode: ApiConnectionMode; data: OptimizeAeroResult }> {
  const remote = await postSameOriginJson<OptimizeAeroResult>("/api/v1/aero/optimize", {
    ...setup,
    ...params,
  });
  if (remote) return { mode: "live", data: remote };
  return { mode: "deterministic-twin", data: optimizeAeroSetup(setup, params) };
}

export async function solveExportWithParity(
  setup: AeroSetup,
  circuitId: CircuitId,
  teamName: string,
  sessionLabel: string,
  notes: string,
): Promise<{ mode: ApiConnectionMode; data: ExportSetupResult }> {
  const remote = await postSameOriginJson<ExportSetupResult>("/api/v1/aero/export-setup", {
    ...setup,
    circuit_id: circuitId,
    team_name: teamName,
    session_label: sessionLabel,
    notes,
  });
  if (remote) return { mode: "live", data: remote };
  return {
    mode: "deterministic-twin",
    data: exportFiaSetup(setup, circuitId, teamName, sessionLabel, notes),
  };
}
