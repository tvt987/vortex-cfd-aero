import React from "react";
import type { DragPolarResult } from "../physics/aeroPhysics";
import type { TranslationDict } from "../i18n/translations";

interface DragPolarTabProps {
  polar: DragPolarResult;
  t: TranslationDict;
}

const DragPolarTab: React.FC<DragPolarTabProps> = ({ polar, t }) => {
  const { polar_curve: curve, ride_height_sweep: sweep, current_state: cur, optimal_ld_point: opt } = polar;

  // ==================== 1. DRAG POLAR SVG (CD on X, CL on Y) ====================
  const pW = 620;
  const pH = 310;
  const pPadL = 56;
  const pPadR = 26;
  const pPadT = 24;
  const pPadB = 44;
  const plotW = pW - pPadL - pPadR;
  const plotH = pH - pPadT - pPadB;

  const cdMin = 0.45;
  const cdMax = 1.65;
  const clMin = 1.8;
  const clMax = 5.4;

  const mapCdX = (cd: number) => pPadL + ((Math.max(cdMin, Math.min(cdMax, cd)) - cdMin) / (cdMax - cdMin)) * plotW;
  const mapClY = (cl: number) => pPadT + ((clMax - Math.max(clMin, Math.min(clMax, cl))) / (clMax - clMin)) * plotH;

  const closedPts = curve.map((p) => `${mapCdX(p.cd_closed).toFixed(1)},${mapClY(p.cl_closed).toFixed(1)}`).join(" ");
  const drsPts = curve.map((p) => `${mapCdX(p.cd_drs).toFixed(1)},${mapClY(p.cl_drs).toFixed(1)}`).join(" ");

  const cdTicks = [0.6, 0.8, 1.0, 1.2, 1.4, 1.6];
  const clTicks = [2.0, 2.8, 3.6, 4.4, 5.2];
  const isoLds = [3.0, 3.5, 4.0, 4.5];

  // ==================== 2. RIDE HEIGHT & PORPOISING SVG (15 -> 60 mm) ====================
  const rW = 620;
  const rH = 310;
  const rPadL = 54;
  const rPadR = 54;
  const rPadT = 24;
  const rPadB = 44;
  const rPlotW = rW - rPadL - rPadR;
  const rPlotH = rH - rPadT - rPadB;

  const rhMin = 15.0;
  const rhMax = 60.0;
  const rClMin = 1.8;
  const rClMax = 5.2;

  const mapRhX = (rh: number) => rPadL + ((rh - rhMin) / (rhMax - rhMin)) * rPlotW;
  const mapRClY = (cl: number) => rPadT + ((rClMax - Math.max(rClMin, Math.min(rClMax, cl))) / (rClMax - rClMin)) * rPlotH;
  const mapPorpY = (idx: number) => rPadT + ((100 - Math.max(0, Math.min(100, idx))) / 100) * rPlotH;

  const clSweepPts = sweep.map((s) => `${mapRhX(s.ride_height_mm).toFixed(1)},${mapRClY(s.cl_total).toFixed(1)}`).join(" ");
  const porpSweepPts = sweep
    .map((s) => `${mapRhX(s.ride_height_mm).toFixed(1)},${mapPorpY(s.porpoising_index).toFixed(1)}`)
    .join(" ");

  const stallX = mapRhX(polar.stall_threshold_mm);
  const rhTicks = [15, 18, 24, 30, 40, 50, 60];

  const cdTotalBase = Math.max(cur.cd0_parasitic + cur.cd_induced, 1e-6);
  const cd0Pct = (cur.cd0_parasitic / cdTotalBase) * 100;
  const cdiPct = (cur.cd_induced / cdTotalBase) * 100;
  const clSum = Math.max(cur.cl_front + cur.cl_floor + cur.cl_rear, 1e-6);
  const frontSharePct = (cur.cl_front / clSum) * 100;
  const floorSharePct = (cur.cl_floor / clSum) * 100;
  const rearSharePct = (cur.cl_rear / clSum) * 100;

  return (
    <div className="workbench-stack">
      <div className="two-col-grid">
        {/* CHART 1: DRAG POLAR CL vs CD */}
        <div className="panel-card">
          <div className="panel-header-row">
            <div>
              <h3 className="panel-title">{t.polarTitle}</h3>
              <p className="panel-subtitle">{t.polarSubtitle}</p>
            </div>
          </div>

          <div className="chart-legend-wrap">
            <span className="legend-pill">
              <span className="legend-dot dot-cobalt" />
              {t.polarClosedCurve}
            </span>
            <span className="legend-pill">
              <span className="legend-dot dot-cyan" />
              {t.polarDrsCurve}
            </span>
            <span className="legend-pill">
              <span className="legend-dot dot-crimson" />
              {t.polarCurrentPoint}
            </span>
          </div>

          <div className="svg-chart-wrap">
            <svg viewBox={`0 0 ${pW} ${pH}`} className="responsive-svg" role="img" aria-label={t.polarTitle}>
              {/* Grid lines */}
              {cdTicks.map((cd) => {
                const x = mapCdX(cd);
                return (
                  <g key={cd}>
                    <line x1={x} y1={pPadT} x2={x} y2={pH - pPadB} stroke="#E2E8F0" strokeWidth="1" />
                    <text x={x} y={pH - 16} textAnchor="middle" className="svg-axis-label">
                      {cd.toFixed(1)}
                    </text>
                  </g>
                );
              })}
              {clTicks.map((cl) => {
                const y = mapClY(cl);
                return (
                  <g key={cl}>
                    <line x1={pPadL} y1={y} x2={pW - pPadR} y2={y} stroke="#E2E8F0" strokeWidth="1" />
                    <text x={pPadL - 8} y={y + 4} textAnchor="end" className="svg-axis-label">
                      {cl.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Iso-L/D Efficiency Rays */}
              {isoLds.map((ratio) => {
                const x1 = mapCdX(Math.max(cdMin, clMin / ratio));
                const y1 = mapClY(Math.max(clMin, cdMin * ratio));
                const x2 = mapCdX(Math.min(cdMax, clMax / ratio));
                const y2 = mapClY(Math.min(clMax, cdMax * ratio));
                return (
                  <g key={ratio}>
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#CBD5E1" strokeDasharray="4 4" strokeWidth="1.1" />
                    <text x={x2 - 4} y={Math.max(pPadT + 12, y2 + 12)} textAnchor="end" className="svg-micro-label">
                      {`L/D ${ratio.toFixed(1)}`}
                    </text>
                  </g>
                );
              })}

              {/* DRS Closed & Open Polar Curves */}
              <polyline fill="none" stroke="#1D4ED8" strokeWidth="2.8" points={closedPts} />
              <polyline fill="none" stroke="#0891B2" strokeWidth="2.4" strokeDasharray="7 4" points={drsPts} />

              {/* Optimal L/D marker with clean non-overlapping pill callout */}
              <circle
                cx={mapCdX(opt.cd_closed)}
                cy={mapClY(opt.cl_closed)}
                r="5.5"
                fill="#059669"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <rect
                x={Math.max(pPadL + 4, mapCdX(opt.cd_closed) - 18)}
                y={Math.max(pPadT + 4, mapClY(opt.cl_closed) - 34)}
                width="174"
                height="18"
                rx="4"
                fill="#FFFFFF"
                fillOpacity="0.92"
                stroke="#A7F3D0"
                strokeWidth="1"
              />
              <text
                x={Math.max(pPadL + 10, mapCdX(opt.cd_closed) - 12)}
                y={Math.max(pPadT + 16, mapClY(opt.cl_closed) - 21)}
                className="svg-callout-label"
                fill="#059669"
              >
                {`Peak L/D ${opt.l_over_d_closed.toFixed(2)} (RW ${opt.rear_wing_deg} deg)`}
              </text>

              {/* Current Operating Point Crosshair */}
              <line
                x1={mapCdX(cur.cd_total)}
                y1={pPadT}
                x2={mapCdX(cur.cd_total)}
                y2={pH - pPadB}
                stroke="#DC2626"
                strokeOpacity="0.35"
                strokeDasharray="3 3"
              />
              <line
                x1={pPadL}
                y1={mapClY(cur.cl_total)}
                x2={pW - pPadR}
                y2={mapClY(cur.cl_total)}
                stroke="#DC2626"
                strokeOpacity="0.35"
                strokeDasharray="3 3"
              />
              <circle
                cx={mapCdX(cur.cd_total)}
                cy={mapClY(cur.cl_total)}
                r="6.5"
                fill="#DC2626"
                stroke="#FFFFFF"
                strokeWidth="2.2"
              />

              {/* Axis Titles */}
              <text x={pPadL + plotW / 2} y={pH - 2} textAnchor="middle" className="svg-axis-title">
                DRAG COEFFICIENT CD
              </text>
              <text
                x={16}
                y={pPadT + plotH / 2}
                textAnchor="middle"
                transform={`rotate(-90 16 ${pPadT + plotH / 2})`}
                className="svg-axis-title"
              >
                DOWNFORCE COEFFICIENT CL
              </text>
            </svg>
          </div>

          <div className="mini-kpi-grid-3">
            <div className="mini-stat-box">
              <span className="mini-stat-label">{t.polarOptimalLd}</span>
              <span className="mini-stat-val mono-emerald">{opt.l_over_d_closed.toFixed(3)}</span>
            </div>
            <div className="mini-stat-box">
              <span className="mini-stat-label">CL / CD (Live)</span>
              <span className="mini-stat-val mono-cobalt">{`${cur.cl_total.toFixed(3)} / ${cur.cd_total.toFixed(3)}`}</span>
            </div>
            <div className="mini-stat-box">
              <span className="mini-stat-label">Oswald e / AR</span>
              <span className="mini-stat-val">{`${cur.oswald_efficiency} / ${cur.aspect_ratio}`}</span>
            </div>
          </div>
        </div>

        {/* CHART 2: VENTURI GROUND EFFECT & PORPOISING SWEEP (15 -> 60 mm) */}
        <div className="panel-card">
          <div className="panel-header-row">
            <div>
              <h3 className="panel-title">{t.porpoiseLabTitle}</h3>
              <p className="panel-subtitle">{t.porpoiseLabSubtitle}</p>
            </div>
          </div>

          <div className="chart-legend-wrap">
            <span className="legend-pill">
              <span className="legend-dot dot-cyan" />
              Total CL vs Ride Height
            </span>
            <span className="legend-pill">
              <span className="legend-dot dot-crimson" />
              Porpoising Index (0-100)
            </span>
          </div>

          <div className="svg-chart-wrap">
            <svg viewBox={`0 0 ${rW} ${rH}`} className="responsive-svg" role="img" aria-label={t.porpoiseLabTitle}>
              {/* Red Stall Zone Shading (15mm -> 18mm) */}
              <rect
                x={mapRhX(15)}
                y={rPadT}
                width={stallX - mapRhX(15)}
                height={rPlotH}
                fill="#DC2626"
                fillOpacity="0.14"
              />
              {/* Optimal Ground-Effect Band (18mm -> 28mm) */}
              <rect
                x={stallX}
                y={rPadT}
                width={mapRhX(28) - stallX}
                height={rPlotH}
                fill="#0891B2"
                fillOpacity="0.07"
              />

              {/* Grid */}
              {rhTicks.map((rh) => {
                const x = mapRhX(rh);
                const isThresh = rh === 18;
                return (
                  <g key={rh}>
                    <line
                      x1={x}
                      y1={rPadT}
                      x2={x}
                      y2={rH - rPadB}
                      stroke={isThresh ? "#DC2626" : "#E2E8F0"}
                      strokeWidth={isThresh ? 1.8 : 1}
                      strokeDasharray={isThresh ? "5 3" : undefined}
                    />
                    <text
                      x={x}
                      y={rH - 16}
                      textAnchor="middle"
                      className="svg-axis-label"
                      fill={isThresh ? "#DC2626" : undefined}
                    >
                      {`${rh}mm`}
                    </text>
                  </g>
                );
              })}

              {[2.0, 3.0, 4.0, 5.0].map((cl) => {
                const y = mapRClY(cl);
                return (
                  <g key={cl}>
                    <line x1={rPadL} y1={y} x2={rW - rPadR} y2={y} stroke="#E2E8F0" strokeWidth="1" />
                    <text x={rPadL - 8} y={y + 4} textAnchor="end" className="svg-axis-label">
                      {cl.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Right Axis: Porpoising Index 0..100 */}
              {[0, 25, 50, 75, 100].map((idx) => (
                <text key={idx} x={rW - rPadR + 8} y={mapPorpY(idx) + 4} textAnchor="start" className="svg-axis-label">
                  {idx}
                </text>
              ))}

              {/* CL curve */}
              <polyline fill="none" stroke="#0891B2" strokeWidth="2.8" points={clSweepPts} />
              {/* Porpoising Index curve */}
              <polyline fill="none" stroke="#DC2626" strokeWidth="2.2" strokeDasharray="6 3" points={porpSweepPts} />

              {/* Threshold annotation */}
              <text x={stallX + 6} y={rPadT + 14} className="svg-callout-label" fill="#DC2626">
                STALL &lt; 18.0 mm
              </text>

              {/* Current Ride Height vertical pin */}
              <line
                x1={mapRhX(cur.ride_height_mm)}
                y1={rPadT}
                x2={mapRhX(cur.ride_height_mm)}
                y2={rH - rPadB}
                stroke="#0F172A"
                strokeWidth="1.6"
              />
              <circle
                cx={mapRhX(cur.ride_height_mm)}
                cy={mapRClY(cur.cl_total)}
                r="6"
                fill={cur.porpoising_stall_active ? "#DC2626" : "#0891B2"}
                stroke="#FFFFFF"
                strokeWidth="2"
              />

              <text x={rPadL + rPlotW / 2} y={rH - 2} textAnchor="middle" className="svg-axis-title">
                UNDERFLOOR RIDE HEIGHT h_ride (mm)
              </text>
              <text
                x={15}
                y={rPadT + rPlotH / 2}
                textAnchor="middle"
                transform={`rotate(-90 15 ${rPadT + rPlotH / 2})`}
                className="svg-axis-title"
              >
                TOTAL CL
              </text>
              <text
                x={rW - 12}
                y={rPadT + rPlotH / 2}
                textAnchor="middle"
                transform={`rotate(90 ${rW - 12} ${rPadT + rPlotH / 2})`}
                className="svg-axis-title"
              >
                PORPOISING INDEX
              </text>
            </svg>
          </div>

          <div className="mini-kpi-grid-3">
            <div className="mini-stat-box">
              <span className="mini-stat-label">{t.porpoiseFreqLabel}</span>
              <span className={`mini-stat-val ${cur.porpoising_stall_active ? "mono-crimson" : "mono-strong"}`}>
                {`${cur.porpoising_freq_hz.toFixed(2)} Hz`}
              </span>
            </div>
            <div className="mini-stat-box">
              <span className="mini-stat-label">{t.cpMinLabel}</span>
              <span className={`mini-stat-val ${cur.porpoising_stall_active ? "mono-crimson" : "mono-cyan"}`}>
                {cur.underfloor_suction_cp_min.toFixed(3)}
              </span>
            </div>
            <div className="mini-stat-box">
              <span className="mini-stat-label">{t.floorShareLabel}</span>
              <span className="mini-stat-val mono-cyan">{`${floorSharePct.toFixed(1)}%`}</span>
            </div>
          </div>
        </div>
      </div>

      {/* DRAG & LIFT DECOMPOSITION PANEL */}
      <div className="panel-card">
        <div className="panel-header-row">
          <div>
            <h3 className="panel-title">{t.dragSplitTitle}</h3>
            <p className="panel-subtitle">
              {`CD_closed = ${cur.cd0_parasitic.toFixed(4)} (CD0) + ${cur.cd_induced.toFixed(4)} (CDi) = ${cur.cd_closed.toFixed(4)} | Active CD = ${cur.cd_total.toFixed(4)}`}
            </p>
          </div>
        </div>

        <div className="decomposition-grid">
          <div className="decomp-block">
            <div className="decomp-labels">
              <span>{`${t.parasiticDragLabel}: ${cur.cd0_parasitic.toFixed(4)} (${cd0Pct.toFixed(1)}%)`}</span>
              <span>{`${t.inducedDragLabel}: ${cur.cd_induced.toFixed(4)} (${cdiPct.toFixed(1)}%)`}</span>
            </div>
            <div className="stacked-bar">
              <div className="bar-seg seg-cobalt" style={{ width: `${cd0Pct}%` }} />
              <div className="bar-seg seg-crimson" style={{ width: `${cdiPct}%` }} />
            </div>
          </div>

          <div className="decomp-block">
            <div className="decomp-labels">
              <span>{`Front Wing: ${cur.cl_front.toFixed(3)} (${frontSharePct.toFixed(1)}%)`}</span>
              <span>{`Venturi Floor: ${cur.cl_floor.toFixed(3)} (${floorSharePct.toFixed(1)}%)`}</span>
              <span>{`Rear Wing: ${cur.cl_rear.toFixed(3)} (${rearSharePct.toFixed(1)}%)`}</span>
            </div>
            <div className="stacked-bar">
              <div className="bar-seg seg-cobalt" style={{ width: `${frontSharePct}%` }} />
              <div className="bar-seg seg-cyan" style={{ width: `${floorSharePct}%` }} />
              <div className="bar-seg seg-slate" style={{ width: `${rearSharePct}%` }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DragPolarTab;
