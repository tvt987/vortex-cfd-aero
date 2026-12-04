import React from "react";
import type { CircuitId, CircuitSummary, LapSimResult } from "../physics/aeroPhysics";
import type { TranslationDict } from "../i18n/translations";

interface LapSimTabProps {
  lapSim: LapSimResult;
  selectedCircuit: CircuitId;
  onSelectCircuit: (cid: CircuitId) => void;
  onApplyRecommended: (summary: CircuitSummary) => void;
  t: TranslationDict;
}

const CIRCUIT_PATHS: Record<CircuitId, string> = {
  monza: "M 18 72 L 108 72 Q 118 72 116 62 L 112 28 Q 108 18 96 22 L 72 30 Q 62 34 52 24 L 30 22 Q 16 22 18 36 Z",
  monaco: "M 22 66 L 46 66 L 56 54 L 44 42 L 62 24 L 84 26 L 96 42 L 116 38 L 112 58 L 88 64 L 74 58 L 58 72 L 24 72 Z",
  silverstone: "M 22 62 L 42 36 L 68 20 L 96 26 L 88 44 L 114 48 L 104 72 L 64 70 L 54 56 L 34 72 Z",
};

const LapSimTab: React.FC<LapSimTabProps> = ({
  lapSim,
  selectedCircuit,
  onSelectCircuit,
  onApplyRecommended,
  t,
}) => {
  const active = lapSim.selected_circuit;
  const maxAbsDelta = Math.max(1.5, ...lapSim.all_circuits.map((c) => Math.abs(c.total_delta_s)));

  return (
    <div className="workbench-stack">
      {/* CIRCUIT SELECTOR CARDS */}
      <div className="circuit-card-grid">
        {lapSim.all_circuits.map((c) => {
          const isSelected = c.circuit_id === selectedCircuit;
          const isFaster = c.total_delta_s <= 0;
          return (
            <button
              key={c.circuit_id}
              type="button"
              className={`circuit-card ${isSelected ? "circuit-card-active" : ""}`}
              onClick={() => onSelectCircuit(c.circuit_id)}
            >
              <div className="circuit-card-top">
                <div>
                  <span className="circuit-tag">{c.profile_tag}</span>
                  <h4 className="circuit-name">{c.circuit_name}</h4>
                </div>
                <svg viewBox="0 0 136 90" className="circuit-silhouette" aria-hidden="true">
                  <path
                    d={CIRCUIT_PATHS[c.circuit_id]}
                    fill="none"
                    stroke={isSelected ? "#1D4ED8" : "#64748B"}
                    strokeWidth="4.2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div className="circuit-card-metrics">
                <div>
                  <span className="mini-stat-label">{t.predictedLapLabel}</span>
                  <span className="circuit-lap-val">{`${c.predicted_lap_s.toFixed(3)} s`}</span>
                </div>
                <div>
                  <span className="mini-stat-label">{t.deltaLabel}</span>
                  <span className={`circuit-delta-val ${isFaster ? "mono-emerald" : "mono-crimson"}`}>
                    {`${c.total_delta_s > 0 ? "+" : ""}${c.total_delta_s.toFixed(3)} s`}
                  </span>
                </div>
                <div>
                  <span className="mini-stat-label">Vmax</span>
                  <span className="circuit-vmax-val">{`${c.vmax_kmh.toFixed(1)} km/h`}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* SELECTED CIRCUIT DETAILED SECTOR SOLVER */}
      <div className="panel-card">
        <div className="panel-header-row">
          <div>
            <h3 className="panel-title">{`${t.lapSimTitle} — ${active.circuit_name}`}</h3>
            <p className="panel-subtitle">{`${t.lapSimSubtitle} (${active.length_km.toFixed(3)} km)`}</p>
          </div>
          <button type="button" className="btn-primary" onClick={() => onApplyRecommended(active)}>
            {t.applyOptimalBtn}
          </button>
        </div>

        <div className="lap-kpi-strip">
          <div className="mini-stat-box">
            <span className="mini-stat-label">{t.baselineLapLabel}</span>
            <span className="mini-stat-val">{`${active.baseline_lap_s.toFixed(3)} s`}</span>
          </div>
          <div className="mini-stat-box">
            <span className="mini-stat-label">{t.predictedLapLabel}</span>
            <span className="mini-stat-val mono-cobalt">{`${active.predicted_lap_s.toFixed(3)} s`}</span>
          </div>
          <div className="mini-stat-box">
            <span className="mini-stat-label">{t.deltaLabel}</span>
            <span className={`mini-stat-val ${active.total_delta_s <= 0 ? "mono-emerald" : "mono-crimson"}`}>
              {`${active.total_delta_s > 0 ? "+" : ""}${active.total_delta_s.toFixed(3)} s`}
            </span>
          </div>
          <div className="mini-stat-box">
            <span className="mini-stat-label">{t.vmaxTrapLabel}</span>
            <span className="mini-stat-val">{`${active.vmax_kmh.toFixed(1)} km/h`}</span>
          </div>
          <div className="mini-stat-box">
            <span className="mini-stat-label">{t.peakLatGLabel}</span>
            <span className="mini-stat-val mono-cyan">{`${active.peak_lateral_g.toFixed(2)} G`}</span>
          </div>
          <div className="mini-stat-box">
            <span className="mini-stat-label">{t.drsGainLabel}</span>
            <span className="mini-stat-val mono-emerald">{`-${active.drs_lap_gain_s.toFixed(3)} s`}</span>
          </div>
          <div className="mini-stat-box">
            <span className="mini-stat-label">{t.porpoisePenLabel}</span>
            <span className={`mini-stat-val ${active.porpoising_penalty_s > 0 ? "mono-crimson" : "mono-strong"}`}>
              {`+${active.porpoising_penalty_s.toFixed(3)} s`}
            </span>
          </div>
        </div>

        <div className="table-scroll-wrap">
          <table className="aero-table">
            <thead>
              <tr>
                <th>{t.sectorCol}</th>
                <th>{t.characterCol}</th>
                <th>{t.baseTimeCol}</th>
                <th>{t.predTimeCol}</th>
                <th>{t.deltaCol}</th>
                <th>{t.avgSpeedCol}</th>
                <th>{t.latGCol}</th>
              </tr>
            </thead>
            <tbody>
              {active.sectors.map((s) => (
                <tr key={s.sector_number}>
                  <td className="mono-strong">{`S${s.sector_number} // ${s.sector_name}`}</td>
                  <td>{s.character}</td>
                  <td className="mono-cell">{`${s.baseline_time_s.toFixed(3)} s`}</td>
                  <td className="mono-cell mono-cobalt">{`${s.predicted_time_s.toFixed(3)} s`}</td>
                  <td className={`mono-cell ${s.delta_s <= 0 ? "mono-emerald" : "mono-crimson"}`}>
                    {`${s.delta_s > 0 ? "+" : ""}${s.delta_s.toFixed(3)} s`}
                  </td>
                  <td className="mono-cell">{`${s.avg_speed_kmh.toFixed(1)} km/h`}</td>
                  <td className="mono-cell">{`${s.peak_lateral_g.toFixed(2)} G`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3-CIRCUIT COMPARATIVE SVG BAR CHART */}
      <div className="panel-card">
        <div className="panel-header-row">
          <div>
            <h3 className="panel-title">{t.comparativeTitle}</h3>
            <p className="panel-subtitle">{t.comparativeSubtitle}</p>
          </div>
          <div className="chart-legend-inline">
            <span className="legend-pill">
              <span className="legend-dot dot-emerald" />
              {t.fasterLabel}
            </span>
            <span className="legend-pill">
              <span className="legend-dot dot-crimson" />
              {t.slowerLabel}
            </span>
          </div>
        </div>

        <div className="svg-chart-wrap">
          <svg viewBox="0 0 760 175" className="responsive-svg" role="img" aria-label={t.comparativeTitle}>
            <line x1="380" y1="16" x2="380" y2="152" stroke="#475569" strokeWidth="1.6" strokeDasharray="4 4" />
            <text x="380" y="168" textAnchor="middle" className="svg-axis-label">
              0.000 s BASELINE
            </text>
            <text x="220" y="168" textAnchor="middle" className="svg-axis-label" fill="#059669">
              {`<- ${t.fasterLabel}`}
            </text>
            <text x="540" y="168" textAnchor="middle" className="svg-axis-label" fill="#DC2626">
              {`${t.slowerLabel} ->`}
            </text>

            {lapSim.all_circuits.map((c, idx) => {
              const y = 26 + idx * 42;
              const barScale = 230 / maxAbsDelta;
              const barW = Math.min(230, Math.abs(c.total_delta_s) * barScale);
              const isFaster = c.total_delta_s <= 0;
              const xStart = isFaster ? 380 - barW : 380;
              return (
                <g key={c.circuit_id}>
                  <text x="14" y={y + 18} className="svg-callout-label" fill="#0F172A">
                    {c.circuit_id.toUpperCase()}
                  </text>
                  <rect x="130" y={y + 4} width="500" height="22" rx="4" fill="#F1F5F9" />
                  <rect
                    x={xStart}
                    y={y + 4}
                    width={Math.max(4, barW)}
                    height="22"
                    rx="4"
                    fill={isFaster ? "#059669" : "#DC2626"}
                  />
                  <text
                    x="746"
                    y={y + 19}
                    textAnchor="end"
                    className="svg-callout-label"
                    fill={isFaster ? "#059669" : "#DC2626"}
                  >
                    {`${c.total_delta_s > 0 ? "+" : ""}${c.total_delta_s.toFixed(3)} s`}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
};

export default LapSimTab;
