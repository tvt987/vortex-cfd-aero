import React, { memo, startTransition, useDeferredValue, useMemo, useState } from "react";
import {
  compareSetupsAB,
  generateTechnicalReportMd,
  optimizeAeroSetup,
  type AeroComponentId,
  type AeroEvaluateResult,
  type AeroSetup,
  type CircuitId,
  type CircuitSummary,
  type ComponentBreakdownResult,
  type DragPolarResult,
  type ExportSetupResult,
  type LapSimResult,
  type OptimizeObjective,
  type PitotProbeResult,
} from "../physics/aeroPhysics";
import type { TranslationDict } from "../i18n/translations";
import { CheckShieldIcon, CopyIcon, DownloadIcon } from "./Icons";

export type DrawerPanelId = "inspect" | "compare" | "optimize" | "polar" | "export";

export interface SolverDrawerProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  activePanel: DrawerPanelId;
  onChangePanel: (panel: DrawerPanelId) => void;
  setup: AeroSetup;
  baselineA: AeroSetup;
  aero: AeroEvaluateResult;
  components: ComponentBreakdownResult;
  polar: DragPolarResult;
  lapSim: LapSimResult;
  fiaReport: ExportSetupResult | null;
  selectedCircuit: CircuitId;
  onSelectCircuit: (cid: CircuitId) => void;
  selectedComponent: AeroComponentId | null;
  onSelectComponent: (cid: AeroComponentId | null) => void;
  pitotActive: boolean;
  onTogglePitot: () => void;
  pitotPos: readonly [number, number, number];
  pitotData: PitotProbeResult;
  onMovePitot: (pos: readonly [number, number, number]) => void;
  onApplySetup: (next: AeroSetup) => void;
  onApplyRecommended: (summary: CircuitSummary) => void;
  onLockBaselineA: () => void;
  onSwapAB: () => void;
  teamName: string;
  sessionLabel: string;
  notes: string;
  onChangeTeamName: (v: string) => void;
  onChangeSessionLabel: (v: string) => void;
  onChangeNotes: (v: string) => void;
  t: TranslationDict;
}

const PITOT_PRESETS: Array<{ id: string; label: string; pos: readonly [number, number, number] }> = [
  { id: "venturi", label: "Venturi Throat", pos: [-0.1, 0.08, 0.32] },
  { id: "vortex", label: "Wingtip Vortex", pos: [-2.45, 0.9, 0.56] },
  { id: "diffuser", label: "Diffuser Exit", pos: [-2.05, 0.34, 0.0] },
  { id: "tire", label: "Tire Wake", pos: [-0.45, 0.36, 0.85] },
];

const SolverDrawer: React.FC<SolverDrawerProps> = ({
  collapsed,
  onToggleCollapse,
  activePanel,
  onChangePanel,
  setup,
  baselineA,
  aero,
  components,
  polar,
  lapSim,
  fiaReport,
  selectedCircuit,
  onSelectCircuit,
  selectedComponent,
  onSelectComponent,
  pitotActive,
  onTogglePitot,
  pitotPos,
  pitotData,
  onMovePitot,
  onApplySetup,
  onApplyRecommended,
  onLockBaselineA,
  onSwapAB,
  teamName,
  sessionLabel,
  notes,
  onChangeTeamName,
  onChangeSessionLabel,
  onChangeNotes,
  t,
}) => {
  const [optObjective, setOptObjective] = useState<OptimizeObjective>("MAX_LD");
  const [balMin, setBalMin] = useState<number>(43.5);
  const [balMax, setBalMax] = useState<number>(46.5);
  const [minRh, setMinRh] = useState<number>(18.5);
  const [maxPorp, setMaxPorp] = useState<number>(38.0);
  const [exportPreview, setExportPreview] = useState<"openfoam" | "aeromap" | "fia">("openfoam");
  const [copied, setCopied] = useState(false);

  const deferredSetup = useDeferredValue(setup);
  const deferredBalMin = useDeferredValue(balMin);
  const deferredBalMax = useDeferredValue(balMax);
  const deferredMinRh = useDeferredValue(minRh);
  const deferredMaxPorp = useDeferredValue(maxPorp);

  const abDiff = useMemo(
    () =>
      !collapsed && activePanel === "compare"
        ? compareSetupsAB(baselineA, deferredSetup, selectedCircuit)
        : null,
    [collapsed, activePanel, baselineA, deferredSetup, selectedCircuit],
  );

  const optResult = useMemo(
    () =>
      !collapsed && activePanel === "optimize"
        ? optimizeAeroSetup(deferredSetup, {
            circuit_id: selectedCircuit,
            objective: optObjective,
            balance_min_pct: deferredBalMin,
            balance_max_pct: deferredBalMax,
            min_ride_height_mm: deferredMinRh,
            max_porpoising_index: deferredMaxPorp,
            min_cl: 2.2,
            max_cd: 1.5,
          })
        : null,
    [collapsed, activePanel, deferredSetup, selectedCircuit, optObjective, deferredBalMin, deferredBalMax, deferredMinRh, deferredMaxPorp],
  );

  const selectedCompData = components.components.find((c) => c.component_id === selectedComponent) ?? null;

  const triggerDownload = (content: string, filename: string, mimeType: string, withBom = false) => {
    const payload = withBom ? `\uFEFF${content}` : content;
    const blob = new Blob([payload], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopySpec = async () => {
    const md = generateTechnicalReportMd(setup, selectedCircuit, teamName, sessionLabel, notes);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const panels: Array<{ id: DrawerPanelId; label: string; short: string }> = [
    { id: "inspect", label: t.drawerInspect, short: "IN" },
    { id: "compare", label: t.drawerCompare, short: "AB" },
    { id: "optimize", label: t.drawerOptimize, short: "OP" },
    { id: "polar", label: t.drawerPolar, short: "PL" },
    { id: "export", label: t.drawerExport, short: "EX" },
  ];

  if (collapsed) {
    return (
      <aside className="cad-rail cad-rail-collapsed cad-rail-right-collapsed" aria-label={t.solverDrawerTitle}>
        <button
          type="button"
          className="rail-expand-btn"
          onClick={onToggleCollapse}
          title={t.solverDrawerTitle}
          aria-label={t.solverDrawerTitle}
        >
          &lt;
        </button>
        <div className="rail-vertical-tags">
          {panels.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`rail-mini-node ${activePanel === p.id ? "rail-mini-active" : ""}`}
              onClick={() => {
                onChangePanel(p.id);
                onToggleCollapse();
              }}
              title={p.label}
            >
              {p.short}
            </button>
          ))}
        </div>
      </aside>
    );
  }

  return (
    <aside className="cad-rail cad-rail-right" aria-label={t.solverDrawerTitle} data-testid="solver-drawer">
      <div className="rail-header">
        <span className="rail-title">{t.solverDrawerTitle}</span>
        <button
          type="button"
          className="micro-btn"
          onClick={onToggleCollapse}
          aria-label="Collapse solver drawer"
        >
          &gt;
        </button>
      </div>

      {/* COMPACT RIGHT-DRAWER ANALYTICAL MODE SWITCHER (3D CANVAS STAYS PERSISTENT!) */}
      <div className="drawer-mode-tabs" role="tablist" aria-label="Solver Inspector Modes">
        {panels.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={activePanel === p.id}
            className={`drawer-tab-btn ${activePanel === p.id ? "drawer-tab-active" : ""}`}
            onClick={() => onChangePanel(p.id)}
            data-testid={`drawer-tab-${p.id}`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="drawer-scroll-body">
        {/* ==================== PANEL 1: INSPECT & PITOT RAKE ==================== */}
        {activePanel === "inspect" && (
          <div className="drawer-stack">
            {/* Selected Component Isolation Card */}
            <div className="drawer-card">
              <div className="drawer-card-head">
                <span className="drawer-card-title">
                  {selectedCompData ? selectedCompData.name : t.fullCarBreakdownTitle}
                </span>
                {selectedCompData && (
                  <button type="button" className="link-clear-btn" onClick={() => onSelectComponent(null)}>
                    ALL
                  </button>
                )}
              </div>

              {selectedCompData ? (
                <div className="metric-grid-2">
                  <div className="m-cell">
                    <span className="m-key">DOWNFORCE</span>
                    <span className="m-val mono-cyan">{`${(selectedCompData.downforce_n / 1000).toFixed(2)} kN`}</span>
                    <span className="m-sub">{`CL ${selectedCompData.cl_contrib.toFixed(3)} (${selectedCompData.downforce_share_pct.toFixed(1)}%)`}</span>
                  </div>
                  <div className="m-cell">
                    <span className="m-key">DRAG CONTRIB</span>
                    <span className="m-val">{`${(selectedCompData.drag_n / 1000).toFixed(2)} kN`}</span>
                    <span className="m-sub">{`CD ${selectedCompData.cd_contrib.toFixed(3)} (${selectedCompData.drag_share_pct.toFixed(1)}%)`}</span>
                  </div>
                  <div className="m-cell">
                    <span className="m-key">LOCAL Cp</span>
                    <span className="m-val mono-emerald">{selectedCompData.local_cp_mean.toFixed(3)}</span>
                  </div>
                  <div className="m-cell">
                    <span className="m-key">LOCAL L/D</span>
                    <span className="m-val">{selectedCompData.l_over_d_local.toFixed(2)}</span>
                  </div>
                </div>
              ) : (
                <div className="comp-mini-bars">
                  {components.components.map((c) => (
                    <button
                      key={c.component_id}
                      type="button"
                      className="comp-bar-row"
                      onClick={() => onSelectComponent(c.component_id)}
                    >
                      <div className="comp-bar-top">
                        <span>{c.name}</span>
                        <span className="mono-cyan">{`${c.downforce_share_pct.toFixed(0)}% DF`}</span>
                      </div>
                      <div className="mini-track">
                        <div
                          className="mini-fill-cyan"
                          style={{ width: `${Math.max(4, Math.min(100, Math.abs(c.downforce_share_pct)))}%` }}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 3D Pitot-Rake Probe Controller */}
            <div className="drawer-card">
              <div className="drawer-card-head">
                <span className="drawer-card-title">{t.pitotPanelTitle}</span>
                <button
                  type="button"
                  className={`micro-btn ${pitotActive ? "micro-btn-amber" : ""}`}
                  onClick={onTogglePitot}
                >
                  {pitotActive ? "ACTIVE" : "ENABLE"}
                </button>
              </div>
              <div className="pitot-preset-grid">
                {PITOT_PRESETS.map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    className="micro-btn"
                    onClick={() => {
                      if (!pitotActive) onTogglePitot();
                      onMovePitot(pr.pos);
                    }}
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
              <div className="cad-slider-stack">
                <label className="cad-slider">
                  <div className="cad-slider-head">
                    <span>Probe X (Longitudinal)</span>
                    <span className="mono-val">{`${pitotPos[0].toFixed(2)} m`}</span>
                  </div>
                  <input
                    type="range"
                    min={-3.2}
                    max={2.4}
                    step={0.05}
                    value={pitotPos[0]}
                    onChange={(e) => onMovePitot([Number(e.target.value), pitotPos[1], pitotPos[2]])}
                  />
                </label>
                <label className="cad-slider">
                  <div className="cad-slider-head">
                    <span>Probe Y (Height)</span>
                    <span className="mono-val">{`${pitotPos[1].toFixed(2)} m`}</span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={1.4}
                    step={0.02}
                    value={pitotPos[1]}
                    onChange={(e) => onMovePitot([pitotPos[0], Number(e.target.value), pitotPos[2]])}
                  />
                </label>
                <label className="cad-slider">
                  <div className="cad-slider-head">
                    <span>Probe Z (Spanwise)</span>
                    <span className="mono-val">{`${pitotPos[2].toFixed(2)} m`}</span>
                  </div>
                  <input
                    type="range"
                    min={-1.1}
                    max={1.1}
                    step={0.04}
                    value={pitotPos[2]}
                    onChange={(e) => onMovePitot([pitotPos[0], pitotPos[1], Number(e.target.value)])}
                  />
                </label>
              </div>
              <div className="metric-grid-2">
                <div className="m-cell">
                  <span className="m-key">VELOCITY</span>
                  <span className="m-val mono-cyan">{`${pitotData.local_velocity_kmh.toFixed(1)} km/h`}</span>
                  <span className="m-sub">{`Ratio ${pitotData.velocity_ratio.toFixed(3)}x`}</span>
                </div>
                <div className="m-cell">
                  <span className="m-key">LOCAL Cp / ZONE</span>
                  <span className="m-val mono-emerald">{pitotData.local_cp.toFixed(3)}</span>
                  <span className="m-sub">{pitotData.wake_zone}</span>
                </div>
                <div className="m-cell">
                  <span className="m-key">TURBULENCE</span>
                  <span className="m-val">{`${pitotData.turbulence_intensity_pct.toFixed(1)}%`}</span>
                </div>
                <div className="m-cell">
                  <span className="m-key">VORTICITY</span>
                  <span className="m-val">{`${pitotData.vorticity_s_inv.toFixed(1)} s-1`}</span>
                </div>
              </div>
            </div>

            {/* Compact 16-Station Longitudinal Cp Curve */}
            <div className="drawer-card">
              <div className="drawer-card-head">
                <span className="drawer-card-title">{t.cpChartTitle}</span>
                <span className="mono-cyan">{`Cp_min ${aero.underfloor_suction_cp_min.toFixed(2)}`}</span>
              </div>
              <svg viewBox="0 0 280 120" className="drawer-svg" role="img" aria-label={t.cpChartTitle}>
                <rect x="0" y="0" width="280" height="120" rx="4" fill="#09101d" />
                <line x1="16" y1="36" x2="268" y2="36" stroke="#334155" strokeDasharray="3 3" />
                <polyline
                  fill="none"
                  stroke="#60a5fa"
                  strokeWidth="1.8"
                  points={aero.cp_profile
                    .map((s) => `${(16 + s.x_norm * 252).toFixed(1)},${(14 + ((1.1 - s.cp_upper) / 4.3) * 92).toFixed(1)}`)
                    .join(" ")}
                />
                <polyline
                  fill="none"
                  stroke={aero.porpoising_stall_active ? "#ef4444" : "#22d3ee"}
                  strokeWidth="2.2"
                  points={aero.cp_profile
                    .map((s) => `${(16 + s.x_norm * 252).toFixed(1)},${(14 + ((1.1 - s.cp_lower) / 4.3) * 92).toFixed(1)}`)
                    .join(" ")}
                />
                <text x="16" y="114" className="svg-dark-lbl">0.0 NOSE</text>
                <text x="115" y="114" className="svg-dark-lbl">0.36 THROAT</text>
                <text x="268" y="114" textAnchor="end" className="svg-dark-lbl">1.0 EXIT</text>
              </svg>
            </div>
          </div>
        )}

        {/* ==================== PANEL 2: A/B DIFF & 3-CIRCUIT LAP SIM ==================== */}
        {activePanel === "compare" && abDiff && (
          <div className="drawer-stack">
            <div className="drawer-card">
              <div className="drawer-card-head">
                <span className="drawer-card-title">{t.abDiffTitle}</span>
                <div className="rail-head-actions">
                  <button type="button" className="micro-btn" onClick={onLockBaselineA}>
                    LOCK A
                  </button>
                  <button type="button" className="micro-btn" onClick={onSwapAB}>
                    SWAP
                  </button>
                </div>
              </div>
              <div className="metric-grid-2">
                <div className="m-cell">
                  <span className="m-key">DELTA CL</span>
                  <span className={`m-val ${abDiff.delta_cl >= 0 ? "mono-cyan" : "mono-amber"}`}>
                    {`${abDiff.delta_cl >= 0 ? "+" : ""}${abDiff.delta_cl.toFixed(3)}`}
                  </span>
                  <span className="m-sub">{`${abDiff.delta_downforce_kn >= 0 ? "+" : ""}${abDiff.delta_downforce_kn.toFixed(2)} kN`}</span>
                </div>
                <div className="m-cell">
                  <span className="m-key">DELTA CD</span>
                  <span className={`m-val ${abDiff.delta_cd <= 0 ? "mono-emerald" : "mono-crimson"}`}>
                    {`${abDiff.delta_cd >= 0 ? "+" : ""}${abDiff.delta_cd.toFixed(3)}`}
                  </span>
                  <span className="m-sub">{`${abDiff.delta_drag_kn >= 0 ? "+" : ""}${abDiff.delta_drag_kn.toFixed(2)} kN`}</span>
                </div>
                <div className="m-cell">
                  <span className="m-key">DELTA L/D</span>
                  <span className={`m-val ${abDiff.delta_l_over_d >= 0 ? "mono-emerald" : "mono-crimson"}`}>
                    {`${abDiff.delta_l_over_d >= 0 ? "+" : ""}${abDiff.delta_l_over_d.toFixed(3)}`}
                  </span>
                </div>
                <div className="m-cell">
                  <span className="m-key">DELTA LAP TIME</span>
                  <span className={`m-val ${abDiff.delta_lap_s <= 0 ? "mono-emerald" : "mono-crimson"}`}>
                    {`${abDiff.delta_lap_s >= 0 ? "+" : ""}${abDiff.delta_lap_s.toFixed(3)} s`}
                  </span>
                  <span className="m-sub">{`Vmax ${abDiff.delta_vmax_kmh >= 0 ? "+" : ""}${abDiff.delta_vmax_kmh.toFixed(1)} km/h`}</span>
                </div>
              </div>
            </div>

            {/* 3-Circuit Selector & Sector Delta Breakdown */}
            <div className="drawer-card">
              <div className="drawer-card-head">
                <span className="drawer-card-title">{t.lapSimTitle}</span>
              </div>
              <div className="circuit-pill-row">
                {lapSim.all_circuits.map((c) => (
                  <button
                    key={c.circuit_id}
                    type="button"
                    className={`circuit-mini-btn ${selectedCircuit === c.circuit_id ? "circuit-mini-active" : ""}`}
                    onClick={() => onSelectCircuit(c.circuit_id)}
                  >
                    <span>{c.circuit_id.toUpperCase()}</span>
                    <span className={c.total_delta_s <= 0 ? "mono-emerald" : "mono-crimson"}>
                      {`${c.total_delta_s > 0 ? "+" : ""}${c.total_delta_s.toFixed(2)}s`}
                    </span>
                  </button>
                ))}
              </div>
              <div className="sector-mini-list">
                {lapSim.selected_circuit.sectors.map((s) => (
                  <div key={s.sector_number} className="sector-mini-row">
                    <div>
                      <div className="sector-mini-name">{`S${s.sector_number} ${s.sector_name}`}</div>
                      <div className="sector-mini-sub">{`${s.avg_speed_kmh.toFixed(0)} km/h | ${s.peak_lateral_g.toFixed(2)} G`}</div>
                    </div>
                    <span className={`mono-val ${s.delta_s <= 0 ? "mono-emerald" : "mono-crimson"}`}>
                      {`${s.delta_s > 0 ? "+" : ""}${s.delta_s.toFixed(3)}s`}
                    </span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="btn-cad-primary"
                onClick={() => onApplyRecommended(lapSim.selected_circuit)}
              >
                {t.applyOptimalBtn}
              </button>
            </div>
          </div>
        )}

        {/* ==================== PANEL 3: MULTI-VARIABLE CONSTRAINED OPTIMIZER ==================== */}
        {activePanel === "optimize" && optResult && (
          <div className="drawer-stack">
            <div className="drawer-card">
              <div className="drawer-card-head">
                <span className="drawer-card-title">{t.optimizerTitle}</span>
                <span className="mono-emerald">{`${optResult.feasible_count}/${optResult.evaluated_count}`}</span>
              </div>

              <div className="circuit-pill-row">
                {(
                  [
                    ["MAX_LD", "MAX L/D"],
                    ["MAX_DOWNFORCE", "MAX CL"],
                    ["MIN_LAP_TIME", "MIN LAP"],
                  ] as Array<[OptimizeObjective, string]>
                ).map(([obj, lbl]) => (
                  <button
                    key={obj}
                    type="button"
                    className={`circuit-mini-btn ${optObjective === obj ? "circuit-mini-active" : ""}`}
                    onClick={() => setOptObjective(obj)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="cad-slider-stack">
                <label className="cad-slider">
                  <div className="cad-slider-head">
                    <span>Balance Min % Front</span>
                    <span className="mono-val">{`${balMin.toFixed(1)}%`}</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={46}
                    step={0.5}
                     value={balMin}
                     onChange={(e) => {
                       const v = Math.min(Number(e.target.value), balMax - 0.5);
                       startTransition(() => setBalMin(v));
                     }}
                   />
                </label>
                <label className="cad-slider">
                  <div className="cad-slider-head">
                    <span>Balance Max % Front</span>
                    <span className="mono-val">{`${balMax.toFixed(1)}%`}</span>
                  </div>
                  <input
                    type="range"
                    min={44}
                    max={50}
                    step={0.5}
                    value={balMax}
                    onChange={(e) => {
                      const v = Math.max(Number(e.target.value), balMin + 0.5);
                      startTransition(() => setBalMax(v));
                    }}
                  />
                </label>
                <label className="cad-slider">
                  <div className="cad-slider-head">
                    <span>Min Ride Height Guard</span>
                    <span className="mono-val">{`${minRh.toFixed(1)} mm`}</span>
                  </div>
                  <input
                    type="range"
                    min={18}
                    max={28}
                    step={0.5}
                    value={minRh}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      startTransition(() => setMinRh(v));
                    }}
                  />
                </label>
                <label className="cad-slider">
                  <div className="cad-slider-head">
                    <span>Max Porpoising Index</span>
                    <span className="mono-val">{`${maxPorp.toFixed(0)}`}</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={60}
                    step={2}
                    value={maxPorp}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      startTransition(() => setMaxPorp(v));
                    }}
                  />
                </label>
              </div>

              {/* Pareto Frontier SVG (CD vs CL) */}
              <svg viewBox="0 0 280 135" className="drawer-svg" role="img" aria-label="Pareto Frontier CL vs CD">
                <rect x="0" y="0" width="280" height="135" rx="4" fill="#09101d" />
                <polyline
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="2"
                  points={optResult.pareto_frontier
                    .map(
                      (p) =>
                        `${(20 + ((Math.min(1.65, Math.max(0.5, p.cd_total)) - 0.5) / 1.15) * 244).toFixed(1)},${(
                          118 -
                          ((Math.min(5.2, Math.max(2.0, p.cl_total)) - 2.0) / 3.2) * 102
                        ).toFixed(1)}`,
                    )
                    .join(" ")}
                />
                {/* Current point (amber) */}
                <circle
                  cx={20 + ((Math.min(1.65, Math.max(0.5, aero.cd_total)) - 0.5) / 1.15) * 244}
                  cy={118 - ((Math.min(5.2, Math.max(2.0, aero.cl_total)) - 2.0) / 3.2) * 102}
                  r="4.5"
                  fill="#f59e0b"
                  stroke="#ffffff"
                  strokeWidth="1.2"
                />
                {/* Optimal point (emerald) */}
                <circle
                  cx={20 + ((Math.min(1.65, Math.max(0.5, optResult.optimal_aero.cd_total)) - 0.5) / 1.15) * 244}
                  cy={118 - ((Math.min(5.2, Math.max(2.0, optResult.optimal_aero.cl_total)) - 2.0) / 3.2) * 102}
                  r="5.5"
                  fill="#10b981"
                  stroke="#ffffff"
                  strokeWidth="1.6"
                />
                <text x="142" y="130" textAnchor="middle" className="svg-dark-lbl">
                  PARETO FRONTIER (CD vs CL)
                </text>
              </svg>

              <div className="metric-grid-2">
                <div className="m-cell">
                  <span className="m-key">OPT L/D</span>
                  <span className="m-val mono-emerald">{optResult.optimal_aero.l_over_d.toFixed(3)}</span>
                  <span className="m-sub">{`dL/D ${optResult.delta_l_over_d >= 0 ? "+" : ""}${optResult.delta_l_over_d.toFixed(3)}`}</span>
                </div>
                <div className="m-cell">
                  <span className="m-key">OPT LAP DELTA</span>
                  <span className={`m-val ${optResult.delta_lap_s <= 0 ? "mono-emerald" : "mono-amber"}`}>
                    {`${optResult.delta_lap_s >= 0 ? "+" : ""}${optResult.delta_lap_s.toFixed(3)}s`}
                  </span>
                  <span className="m-sub">{`FW ${optResult.optimal_setup.front_wing_deg} / RW ${optResult.optimal_setup.rear_wing_deg}`}</span>
                </div>
              </div>

              <button
                type="button"
                className="btn-cad-primary"
                onClick={() => onApplySetup(optResult.optimal_setup)}
                data-testid="apply-optimizer-btn"
              >
                {t.applyOptimizerBtn}
              </button>
            </div>
          </div>
        )}

        {/* ==================== PANEL 4: DRAG POLAR & PORPOISING LAB ==================== */}
        {activePanel === "polar" && (
          <div className="drawer-stack">
            <div className="drawer-card">
              <div className="drawer-card-head">
                <span className="drawer-card-title">{t.polarTitle}</span>
                <span className="mono-emerald">{`Peak L/D ${polar.optimal_ld_point.l_over_d_closed.toFixed(2)}`}</span>
              </div>
              <svg viewBox="0 0 280 140" className="drawer-svg" role="img" aria-label={t.polarTitle}>
                <rect x="0" y="0" width="280" height="140" rx="4" fill="#09101d" />
                <polyline
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="2.2"
                  points={polar.polar_curve
                    .map(
                      (p) =>
                        `${(20 + ((p.cd_closed - 0.45) / 1.2) * 244).toFixed(1)},${(
                          122 -
                          ((p.cl_closed - 1.8) / 3.6) * 104
                        ).toFixed(1)}`,
                    )
                    .join(" ")}
                />
                <polyline
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="1.9"
                  strokeDasharray="5 3"
                  points={polar.polar_curve
                    .map(
                      (p) =>
                        `${(20 + ((p.cd_drs - 0.45) / 1.2) * 244).toFixed(1)},${(
                          122 -
                          ((p.cl_drs - 1.8) / 3.6) * 104
                        ).toFixed(1)}`,
                    )
                    .join(" ")}
                />
                <circle
                  cx={20 + ((aero.cd_total - 0.45) / 1.2) * 244}
                  cy={122 - ((aero.cl_total - 1.8) / 3.6) * 104}
                  r="5"
                  fill="#ef4444"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
                <text x="140" y="135" textAnchor="middle" className="svg-dark-lbl">
                  CD (SOLID: DRS CLOSED | DASH: DRS OPEN)
                </text>
              </svg>
            </div>

            <div className="drawer-card">
              <div className="drawer-card-head">
                <span className="drawer-card-title">{t.porpoiseLabTitle}</span>
              </div>
              <svg viewBox="0 0 280 140" className="drawer-svg" role="img" aria-label={t.porpoiseLabTitle}>
                <rect x="0" y="0" width="280" height="140" rx="4" fill="#09101d" />
                <rect x="20" y="14" width="16.3" height="106" fill="#ef4444" fillOpacity="0.24" />
                <line x1="36.3" y1="14" x2="36.3" y2="120" stroke="#ef4444" strokeDasharray="3 2" />
                <polyline
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="2.2"
                  points={polar.ride_height_sweep
                    .map(
                      (s) =>
                        `${(20 + ((s.ride_height_mm - 15) / 45) * 244).toFixed(1)},${(
                          120 -
                          ((s.cl_total - 1.8) / 3.4) * 102
                        ).toFixed(1)}`,
                    )
                    .join(" ")}
                />
                <polyline
                  fill="none"
                  stroke="#f97316"
                  strokeWidth="1.8"
                  strokeDasharray="4 2"
                  points={polar.ride_height_sweep
                    .map(
                      (s) =>
                        `${(20 + ((s.ride_height_mm - 15) / 45) * 244).toFixed(1)},${(
                          120 -
                          (s.porpoising_index / 100) * 102
                        ).toFixed(1)}`,
                    )
                    .join(" ")}
                />
                <circle
                  cx={20 + ((setup.ride_height_mm - 15) / 45) * 244}
                  cy={120 - ((aero.cl_total - 1.8) / 3.4) * 102}
                  r="5"
                  fill={aero.porpoising_stall_active ? "#ef4444" : "#22d3ee"}
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
                <text x="140" y="135" textAnchor="middle" className="svg-dark-lbl">
                  RIDE HEIGHT 15 -&gt; 60 mm (STALL &lt; 18mm)
                </text>
              </svg>
            </div>
          </div>
        )}

        {/* ==================== PANEL 5: STANDARDS EXPORT (OpenFOAM, CSV, FIA REPORT) ==================== */}
        {activePanel === "export" && fiaReport && (
          <div className="drawer-stack">
            <div className="drawer-card">
              <div className="drawer-card-head">
                <span className="drawer-card-title">{t.fiaTitle}</span>
                <span
                  className={`fia-pill-mini ${
                    fiaReport.fia_overall_status === "PASS"
                      ? "fia-pass"
                      : fiaReport.fia_overall_status === "WARN"
                        ? "fia-warn"
                        : "fia-fail"
                  }`}
                >
                  <CheckShieldIcon size={12} />
                  <span>{fiaReport.fia_overall_status}</span>
                </span>
              </div>

              <div className="export-meta-stack">
                <input
                  type="text"
                  className="cad-text-input"
                  value={teamName}
                  onChange={(e) => onChangeTeamName(e.target.value)}
                  aria-label={t.teamNameLabel}
                />
                <input
                  type="text"
                  className="cad-text-input mono-input"
                  value={sessionLabel}
                  onChange={(e) => onChangeSessionLabel(e.target.value)}
                  aria-label={t.sessionLabelField}
                />
                <input
                  type="text"
                  className="cad-text-input"
                  value={notes}
                  onChange={(e) => onChangeNotes(e.target.value)}
                  aria-label={t.notesField}
                />
              </div>

              <div className="cert-mini-box">
                <span className="m-key">{fiaReport.certificate_id}</span>
                <span className="cert-sha-mini">{fiaReport.setup_fingerprint_sha256.slice(0, 32)}...</span>
              </div>

              <div className="export-btn-grid">
                <button
                  type="button"
                  className="btn-cad-primary"
                  onClick={() =>
                    triggerDownload(fiaReport.openfoam_control_dict, "controlDict", "text/plain;charset=utf-8")
                  }
                  data-testid="export-openfoam-btn"
                >
                  <DownloadIcon size={13} />
                  <span>OpenFOAM controlDict</span>
                </button>
                <button
                  type="button"
                  className="btn-cad-secondary"
                  onClick={() =>
                    triggerDownload(
                      fiaReport.aero_map_csv,
                      `${fiaReport.certificate_id}_aeromap.csv`,
                      "text/csv;charset=utf-8",
                      true,
                    )
                  }
                >
                  <DownloadIcon size={13} />
                  <span>Aero Map CSV</span>
                </button>
                <button
                  type="button"
                  className="btn-cad-secondary"
                  onClick={() =>
                    triggerDownload(
                      generateTechnicalReportMd(setup, selectedCircuit, teamName, sessionLabel, notes),
                      `${fiaReport.certificate_id}_report.md`,
                      "text/markdown;charset=utf-8",
                      true,
                    )
                  }
                >
                  <DownloadIcon size={13} />
                  <span>CFD Report (.md)</span>
                </button>
                <button type="button" className="btn-cad-secondary" onClick={handleCopySpec}>
                  <CopyIcon size={13} />
                  <span>{copied ? t.copiedToast : t.copySpecBtn}</span>
                </button>
              </div>
            </div>

            {/* FIA 5-Rule Check Summary */}
            <div className="drawer-card">
              <div className="fia-check-mini-list">
                {fiaReport.compliance_checks.map((chk) => (
                  <div key={chk.code} className="fia-check-row">
                    <div>
                      <div className="fia-chk-code">{chk.code}</div>
                      <div className="fia-chk-val">{chk.measured}</div>
                    </div>
                    <span
                      className={`fia-pill-mini ${
                        chk.status === "PASS" ? "fia-pass" : chk.status === "WARN" ? "fia-warn" : "fia-fail"
                      }`}
                    >
                      {chk.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Payload Preview */}
            <div className="drawer-card">
              <div className="circuit-pill-row">
                <button
                  type="button"
                  className={`circuit-mini-btn ${exportPreview === "openfoam" ? "circuit-mini-active" : ""}`}
                  onClick={() => setExportPreview("openfoam")}
                >
                  controlDict
                </button>
                <button
                  type="button"
                  className={`circuit-mini-btn ${exportPreview === "aeromap" ? "circuit-mini-active" : ""}`}
                  onClick={() => setExportPreview("aeromap")}
                >
                  Aero Map
                </button>
                <button
                  type="button"
                  className={`circuit-mini-btn ${exportPreview === "fia" ? "circuit-mini-active" : ""}`}
                  onClick={() => setExportPreview("fia")}
                >
                  FIA CSV
                </button>
              </div>
              <pre className="cad-code-preview">
                {exportPreview === "openfoam"
                  ? fiaReport.openfoam_control_dict
                  : exportPreview === "aeromap"
                    ? fiaReport.aero_map_csv
                    : fiaReport.csv_telemetry}
              </pre>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

export default memo(SolverDrawer);
