import React, { memo } from "react";
import {
  AERO_PRESETS,
  BASELINE_SETUP,
  computeRearRideHeightMm,
  type AeroComponentId,
  type AeroEvaluateResult,
  type AeroSetup,
  type CircuitId,
  type ComponentBreakdownResult,
} from "../physics/aeroPhysics";
import type { Lang, TranslationDict } from "../i18n/translations";

export interface AeroTreeRailProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  setup: AeroSetup;
  aero: AeroEvaluateResult;
  components: ComponentBreakdownResult;
  selectedComponent: AeroComponentId | null;
  onSelectComponent: (cid: AeroComponentId | null) => void;
  onUpdateField: <K extends keyof AeroSetup>(key: K, value: AeroSetup[K]) => void;
  onApplyPreset: (setup: AeroSetup, circuitId: CircuitId) => void;
  onResetBaseline: () => void;
  onLockBaselineA: () => void;
  lang: Lang;
  t: TranslationDict;
}

const COMP_SHORT_CODES: Record<AeroComponentId, string> = {
  front_wing: "FW",
  sidepods: "SP",
  venturi_floor: "VF",
  diffuser: "DF",
  rear_wing: "RW",
  wheels: "WH",
};

const AeroTreeRail: React.FC<AeroTreeRailProps> = ({
  collapsed,
  onToggleCollapse,
  setup,
  aero,
  components,
  selectedComponent,
  onSelectComponent,
  onUpdateField,
  onApplyPreset,
  onResetBaseline,
  onLockBaselineA,
  lang,
  t,
}) => {
  const rearRh = computeRearRideHeightMm(setup.ride_height_mm, setup.rake_deg);

  if (collapsed) {
    return (
      <aside className="cad-rail cad-rail-collapsed" aria-label={t.aeroTreeTitle}>
        <button
          type="button"
          className="rail-expand-btn"
          onClick={onToggleCollapse}
          title={t.aeroTreeTitle}
          aria-label={t.aeroTreeTitle}
        >
          &gt;
        </button>
        <div className="rail-vertical-tags">
          {components.components.map((comp) => (
            <button
              key={comp.component_id}
              type="button"
              className={`rail-mini-node ${selectedComponent === comp.component_id ? "rail-mini-active" : ""}`}
              onClick={() =>
                onSelectComponent(selectedComponent === comp.component_id ? null : comp.component_id)
              }
              title={comp.name}
            >
              {COMP_SHORT_CODES[comp.component_id]}
            </button>
          ))}
        </div>
      </aside>
    );
  }

  return (
    <aside className="cad-rail cad-rail-left" aria-label={t.aeroTreeTitle}>
      <div className="rail-header">
        <span className="rail-title">{t.aeroTreeTitle}</span>
        <div className="rail-head-actions">
          <button type="button" className="micro-btn" onClick={onResetBaseline} title={t.resetBaseline}>
            {t.resetShort}
          </button>
          <button
            type="button"
            className="micro-btn"
            onClick={onToggleCollapse}
            aria-label="Collapse left tree"
          >
            &lt;
          </button>
        </div>
      </div>

      {/* 6-ASSEMBLY INTERACTIVE AERO COMPONENT TREE */}
      <div className="rail-section">
        <div className="rail-section-head">
          <span className="rail-section-label">{t.componentTreeLabel}</span>
          {selectedComponent && (
            <button type="button" className="link-clear-btn" onClick={() => onSelectComponent(null)}>
              {t.allAssemblies}
            </button>
          )}
        </div>
        <div className="tree-list" role="listbox" aria-label={t.componentTreeLabel}>
          {components.components.map((comp) => {
            const isSel = selectedComponent === comp.component_id;
            const statusTone =
              comp.status === "STALL_RISK"
                ? "dot-crimson"
                : comp.status === "DRS_RELIEF"
                  ? "dot-cyan"
                  : comp.status === "HIGH_LOAD"
                    ? "dot-amber"
                    : "dot-emerald";
            return (
              <button
                key={comp.component_id}
                type="button"
                role="option"
                aria-selected={isSel}
                className={`tree-node-btn ${isSel ? "tree-node-active" : ""}`}
                onClick={() => onSelectComponent(isSel ? null : comp.component_id)}
                data-testid={`tree-node-${comp.component_id}`}
              >
                <div className="tree-node-top">
                  <span className="tree-code">{COMP_SHORT_CODES[comp.component_id]}</span>
                  <span className="tree-name">{comp.name}</span>
                  <span className={`tree-status-dot ${statusTone}`} />
                </div>
                <div className="tree-node-metrics">
                  <span>{`CL ${comp.cl_contrib >= 0 ? "+" : ""}${comp.cl_contrib.toFixed(2)} (${comp.downforce_share_pct.toFixed(0)}%)`}</span>
                  <span>{`CD ${comp.cd_contrib.toFixed(2)}`}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* MULTI-TRACK AERO SETUP PRESETS */}
      <div className="rail-section">
        <div className="rail-section-head">
          <span className="rail-section-label">{t.presetsLabel}</span>
          <button
            type="button"
            className="micro-btn micro-btn-cyan"
            onClick={onLockBaselineA}
            data-testid="lock-baseline-btn"
          >
            {t.lockBaselineShort}
          </button>
        </div>
        <div className="preset-stack">
          {AERO_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`cad-preset-btn ${p.id === "porpoise_stall" ? "cad-preset-danger" : ""} ${
                p.id === "active_aero_x_mode" ? "cad-preset-accent" : ""
              }`}
              onClick={() => onApplyPreset(p.setup, p.circuitId)}
              data-testid={`preset-${p.id}`}
            >
              {lang === "en" ? p.labelEn : p.labelVi}
            </button>
          ))}
        </div>
      </div>

      {/* PRECISION AERO WING & FLOOR TRIM RACK */}
      <div className="rail-section">
        <span className="rail-section-label">{t.wingTrimLabel}</span>
        <div className="cad-slider-stack">
          <label className="cad-slider">
            <div className="cad-slider-head">
              <span>{t.frontWingLabel}</span>
              <span className="mono-val">{`${setup.front_wing_deg.toFixed(1)} deg`}</span>
            </div>
            <input
              type="range"
              min={0}
              max={18}
              step={0.5}
              value={setup.front_wing_deg}
              onChange={(e) => onUpdateField("front_wing_deg", Number(e.target.value))}
            />
          </label>

          <label className="cad-slider">
            <div className="cad-slider-head">
              <span>{t.rearWingLabel}</span>
              <span className="mono-val">{`${setup.rear_wing_deg.toFixed(1)} deg`}</span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              step={0.5}
              value={setup.rear_wing_deg}
              onChange={(e) => onUpdateField("rear_wing_deg", Number(e.target.value))}
            />
          </label>

          <label className="cad-slider">
            <div className="cad-slider-head">
              <span>{t.rakeLabel}</span>
              <span className="mono-val">{`${setup.rake_deg.toFixed(2)} deg (${rearRh.toFixed(0)}mm R)`}</span>
            </div>
            <input
              type="range"
              min={0}
              max={2.5}
              step={0.05}
              value={setup.rake_deg}
              onChange={(e) => onUpdateField("rake_deg", Number(e.target.value))}
            />
          </label>

          <label className="cad-slider">
            <div className="cad-slider-head">
              <span>{t.airDensityLabel}</span>
              <span className="mono-val">{`${setup.air_density.toFixed(3)} kg/m3`}</span>
            </div>
            <input
              type="range"
              min={1.0}
              max={1.4}
              step={0.005}
              value={setup.air_density}
              onChange={(e) => onUpdateField("air_density", Number(e.target.value))}
            />
          </label>
        </div>

        {/* DRS & ACTIVE-AERO ACTUATOR */}
        <div className="drs-dock-box">
          <div className="drs-dock-row">
            <span className="rail-section-label">{t.drsActuatorLabel}</span>
            <button
              type="button"
              className={`drs-pill-toggle ${setup.drs_open ? "drs-pill-open" : ""}`}
              aria-pressed={setup.drs_open}
              onClick={() => onUpdateField("drs_open", !setup.drs_open)}
              data-testid="drs-toggle-btn"
            >
              {setup.drs_open ? "OPEN" : "CLOSED"}
            </button>
          </div>
          <span className="drs-micro-note">
            {aero.porpoising_stall_active
              ? `STALL ${aero.porpoising_freq_hz.toFixed(1)} Hz`
              : `Balance ${aero.front_balance_pct.toFixed(1)}% F | ${t.drsEffectHint}`}
          </span>
        </div>

        <button
          type="button"
          className="cad-preset-btn"
          onClick={() => onApplyPreset(BASELINE_SETUP, "silverstone")}
        >
          {t.resetBaseline}
        </button>
      </div>
    </aside>
  );
};

export default memo(AeroTreeRail);
