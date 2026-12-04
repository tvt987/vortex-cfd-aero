import React, { Suspense, lazy, useEffect, useMemo, useState } from "react";
import {
  AERO_PRESETS,
  BASELINE_SETUP,
  computeDragPolar,
  evaluateAero,
  exportFiaSetup,
  runLapSim,
  type AeroSetup,
  type CircuitId,
  type CircuitSummary,
} from "./physics/aeroPhysics";
import { TRANSLATIONS, type Lang } from "./i18n/translations";
import { CpProfileChart } from "./components/CpProfileChart";
import { AlertTriangleIcon, GlobeIcon, SlidersIcon, WindStreamIcon } from "./components/Icons";
import { resolveStudioShortcut } from "./utils/studioMotion";

const WindTunnel3D = lazy(() => import("./components/WindTunnel3D"));
const DragPolarTab = lazy(() => import("./components/DragPolarTab"));
const LapSimTab = lazy(() => import("./components/LapSimTab"));
const FiaExportTab = lazy(() => import("./components/FiaExportTab"));

type TabId = "tunnel" | "polar" | "lapsim" | "fia";
const WORKBENCH_TABS: TabId[] = ["tunnel", "polar", "lapsim", "fia"];

const App: React.FC = () => {
  const [lang, setLang] = useState<Lang>("en");
  const [activeTab, setActiveTab] = useState<TabId>("tunnel");
  const [simPaused, setSimPaused] = useState<boolean>(false);
  const [cameraResetSeq, setCameraResetSeq] = useState<number>(0);
  const [showShortcuts, setShowShortcuts] = useState<boolean>(false);
  const [setup, setSetup] = useState<AeroSetup>(BASELINE_SETUP);

  // Wave 9 VIP Pro Studio Keyboard Shortcuts (1-4 tabs, Space play/pause, R reset camera, L EN/VI, ? legend)
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const action = resolveStudioShortcut(ev, WORKBENCH_TABS.length);
      if (!action) return;
      if (action.type === "tab") {
        setActiveTab(WORKBENCH_TABS[action.index]);
      } else if (action.type === "togglePlay") {
        ev.preventDefault();
        setSimPaused((prev) => !prev);
      } else if (action.type === "resetCamera") {
        setCameraResetSeq((n) => n + 1);
      } else if (action.type === "toggleLocale") {
        setLang((prev) => (prev === "en" ? "vi" : "en"));
      } else if (action.type === "toggleHelp") {
        ev.preventDefault();
        setShowShortcuts((prev) => !prev);
      } else if (action.type === "closeHelp") {
        setShowShortcuts(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  const [selectedCircuit, setSelectedCircuit] = useState<CircuitId>("silverstone");
  const [teamName, setTeamName] = useState<string>("Vortex Works Aero Division");
  const [sessionLabel, setSessionLabel] = useState<string>("FP2-AERO-BASELINE");
  const [notes, setNotes] = useState<string>("Ground-effect venturi floor evaluation");

  const t = TRANSLATIONS[lang];

  const aero = useMemo(() => evaluateAero(setup), [setup]);
  const polar = useMemo(() => computeDragPolar(setup), [setup]);
  const lapSim = useMemo(() => runLapSim(setup, selectedCircuit), [setup, selectedCircuit]);
  const fiaReport = useMemo(
    () => exportFiaSetup(setup, selectedCircuit, teamName || "Vortex Works Aero Division", sessionLabel || "FP2", notes),
    [setup, selectedCircuit, teamName, sessionLabel, notes],
  );

  const updateField = <K extends keyof AeroSetup>(key: K, value: AeroSetup[K]) => {
    setSetup((prev) => ({ ...prev, [key]: value }));
  };

  const applyRecommended = (summary: CircuitSummary) => {
    setSetup((prev) => ({
      ...prev,
      front_wing_deg: summary.recommended_front_wing_deg,
      rear_wing_deg: summary.recommended_rear_wing_deg,
      ride_height_mm: summary.recommended_ride_height_mm,
      rake_deg: summary.recommended_rake_deg,
      drs_open: summary.circuit_id === "monza",
    }));
  };

  const balanceLabel =
    aero.balance_state === "UNDERSTEER_BIASED"
      ? t.balanceUndersteer
      : aero.balance_state === "OVERSTEER_BIASED"
        ? t.balanceOversteer
        : t.balanceNeutral;

  const regimeLabel =
    aero.stall_regime === "VENTURI_STALL_PORPOISING"
      ? t.regimeStall
      : aero.stall_regime === "PEAK_SUCTION_MARGIN"
        ? t.regimeMargin
        : aero.stall_regime === "OPTIMAL_GROUND_EFFECT"
          ? t.regimeOptimal
          : t.regimeHighRide;

  const tabs: Array<{ id: TabId; full: string; short: string }> = [
    { id: "tunnel", full: t.tab01, short: t.tab01Short },
    { id: "polar", full: t.tab02, short: t.tab02Short },
    { id: "lapsim", full: t.tab03, short: t.tab03Short },
    { id: "fia", full: t.tab04, short: t.tab04Short },
  ];

  return (
    <div className="app-shell">
      {/* TOP BAR */}
      <header className="top-header">
        <div className="top-header-inner">
          <div className="brand-block">
            <div className="brand-mark" aria-hidden="true">
              <WindStreamIcon size={20} />
            </div>
            <div className="brand-copy">
              <div className="brand-title-row">
                <h1 className="brand-title">{t.brandTitle}</h1>
                <span className="version-pill">{t.versionBadge}</span>
              </div>
              <p className="brand-subtitle">{t.brandSubtitle}</p>
            </div>
          </div>

          <div className="header-right-controls">
            <span className="engine-pill">{t.engineTwinBadge}</span>
            <button
              type="button"
              className={`drs-quick-btn ${setup.drs_open ? "drs-quick-open" : ""}`}
              onClick={() => updateField("drs_open", !setup.drs_open)}
            >
              {setup.drs_open ? t.drsOpenLabel : t.drsClosedLabel}
            </button>
            <button
              type="button"
              className={`shortcut-trigger-btn ${showShortcuts ? "shortcut-trigger-active" : ""}`}
              aria-expanded={showShortcuts}
              aria-label={t.shortcutsTitle}
              onClick={() => setShowShortcuts((v) => !v)}
              title="?"
            >
              <span className="shortcut-kbd">?</span>
              <span>{t.shortcutsBtn}</span>
            </button>
            <div className="lang-switch" role="group" aria-label="Language switcher">
              <GlobeIcon size={14} className="lang-icon" />
              <button
                type="button"
                className={`lang-btn ${lang === "en" ? "lang-btn-active" : ""}`}
                onClick={() => setLang("en")}
              >
                EN
              </button>
              <button
                type="button"
                className={`lang-btn ${lang === "vi" ? "lang-btn-active" : ""}`}
                onClick={() => setLang("vi")}
              >
                VI
              </button>
            </div>
          </div>
        </div>

        {/* 4-TAB WORKBENCH NAVIGATION */}
        <nav className="tab-nav-bar" aria-label="CFD Workbench Sections">
          <div className="tab-nav-inner">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`tab-btn ${activeTab === tab.id ? "tab-btn-active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <span className="tab-label-full">{tab.full}</span>
                <span className="tab-label-short">{tab.short}</span>
              </button>
            ))}
          </div>
        </nav>
      </header>

      {/* PORPOISING STALL ALERT BANNER */}
      {aero.porpoising_stall_active && (
        <div className="stall-banner" role="alert">
          <div className="stall-banner-inner">
            <AlertTriangleIcon size={16} />
            <span>{`${t.stallAlertBanner} | h = ${setup.ride_height_mm.toFixed(1)} mm | ${aero.porpoising_freq_hz.toFixed(2)} Hz`}</span>
          </div>
        </div>
      )}

      {/* MAIN WORKBENCH CONTENT */}
      <main className="main-container">
        {/* LIVE 8-KPI AERODYNAMIC TELEMETRY RIBBON */}
        <section className="kpi-ribbon" aria-label="Real-time Aerodynamic Telemetry">
          <div className="kpi-card">
            <span className="kpi-label">{t.kpiDynamicPressure}</span>
            <span className="kpi-value mono-cobalt">{`${aero.dynamic_pressure_pa.toFixed(0)} Pa`}</span>
            <span className="kpi-sub">{`v = ${aero.velocity_ms.toFixed(1)} m/s | rho ${aero.air_density.toFixed(3)}`}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">{t.kpiDownforce}</span>
            <span className={`kpi-value ${aero.porpoising_stall_active ? "mono-crimson" : "mono-cyan"}`}>
              {`${(aero.downforce_n / 1000).toFixed(2)} kN`}
            </span>
            <span className="kpi-sub">{`${aero.downforce_kgf.toFixed(0)} kgf | CL ${aero.cl_total.toFixed(3)}`}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">{t.kpiDrag}</span>
            <span className="kpi-value mono-strong">{`${(aero.drag_n / 1000).toFixed(2)} kN`}</span>
            <span className="kpi-sub">{`CD ${aero.cd_total.toFixed(3)} | ${aero.aero_power_kw.toFixed(0)} kW`}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">{t.kpiEfficiency}</span>
            <span className="kpi-value mono-emerald">{aero.l_over_d.toFixed(3)}</span>
            <span className="kpi-sub">{`CD0 ${aero.cd0_parasitic.toFixed(3)} + CDi ${aero.cd_induced.toFixed(3)}`}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">{t.kpiBalance}</span>
            <span className="kpi-value mono-cobalt">
              {`${aero.front_balance_pct.toFixed(1)}${t.frontAbbr} / ${aero.rear_balance_pct.toFixed(1)}${t.rearAbbr}`}
            </span>
            <span className="kpi-sub">{balanceLabel}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">{t.kpiReynolds}</span>
            <span className="kpi-value mono-strong">{`${aero.reynolds_millions.toFixed(2)}M`}</span>
            <span className="kpi-sub">{`L_ref 4.6m | Yaw ${setup.yaw_deg.toFixed(1)} deg`}</span>
          </div>
          <div className={`kpi-card ${aero.porpoising_stall_active ? "kpi-card-alert" : ""}`}>
            <span className="kpi-label">{t.kpiPorpoising}</span>
            <span className={`kpi-value ${aero.porpoising_stall_active ? "mono-crimson" : "mono-cyan"}`}>
              {`${aero.porpoising_index.toFixed(1)} / 100`}
            </span>
            <span className="kpi-sub">{regimeLabel}</span>
          </div>
        </section>

        {/* WORKBENCH BODY: LEFT/TOP CONTROLS + ACTIVE TAB CANVAS */}
        <div className="workbench-layout">
          {/* AERODYNAMIC CONTROL RACK */}
          <aside className="control-rack" aria-label={t.controlsTitle}>
            <div className="rack-header">
              <div className="rack-title-wrap">
                <SlidersIcon size={15} />
                <h2 className="rack-title">{t.controlsTitle}</h2>
              </div>
              <button type="button" className="btn-ghost-xs" onClick={() => setSetup(BASELINE_SETUP)}>
                {t.resetBaseline}
              </button>
            </div>

            {/* QUICK PACKAGES */}
            <div className="presets-section">
              <span className="field-label">{t.presetsLabel}</span>
              <div className="presets-grid">
                {AERO_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`preset-btn ${p.id === "porpoise_stall" ? "preset-btn-danger" : ""}`}
                    onClick={() => {
                      setSetup(p.setup);
                      setSelectedCircuit(p.circuitId);
                    }}
                  >
                    {lang === "en" ? p.labelEn : p.labelVi}
                  </button>
                ))}
              </div>
            </div>

            {/* SLIDERS */}
            <div className="sliders-stack">
              <label className="slider-control">
                <div className="slider-head">
                  <span>{t.speedLabel}</span>
                  <span className="slider-val">{`${setup.speed_kmh.toFixed(0)} km/h`}</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={380}
                  step={5}
                  value={setup.speed_kmh}
                  onChange={(e) => updateField("speed_kmh", Number(e.target.value))}
                />
              </label>

              <label className="slider-control">
                <div className="slider-head">
                  <span>{t.rideHeightLabel}</span>
                  <span className={`slider-val ${setup.ride_height_mm < 18 ? "mono-crimson" : "mono-cyan"}`}>
                    {`${setup.ride_height_mm.toFixed(1)} mm`}
                  </span>
                </div>
                <input
                  type="range"
                  className="ride-height-slider"
                  min={15}
                  max={60}
                  step={0.5}
                  value={setup.ride_height_mm}
                  onChange={(e) => updateField("ride_height_mm", Number(e.target.value))}
                />
                <span className="slider-hint">{t.stallThresholdHint}</span>
              </label>

              <label className="slider-control">
                <div className="slider-head">
                  <span>{t.frontWingLabel}</span>
                  <span className="slider-val">{`${setup.front_wing_deg.toFixed(1)} deg`}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={18}
                  step={0.5}
                  value={setup.front_wing_deg}
                  onChange={(e) => updateField("front_wing_deg", Number(e.target.value))}
                />
              </label>

              <label className="slider-control">
                <div className="slider-head">
                  <span>{t.rearWingLabel}</span>
                  <span className="slider-val">{`${setup.rear_wing_deg.toFixed(1)} deg`}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={24}
                  step={0.5}
                  value={setup.rear_wing_deg}
                  onChange={(e) => updateField("rear_wing_deg", Number(e.target.value))}
                />
              </label>

              <label className="slider-control">
                <div className="slider-head">
                  <span>{t.rakeLabel}</span>
                  <span className="slider-val">{`${setup.rake_deg.toFixed(2)} deg`}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2.5}
                  step={0.1}
                  value={setup.rake_deg}
                  onChange={(e) => updateField("rake_deg", Number(e.target.value))}
                />
              </label>

              <div className="compact-two-sliders">
                <label className="slider-control">
                  <div className="slider-head">
                    <span>{t.yawLabel}</span>
                    <span className="slider-val">{`${setup.yaw_deg.toFixed(1)} deg`}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={0.5}
                    value={setup.yaw_deg}
                    onChange={(e) => updateField("yaw_deg", Number(e.target.value))}
                  />
                </label>

                <label className="slider-control">
                  <div className="slider-head">
                    <span>{t.airDensityLabel}</span>
                    <span className="slider-val">{`${setup.air_density.toFixed(3)}`}</span>
                  </div>
                  <input
                    type="range"
                    min={1.0}
                    max={1.4}
                    step={0.005}
                    value={setup.air_density}
                    onChange={(e) => updateField("air_density", Number(e.target.value))}
                  />
                </label>
              </div>
            </div>

            {/* DRS ACTUATOR SWITCH */}
            <div className="drs-panel">
              <div className="drs-panel-head">
                <span className="field-label">{t.drsActuatorLabel}</span>
                <button
                  type="button"
                  className={`drs-toggle-btn ${setup.drs_open ? "drs-toggle-active" : ""}`}
                  aria-pressed={setup.drs_open}
                  onClick={() => updateField("drs_open", !setup.drs_open)}
                >
                  {setup.drs_open ? "OPEN" : "CLOSED"}
                </button>
              </div>
              <p className="drs-hint">{t.drsEffectHint}</p>
            </div>
          </aside>

          {/* ACTIVE TAB STAGE */}
          <section className="stage-column">
            <Suspense fallback={<div className="lazy-fallback">{t.loadingModule}</div>}>
              {activeTab === "tunnel" && (
                <div className="workbench-stack">
                  <WindTunnel3D
                    setup={setup}
                    aero={aero}
                    paused={simPaused}
                    onTogglePause={() => setSimPaused((v) => !v)}
                    resetSignal={cameraResetSeq}
                    onResetCamera={() => setCameraResetSeq((n) => n + 1)}
                    t={t}
                  />
                  <CpProfileChart aero={aero} t={t} />
                </div>
              )}

              {activeTab === "polar" && <DragPolarTab polar={polar} t={t} />}

              {activeTab === "lapsim" && (
                <LapSimTab
                  lapSim={lapSim}
                  selectedCircuit={selectedCircuit}
                  onSelectCircuit={setSelectedCircuit}
                  onApplyRecommended={applyRecommended}
                  t={t}
                />
              )}

              {activeTab === "fia" && (
                <FiaExportTab
                  report={fiaReport}
                  teamName={teamName}
                  sessionLabel={sessionLabel}
                  notes={notes}
                  circuitId={selectedCircuit}
                  onChangeTeamName={setTeamName}
                  onChangeSessionLabel={setSessionLabel}
                  onChangeNotes={setNotes}
                  onChangeCircuitId={setSelectedCircuit}
                  t={t}
                />
              )}
            </Suspense>
          </section>
        </div>
      </main>

      {/* FOOTER */}
      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>{t.footerLeft}</span>
          <span>{t.footerRight}</span>
        </div>
      </footer>

      {showShortcuts && (
        <aside
          className="shortcut-legend-popover"
          role="dialog"
          aria-label={t.shortcutsTitle}
          data-testid="shortcut-legend"
        >
          <div className="shortcut-legend-head">
            <span>{t.shortcutsTitle}</span>
            <button
              type="button"
              className="shortcut-close-btn"
              onClick={() => setShowShortcuts(false)}
              aria-label={t.shortcutClose}
            >
              ESC
            </button>
          </div>
          <ul className="shortcut-legend-list">
            <li>
              <kbd className="shortcut-kbd">1-4</kbd>
              <span>{t.shortcutTabs}</span>
            </li>
            <li>
              <kbd className="shortcut-kbd">Space</kbd>
              <span>{t.shortcutPlayPause}</span>
            </li>
            <li>
              <kbd className="shortcut-kbd">R</kbd>
              <span>{t.shortcutResetCam}</span>
            </li>
            <li>
              <kbd className="shortcut-kbd">L</kbd>
              <span>{t.shortcutLocale}</span>
            </li>
            <li>
              <kbd className="shortcut-kbd">?</kbd>
              <span>{t.shortcutLegend}</span>
            </li>
          </ul>
        </aside>
      )}
    </div>
  );
};

export default App;
