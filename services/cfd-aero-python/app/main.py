"""FastAPI entrypoint for Vortex CFD Aero v4.0 — 3D Aerodynamic Wind-Tunnel & Ground-Effect Studio."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .physics import (
    compute_component_breakdown,
    compute_drag_polar,
    evaluate_aero,
    export_fia_setup,
    optimize_aero_setup,
    run_lap_sim,
    sample_pitot_rake,
)
from .schemas import (
    AeroEvaluateResponse,
    AeroSetupRequest,
    ComponentBreakdownResponse,
    DragPolarResponse,
    ExportSetupRequest,
    ExportSetupResponse,
    LapSimRequest,
    LapSimResponse,
    OptimizeAeroRequest,
    OptimizeAeroResponse,
    PitotProbeRequest,
    PitotProbeResponse,
)

app = FastAPI(
    title="Vortex CFD Aero API",
    version="4.0.0",
    description="3D Aerodynamic Wind-Tunnel, Venturi Ground-Effect CFD, Active-Aero & Constrained Optimizer API.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "https://tvt987.github.io",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.get("/health", tags=["system"])
def health_check() -> dict[str, str]:
    """Service liveness & physics engine version probe."""
    return {
        "status": "ok",
        "service": "vortex-cfd-aero",
        "version": "4.0.0",
        "physics_engine": "Venturi-GroundEffect-CFD-v4",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/api/v1/aero/evaluate", response_model=AeroEvaluateResponse, tags=["aerodynamics"])
def api_evaluate_aero(payload: AeroSetupRequest) -> AeroEvaluateResponse:
    """Evaluate dynamic pressure, Venturi suction, porpoising stall, lift/drag, DRS, and balance."""
    return evaluate_aero(payload)


@app.post("/api/v1/aero/components", response_model=ComponentBreakdownResponse, tags=["aerodynamics"])
def api_component_breakdown(payload: AeroSetupRequest) -> ComponentBreakdownResponse:
    """Decompose total downforce and drag across the 6 Formula 1 aerodynamic assemblies."""
    return compute_component_breakdown(payload)


@app.post("/api/v1/aero/pitot-probe", response_model=PitotProbeResponse, tags=["aerodynamics"])
def api_pitot_probe(payload: PitotProbeRequest) -> PitotProbeResponse:
    """Sample local velocity, Cp, pressure loss, turbulence intensity & vorticity at 3D Pitot-Rake coordinates."""
    return sample_pitot_rake(payload)


@app.post("/api/v1/aero/drag-polar", response_model=DragPolarResponse, tags=["aerodynamics"])
def api_drag_polar(payload: AeroSetupRequest) -> DragPolarResponse:
    """Compute CL vs CD Drag Polar (DRS closed/open) and 15mm->60mm ride-height porpoising sweep."""
    return compute_drag_polar(payload)


@app.post("/api/v1/aero/optimize", response_model=OptimizeAeroResponse, tags=["optimization"])
def api_optimize_aero(payload: OptimizeAeroRequest) -> OptimizeAeroResponse:
    """Solve constrained multi-variable Downforce-vs-Drag-Polar & Balance optimization with Pareto frontier."""
    return optimize_aero_setup(payload)


@app.post("/api/v1/aero/lap-sim", response_model=LapSimResponse, tags=["simulation"])
def api_lap_sim(payload: LapSimRequest) -> LapSimResponse:
    """Solve Track Sector Lap-Time Deltas across Monza, Monaco, and Silverstone."""
    return run_lap_sim(payload)


@app.post("/api/v1/aero/export-setup", response_model=ExportSetupResponse, tags=["homologation"])
def api_export_setup(payload: ExportSetupRequest) -> ExportSetupResponse:
    """Generate FIA compliance audit, SHA-256 fingerprint, OpenFOAM controlDict, and Aero Map CSV."""
    return export_fia_setup(payload)
