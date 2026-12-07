import React, { memo, startTransition, useEffect, useRef, useState } from "react";
import type {
  AeroComponentId,
  AeroEvaluateResult,
  AeroSetup,
  ComponentBreakdownResult,
  PitotProbeResult,
} from "../physics/aeroPhysics";
import type { Lang, TranslationDict } from "../i18n/translations";
import type { ProjectedCalloutPin, TvtStageMetrics } from "../graphics";
import {
  WindTunnel3DEngine,
  type CameraMode,
  type SectionSliceMode,
  type TunnelLightingMode,
} from "../engines/windTunnel3dEngine";
import {
  TUNNEL_ACTIVITY_PHASES,
  getPhaseDescriptor,
  type TunnelActivityPhaseId,
} from "../engines/tunnelActivityDirector";
import type { GuidedTourStopId } from "../engines/tunnelCameraTour";
import { CompassTourIcon, VolumeOffIcon, VolumeOnIcon } from "./Icons";

export interface WindTunnel3DProps {
  setup: AeroSetup;
  aero: AeroEvaluateResult;
  components: ComponentBreakdownResult;
  cameraMode: CameraMode;
  onChangeCameraMode: (mode: CameraMode) => void;
  lightingMode: TunnelLightingMode;
  onToggleLightingMode: () => void;
  showStreamlines: boolean;
  onToggleStreamlines: () => void;
  showCpHeatmap: boolean;
  onToggleCpHeatmap: () => void;
  sectionMode: SectionSliceMode;
  onChangeSectionMode: (mode: SectionSliceMode) => void;
  sectionPos: number;
  onChangeSectionPos: (val: number) => void;
  pitotActive: boolean;
  onTogglePitot: () => void;
  pitotPos: readonly [number, number, number];
  pitotData: PitotProbeResult;
  onMovePitot: (pos: readonly [number, number, number]) => void;
  selectedComponent: AeroComponentId | null;
  onSelectComponent: (cid: AeroComponentId | null) => void;
  hoveredComponent: AeroComponentId | null;
  onHoverComponent: (cid: AeroComponentId | null) => void;
  paused: boolean;
  onTogglePause: () => void;
  resetSignal: number;
  onResetCamera: () => void;
  abGhostDrsDelta: number;
  activityPhase: TunnelActivityPhaseId;
  activityAutoCycle: boolean;
  onSelectActivityPhase: (phase: TunnelActivityPhaseId) => void;
  onSyncActivityPhase: (phase: TunnelActivityPhaseId) => void;
  onToggleActivityAutoCycle: () => void;
  tourActive: boolean;
  tourStopId: GuidedTourStopId;
  onToggleTour: () => void;
  onSyncTourStop: (stop: GuidedTourStopId) => void;
  onCancelTour: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  lang: Lang;
  t: TranslationDict;
}

const WindTunnel3D: React.FC<WindTunnel3DProps> = ({
  setup,
  aero,
  components,
  cameraMode,
  onChangeCameraMode,
  lightingMode,
  onToggleLightingMode,
  showStreamlines,
  onToggleStreamlines,
  showCpHeatmap,
  onToggleCpHeatmap,
  sectionMode,
  onChangeSectionMode,
  sectionPos,
  onChangeSectionPos,
  pitotActive,
  onTogglePitot,
  pitotPos,
  pitotData,
  onMovePitot,
  selectedComponent,
  onSelectComponent,
  hoveredComponent,
  onHoverComponent,
  paused,
  onTogglePause,
  resetSignal,
  onResetCamera,
  abGhostDrsDelta,
  activityPhase,
  activityAutoCycle,
  onSelectActivityPhase,
  onSyncActivityPhase,
  onToggleActivityAutoCycle,
  tourActive,
  tourStopId,
  onToggleTour,
  onSyncTourStop,
  onCancelTour,
  soundEnabled,
  onToggleSound,
  lang,
  t,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WindTunnel3DEngine | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [calloutPins, setCalloutPins] = useState<ProjectedCalloutPin[]>([]);
  const [stageMetrics, setStageMetrics] = useState<TvtStageMetrics | null>(null);

  const callbacksRef = useRef({
    onSelectComponent,
    onHoverComponent,
    onMovePitot,
    onSyncActivityPhase,
    onSyncTourStop,
    onCancelTour,
  });
  callbacksRef.current = {
    onSelectComponent,
    onHoverComponent,
    onMovePitot,
    onSyncActivityPhase,
    onSyncTourStop,
    onCancelTour,
  };

  // Mount persistent 3D WebGL Wind Tunnel ONCE — never unmounts across workbench interactions
  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let engine: WindTunnel3DEngine;
    try {
      engine = new WindTunnel3DEngine(
        container,
        {
          setup,
          aero,
          cameraMode,
          lightingMode,
          showStreamlines,
          showCpHeatmap,
          sectionMode,
          sectionPos,
          pitotActive,
          pitotPos,
          selectedComponent,
          hoveredComponent,
          paused,
          abGhostDrsDelta,
          activityPhase,
          activityAutoCycle,
          tourActive,
        },
        {
          onSelectComponent: (cid) => callbacksRef.current.onSelectComponent(cid),
          onHoverComponent: (cid) => callbacksRef.current.onHoverComponent(cid),
          onMovePitot: (pos) => callbacksRef.current.onMovePitot(pos),
          onCalloutsUpdate: (pins) => setCalloutPins(pins),
          onMetricsUpdate: (m) => setStageMetrics(m),
          onActivityPhaseChange: (phase) => callbacksRef.current.onSyncActivityPhase(phase),
          onTourStopChange: (stop) => callbacksRef.current.onSyncTourStop(stop),
          onTourCancel: () => callbacksRef.current.onCancelTour(),
        },
      );
      engineRef.current = engine;
    } catch {
      setWebglFailed(true);
      return;
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push reactive state updates smoothly into running engine with 0 re-creation
  useEffect(() => {
    engineRef.current?.setState({
      setup,
      aero,
      cameraMode,
      lightingMode,
      showStreamlines,
      showCpHeatmap,
      sectionMode,
      sectionPos,
      pitotActive,
      pitotPos,
      selectedComponent,
      hoveredComponent,
      paused,
      abGhostDrsDelta,
      activityPhase,
      activityAutoCycle,
      tourActive,
    });
  }, [
    setup,
    aero,
    cameraMode,
    lightingMode,
    showStreamlines,
    showCpHeatmap,
    sectionMode,
    sectionPos,
    pitotActive,
    pitotPos,
    selectedComponent,
    hoveredComponent,
    paused,
    abGhostDrsDelta,
    activityPhase,
    activityAutoCycle,
    tourActive,
  ]);

  useEffect(() => {
    if (resetSignal > 0) {
      engineRef.current?.jumpCameraPreset("iso");
    }
  }, [resetSignal]);

  const cycleSectionMode = () => {
    if (sectionMode === "off") onChangeSectionMode("longitudinal");
    else if (sectionMode === "longitudinal") onChangeSectionMode("lateral");
    else onChangeSectionMode("off");
  };

  const getComponentById = (id: string) => components.components.find((c) => c.component_id === id);

  const activeTourStopLabel =
    tourStopId === "pitot_gantry"
      ? t.tourStopPitotGantry
      : tourStopId === "piv_diffuser_sheet"
        ? t.tourStopPivDiffuser
        : tourStopId === "front_wing_ground_effect"
          ? t.tourStopFrontWing
          : t.tourStopWindTunnel;

  return (
    <div className="viewport-stage-shell" data-testid="wind-tunnel-stage">
      {/* SINGLE CLEAN NON-OVERLAPPING TOP HUD BAR (ZERO COLLISIONS ON DESKTOP & MOBILE!) */}
      <div className="vp-hud-top-row">
        <div className="vp-hud-bar" role="toolbar" aria-label="Wind Tunnel Camera Presets">
          {(
            [
              ["iso", t.camIso],
              ["diffuser", t.camDiffuser],
              ["side", t.camSide],
              ["top", t.camTop],
              ["vortex", t.camVortex],
            ] as Array<[CameraMode, string]>
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              className={`vp-pill-btn ${!tourActive && cameraMode === mode ? "vp-pill-active" : ""}`}
              onClick={() => onChangeCameraMode(mode)}
              data-testid={`cam-${mode}`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            className="vp-pill-btn"
            onClick={() => engineRef.current?.zoomBy(-0.9)}
            aria-label="Zoom in"
            title="Zoom in"
            data-testid="cam-zoom-in"
          >
            +
          </button>
          <button
            type="button"
            className="vp-pill-btn"
            onClick={() => engineRef.current?.zoomBy(0.9)}
            aria-label="Zoom out"
            title="Zoom out"
            data-testid="cam-zoom-out"
          >
            -
          </button>
          <button type="button" className="vp-pill-btn" onClick={onResetCamera} title="R" data-testid="cam-reset">
            {t.hudResetCam}
          </button>
          <button
            type="button"
            className={`vp-pill-btn vp-pill-inline ${tourActive ? "vp-pill-emerald" : ""}`}
            aria-pressed={tourActive}
            aria-label={t.tourAriaLabel}
            onClick={onToggleTour}
            data-testid="tour-toggle-btn"
          >
            <CompassTourIcon size={11} />
            <span>{tourActive ? t.tourOnPill : t.tourOffPill}</span>
          </button>
        </div>

        <div className="vp-hud-bar" role="toolbar" aria-label="CFD Visualization Overlays">
          <button
            type="button"
            className={`vp-pill-btn ${showStreamlines ? "vp-pill-cyan" : ""}`}
            aria-pressed={showStreamlines}
            onClick={onToggleStreamlines}
            data-testid="streamlines-btn"
          >
            {t.toggleStreamlines}
          </button>
          <button
            type="button"
            className={`vp-pill-btn ${showCpHeatmap ? "vp-pill-cyan" : ""}`}
            aria-pressed={showCpHeatmap}
            onClick={onToggleCpHeatmap}
            data-testid="cp-heatmap-btn"
          >
            {t.toggleCpMap}
          </button>
          <button
            type="button"
            className={`vp-pill-btn ${sectionMode !== "off" ? "vp-pill-cyan" : ""}`}
            aria-pressed={sectionMode !== "off"}
            onClick={cycleSectionMode}
            data-testid="section-slice-btn"
          >
            {sectionMode === "off"
              ? t.sectionSliceOff
              : sectionMode === "longitudinal"
                ? t.sectionSliceLong
                : t.sectionSliceLat}
          </button>
          <button
            type="button"
            className={`vp-pill-btn ${pitotActive ? "vp-pill-amber" : ""}`}
            aria-pressed={pitotActive}
            onClick={onTogglePitot}
            data-testid="pitot-rake-btn"
          >
            {t.pitotRakeToggle}
          </button>
          <button
            type="button"
            className={`vp-pill-btn ${lightingMode === "schlieren" ? "vp-pill-active" : ""}`}
            onClick={onToggleLightingMode}
            data-testid="lighting-mode-btn"
          >
            {lightingMode === "studio" ? t.lightingStudio : t.lightingSchlieren}
          </button>
          <button
            type="button"
            className={`vp-pill-btn vp-pill-inline ${soundEnabled ? "vp-pill-cyan" : ""}`}
            aria-pressed={soundEnabled}
            aria-label={t.soundAriaLabel}
            onClick={onToggleSound}
            data-testid="sound-toggle-btn"
          >
            {soundEnabled ? <VolumeOnIcon size={11} /> : <VolumeOffIcon size={11} />}
            <span>{soundEnabled ? t.soundOnPill : t.soundOffPill}</span>
          </button>
          <button type="button" className="vp-pill-btn" onClick={onTogglePause} aria-pressed={paused}>
            {paused ? t.hudPlay : t.hudPause}
          </button>
        </div>
      </div>

      {/* FLOATING SECTION-SLICE POSITION SCRUBBER WHEN ACTIVE */}
      {sectionMode !== "off" && (
        <div className="vp-floating-subbar" role="region" aria-label="Section Plane Slice Control">
          <span className="vp-subbar-label">
            {sectionMode === "longitudinal"
              ? `Y-X SLICE Z = ${sectionPos.toFixed(2)} m`
              : `Y-Z SLICE X = ${sectionPos.toFixed(2)} m`}
          </span>
          <input
            type="range"
            className="vp-mini-range"
            aria-label="Section plane coordinate"
            min={sectionMode === "longitudinal" ? -0.9 : -2.1}
            max={sectionMode === "longitudinal" ? 0.9 : 2.1}
            step={0.05}
            value={sectionPos}
            onChange={(e) => {
              const v = Number(e.target.value);
              startTransition(() => onChangeSectionPos(v));
            }}
          />
          <button
            type="button"
            className="vp-pill-btn"
            onClick={() => onChangeSectionMode(sectionMode === "longitudinal" ? "lateral" : "longitudinal")}
          >
            {sectionMode === "longitudinal" ? "Y-Z" : "Y-X"}
          </button>
        </div>
      )}

      {/* LIVE 3D PITOT-RAKE FLOATING TELEMETRY READOUT WHEN ACTIVE */}
      {pitotActive && (
        <div className="vp-pitot-hud" role="status" data-testid="pitot-live-hud">
          <div className="vp-pitot-head">
            <span className="vp-pitot-title">{t.pitotLiveTitle}</span>
            <span className="vp-pitot-zone">{pitotData.wake_zone}</span>
          </div>
          <div className="vp-pitot-grid">
            <span>{`XYZ (${pitotData.x_m.toFixed(2)}, ${pitotData.y_m.toFixed(2)}, ${pitotData.z_m.toFixed(2)}) m`}</span>
            <span>{`V_loc ${pitotData.local_velocity_kmh.toFixed(1)} km/h (${pitotData.velocity_ratio.toFixed(2)}x)`}</span>
            <span>{`Cp ${pitotData.local_cp.toFixed(2)} | TI ${pitotData.turbulence_intensity_pct.toFixed(1)}%`}</span>
            <span>{`dPt ${pitotData.total_pressure_loss_pa.toFixed(0)} Pa | w ${pitotData.vorticity_s_inv.toFixed(0)} s-1`}</span>
          </div>
        </div>
      )}

      {/* PERSISTENT LIVE WEBGL2 CANVAS HOST */}
      {webglFailed ? (
        <div className="vp-webgl-fallback">
          <span>{t.svgFallbackMode}</span>
        </div>
      ) : (
        <div ref={hostRef} className="vp-canvas-host" aria-label="3D Rolling-Road Wind Tunnel Canvas" />
      )}

      {/* HOVER-ONLY / SELECTED 3D-TO-2D CALLOUT PINS (ZERO LABEL SOUP) */}
      {calloutPins.length > 0 && (
        <svg className="vp-callout-svg" aria-hidden="true">
          {calloutPins.map((pin) => (
            <g key={pin.id}>
              <line
                x1={pin.anchorX}
                y1={pin.anchorY}
                x2={pin.cardX}
                y2={pin.cardY + pin.heightPx * 0.5}
                stroke={pin.role === "selected" ? "#22d3ee" : "#93c5fd"}
                strokeWidth="1.5"
                strokeDasharray="3 2"
              />
              <circle
                cx={pin.anchorX}
                cy={pin.anchorY}
                r="4"
                fill={pin.role === "selected" ? "#22d3ee" : "#38bdf8"}
                stroke="#090e18"
                strokeWidth="1.5"
              />
            </g>
          ))}
        </svg>
      )}
      {calloutPins.map((pin) => {
        const comp = getComponentById(pin.id);
        return (
          <div
            key={pin.id}
            className={`vp-callout-card ${pin.role === "selected" ? "vp-callout-selected" : ""}`}
            style={{ left: `${pin.cardX}px`, top: `${pin.cardY}px`, width: `${pin.widthPx}px` }}
          >
            <div className="vp-callout-title">{comp ? comp.name : pin.title}</div>
            {comp && (
              <div className="vp-callout-metrics">
                <span>{`DF ${(comp.downforce_n / 1000).toFixed(2)} kN (${comp.downforce_share_pct.toFixed(0)}%)`}</span>
                <span>{`Cp ${comp.local_cp_mean.toFixed(2)}`}</span>
              </div>
            )}
          </div>
        );
      })}

      {/* STACKED NON-OVERLAPPING BOTTOM HUD: TEST SEQUENCE DIRECTOR BAR + TELEMETRY LEGEND */}
      <div className="vp-hud-bottom-stack">
        <div
          className="vp-seq-bar"
          role="toolbar"
          aria-label={t.seqBarTitle}
          data-testid="tunnel-sequence-bar"
        >
          <span className="vp-seq-tag">
            <span
              className="vp-seq-dot"
              style={{ backgroundColor: getPhaseDescriptor(activityPhase).targets.accentHex }}
              aria-hidden="true"
            />
            {t.seqBarTitle}
          </span>
          <div className="vp-seq-steps">
            {TUNNEL_ACTIVITY_PHASES.map((phaseDesc) => {
              const active = activityPhase === phaseDesc.id;
              const label = lang === "vi" ? phaseDesc.labelVi : phaseDesc.labelEn;
              const caption = lang === "vi" ? phaseDesc.captionVi : phaseDesc.captionEn;
              return (
                <button
                  key={phaseDesc.id}
                  type="button"
                  className={`vp-seq-btn ${active ? `vp-seq-active vp-seq-${phaseDesc.id}` : ""}`}
                  aria-pressed={active}
                  title={caption}
                  onClick={() => onSelectActivityPhase(phaseDesc.id)}
                  data-testid={`seq-phase-${phaseDesc.id}`}
                >
                  <span className="vp-seq-num">{`0${phaseDesc.stepNumber}`}</span>
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className={`vp-seq-auto-btn ${activityAutoCycle ? "vp-seq-auto-on" : ""}`}
            aria-pressed={activityAutoCycle}
            onClick={onToggleActivityAutoCycle}
            data-testid="seq-auto-toggle"
          >
            <span className="vp-seq-auto-dot" aria-hidden="true" />
            {t.seqAutoCycle}
          </button>
        </div>

        <div className="vp-hud-bottom">
          <div className="vp-cp-legend">
            <span className="vp-legend-txt">Cp -2.9 SUCTION</span>
            <span className="vp-cp-bar" />
            <span className="vp-legend-txt">+1.0 STAG</span>
          </div>
          <div className="vp-status-strip">
            {tourActive && (
              <span className="vp-badge vp-badge-emerald" data-testid="tour-active-stop">
                {`TOUR: ${activeTourStopLabel.toUpperCase()}`}
              </span>
            )}
            <span className={`vp-badge ${setup.drs_open ? "vp-badge-cyan" : "vp-badge-slate"}`}>
              {setup.drs_open ? "DRS OPEN" : "DRS CLOSED"}
            </span>
            <span className={`vp-badge ${aero.porpoising_stall_active ? "vp-badge-crimson" : "vp-badge-emerald"}`}>
              {`h=${setup.ride_height_mm.toFixed(1)}mm | Cp_min ${aero.underfloor_suction_cp_min.toFixed(2)}`}
            </span>
            {stageMetrics && (
              <span className="vp-badge vp-badge-slate">
                {`${Math.round(stageMetrics.totalTriangles / 1000)}k tris | ${Math.round(stageMetrics.fpsRolling)} FPS`}
              </span>
            )}
            <span className="vp-orbit-hint">{t.orbitHint}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default memo(WindTunnel3D);
