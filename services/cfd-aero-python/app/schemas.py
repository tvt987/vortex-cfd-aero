"""Pydantic v2 request and response schemas for Vortex CFD Aero v3.0."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field

CircuitId = Literal["monza", "monaco", "silverstone"]
StallRegime = Literal[
    "VENTURI_STALL_PORPOISING",
    "PEAK_SUCTION_MARGIN",
    "OPTIMAL_GROUND_EFFECT",
    "HIGH_RIDE_LOW_SUCTION",
]
BalanceState = Literal["UNDERSTEER_BIASED", "BALANCED_NEUTRAL", "OVERSTEER_BIASED"]
ComplianceStatus = Literal["PASS", "WARN", "FAIL"]


class AeroSetupRequest(BaseModel):
    speed_kmh: float = Field(default=280.0, ge=60.0, le=380.0, description="Freestream airspeed in km/h")
    ride_height_mm: float = Field(default=24.0, ge=15.0, le=60.0, description="Underfloor ride height in mm")
    front_wing_deg: float = Field(default=8.5, ge=0.0, le=18.0, description="Front wing multi-element flap angle in degrees")
    rear_wing_deg: float = Field(default=12.0, ge=0.0, le=24.0, description="Rear wing flap angle in degrees")
    rake_deg: float = Field(default=0.8, ge=0.0, le=2.5, description="Chassis rake angle in degrees")
    drs_open: bool = Field(default=False, description="DRS rear-wing flap open state (-22% drag, -14% downforce)")
    air_density: float = Field(default=1.225, ge=1.0, le=1.4, description="Air density rho in kg/m^3")
    yaw_deg: float = Field(default=0.0, ge=0.0, le=12.0, description="Crosswind / cornering yaw angle in degrees")
    frontal_area_m2: float = Field(default=1.48, ge=1.2, le=1.8, description="Reference frontal area in m^2")


class CpStation(BaseModel):
    x_norm: float
    zone: str
    cp_upper: float
    cp_lower: float
    delta_cp: float


class AeroEvaluateResponse(BaseModel):
    speed_kmh: float
    velocity_ms: float
    air_density: float
    frontal_area_m2: float
    dynamic_pressure_pa: float
    reynolds_number: float
    reynolds_millions: float
    cl_front: float
    cl_floor: float
    cl_rear: float
    cl_closed: float
    cl_total: float
    cd0_parasitic: float
    cd_induced: float
    cd_closed: float
    cd_total: float
    l_over_d: float
    downforce_n: float
    downforce_kgf: float
    drag_n: float
    aero_power_kw: float
    front_balance_pct: float
    rear_balance_pct: float
    balance_state: BalanceState
    drs_open: bool
    drs_drag_reduction_pct: float
    drs_downforce_reduction_pct: float
    ride_height_mm: float
    stall_threshold_mm: float
    porpoising_stall_active: bool
    porpoising_index: float
    porpoising_freq_hz: float
    underfloor_suction_cp_min: float
    stall_regime: StallRegime
    oswald_efficiency: float
    aspect_ratio: float
    cp_profile: list[CpStation]


class PolarPoint(BaseModel):
    rear_wing_deg: float
    cl_closed: float
    cd_closed: float
    l_over_d_closed: float
    cl_drs: float
    cd_drs: float
    l_over_d_drs: float
    cd0_parasitic: float
    cd_induced: float
    front_balance_pct: float
    vmax_est_kmh: float


class RideHeightSweepPoint(BaseModel):
    ride_height_mm: float
    cl_total: float
    cl_floor: float
    cd_total: float
    l_over_d: float
    downforce_n: float
    porpoising_index: float
    porpoising_stall_active: bool
    underfloor_suction_cp_min: float
    stall_regime: StallRegime


class DragPolarResponse(BaseModel):
    stall_threshold_mm: float
    optimal_ld_point: PolarPoint
    current_state: AeroEvaluateResponse
    polar_curve: list[PolarPoint]
    ride_height_sweep: list[RideHeightSweepPoint]


class LapSimRequest(AeroSetupRequest):
    circuit_id: CircuitId = Field(default="silverstone", description="Target Grand Prix circuit")


class SectorDelta(BaseModel):
    sector_number: int
    sector_name: str
    character: str
    baseline_time_s: float
    predicted_time_s: float
    delta_s: float
    avg_speed_kmh: float
    peak_lateral_g: float


class CircuitSummary(BaseModel):
    circuit_id: CircuitId
    circuit_name: str
    profile_tag: str
    length_km: float
    baseline_lap_s: float
    predicted_lap_s: float
    total_delta_s: float
    vmax_kmh: float
    drs_lap_gain_s: float
    peak_lateral_g: float
    porpoising_penalty_s: float
    balance_penalty_s: float
    recommended_front_wing_deg: float
    recommended_rear_wing_deg: float
    recommended_ride_height_mm: float
    recommended_rake_deg: float
    sectors: list[SectorDelta]


class LapSimResponse(BaseModel):
    selected_circuit: CircuitSummary
    all_circuits: list[CircuitSummary]
    aero_snapshot: AeroEvaluateResponse


class ExportSetupRequest(AeroSetupRequest):
    circuit_id: CircuitId = Field(default="silverstone")
    team_name: str = Field(default="Vortex Works Aero Division", min_length=1, max_length=80)
    session_label: str = Field(default="FP2-AERO-BASELINE", min_length=1, max_length=60)
    notes: str = Field(default="", max_length=400)


class FiaCheckItem(BaseModel):
    code: str
    parameter: str
    measured: str
    limit: str
    status: ComplianceStatus
    detail: str


class ExportSetupResponse(BaseModel):
    certificate_id: str
    setup_fingerprint_sha256: str
    fia_overall_status: ComplianceStatus
    team_name: str
    session_label: str
    circuit_id: CircuitId
    notes: str
    compliance_checks: list[FiaCheckItem]
    aero_snapshot: AeroEvaluateResponse
    circuit_prediction: CircuitSummary
    csv_telemetry: str
    openfoam_control_dict: str = ""
    aero_map_csv: str = ""


AeroComponentId = Literal[
    "front_wing",
    "sidepods",
    "venturi_floor",
    "diffuser",
    "rear_wing",
    "wheels",
]
ComponentAeroStatus = Literal["OPTIMAL", "HIGH_LOAD", "STALL_RISK", "DRS_RELIEF"]
WakeZoneType = Literal[
    "FREESTREAM",
    "VENTURI_JET",
    "WINGTIP_VORTEX",
    "DIFFUSER_UPWASH",
    "TIRE_WAKE",
    "DRS_SLOT_JET",
    "STALL_TURBULENCE",
]
OptimizeObjective = Literal["MAX_LD", "MAX_DOWNFORCE", "MIN_LAP_TIME"]


class ComponentContribution(BaseModel):
    component_id: AeroComponentId
    name: str
    cl_contrib: float
    cd_contrib: float
    downforce_n: float
    drag_n: float
    downforce_share_pct: float
    drag_share_pct: float
    local_cp_mean: float
    l_over_d_local: float
    status: ComponentAeroStatus


class ComponentBreakdownResponse(BaseModel):
    total_cl: float
    total_cd: float
    total_downforce_n: float
    total_drag_n: float
    components: list[ComponentContribution]


class PitotProbeRequest(AeroSetupRequest):
    x_m: float = Field(default=-2.35, ge=-3.8, le=3.2, description="Longitudinal tunnel coordinate in meters (+X nose)")
    y_m: float = Field(default=0.42, ge=0.02, le=1.8, description="Vertical height above rolling road in meters")
    z_m: float = Field(default=0.45, ge=-1.5, le=1.5, description="Lateral spanwise coordinate in meters")


class PitotProbeResponse(BaseModel):
    x_m: float
    y_m: float
    z_m: float
    freestream_velocity_ms: float
    local_velocity_ms: float
    local_velocity_kmh: float
    velocity_ratio: float
    local_cp: float
    total_pressure_loss_pa: float
    turbulence_intensity_pct: float
    vorticity_s_inv: float
    wake_zone: WakeZoneType


class OptimizeAeroRequest(AeroSetupRequest):
    circuit_id: CircuitId = Field(default="silverstone")
    objective: OptimizeObjective = Field(default="MAX_LD")
    balance_min_pct: float = Field(default=43.5, ge=35.0, le=55.0)
    balance_max_pct: float = Field(default=46.5, ge=35.0, le=55.0)
    min_ride_height_mm: float = Field(default=18.5, ge=15.0, le=45.0)
    max_porpoising_index: float = Field(default=40.0, ge=5.0, le=100.0)
    min_cl: float = Field(default=2.5, ge=0.5, le=6.0)
    max_cd: float = Field(default=1.45, ge=0.3, le=2.5)


class ParetoCandidate(BaseModel):
    front_wing_deg: float
    rear_wing_deg: float
    ride_height_mm: float
    rake_deg: float
    cl_total: float
    cd_total: float
    l_over_d: float
    front_balance_pct: float
    porpoising_index: float
    predicted_lap_s: float


class OptimizeAeroResponse(BaseModel):
    objective: OptimizeObjective
    circuit_id: CircuitId
    feasible_count: int
    evaluated_count: int
    constraints_relaxed: bool
    optimal_setup: AeroSetupRequest
    optimal_aero: AeroEvaluateResponse
    optimal_lap_s: float
    baseline_lap_s: float
    delta_cl: float
    delta_cd: float
    delta_l_over_d: float
    delta_lap_s: float
    pareto_frontier: list[ParetoCandidate]
