"""FastAPI entrypoint for Vortex CFD Aero v3.0 — 3D Aerodynamic Wind-Tunnel & Ground-Effect Studio."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .physics import compute_drag_polar, evaluate_aero, export_fia_setup, run_lap_sim
from .schemas import (
    AeroEvaluateResponse,
    AeroSetupRequest,
    DragPolarResponse,
    ExportSetupRequest,
    ExportSetupResponse,
    LapSimRequest,
    LapSimResponse,
)

app = FastAPI(
    title="Vortex CFD Aero API",
    version="3.0.0",
    description="3D Aerodynamic Wind-Tunnel, Venturi Ground-Effect CFD & F1 Aero-Balance Solver.",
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
        "version": "3.0.0",
        "physics_engine": "Venturi-GroundEffect-CFD-v3",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/api/v1/aero/evaluate", response_model=AeroEvaluateResponse, tags=["aerodynamics"])
def api_evaluate_aero(payload: AeroSetupRequest) -> AeroEvaluateResponse:
    """Evaluate dynamic pressure, Venturi suction, porpoising stall, lift/drag, DRS, and balance."""
    return evaluate_aero(payload)


@app.post("/api/v1/aero/drag-polar", response_model=DragPolarResponse, tags=["aerodynamics"])
def api_drag_polar(payload: AeroSetupRequest) -> DragPolarResponse:
    """Compute CL vs CD Drag Polar (DRS closed/open) and 15mm->60mm ride-height porpoising sweep."""
    return compute_drag_polar(payload)


@app.post("/api/v1/aero/lap-sim", response_model=LapSimResponse, tags=["simulation"])
def api_lap_sim(payload: LapSimRequest) -> LapSimResponse:
    """Solve Track Sector Lap-Time Deltas across Monza, Monaco, and Silverstone."""
    return run_lap_sim(payload)


@app.post("/api/v1/aero/export-setup", response_model=ExportSetupResponse, tags=["homologation"])
def api_export_setup(payload: ExportSetupRequest) -> ExportSetupResponse:
    """Generate FIA technical compliance audit, SHA-256 setup fingerprint, and CSV/JSON telemetry."""
    return export_fia_setup(payload)
