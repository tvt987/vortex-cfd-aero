import React, { memo, useDeferredValue, useMemo } from "react";
import {
  computeRakeFromRideHeights,
  computeRearRideHeightMm,
  evaluateTransientFrame,
  type AeroEvaluateResult,
  type AeroSetup,
} from "../physics/aeroPhysics";
import type { Lang, TranslationDict } from "../i18n/translations";

export interface TransientDockProps {
  setup: AeroSetup;
  aero: AeroEvaluateResult;
  transientTime: number;
  transientPlaying: boolean;
  onToggleTransientPlay: () => void;
  onScrubTransient: (tSec: number) => void;
  onUpdateField: <K extends keyof AeroSetup>(key: K, value: AeroSetup[K]) => void;
  lang: Lang;
  t: TranslationDict;
}

const TransientDock: React.FC<TransientDockProps> = ({
  setup,
  aero,
  transientTime,
  transientPlaying,
  onToggleTransientPlay,
  onScrubTransient,
  onUpdateField,
  lang,
  t,
}) => {
  const rearRh = computeRearRideHeightMm(setup.ride_height_mm, setup.rake_deg);
  const deferredSetup = useDeferredValue(setup);

  // Precompute 25-point transient oscilloscope waveform cleanly off critical slider path
  const waveData = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const timeSec = (i / 24) * 12.0;
      pts.push(evaluateTransientFrame(timeSec, deferredSetup));
    }
    return pts;
  }, [deferredSetup.front_wing_deg, deferredSetup.rear_wing_deg, deferredSetup.air_density, deferredSetup.frontal_area_m2]);

  const activeFrame = useMemo(() => evaluateTransientFrame(transientTime, setup), [transientTime, setup]);

  const w = 310;
  const h = 68;
  const dfPts = waveData
    .map((f, i) => {
      const x = 6 + (i / 24) * (w - 12);
      const y = h - 8 - Math.min(1, f.aero.downforce_n / 36000) * (h - 16);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const porpPts = waveData
    .map((f, i) => {
      const x = 6 + (i / 24) * (w - 12);
      const y = h - 8 - Math.min(1, f.aero.porpoising_index / 100) * (h - 16);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const playheadX = 6 + (transientTime / 12.0) * (w - 12);

  return (
    <section className="transient-dock" aria-label={t.transientDockTitle}>
      {/* LEFT: TRANSIENT TIMELINE SCRUBBER (0..12s Cornering -> Compression -> DRS Straight) */}
      <div className="dock-block dock-timeline">
        <div className="dock-head-row">
          <span className="dock-label">{t.transientDockTitle}</span>
          <span className="dock-phase-pill">
            {`${transientTime.toFixed(1)}s // ${lang === "en" ? activeFrame.phase_en : activeFrame.phase_vi}`}
          </span>
        </div>
        <div className="dock-scrub-row">
          <button
            type="button"
            className={`dock-play-btn ${transientPlaying ? "dock-play-active" : ""}`}
            onClick={onToggleTransientPlay}
            data-testid="transient-play-btn"
          >
            {transientPlaying ? t.hudPause : t.transientRunBtn}
          </button>
          <input
            type="range"
            className="dock-range"
            aria-label={t.transientScrubberLabel}
            min={0}
            max={12}
            step={0.2}
            value={transientTime}
            onChange={(e) => onScrubTransient(Number(e.target.value))}
            data-testid="transient-scrubber"
          />
        </div>
      </div>

      {/* CENTER: DIRECT SPEED / YAW (0-12 deg) / FRONT & REAR RIDE HEIGHT SCRUBBERS */}
      <div className="dock-block dock-controls-grid">
        <label className="dock-mini-ctrl">
          <div className="dock-mini-head">
            <span>{t.speedShort}</span>
            <span className="mono-cyan">{`${setup.speed_kmh.toFixed(0)} km/h`}</span>
          </div>
          <input
            type="range"
            min={60}
            max={340}
            step={5}
            value={Math.min(340, setup.speed_kmh)}
            onChange={(e) => onUpdateField("speed_kmh", Number(e.target.value))}
          />
        </label>

        <label className="dock-mini-ctrl">
          <div className="dock-mini-head">
            <span>{t.yawShort}</span>
            <span className="mono-cyan">{`${setup.yaw_deg.toFixed(1)} deg`}</span>
          </div>
          <input
            type="range"
            min={0}
            max={12}
            step={0.5}
            value={setup.yaw_deg}
            onChange={(e) => onUpdateField("yaw_deg", Number(e.target.value))}
          />
        </label>

        <label className="dock-mini-ctrl">
          <div className="dock-mini-head">
            <span>{t.frontRhShort}</span>
            <span className={setup.ride_height_mm < 18 ? "mono-crimson" : "mono-cyan"}>
              {`${setup.ride_height_mm.toFixed(1)} mm`}
            </span>
          </div>
          <input
            type="range"
            min={15}
            max={60}
            step={0.5}
            value={setup.ride_height_mm}
            onChange={(e) => onUpdateField("ride_height_mm", Number(e.target.value))}
          />
        </label>

        <label className="dock-mini-ctrl">
          <div className="dock-mini-head">
            <span>{t.rearRhShort}</span>
            <span className="mono-cyan">{`${rearRh.toFixed(1)} mm`}</span>
          </div>
          <input
            type="range"
            min={Math.round(setup.ride_height_mm)}
            max={Math.round(setup.ride_height_mm + 148)}
            step={2}
            value={Math.round(rearRh)}
            onChange={(e) =>
              onUpdateField("rake_deg", computeRakeFromRideHeights(setup.ride_height_mm, Number(e.target.value)))
            }
          />
        </label>
      </div>

      {/* RIGHT: LIVE TELEMETRY OSCILLOSCOPE (Downforce kN + Porpoising Heave Index) */}
      <div className="dock-block dock-scope">
        <div className="dock-head-row">
          <span className="dock-label">{t.oscilloscopeTitle}</span>
          <span className="dock-scope-legend">
            <span className="scope-leg-cyan">{`DF ${(aero.downforce_n / 1000).toFixed(1)}kN`}</span>
            <span className="scope-leg-crimson">{`PORP ${aero.porpoising_index.toFixed(0)}`}</span>
          </span>
        </div>
        <svg viewBox={`0 0 ${w} ${h}`} className="dock-scope-svg" role="img" aria-label={t.oscilloscopeTitle}>
          <rect x="0" y="0" width={w} height={h} rx="4" fill="#09101d" />
          <line x1="6" y1={h * 0.5} x2={w - 6} y2={h * 0.5} stroke="#1e293b" strokeWidth="1" strokeDasharray="3 3" />
          {/* 60% Porpoising warning threshold line */}
          <line x1="6" y1={h - 8 - 0.6 * (h - 16)} x2={w - 6} y2={h - 8 - 0.6 * (h - 16)} stroke="#ef4444" strokeOpacity="0.45" strokeDasharray="4 3" />
          <polyline fill="none" stroke="#22d3ee" strokeWidth="2" points={dfPts} />
          <polyline fill="none" stroke="#f97316" strokeWidth="1.7" strokeDasharray="4 2" points={porpPts} />
          <line x1={playheadX} y1="4" x2={playheadX} y2={h - 4} stroke="#f8fafc" strokeWidth="1.4" />
        </svg>
      </div>
    </section>
  );
};

export default memo(TransientDock);
