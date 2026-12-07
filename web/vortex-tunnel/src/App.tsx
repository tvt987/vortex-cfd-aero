import React, { Suspense, lazy, startTransition, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  BASELINE_SETUP,
  computeComponentBreakdown,
  computeDragPolar,
  evaluateAero,
  evaluateTransientFrame,
  exportFiaSetup,
  runLapSim,
  samplePitotRake,
  type AeroComponentId,
  type AeroSetup,
  type CircuitId,
  type CircuitSummary,
} from "./physics/aeroPhysics";
import { probeApiMode, type ApiConnectionMode } from "./physics/apiClient";
import { TRANSLATIONS, type Lang } from "./i18n/translations";
import { AlertTriangleIcon, DocsLauncherIcon, GlobeIcon, WindStreamIcon } from "./components/Icons";
import { resolveStudioShortcut } from "./utils/studioMotion";
import type { CameraMode, SectionSliceMode, TunnelLightingMode } from "./engines/windTunnel3dEngine";
import type { TunnelActivityPhaseId } from "./engines/tunnelActivityDirector";
import { getTourStopActivityPhase, type GuidedTourStopId } from "./engines/tunnelCameraTour";
import type { CfdAudioFoleyHandle } from "./engines/cfdAudioFoley";
import type { DrawerPanelId } from "./components/SolverDrawer";

const WindTunnel3D = lazy(() => import("./components/WindTunnel3D"));
const AeroTreeRail = lazy(() => import("./components/AeroTreeRail"));
const TransientDock = lazy(() => import("./components/TransientDock"));
const SolverDrawer = lazy(() => import("./components/SolverDrawer"));
const ProjectDocsDrawer = lazy(() => import("./components/ProjectDocsDrawer"));

const DRAWER_PANELS: DrawerPanelId[] = ["inspect", "compare", "optimize", "polar", "export"];

const App: React.FC = () => {
  const [lang, setLang] = useState<Lang>("en");
  const [apiMode, setApiMode] = useState<ApiConnectionMode>("deterministic-twin");
  const [setup, setSetup] = useState<AeroSetup>(BASELINE_SETUP);
  const [baselineA, setBaselineA] = useState<AeroSetup>(BASELINE_SETUP);
  const [selectedCircuit, setSelectedCircuit] = useState<CircuitId>("silverstone");

  // Persistent 3D Wind Tunnel interactive state
  const [cameraMode, setCameraMode] = useState<CameraMode>("iso");
  const [lightingMode, setLightingMode] = useState<TunnelLightingMode>("studio");
  const [showStreamlines, setShowStreamlines] = useState<boolean>(true);
  const [showCpHeatmap, setShowCpHeatmap] = useState<boolean>(false);
  const [sectionMode, setSectionMode] = useState<SectionSliceMode>("off");
  const [sectionPos, setSectionPos] = useState<number>(0.0);
  const [pitotActive, setPitotActive] = useState<boolean>(false);
  const [pitotPos, setPitotPos] = useState<readonly [number, number, number]>([-0.1, 0.08, 0.32]);
  const [selectedComponent, setSelectedComponent] = useState<AeroComponentId | null>(null);
  const [hoveredComponent, setHoveredComponent] = useState<AeroComponentId | null>(null);
  const [activityPhase, setActivityPhase] = useState<TunnelActivityPhaseId>("laminar_smoke");
  const [activityAutoCycle, setActivityAutoCycle] = useState<boolean>(true);
  const [tourActive, setTourActive] = useState<boolean>(false);
  const [tourStopId, setTourStopId] = useState<GuidedTourStopId>("pitot_gantry");
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [docsOpen, setDocsOpen] = useState<boolean>(false);
  const foleyRef = useRef<CfdAudioFoleyHandle | null>(null);

  // Workbench panels & transient scrubber state
  const [leftCollapsed, setLeftCollapsed] = useState<boolean>(false);
  const [rightCollapsed, setRightCollapsed] = useState<boolean>(false);
  const [activePanel, setActivePanel] = useState<DrawerPanelId>("inspect");
  const [transientTime, setTransientTime] = useState<number>(0.0);
  const [transientPlaying, setTransientPlaying] = useState<boolean>(false);
  const [simPaused, setSimPaused] = useState<boolean>(false);
  const [cameraResetSeq, setCameraResetSeq] = useState<number>(0);
  const [showShortcuts, setShowShortcuts] = useState<boolean>(false);

  // FIA / OpenFOAM Export metadata
  const [teamName, setTeamName] = useState<string>("Vortex Works Aero Division");
  const [sessionLabel, setSessionLabel] = useState<string>("FP2-2026-GROUND-EFFECT");
  const [notes, setNotes] = useState<string>("Venturi active-aero wind-tunnel evaluation");

  const t = TRANSLATIONS[lang];

  // Safe zero-error API mode probe (never fetches localhost on static hosts)
  useEffect(() => {
    let alive = true;
    probeApiMode().then((mode) => {
      if (alive) setApiMode(mode);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Transient cornering / DRS / porpoising timeline playback
  useEffect(() => {
    if (!transientPlaying) return;
    const id = window.setInterval(() => {
      setTransientTime((prev) => {
        const next = prev + 0.2 > 12.0 ? 0.0 : Math.round((prev + 0.2) * 10) / 10;
        setSetup((cur) => evaluateTransientFrame(next, cur).setup);
        return next;
      });
    }, 180);
    return () => window.clearInterval(id);
  }, [transientPlaying]);

  // Keyboard shortcuts (1-5 solver panels, Space play/pause, R reset cam, L EN/VI, ? legend)
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const action = resolveStudioShortcut(ev, DRAWER_PANELS.length);
      if (!action) return;
      if (action.type === "tab") {
        setActivePanel(DRAWER_PANELS[action.index]);
        setRightCollapsed(false);
      } else if (action.type === "togglePlay") {
        ev.preventDefault();
        setSimPaused((prev) => !prev);
      } else if (action.type === "resetCamera") {
        setTourActive(false);
        setCameraMode("iso");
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

  const deferredSetup = useDeferredValue(setup);
  const deferredPitotPos = useDeferredValue(pitotPos);

  const aero = useMemo(() => evaluateAero(setup), [setup]);
  const deferredAero = useMemo(() => evaluateAero(deferredSetup), [deferredSetup]);
  const components = useMemo(() => computeComponentBreakdown(deferredSetup), [deferredSetup]);
  const polar = useMemo(() => computeDragPolar(deferredSetup), [deferredSetup]);
  const lapSim = useMemo(() => runLapSim(deferredSetup, selectedCircuit), [deferredSetup, selectedCircuit]);
  const pitotData = useMemo(
    () => samplePitotRake(deferredSetup, deferredPitotPos[0], deferredPitotPos[1], deferredPitotPos[2]),
    [deferredSetup, deferredPitotPos],
  );
  const fiaReport = useMemo(
    () =>
      !rightCollapsed && activePanel === "export"
        ? exportFiaSetup(deferredSetup, selectedCircuit, teamName || "Vortex Works Aero Division", sessionLabel || "FP2", notes)
        : null,
    [rightCollapsed, activePanel, deferredSetup, selectedCircuit, teamName, sessionLabel, notes],
  );

  // Sync live aerodynamic telemetry & pause state into opt-in Procedural Web Audio Foley
  useEffect(() => {
    foleyRef.current?.updateAerodynamics({
      speedKmh: setup.speed_kmh,
      drsOpen: setup.drs_open,
      porpoisingStallActive: aero.porpoising_stall_active,
      porpoisingIndex: aero.porpoising_index,
      activityPhase,
    });
  }, [
    setup.speed_kmh,
    setup.drs_open,
    aero.porpoising_stall_active,
    aero.porpoising_index,
    activityPhase,
    soundEnabled,
  ]);

  useEffect(() => {
    foleyRef.current?.setSimulationPaused(simPaused);
  }, [simPaused]);

  useEffect(() => {
    return () => {
      foleyRef.current?.dispose();
      foleyRef.current = null;
    };
  }, []);

  const handleToggleSound = useCallback(() => {
    if (soundEnabled) {
      foleyRef.current?.setEnabled(false);
      setSoundEnabled(false);
      return;
    }
    if (foleyRef.current) {
      const ok = foleyRef.current.setEnabled(true);
      foleyRef.current.setSimulationPaused(simPaused);
      setSoundEnabled(ok);
      return;
    }
    void import("./engines/cfdAudioFoley")
      .then(({ createCfdAudioFoley }) => {
        const handle = createCfdAudioFoley();
        foleyRef.current = handle;
        handle.updateAerodynamics({
          speedKmh: setup.speed_kmh,
          drsOpen: setup.drs_open,
          porpoisingStallActive: aero.porpoising_stall_active,
          porpoisingIndex: aero.porpoising_index,
          activityPhase,
        });
        handle.setSimulationPaused(simPaused);
        const ok = handle.setEnabled(true);
        setSoundEnabled(ok);
      })
      .catch(() => {
        setSoundEnabled(false);
      });
  }, [
    soundEnabled,
    simPaused,
    setup.speed_kmh,
    setup.drs_open,
    aero.porpoising_stall_active,
    aero.porpoising_index,
    activityPhase,
  ]);

  const handleToggleTour = useCallback(() => {
    setTourActive((prev) => {
      const next = !prev;
      if (next) {
        setTourStopId("pitot_gantry");
        setActivityPhase(getTourStopActivityPhase("pitot_gantry"));
      }
      foleyRef.current?.playFeedbackChime("tour");
      return next;
    });
  }, []);

  const handleSyncTourStop = useCallback((stop: GuidedTourStopId) => {
    setTourStopId(stop);
    setActivityPhase(getTourStopActivityPhase(stop));
  }, []);

  const handleChangeCameraMode = useCallback((mode: CameraMode) => {
    setTourActive(false);
    setCameraMode(mode);
  }, []);

  const updateField = useCallback(<K extends keyof AeroSetup>(key: K, value: AeroSetup[K]) => {
    setTransientPlaying(false);
    if (key === "drs_open") {
      foleyRef.current?.playFeedbackChime("drs");
    }
    startTransition(() => {
      setSetup((prev) => ({ ...prev, [key]: value }));
    });
  }, []);

  const handleScrubTransient = useCallback((tSec: number) => {
    setTransientPlaying(false);
    setTransientTime(tSec);
    startTransition(() => {
      setSetup((cur) => evaluateTransientFrame(tSec, cur).setup);
    });
  }, []);

  const handleApplyRecommended = useCallback((summary: CircuitSummary) => {
    setTransientPlaying(false);
    foleyRef.current?.playFeedbackChime("preset");
    startTransition(() => {
      setSetup((prev) => ({
        ...prev,
        front_wing_deg: summary.recommended_front_wing_deg,
        rear_wing_deg: summary.recommended_rear_wing_deg,
        ride_height_mm: summary.recommended_ride_height_mm,
        rake_deg: summary.recommended_rake_deg,
        drs_open: summary.circuit_id === "monza",
      }));
    });
  }, []);

  const handleSelectComponent = useCallback((cid: AeroComponentId | null) => {
    startTransition(() => {
      setSelectedComponent(cid);
      if (cid !== null) {
        setActivePanel("inspect");
      }
    });
  }, []);

  const handleMovePitot = useCallback((pos: readonly [number, number, number]) => {
    startTransition(() => {
      setPitotPos(pos);
    });
  }, []);

  const handleSwapAB = useCallback(() => {
    foleyRef.current?.playFeedbackChime("preset");
    startTransition(() => {
      const cur = setup;
      setSetup(baselineA);
      setBaselineA(cur);
    });
  }, [setup, baselineA]);

  const handleSelectActivityPhase = useCallback((phase: TunnelActivityPhaseId) => {
    setActivityAutoCycle(false);
    setActivityPhase(phase);
    foleyRef.current?.playPhaseChime(phase);
  }, []);

  const handleSyncActivityPhase = useCallback((phase: TunnelActivityPhaseId) => {
    setActivityPhase(phase);
    foleyRef.current?.playPhaseChime(phase);
  }, []);

  const abGhostDrsDelta = (setup.drs_open ? 1 : 0) - (baselineA.drs_open ? 1 : 0);

  return (
    <div className="cad-app-shell">
      {/* COMPACT 48PX TOP TELEMETRY TOOLBAR */}
      <header className="cad-topbar">
        <div className="cad-brand">
          <div className="cad-brand-icon" aria-hidden="true">
            <WindStreamIcon size={17} />
          </div>
          <div className="cad-brand-meta">
            <div className="cad-brand-row">
              <h1 className="cad-brand-title">{t.brandTitle}</h1>
              <span className="cad-version-tag">v4.0 CAE</span>
            </div>
          </div>
        </div>

        {/* INLINE LIVE TELEMETRY TICKER */}
        <div className="cad-telemetry-strip" aria-label="Real-time Aerodynamic Telemetry">
          <div className="tele-chip">
            <span className="tele-k">q</span>
            <span className="tele-v">{`${aero.dynamic_pressure_pa.toFixed(0)} Pa`}</span>
          </div>
          <div className="tele-chip">
            <span className="tele-k">DF</span>
            <span className={`tele-v ${aero.porpoising_stall_active ? "mono-crimson" : "mono-cyan"}`}>
              {`${(aero.downforce_n / 1000).toFixed(2)} kN`}
            </span>
          </div>
          <div className="tele-chip">
            <span className="tele-k">DRAG</span>
            <span className="tele-v">{`${(aero.drag_n / 1000).toFixed(2)} kN`}</span>
          </div>
          <div className="tele-chip">
            <span className="tele-k">L/D</span>
            <span className="tele-v mono-emerald">{aero.l_over_d.toFixed(3)}</span>
          </div>
          <div className="tele-chip">
            <span className="tele-k">BAL</span>
            <span className="tele-v">{`${aero.front_balance_pct.toFixed(1)}F`}</span>
          </div>
          <div className={`tele-chip ${aero.porpoising_stall_active ? "tele-chip-alert" : ""}`}>
            <span className="tele-k">PORP</span>
            <span className={`tele-v ${aero.porpoising_stall_active ? "mono-crimson" : "mono-cyan"}`}>
              {`${aero.porpoising_index.toFixed(0)}`}
            </span>
          </div>
        </div>

        <div className="cad-topbar-actions">
          <span className={`api-mode-pill ${apiMode === "live" ? "api-live" : "api-twin"}`}>
            {apiMode === "live" ? t.apiLiveBadge : t.apiTwinBadge}
          </span>
          <button
            type="button"
            className={`topbar-drs-btn ${setup.drs_open ? "topbar-drs-open" : ""}`}
            onClick={() => updateField("drs_open", !setup.drs_open)}
          >
            {setup.drs_open ? "DRS OPEN" : "DRS CLOSED"}
          </button>
          <button
            type="button"
            className={`topbar-docs-btn ${docsOpen ? "topbar-docs-open" : ""}`}
            onMouseEnter={() => {
              void import("./components/ProjectDocsDrawer");
            }}
            onClick={() => {
              if (typeof window !== "undefined") {
                window.dispatchEvent(new CustomEvent("tvt:pause-bg-webgl", { detail: { paused: true } }));
              }
              setDocsOpen(true);
            }}
            aria-haspopup="dialog"
            aria-expanded={docsOpen}
            data-testid="project-docs-launcher"
          >
            <DocsLauncherIcon size={13} />
            <span>{lang === "vi" ? "Tài Liệu Dự Án" : "Docs & Tech"}</span>
          </button>
          {docsOpen && (
            <Suspense fallback={null}>
              <ProjectDocsDrawer
                lang={lang}
                open={docsOpen}
                onClose={() => {
                  setDocsOpen(false);
                  if (typeof window !== "undefined") {
                    window.dispatchEvent(new CustomEvent("tvt:pause-bg-webgl", { detail: { paused: false } }));
                  }
                }}
              />
            </Suspense>
          )}
          <button
            type="button"
            className={`topbar-icon-btn ${showShortcuts ? "topbar-icon-active" : ""}`}
            onClick={() => setShowShortcuts((v) => !v)}
            aria-label={t.shortcutsTitle}
            title="?"
          >
            ?
          </button>
          <div className="cad-lang-group" role="group" aria-label="Language switcher">
            <GlobeIcon size={13} className="cad-lang-ico" />
            <button
              type="button"
              className={`cad-lang-btn ${lang === "en" ? "cad-lang-active" : ""}`}
              onClick={() => setLang("en")}
            >
              EN
            </button>
            <button
              type="button"
              className={`cad-lang-btn ${lang === "vi" ? "cad-lang-active" : ""}`}
              onClick={() => setLang("vi")}
            >
              VI
            </button>
          </div>
        </div>
      </header>

      {/* PORPOISING STALL WARNING RIBBON (ONLY WHEN h < 18mm) */}
      {aero.porpoising_stall_active && (
        <div className="cad-stall-strip" role="alert">
          <AlertTriangleIcon size={14} />
          <span>{`${t.stallAlertBanner} | h = ${setup.ride_height_mm.toFixed(1)} mm | ${aero.porpoising_freq_hz.toFixed(2)} Hz`}</span>
        </div>
      )}

      {/* PERSISTENT 3-COLUMN CAD/CAE WORKSPACE (3D CANVAS NEVER UNMOUNTS!) */}
      <main
        className={`cad-workspace ${leftCollapsed ? "ws-left-collapsed" : ""} ${
          rightCollapsed ? "ws-right-collapsed" : ""
        }`}
      >
        <Suspense fallback={<aside className="cad-rail cad-rail-left" />}>
          <AeroTreeRail
            collapsed={leftCollapsed}
            onToggleCollapse={() => setLeftCollapsed((v) => !v)}
            setup={setup}
            aero={aero}
            components={components}
            selectedComponent={selectedComponent}
            onSelectComponent={handleSelectComponent}
            onUpdateField={updateField}
            onApplyPreset={(presetSetup, cid) => {
              setTransientPlaying(false);
              foleyRef.current?.playFeedbackChime("preset");
              startTransition(() => {
                setSetup(presetSetup);
                setSelectedCircuit(cid);
              });
            }}
            onResetBaseline={() => {
              setTransientPlaying(false);
              foleyRef.current?.playFeedbackChime("preset");
              startTransition(() => {
                setSetup(BASELINE_SETUP);
                setSelectedComponent(null);
              });
            }}
            onLockBaselineA={() => {
              setBaselineA(setup);
              setActivePanel("compare");
              setRightCollapsed(false);
            }}
            lang={lang}
            t={t}
          />
        </Suspense>

        {/* CENTER PERSISTENT 3D ROLLING-ROAD WIND TUNNEL VIEWPORT */}
        <section className="cad-center-viewport" aria-label="3D Aerodynamic Wind Tunnel Viewport">
          <Suspense fallback={<div className="cad-viewport-loading">{t.loadingModule}</div>}>
            <WindTunnel3D
              setup={setup}
              aero={aero}
              components={components}
              cameraMode={cameraMode}
              onChangeCameraMode={handleChangeCameraMode}
              lightingMode={lightingMode}
              onToggleLightingMode={() => setLightingMode((m) => (m === "studio" ? "schlieren" : "studio"))}
              showStreamlines={showStreamlines}
              onToggleStreamlines={() => setShowStreamlines((v) => !v)}
              showCpHeatmap={showCpHeatmap}
              onToggleCpHeatmap={() => setShowCpHeatmap((v) => !v)}
              sectionMode={sectionMode}
              onChangeSectionMode={(m) => {
                setSectionMode(m);
                setSectionPos(0.0);
              }}
              sectionPos={sectionPos}
              onChangeSectionPos={setSectionPos}
              pitotActive={pitotActive}
              onTogglePitot={() => setPitotActive((v) => !v)}
              pitotPos={pitotPos}
              pitotData={pitotData}
              onMovePitot={(pos) => {
                handleMovePitot(pos);
                startTransition(() => setActivePanel("inspect"));
              }}
              selectedComponent={selectedComponent}
              onSelectComponent={handleSelectComponent}
              hoveredComponent={hoveredComponent}
              onHoverComponent={setHoveredComponent}
              paused={simPaused}
              onTogglePause={() => setSimPaused((v) => !v)}
              resetSignal={cameraResetSeq}
              onResetCamera={() => {
                setTourActive(false);
                setCameraMode("iso");
                setCameraResetSeq((n) => n + 1);
              }}
              abGhostDrsDelta={abGhostDrsDelta}
              activityPhase={activityPhase}
              activityAutoCycle={activityAutoCycle}
              onSelectActivityPhase={handleSelectActivityPhase}
              onSyncActivityPhase={handleSyncActivityPhase}
              onToggleActivityAutoCycle={() => setActivityAutoCycle((v) => !v)}
              tourActive={tourActive}
              tourStopId={tourStopId}
              onToggleTour={handleToggleTour}
              onSyncTourStop={handleSyncTourStop}
              onCancelTour={() => setTourActive(false)}
              soundEnabled={soundEnabled}
              onToggleSound={handleToggleSound}
              lang={lang}
              t={t}
            />
          </Suspense>
        </section>

        {/* RIGHT COLLAPSIBLE SOLVER / COMPARE / OPTIMIZE / EXPORT DRAWER */}
        <Suspense fallback={<aside className="cad-rail cad-rail-right" />}>
          <SolverDrawer
            collapsed={rightCollapsed}
            onToggleCollapse={() => setRightCollapsed((v) => !v)}
            activePanel={activePanel}
            onChangePanel={(panel) => startTransition(() => setActivePanel(panel))}
            setup={setup}
            baselineA={baselineA}
            aero={deferredAero}
            components={components}
            polar={polar}
            lapSim={lapSim}
            fiaReport={fiaReport}
            selectedCircuit={selectedCircuit}
            onSelectCircuit={(cid) => startTransition(() => setSelectedCircuit(cid))}
            selectedComponent={selectedComponent}
            onSelectComponent={handleSelectComponent}
            pitotActive={pitotActive}
            onTogglePitot={() => setPitotActive((v) => !v)}
            pitotPos={pitotPos}
            pitotData={pitotData}
            onMovePitot={handleMovePitot}
            onApplySetup={(next) => {
              setTransientPlaying(false);
              foleyRef.current?.playFeedbackChime("preset");
              startTransition(() => setSetup(next));
            }}
            onApplyRecommended={handleApplyRecommended}
            onLockBaselineA={() => setBaselineA(setup)}
            onSwapAB={handleSwapAB}
            teamName={teamName}
            sessionLabel={sessionLabel}
            notes={notes}
            onChangeTeamName={setTeamName}
            onChangeSessionLabel={setSessionLabel}
            onChangeNotes={setNotes}
            t={t}
          />
        </Suspense>
      </main>

      {/* PERSISTENT BOTTOM TRANSIENT SCRUBBER & LIVE TELEMETRY OSCILLOSCOPE DOCK */}
      <Suspense fallback={<div className="transient-dock" />}>
        <TransientDock
          setup={setup}
          aero={deferredAero}
          transientTime={transientTime}
          transientPlaying={transientPlaying}
          onToggleTransientPlay={() => setTransientPlaying((v) => !v)}
          onScrubTransient={handleScrubTransient}
          onUpdateField={updateField}
          lang={lang}
          t={t}
        />
      </Suspense>

      {showShortcuts && (
        <aside
          className="cad-shortcuts-popover"
          role="dialog"
          aria-label={t.shortcutsTitle}
          data-testid="shortcut-legend"
        >
          <div className="cad-shortcuts-head">
            <span>{t.shortcutsTitle}</span>
            <button type="button" className="micro-btn" onClick={() => setShowShortcuts(false)}>
              ESC
            </button>
          </div>
          <ul className="cad-shortcuts-list">
            <li>
              <kbd>1-5</kbd>
              <span>{t.shortcutTabs}</span>
            </li>
            <li>
              <kbd>Space</kbd>
              <span>{t.shortcutPlayPause}</span>
            </li>
            <li>
              <kbd>R</kbd>
              <span>{t.shortcutResetCam}</span>
            </li>
            <li>
              <kbd>L</kbd>
              <span>{t.shortcutLocale}</span>
            </li>
            <li>
              <kbd>?</kbd>
              <span>{t.shortcutLegend}</span>
            </li>
          </ul>
        </aside>
      )}
    </div>
  );
};

export default App;
