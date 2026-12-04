import React, { useState } from "react";
import type { AeroEvaluateResult } from "../physics/aeroPhysics";
import type { TranslationDict } from "../i18n/translations";

interface CpProfileChartProps {
  aero: AeroEvaluateResult;
  t: TranslationDict;
}

export const CpProfileChart: React.FC<CpProfileChartProps> = ({ aero, t }) => {
  const [selectedIdx, setSelectedIdx] = useState<number>(5);
  const stations = aero.cp_profile;
  const activeStation = stations[selectedIdx] ?? stations[5];

  const width = 760;
  const height = 250;
  const padL = 54;
  const padR = 24;
  const padT = 22;
  const padB = 38;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  // Y axis: aerodynamic convention puts negative suction Cp DOWN or UP — engineering clear standard:
  // Top = +1.0 (stagnation crimson), Bottom = -3.2 (deep Venturi suction cyan)
  const yMin = -3.2;
  const yMax = 1.1;

  const mapX = (xNorm: number) => padL + xNorm * plotW;
  const mapY = (cp: number) => padT + ((yMax - cp) / (yMax - yMin)) * plotH;

  const upperPts = stations.map((s) => `${mapX(s.x_norm).toFixed(1)},${mapY(s.cp_upper).toFixed(1)}`).join(" ");
  const lowerPts = stations.map((s) => `${mapX(s.x_norm).toFixed(1)},${mapY(s.cp_lower).toFixed(1)}`).join(" ");

  const areaPath = [
    `M ${mapX(stations[0].x_norm).toFixed(1)} ${mapY(stations[0].cp_upper).toFixed(1)}`,
    ...stations.slice(1).map((s) => `L ${mapX(s.x_norm).toFixed(1)} ${mapY(s.cp_upper).toFixed(1)}`),
    ...stations
      .slice()
      .reverse()
      .map((s) => `L ${mapX(s.x_norm).toFixed(1)} ${mapY(s.cp_lower).toFixed(1)}`),
    "Z",
  ].join(" ");

  const yTicks = [1.0, 0.0, -1.0, -2.0, -3.0];
  const xLabels: Array<[number, string]> = [
    [0.0, "0.00 FW"],
    [0.25, "0.25 INLET"],
    [0.36, "0.36 THROAT"],
    [0.65, "0.65 FLOOR"],
    [0.9, "0.90 RW/DRS"],
    [1.0, "1.00 EXIT"],
  ];

  const throatStation = stations[5];

  return (
    <div className="panel-card">
      <div className="panel-header-row">
        <div>
          <h3 className="panel-title">{t.cpChartTitle}</h3>
          <p className="panel-subtitle">{t.cpChartSubtitle}</p>
        </div>
        <div className="chart-legend-inline">
          <span className="legend-pill">
            <span className="legend-dot dot-cobalt" />
            {t.cpUpperLegend}
          </span>
          <span className="legend-pill">
            <span className={`legend-dot ${aero.porpoising_stall_active ? "dot-crimson" : "dot-cyan"}`} />
            {t.cpLowerLegend}
          </span>
        </div>
      </div>

      <div className="svg-chart-wrap">
        <svg viewBox={`0 0 ${width} ${height}`} className="responsive-svg" role="img" aria-label={t.cpChartTitle}>
          <defs>
            <linearGradient id="cpSuctionFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.14" />
              <stop
                offset="100%"
                stopColor={aero.porpoising_stall_active ? "#DC2626" : "#0891B2"}
                stopOpacity="0.28"
              />
            </linearGradient>
          </defs>

          {/* Grid horizontal lines */}
          {yTicks.map((tick) => {
            const y = mapY(tick);
            const isZero = tick === 0;
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke={isZero ? "#64748B" : "#E2E8F0"}
                  strokeWidth={isZero ? 1.4 : 1}
                  strokeDasharray={isZero ? "5 4" : undefined}
                />
                <text x={padL - 8} y={y + 4} textAnchor="end" className="svg-axis-label">
                  {tick > 0 ? `+${tick.toFixed(1)}` : tick.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Venturi throat band highlight */}
          <rect
            x={mapX(0.24)}
            y={padT}
            width={mapX(0.56) - mapX(0.24)}
            height={plotH}
            fill={aero.porpoising_stall_active ? "#DC2626" : "#0891B2"}
            fillOpacity="0.06"
          />

          {/* Shaded delta-Cp downforce envelope */}
          <path d={areaPath} fill="url(#cpSuctionFill)" />

          {/* Upper body Cp line */}
          <polyline fill="none" stroke="#1D4ED8" strokeWidth="2.4" points={upperPts} />

          {/* Underfloor Venturi Cp line */}
          <polyline
            fill="none"
            stroke={aero.porpoising_stall_active ? "#DC2626" : "#0891B2"}
            strokeWidth="2.8"
            points={lowerPts}
          />

          {/* Interactive stations */}
          {stations.map((s, idx) => {
            const cx = mapX(s.x_norm);
            const cyL = mapY(s.cp_lower);
            const cyU = mapY(s.cp_upper);
            const isActive = idx === selectedIdx;
            return (
              <g
                key={s.x_norm}
                className="svg-hit-point"
                onClick={() => setSelectedIdx(idx)}
                onMouseEnter={() => setSelectedIdx(idx)}
              >
                {isActive && (
                  <line
                    x1={cx}
                    y1={padT}
                    x2={cx}
                    y2={height - padB}
                    stroke="#0F172A"
                    strokeOpacity="0.3"
                    strokeDasharray="3 3"
                  />
                )}
                <circle cx={cx} cy={cyU} r={isActive ? 4.5 : 2.8} fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="1.2" />
                <circle
                  cx={cx}
                  cy={cyL}
                  r={isActive ? 5.2 : 3.2}
                  fill={aero.porpoising_stall_active ? "#DC2626" : "#0891B2"}
                  stroke="#FFFFFF"
                  strokeWidth="1.4"
                />
              </g>
            );
          })}

          {/* Throat peak callout */}
          {throatStation && (
            <g>
              <text
                x={mapX(throatStation.x_norm) + 8}
                y={Math.min(height - padB - 6, mapY(throatStation.cp_lower) + 14)}
                className="svg-callout-label"
                fill={aero.porpoising_stall_active ? "#DC2626" : "#0891B2"}
              >
                {`Cp_min ${aero.underfloor_suction_cp_min.toFixed(2)}`}
              </text>
            </g>
          )}

          {/* X-axis markers */}
          {xLabels.map(([xVal, lbl]) => (
            <text key={lbl} x={mapX(xVal)} y={height - 12} textAnchor="middle" className="svg-axis-label">
              {lbl}
            </text>
          ))}
        </svg>
      </div>

      <div className="cp-readout-bar">
        <div className="cp-readout-item">
          <span className="readout-key">{t.cpStationLabel}</span>
          <span className="readout-val">{`${activeStation.zone} (x/L ${activeStation.x_norm.toFixed(2)})`}</span>
        </div>
        <div className="cp-readout-item">
          <span className="readout-key">Cp Upper</span>
          <span className="readout-val mono-cobalt">{activeStation.cp_upper.toFixed(3)}</span>
        </div>
        <div className="cp-readout-item">
          <span className="readout-key">Cp Lower</span>
          <span className={`readout-val ${aero.porpoising_stall_active ? "mono-crimson" : "mono-cyan"}`}>
            {activeStation.cp_lower.toFixed(3)}
          </span>
        </div>
        <div className="cp-readout-item">
          <span className="readout-key">Delta Cp (Suction)</span>
          <span className="readout-val mono-strong">{`+${activeStation.delta_cp.toFixed(3)}`}</span>
        </div>
      </div>
    </div>
  );
};
