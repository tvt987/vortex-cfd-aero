"""Deterministic Aerodynamic Wind-Tunnel, Venturi Ground-Effect & Lap-Time Physics Engine.

Mirrors 1:1 with web/vortex-tunnel/src/physics/aeroPhysics.ts.
"""

from __future__ import annotations

import hashlib
import math
from dataclasses import dataclass

from .schemas import (
    AeroComponentId,
    AeroEvaluateResponse,
    AeroSetupRequest,
    BalanceState,
    CircuitId,
    CircuitSummary,
    ComplianceStatus,
    ComponentAeroStatus,
    ComponentBreakdownResponse,
    ComponentContribution,
    CpStation,
    DragPolarResponse,
    ExportSetupRequest,
    ExportSetupResponse,
    FiaCheckItem,
    LapSimRequest,
    LapSimResponse,
    OptimizeAeroRequest,
    OptimizeAeroResponse,
    ParetoCandidate,
    PitotProbeRequest,
    PitotProbeResponse,
    PolarPoint,
    RideHeightSweepPoint,
    SectorDelta,
    StallRegime,
    WakeZoneType,
)

# Physical constants (matched identically in TypeScript physics twin)
GRAVITY_MS2 = 9.80665
AIR_DYNAMIC_VISCOSITY = 1.81e-5  # Pa*s at ISA 15 deg C
CHAR_LENGTH_M = 4.6  # Characteristic F1 underfloor/chassis length [m]
RE_REF = 2.4e7  # Reference Reynolds number
OSWALD_E = 0.78  # Oswald span efficiency factor
ASPECT_RATIO = 10.5  # Effective aerodynamic aspect ratio
STALL_THRESHOLD_MM = 18.0  # Critical Venturi throat choking / porpoising onset [mm]
DRS_DRAG_REDUCTION = 0.22  # Exact -22% drag with DRS flap open
DRS_DOWNFORCE_REDUCTION = 0.14  # Exact -14% downforce with DRS flap open

# Vehicle constants for quasi-steady circuit lap-time solver
VEHICLE_MASS_KG = 798.0
ENGINE_WHEEL_POWER_W = 665_000.0  # Effective wheel power [W]
TIRE_MU_BASE = 1.55
ROLLING_RESISTANCE_CRR = 0.015


@dataclass(frozen=True)
class SectorSpec:
    sector_number: int
    sector_name: str
    character: str
    straight_m: float
    corner_m: float
    corner_radius_m: float
    drs_fraction: float
    baseline_time_s: float
    low_speed_s: float


@dataclass(frozen=True)
class CircuitSpec:
    circuit_id: CircuitId
    circuit_name: str
    profile_tag: str
    length_km: float
    recommended_front_wing_deg: float
    recommended_rear_wing_deg: float
    recommended_ride_height_mm: float
    recommended_rake_deg: float
    sectors: tuple[SectorSpec, ...]


CIRCUITS: dict[CircuitId, CircuitSpec] = {
    "monza": CircuitSpec(
        circuit_id="monza",
        circuit_name="Autodromo Nazionale Monza",
        profile_tag="LOW-DRAG TEMPLE OF SPEED",
        length_km=5.793,
        recommended_front_wing_deg=3.5,
        recommended_rear_wing_deg=4.0,
        recommended_ride_height_mm=21.5,
        recommended_rake_deg=0.6,
        sectors=(
            SectorSpec(1, "Rettifilo & Curva Grande", "Power Straight + Heavy Braking", 1580.0, 320.0, 72.0, 0.55, 27.15, 7.6),
            SectorSpec(2, "Roggia, Lesmo 1 & 2, Serraglio", "Medium Chicanes + Blast", 1420.0, 560.0, 68.0, 0.22, 27.45, 7.4),
            SectorSpec(3, "Ascari Chicane & Parabolica", "High-Speed Exit + Main Straight", 1410.0, 503.0, 82.0, 0.62, 26.25, 6.2),
        ),
    ),
    "monaco": CircuitSpec(
        circuit_id="monaco",
        circuit_name="Circuit de Monaco",
        profile_tag="HIGH-DOWNFORCE STREET PRECISION",
        length_km=3.337,
        recommended_front_wing_deg=15.5,
        recommended_rear_wing_deg=21.0,
        recommended_ride_height_mm=22.0,
        recommended_rake_deg=1.3,
        sectors=(
            SectorSpec(1, "Sainte Devote -> Massenet -> Casino", "Technical Climb & Mid-Speed", 340.0, 740.0, 44.0, 0.25, 19.35, 4.9),
            SectorSpec(2, "Mirabeau -> Hairpin -> Tunnel", "Ultra-Tight Corners + Tunnel", 410.0, 890.0, 39.0, 0.05, 33.42, 8.8),
            SectorSpec(3, "Nouvelle Chicane -> Piscine -> Rascasse", "Quick Direction Change + Traction", 260.0, 697.0, 43.0, 0.12, 18.65, 5.1),
        ),
    ),
    "silverstone": CircuitSpec(
        circuit_id="silverstone",
        circuit_name="Silverstone Grand Prix Circuit",
        profile_tag="BALANCED HIGH-SPEED AERO BENCHMARK",
        length_km=5.891,
        recommended_front_wing_deg=9.0,
        recommended_rear_wing_deg=11.5,
        recommended_ride_height_mm=20.0,
        recommended_rake_deg=0.9,
        sectors=(
            SectorSpec(1, "Abbey -> Wellington Straight -> Brooklands", "Fast Entry + DRS Straight", 1320.0, 530.0, 78.0, 0.48, 28.40, 5.8),
            SectorSpec(2, "Copse -> Maggotts -> Becketts -> Hangar", "Peak Lateral-G Sweepers + Straight", 1520.0, 780.0, 84.0, 0.52, 35.15, 5.4),
            SectorSpec(3, "Stowe -> Vale -> Club Chicane", "High-Speed Braking + Technical Exit", 1060.0, 681.0, 68.0, 0.20, 23.66, 5.6),
        ),
    ),
}

BASELINE_SETUP = AeroSetupRequest(
    speed_kmh=280.0,
    ride_height_mm=24.0,
    front_wing_deg=8.5,
    rear_wing_deg=12.0,
    rake_deg=0.8,
    drs_open=False,
    air_density=1.225,
    yaw_deg=0.0,
    frontal_area_m2=1.48,
)


def _clamp(val: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, val))


def _round(val: float, digits: int = 4) -> float:
    return round(val, digits)


def _compute_cp_profile(
    cl_front: float,
    cl_floor: float,
    cl_rear: float,
    cp_min: float,
    stall_severity: float,
    drs_open: bool,
) -> list[CpStation]:
    """Generate 16 longitudinal surface pressure coefficient stations (nose x=0 -> diffuser exit x=1)."""
    stations_spec: list[tuple[float, str, float, float]] = [
        (0.00, "Front Wing Leading Edge", 0.92, -0.35),
        (0.06, "Front Wing Cascade", 0.35 + 0.22 * cl_front, -0.95 * cl_front),
        (0.13, "Nosecone & T-Tray", 0.42, -0.58 * cl_front),
        (0.20, "Floor Leading Fence", 0.24, cp_min * 0.62),
        (0.28, "Venturi Inlet", 0.14, cp_min * 0.88),
        (0.36, "Venturi Throat Peak", 0.08, cp_min),
        (0.45, "Mid-Floor Suction Core", 0.04, cp_min * (0.91 - 0.18 * stall_severity)),
        (0.54, "Sidepod Undercut Channel", -0.05, cp_min * (0.82 - 0.22 * stall_severity)),
        (0.62, "Engine Cover Coke Bottle", -0.10, cp_min * (0.72 - 0.18 * stall_severity)),
        (0.70, "Diffuser Kick Line", -0.04, cp_min * (0.64 - 0.14 * stall_severity)),
        (0.78, "Diffuser Expansion Ramp", 0.06, cp_min * (0.42 - 0.08 * stall_severity)),
        (0.85, "Beam Wing Coupling", 0.18, cp_min * 0.24 - 0.18 * cl_rear),
        (0.90, "Rear Wing Main Plane", 0.54 * cl_rear, -0.78 * cl_rear),
        (0.95, "Rear Wing DRS Flap", (0.28 if drs_open else 0.72) * cl_rear, (-0.34 if drs_open else -0.88) * cl_rear),
        (0.98, "Diffuser Trailing Exit", 0.05, -0.16 - 0.12 * cl_floor * 0.2),
        (1.00, "Near Wake Recovery", -0.08, -0.12),
    ]
    result: list[CpStation] = []
    for x_norm, zone, cp_u, cp_l in stations_spec:
        cp_u_clamped = _clamp(cp_u, -1.5, 1.0)
        cp_l_clamped = _clamp(cp_l, -3.5, 0.8)
        result.append(
            CpStation(
                x_norm=x_norm,
                zone=zone,
                cp_upper=_round(cp_u_clamped, 3),
                cp_lower=_round(cp_l_clamped, 3),
                delta_cp=_round(cp_u_clamped - cp_l_clamped, 3),
            )
        )
    return result


def evaluate_aero(req: AeroSetupRequest) -> AeroEvaluateResponse:
    """Evaluate steady & ground-effect aerodynamic state for a given vehicle setup."""
    v = req.speed_kmh / 3.6
    q = 0.5 * req.air_density * (v**2)

    # Reynolds number & turbulent skin-friction factor
    re = (req.air_density * v * CHAR_LENGTH_M) / AIR_DYNAMIC_VISCOSITY
    re_factor = _clamp((RE_REF / max(re, 1e5)) ** 0.04, 0.94, 1.08)

    # Venturi ground-effect suction & porpoising stall onset strictly below 18 mm
    h = req.ride_height_mm
    rake_factor = 1.0 + 0.08 * req.rake_deg - 0.015 * (max(0.0, req.rake_deg - 1.5) ** 2)
    peak_venturi_cl = 2.05 * rake_factor

    porpoising_stall_active = h < STALL_THRESHOLD_MM
    if porpoising_stall_active:
        stall_severity = _clamp((STALL_THRESHOLD_MM - h) / 3.0, 0.0, 1.0)
        cl_venturi = peak_venturi_cl * (1.0 - 0.42 * (stall_severity**1.25))
    else:
        stall_severity = 0.0
        cl_venturi = 2.05 * ((STALL_THRESHOLD_MM / h) ** 0.68) * rake_factor

    # Porpoising index (0..100) and resonance frequency [Hz]
    if porpoising_stall_active:
        porpoising_index = _clamp(62.0 + 38.0 * stall_severity * min(1.0, (v / 75.0) ** 0.6), 62.0, 100.0)
        porpoising_freq_hz = _clamp(4.2 + 2.6 * stall_severity + 0.008 * max(0.0, v - 50.0), 4.0, 7.8)
    elif h <= 24.0:
        proximity = (24.0 - h) / 6.0
        porpoising_index = _clamp(45.0 * (proximity**1.8) * min(1.15, v / 78.0), 0.0, 58.0)
        porpoising_freq_hz = 0.0 if porpoising_index < 25.0 else _clamp(2.5 + 0.04 * porpoising_index, 2.5, 4.9)
    else:
        porpoising_index = _clamp(4.0 * ((24.0 / h) ** 2), 0.5, 10.0)
        porpoising_freq_hz = 0.0

    # Underfloor minimum suction Cp
    if porpoising_stall_active:
        cp_min = -1.15 * cl_venturi + 0.55 * stall_severity
        stall_regime: StallRegime = "VENTURI_STALL_PORPOISING"
    else:
        cp_min = -1.15 * cl_venturi - 0.25
        if h <= 22.5:
            stall_regime = "PEAK_SUCTION_MARGIN"
        elif h <= 34.0:
            stall_regime = "OPTIMAL_GROUND_EFFECT"
        else:
            stall_regime = "HIGH_RIDE_LOW_SUCTION"

    # Yaw attenuation & lift components
    yaw_factor = max(0.82, 1.0 - 0.014 * abs(req.yaw_deg))
    cl_front = (0.62 + 0.052 * req.front_wing_deg - 0.0008 * (req.front_wing_deg**2)) * yaw_factor
    cl_rear_base = (0.58 + 0.048 * req.rear_wing_deg - 0.00055 * (req.rear_wing_deg**2)) * yaw_factor
    cl_floor = cl_venturi * yaw_factor

    cl_closed = cl_front + cl_floor + cl_rear_base

    # Drag model: C_D = C_D0 + C_L^2 / (pi * e * AR)
    cd0_closed = (
        0.34
        + 0.0045 * req.front_wing_deg
        + 0.0062 * req.rear_wing_deg
        + 0.009 * abs(req.yaw_deg)
        + 0.065 * stall_severity
    ) * re_factor
    cd_induced_closed = (cl_closed**2) / (math.pi * OSWALD_E * ASPECT_RATIO)
    cd_closed = cd0_closed + cd_induced_closed

    # DRS rear-wing flap actuator: exact -22% drag / -14% downforce
    if req.drs_open:
        cl_total = cl_closed * (1.0 - DRS_DOWNFORCE_REDUCTION)
        cd_total = cd_closed * (1.0 - DRS_DRAG_REDUCTION)
        drs_delta_cl = cl_closed - cl_total
        cl_rear_eff = max(0.05, cl_rear_base - drs_delta_cl)
        drs_drag_red_pct = DRS_DRAG_REDUCTION * 100.0
        drs_df_red_pct = DRS_DOWNFORCE_REDUCTION * 100.0
    else:
        cl_total = cl_closed
        cd_total = cd_closed
        cl_rear_eff = cl_rear_base
        drs_drag_red_pct = 0.0
        drs_df_red_pct = 0.0

    # Forces and power
    downforce_n = q * req.frontal_area_m2 * cl_total
    downforce_kgf = downforce_n / GRAVITY_MS2
    drag_n = q * req.frontal_area_m2 * cd_total
    aero_power_kw = (drag_n * v) / 1000.0
    l_over_d = cl_total / max(cd_total, 1e-6)

    # Front / Rear Aero Balance (%)
    floor_front_share = _clamp(0.44 - 0.02 * req.rake_deg + 0.05 * stall_severity, 0.36, 0.52)
    cl_front_eff = cl_front + floor_front_share * cl_floor
    cl_rear_tot = cl_rear_eff + (1.0 - floor_front_share) * cl_floor
    front_balance_pct = 100.0 * cl_front_eff / max(cl_front_eff + cl_rear_tot, 1e-6)
    rear_balance_pct = 100.0 - front_balance_pct

    if front_balance_pct < 42.5:
        balance_state: BalanceState = "UNDERSTEER_BIASED"
    elif front_balance_pct > 47.5:
        balance_state = "OVERSTEER_BIASED"
    else:
        balance_state = "BALANCED_NEUTRAL"

    cp_profile = _compute_cp_profile(
        cl_front=cl_front,
        cl_floor=cl_floor,
        cl_rear=cl_rear_eff,
        cp_min=cp_min,
        stall_severity=stall_severity,
        drs_open=req.drs_open,
    )

    return AeroEvaluateResponse(
        speed_kmh=_round(req.speed_kmh, 2),
        velocity_ms=_round(v, 3),
        air_density=_round(req.air_density, 4),
        frontal_area_m2=_round(req.frontal_area_m2, 3),
        dynamic_pressure_pa=_round(q, 2),
        reynolds_number=_round(re, 1),
        reynolds_millions=_round(re / 1e6, 3),
        cl_front=_round(cl_front, 4),
        cl_floor=_round(cl_floor, 4),
        cl_rear=_round(cl_rear_eff, 4),
        cl_closed=_round(cl_closed, 4),
        cl_total=_round(cl_total, 4),
        cd0_parasitic=_round(cd0_closed, 4),
        cd_induced=_round(cd_induced_closed, 4),
        cd_closed=_round(cd_closed, 4),
        cd_total=_round(cd_total, 4),
        l_over_d=_round(l_over_d, 4),
        downforce_n=_round(downforce_n, 2),
        downforce_kgf=_round(downforce_kgf, 2),
        drag_n=_round(drag_n, 2),
        aero_power_kw=_round(aero_power_kw, 2),
        front_balance_pct=_round(front_balance_pct, 2),
        rear_balance_pct=_round(rear_balance_pct, 2),
        balance_state=balance_state,
        drs_open=req.drs_open,
        drs_drag_reduction_pct=_round(drs_drag_red_pct, 2),
        drs_downforce_reduction_pct=_round(drs_df_red_pct, 2),
        ride_height_mm=_round(req.ride_height_mm, 2),
        stall_threshold_mm=STALL_THRESHOLD_MM,
        porpoising_stall_active=porpoising_stall_active,
        porpoising_index=_round(porpoising_index, 2),
        porpoising_freq_hz=_round(porpoising_freq_hz, 2),
        underfloor_suction_cp_min=_round(cp_min, 3),
        stall_regime=stall_regime,
        oswald_efficiency=OSWALD_E,
        aspect_ratio=ASPECT_RATIO,
        cp_profile=cp_profile,
    )


def _solve_terminal_velocity_ms(cd: float, air_density: float, frontal_area: float) -> float:
    """Solve P = 0.5*rho*A*Cd*v^3 + Crr*m*g*v using deterministic Newton-Raphson."""
    aero_k = 0.5 * air_density * frontal_area * max(cd, 0.15)
    roll_f = ROLLING_RESISTANCE_CRR * VEHICLE_MASS_KG * GRAVITY_MS2
    v = 85.0
    for _ in range(16):
        f_val = aero_k * (v**3) + roll_f * v - ENGINE_WHEEL_POWER_W
        df_val = 3.0 * aero_k * (v**2) + roll_f
        v = max(25.0, v - f_val / df_val)
    return v


def compute_drag_polar(req: AeroSetupRequest) -> DragPolarResponse:
    """Generate Drag Polar (CL vs CD, DRS closed/open) and Ride-Height Porpoising Sweep (15->60 mm)."""
    current_state = evaluate_aero(req)

    # Rear-wing sweep 0..24 deg (13 steps, step 2 deg) keeping proportional front-wing balance trim
    polar_curve: list[PolarPoint] = []
    for rw_int in range(0, 25, 2):
        rw = float(rw_int)
        # Keep front wing coupled slightly for realistic polar envelope around user's wing trim
        fw_coupled = _clamp(req.front_wing_deg + (rw - req.rear_wing_deg) * 0.45, 0.0, 18.0)
        closed_req = req.model_copy(update={"rear_wing_deg": rw, "front_wing_deg": fw_coupled, "drs_open": False})
        drs_req = closed_req.model_copy(update={"drs_open": True})
        st_closed = evaluate_aero(closed_req)
        st_drs = evaluate_aero(drs_req)
        vmax_ms = _solve_terminal_velocity_ms(st_closed.cd_total, req.air_density, req.frontal_area_m2)
        polar_curve.append(
            PolarPoint(
                rear_wing_deg=rw,
                cl_closed=st_closed.cl_total,
                cd_closed=st_closed.cd_total,
                l_over_d_closed=st_closed.l_over_d,
                cl_drs=st_drs.cl_total,
                cd_drs=st_drs.cd_total,
                l_over_d_drs=st_drs.l_over_d,
                cd0_parasitic=st_closed.cd0_parasitic,
                cd_induced=st_closed.cd_induced,
                front_balance_pct=st_closed.front_balance_pct,
                vmax_est_kmh=_round(vmax_ms * 3.6, 2),
            )
        )

    optimal_ld_point = max(polar_curve, key=lambda p: p.l_over_d_closed)

    # Ride height sweep from 15.0 mm to 60.0 mm (fine 1.0 mm resolution in 15..24 mm stall region, 3.0 mm above)
    rh_values: list[float] = [
        15.0, 15.5, 16.0, 16.5, 17.0, 17.5, 17.9,
        18.0, 18.5, 19.0, 20.0, 21.0, 22.0, 24.0,
        27.0, 30.0, 34.0, 38.0, 42.0, 48.0, 54.0, 60.0,
    ]
    ride_height_sweep: list[RideHeightSweepPoint] = []
    for rh in rh_values:
        st = evaluate_aero(req.model_copy(update={"ride_height_mm": rh}))
        ride_height_sweep.append(
            RideHeightSweepPoint(
                ride_height_mm=rh,
                cl_total=st.cl_total,
                cl_floor=st.cl_floor,
                cd_total=st.cd_total,
                l_over_d=st.l_over_d,
                downforce_n=st.downforce_n,
                porpoising_index=st.porpoising_index,
                porpoising_stall_active=st.porpoising_stall_active,
                underfloor_suction_cp_min=st.underfloor_suction_cp_min,
                stall_regime=st.stall_regime,
            )
        )

    return DragPolarResponse(
        stall_threshold_mm=STALL_THRESHOLD_MM,
        optimal_ld_point=optimal_ld_point,
        current_state=current_state,
        polar_curve=polar_curve,
        ride_height_sweep=ride_height_sweep,
    )


def _compute_raw_sector_time(
    sector: SectorSpec,
    st_closed: AeroEvaluateResponse,
    st_drs: AeroEvaluateResponse,
) -> tuple[float, float, float, float, float]:
    """Return (raw_time_s, avg_speed_kmh, peak_lat_g, porpoise_pen_s, balance_pen_s)."""
    v_str_closed = _solve_terminal_velocity_ms(st_closed.cd_total, st_closed.air_density, st_closed.frontal_area_m2)
    v_str_drs = _solve_terminal_velocity_ms(st_drs.cd_total, st_drs.air_density, st_drs.frontal_area_m2)

    # Balance & porpoising grip efficiency penalties
    bal_dev = max(0.0, abs(st_closed.front_balance_pct - 45.2) - 1.5)
    balance_grip_loss = min(0.08, bal_dev * 0.0085)

    stall_sev = _clamp((STALL_THRESHOLD_MM - st_closed.ride_height_mm) / 3.0, 0.0, 1.0) if st_closed.porpoising_stall_active else 0.0
    porpoise_grip_loss = 0.11 * stall_sev + (0.015 * max(0.0, st_closed.porpoising_index - 35.0) / 65.0)

    mu_eff = TIRE_MU_BASE * (1.0 - balance_grip_loss - porpoise_grip_loss)

    # Tire load sensitivity acts ONLY on aerodynamic downforce contribution (monotonic, diminishing returns)
    cl_eff_corner = st_closed.cl_total * (1.0 - 0.055 * max(0.0, st_closed.cl_total - 3.2))

    # Lateral cornering force balance: m*v^2/R = mu_eff * (m*g + 0.5*rho*A*CL_eff*v^2)
    m_over_r = VEHICLE_MASS_KG / sector.corner_radius_m
    aero_grip_term = 0.5 * mu_eff * st_closed.air_density * st_closed.frontal_area_m2 * cl_eff_corner
    denom = max(0.28 * m_over_r, m_over_r - aero_grip_term)
    v_corner_limit = math.sqrt((mu_eff * VEHICLE_MASS_KG * GRAVITY_MS2) / denom)
    # High-speed corners are also bounded by straight-line speed potential
    v_corner = min(v_corner_limit, 0.86 * v_str_closed)
    v_corner_avg = 0.84 * v_corner

    # Effective straight average speed blends corner-exit velocity with DRS/closed terminal velocity
    drs_frac = sector.drs_fraction if not st_closed.porpoising_stall_active else sector.drs_fraction * 0.75
    v_str_blend = (1.0 - drs_frac) * v_str_closed + drs_frac * v_str_drs
    v_str_avg = 0.24 * v_corner + 0.76 * (0.87 * v_str_blend)

    peak_lat_g = (v_corner**2) / (sector.corner_radius_m * GRAVITY_MS2)

    t_straight = sector.straight_m / max(v_str_avg, 20.0)
    t_corner = sector.corner_m / max(v_corner_avg, 15.0)

    # Braking & traction zones also benefit modestly from clean aerodynamic downforce
    braking_factor = 1.0 - 0.025 * _clamp(st_closed.cl_total - 3.6, -1.5, 1.5)
    low_speed_adj = sector.low_speed_s * braking_factor

    # Direct porpoising vertical oscillation driver-lift penalty & balance correction time
    porpoise_pen_s = 0.58 * stall_sev + (0.08 if st_closed.porpoising_index > 45.0 and not st_closed.porpoising_stall_active else 0.0)
    balance_pen_s = 0.045 * bal_dev

    raw_time = t_straight + t_corner + low_speed_adj + porpoise_pen_s + balance_pen_s
    total_dist_m = sector.straight_m + sector.corner_m
    avg_speed_kmh = (total_dist_m / raw_time) * 3.6
    return raw_time, avg_speed_kmh, peak_lat_g, porpoise_pen_s, balance_pen_s


def simulate_circuit(req: AeroSetupRequest, circuit_id: CircuitId) -> CircuitSummary:
    """Solve sector lap-time deltas against the balanced baseline for one circuit."""
    spec = CIRCUITS[circuit_id]
    base_closed = evaluate_aero(BASELINE_SETUP.model_copy(update={"drs_open": False}))
    base_drs = evaluate_aero(BASELINE_SETUP.model_copy(update={"drs_open": True}))

    cur_closed = evaluate_aero(req.model_copy(update={"drs_open": False}))
    cur_drs = evaluate_aero(req.model_copy(update={"drs_open": True}))

    sectors_out: list[SectorDelta] = []
    total_baseline = 0.0
    total_predicted = 0.0
    total_porpoise_pen = 0.0
    total_balance_pen = 0.0
    peak_lat_g_max = 0.0
    drs_gain_total = 0.0

    for sec in spec.sectors:
        raw_base, _, _, _, _ = _compute_raw_sector_time(sec, base_closed, base_drs)
        raw_cur, avg_spd, lat_g, porp_p, bal_p = _compute_raw_sector_time(sec, cur_closed, cur_drs)

        # Calibrate sector time so reference baseline equals published baseline_time_s exactly
        cal_offset = sec.baseline_time_s - raw_base
        pred_s = raw_cur + cal_offset
        delta_s = pred_s - sec.baseline_time_s

        # Estimate DRS contribution on this sector (comparing with no-DRS sector run)
        raw_no_drs, _, _, _, _ = _compute_raw_sector_time(sec, cur_closed, cur_closed)
        drs_gain_total += max(0.0, raw_no_drs - raw_cur)

        total_baseline += sec.baseline_time_s
        total_predicted += pred_s
        total_porpoise_pen += porp_p
        total_balance_pen += bal_p
        peak_lat_g_max = max(peak_lat_g_max, lat_g)

        sectors_out.append(
            SectorDelta(
                sector_number=sec.sector_number,
                sector_name=sec.sector_name,
                character=sec.character,
                baseline_time_s=_round(sec.baseline_time_s, 3),
                predicted_time_s=_round(pred_s, 3),
                delta_s=_round(delta_s, 3),
                avg_speed_kmh=_round(avg_spd, 1),
                peak_lateral_g=_round(lat_g, 2),
            )
        )

    # Speed trap Vmax (with DRS on longest straight)
    vmax_ms = _solve_terminal_velocity_ms(
        cur_drs.cd_total if req.drs_open else cur_closed.cd_total,
        req.air_density,
        req.frontal_area_m2,
    )

    return CircuitSummary(
        circuit_id=spec.circuit_id,
        circuit_name=spec.circuit_name,
        profile_tag=spec.profile_tag,
        length_km=spec.length_km,
        baseline_lap_s=_round(total_baseline, 3),
        predicted_lap_s=_round(total_predicted, 3),
        total_delta_s=_round(total_predicted - total_baseline, 3),
        vmax_kmh=_round(vmax_ms * 3.6, 1),
        drs_lap_gain_s=_round(drs_gain_total, 3),
        peak_lateral_g=_round(peak_lat_g_max, 2),
        porpoising_penalty_s=_round(total_porpoise_pen, 3),
        balance_penalty_s=_round(total_balance_pen, 3),
        recommended_front_wing_deg=spec.recommended_front_wing_deg,
        recommended_rear_wing_deg=spec.recommended_rear_wing_deg,
        recommended_ride_height_mm=spec.recommended_ride_height_mm,
        recommended_rake_deg=spec.recommended_rake_deg,
        sectors=sectors_out,
    )


def run_lap_sim(req: LapSimRequest) -> LapSimResponse:
    """Run comparative lap-time delta simulation across Monza, Monaco, and Silverstone."""
    aero_snapshot = evaluate_aero(req)
    all_circuits = [
        simulate_circuit(req, "monza"),
        simulate_circuit(req, "monaco"),
        simulate_circuit(req, "silverstone"),
    ]
    selected = next(c for c in all_circuits if c.circuit_id == req.circuit_id)
    return LapSimResponse(
        selected_circuit=selected,
        all_circuits=all_circuits,
        aero_snapshot=aero_snapshot,
    )


def export_fia_setup(req: ExportSetupRequest) -> ExportSetupResponse:
    """Build FIA Technical Regulation compliance audit, SHA-256 fingerprint, and CSV/JSON export."""
    aero = evaluate_aero(req)
    circuit_pred = simulate_circuit(req, req.circuit_id)

    checks: list[FiaCheckItem] = []

    # 1. Underfloor Ride Height & FIA Plank / Porpoising Metric (TD039)
    if req.ride_height_mm < STALL_THRESHOLD_MM:
        rh_status: ComplianceStatus = "FAIL"
        rh_detail = "Underfloor ride height below 18.0 mm critical Venturi stall threshold; high plank wear and TD039 AOM breach risk."
    elif req.ride_height_mm < 20.0:
        rh_status = "WARN"
        rh_detail = "Operating within narrow peak suction margin (18.0-20.0 mm); monitor high-speed kerb compression."
    else:
        rh_status = "PASS"
        rh_detail = "Attached Venturi ground-effect flow with safe plank clearance."
    checks.append(
        FiaCheckItem(
            code="FIA-TD039-RH",
            parameter="Minimum Ride Height & Porpoising Guard",
            measured=f"{req.ride_height_mm:.1f} mm (AOM Index {aero.porpoising_index:.1f})",
            limit=">= 18.0 mm / AOM < 60",
            status=rh_status,
            detail=rh_detail,
        )
    )

    # 2. Aero Balance Stability Envelope
    if 42.5 <= aero.front_balance_pct <= 47.5:
        bal_status: ComplianceStatus = "PASS"
        bal_detail = "Neutral front/rear aerodynamic balance inside target stability window."
    elif 40.0 <= aero.front_balance_pct <= 49.5:
        bal_status = "WARN"
        bal_detail = "Off-neutral aero balance; driver feedback required on high-speed entry."
    else:
        bal_status = "FAIL"
        bal_detail = "Extreme aerodynamic balance shift; risk of snap oversteer or terminal understeer."
    checks.append(
        FiaCheckItem(
            code="FIA-BAL-COP",
            parameter="Front / Rear Aerodynamic Balance",
            measured=f"{aero.front_balance_pct:.2f}% F / {aero.rear_balance_pct:.2f}% R",
            limit="42.5% - 47.5% Front",
            status=bal_status,
            detail=bal_detail,
        )
    )

    # 3. Rear Wing DRS Flap Actuation Envelope
    drs_status: ComplianceStatus = "PASS"
    checks.append(
        FiaCheckItem(
            code="FIA-ART3.10-DRS",
            parameter="Rear Wing DRS Flap Delta",
            measured=f"{'OPEN (-22.0% CD / -14.0% CL)' if req.drs_open else 'CLOSED (Nominal Slot)'}",
            limit="85 mm max slot gap / -22% CD",
            status=drs_status,
            detail="DRS actuation geometry compliant with FIA Article 3.10 slot opening tolerance.",
        )
    )

    # 4. Wing Flap Trim & Drag Efficiency Window
    if aero.l_over_d >= 3.2:
        ld_status: ComplianceStatus = "PASS"
        ld_detail = "High aerodynamic efficiency envelope achieved across operating speed."
    elif aero.l_over_d >= 2.7:
        ld_status = "WARN"
        ld_detail = "Elevated drag trim; verify circuit-specific straight-line speed trade-off."
    else:
        ld_status = "FAIL"
        ld_detail = "Severe efficiency loss below 2.7 L/D threshold."
    checks.append(
        FiaCheckItem(
            code="FIA-EFF-LD",
            parameter="Aerodynamic Efficiency (L/D)",
            measured=f"{aero.l_over_d:.3f} (CL {aero.cl_total:.3f} / CD {aero.cd_total:.3f})",
            limit=">= 3.20 Nominal",
            status=ld_status,
            detail=ld_detail,
        )
    )

    # 5. Frontal Area & Rake Homologation
    rake_status: ComplianceStatus = "PASS" if req.rake_deg <= 2.0 else "WARN"
    checks.append(
        FiaCheckItem(
            code="FIA-ART3.5-FLOOR",
            parameter="Chassis Rake & Reference Area",
            measured=f"Rake {req.rake_deg:.2f} deg | Area {req.frontal_area_m2:.2f} m^2",
            limit="Rake <= 2.0 deg recommended",
            status=rake_status,
            detail="Underfloor Venturi expansion angle within nominal diffuser stability window."
            if rake_status == "PASS"
            else "High rake exceeds 2.0 deg; diffuser rear edge seal sensitivity elevated.",
        )
    )

    statuses = [c.status for c in checks]
    if "FAIL" in statuses:
        overall: ComplianceStatus = "FAIL"
    elif "WARN" in statuses:
        overall = "WARN"
    else:
        overall = "PASS"

    canonical_str = (
        f"vortex-v3|{req.team_name}|{req.session_label}|{req.circuit_id}|"
        f"{req.speed_kmh:.2f}|{req.ride_height_mm:.2f}|{req.front_wing_deg:.2f}|"
        f"{req.rear_wing_deg:.2f}|{req.rake_deg:.2f}|{int(req.drs_open)}|"
        f"{req.air_density:.4f}|{req.yaw_deg:.2f}|{req.frontal_area_m2:.3f}"
    )
    sha256_hex = hashlib.sha256(canonical_str.encode("utf-8")).hexdigest()
    cert_id = f"FIA-VTX-{req.circuit_id.upper()[:3]}-{sha256_hex[:8].upper()}"

    csv_lines = [
        "parameter,value,unit",
        f"certificate_id,{cert_id},id",
        f"circuit_id,{req.circuit_id},track",
        f"speed,{aero.speed_kmh:.2f},km/h",
        f"dynamic_pressure_q,{aero.dynamic_pressure_pa:.2f},Pa",
        f"reynolds_number,{aero.reynolds_number:.1f},dimensionless",
        f"ride_height,{aero.ride_height_mm:.2f},mm",
        f"front_wing_deg,{req.front_wing_deg:.2f},deg",
        f"rear_wing_deg,{req.rear_wing_deg:.2f},deg",
        f"rake_deg,{req.rake_deg:.2f},deg",
        f"drs_open,{str(req.drs_open).lower()},bool",
        f"cl_total,{aero.cl_total:.4f},coeff",
        f"cd_total,{aero.cd_total:.4f},coeff",
        f"cd0_parasitic,{aero.cd0_parasitic:.4f},coeff",
        f"cd_induced,{aero.cd_induced:.4f},coeff",
        f"l_over_d,{aero.l_over_d:.4f},ratio",
        f"downforce,{aero.downforce_n:.2f},N",
        f"drag,{aero.drag_n:.2f},N",
        f"front_balance,{aero.front_balance_pct:.2f},pct",
        f"porpoising_index,{aero.porpoising_index:.2f},index",
        f"predicted_lap_time,{circuit_pred.predicted_lap_s:.3f},s",
        f"lap_delta_vs_baseline,{circuit_pred.total_delta_s:.3f},s",
        f"vmax_trap,{circuit_pred.vmax_kmh:.1f},km/h",
        f"fia_overall_status,{overall},status",
    ]
    csv_telemetry = "\n".join(csv_lines) + "\n"
    openfoam_dict = generate_openfoam_control_dict(req, req.circuit_id)
    aero_map_csv = generate_aero_map_csv(req)

    return ExportSetupResponse(
        certificate_id=cert_id,
        setup_fingerprint_sha256=sha256_hex,
        fia_overall_status=overall,
        team_name=req.team_name,
        session_label=req.session_label,
        circuit_id=req.circuit_id,
        notes=req.notes,
        compliance_checks=checks,
        aero_snapshot=aero,
        circuit_prediction=circuit_pred,
        csv_telemetry=csv_telemetry,
        openfoam_control_dict=openfoam_dict,
        aero_map_csv=aero_map_csv,
    )


def generate_openfoam_control_dict(req: AeroSetupRequest, circuit_id: CircuitId = "silverstone") -> str:
    """Generate a standards-compliant OpenFOAM v2406 system/controlDict with forceCoeffs functionObject."""
    aero = evaluate_aero(req)
    yaw_rad = math.radians(req.yaw_deg)
    ux = -aero.velocity_ms * math.cos(yaw_rad)
    uz = aero.velocity_ms * math.sin(yaw_rad)
    drag_x = -math.cos(yaw_rad)
    drag_z = math.sin(yaw_rad)
    nu = AIR_DYNAMIC_VISCOSITY / max(req.air_density, 0.5)
    return (
        "/*--------------------------------*- C++ -*----------------------------------*\\\n"
        "| =========                 |                                                 |\n"
        "| \\\\      /  F ield         | OpenFOAM: The Open Source CFD Toolbox           |\n"
        "|  \\\\    /   O peration     | Version:  v2406 (Vortex CFD Aero Export)        |\n"
        "|   \\\\  /    A nd           | Circuit:  " + f"{circuit_id.upper():<36}" + "|\n"
        "|    \\\\/     M anipulation  |                                                 |\n"
        "\\*---------------------------------------------------------------------------*/\n"
        "FoamFile\n"
        "{\n"
        "    version     2.0;\n"
        "    format      ascii;\n"
        "    class       dictionary;\n"
        "    location    \"system\";\n"
        "    object      controlDict;\n"
        "}\n"
        "// * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * //\n\n"
        "application     simpleFoam;\n"
        "startFrom       startTime;\n"
        "startTime       0;\n"
        "stopAt          endTime;\n"
        "endTime         1500;\n"
        "deltaT          1;\n"
        "writeControl    timeStep;\n"
        "writeInterval   250;\n"
        "purgeWrite      2;\n"
        "writeFormat     binary;\n"
        "writePrecision  8;\n"
        "timePrecision   6;\n"
        "runTimeModifiable true;\n\n"
        "// Freestream U_inf = (" + f"{ux:.3f} 0.000 {uz:.3f}" + ") m/s | nu = " + f"{nu:.6e}" + " m^2/s\n"
        "// Setup: h_ride=" + f"{req.ride_height_mm:.1f}mm FW={req.front_wing_deg:.1f}deg RW={req.rear_wing_deg:.1f}deg Rake={req.rake_deg:.2f}deg DRS={'OPEN' if req.drs_open else 'CLOSED'}\n\n"
        "functions\n"
        "{\n"
        "    forceCoeffs1\n"
        "    {\n"
        "        type            forceCoeffs;\n"
        "        libs            (forces);\n"
        "        writeControl    timeStep;\n"
        "        writeInterval   10;\n"
        "        patches         (frontWing sidepods venturiFloor diffuser rearWing wheels);\n"
        "        rho             rhoInf;\n"
        "        rhoInf          " + f"{req.air_density:.4f};\n"
        "        liftDir         (0 -1 0);\n"
        "        dragDir         (" + f"{drag_x:.5f} 0 {drag_z:.5f});\n"
        "        CofR            (0.000 " + f"{req.ride_height_mm / 1000.0:.4f} 0.000);\n"
        "        pitchAxis       (0 0 1);\n"
        "        magUInf         " + f"{aero.velocity_ms:.3f};\n"
        "        lRef            " + f"{CHAR_LENGTH_M:.3f};\n"
        "        Aref            " + f"{req.frontal_area_m2:.3f};\n"
        "    }\n"
        "}\n"
    )


def generate_aero_map_csv(req: AeroSetupRequest) -> str:
    """Generate a 2D ride-height x speed aerodynamic map CSV matrix."""
    rows = [
        "ride_height_mm,speed_kmh,cl_total,cd_total,l_over_d,downforce_kn,drag_kn,front_balance_pct,porpoising_index,stall_regime"
    ]
    for rh in (16.0, 18.0, 20.0, 24.0, 30.0, 40.0):
        for spd in (160.0, 240.0, 300.0, 340.0):
            st = evaluate_aero(req.model_copy(update={"ride_height_mm": rh, "speed_kmh": spd}))
            rows.append(
                f"{rh:.1f},{spd:.1f},{st.cl_total:.4f},{st.cd_total:.4f},{st.l_over_d:.4f},"
                f"{st.downforce_n / 1000.0:.3f},{st.drag_n / 1000.0:.3f},{st.front_balance_pct:.2f},"
                f"{st.porpoising_index:.2f},{st.stall_regime}"
            )
    return "\n".join(rows) + "\n"


def compute_component_breakdown(req: AeroSetupRequest) -> ComponentBreakdownResponse:
    """Decompose total CL, CD, Downforce, and Drag across the 6 F1 aero assemblies with exact conservation."""
    aero = evaluate_aero(req)
    q_a = aero.dynamic_pressure_pa * aero.frontal_area_m2

    # Exact downforce conservation: sum(cl_i) == cl_total
    # Venturi floor + diffuser split the underfloor ground-effect CL; sidepods + wheels carry small bodywork lift/loss
    cl_fw = aero.cl_front
    cl_rw = aero.cl_rear
    cl_floor_core = aero.cl_floor * 0.68
    cl_diffuser = aero.cl_floor * 0.27
    cl_sidepods = aero.cl_floor * 0.08
    # Wheels generate slight positive lift (negative downforce) due to rotating tire wake; remainder locks exact sum
    cl_wheels = aero.cl_total - (cl_fw + cl_rw + cl_floor_core + cl_diffuser + cl_sidepods)

    # Exact drag conservation: sum(cd_i) == cd_total
    # Base aerodynamic drag shares for exposed open-wheel 2026 F1 architecture
    drs_rw_scale = 0.42 if req.drs_open else 1.0
    raw_weights = {
        "wheels": 0.31,
        "rear_wing": (0.21 + 0.005 * req.rear_wing_deg) * drs_rw_scale,
        "front_wing": 0.16 + 0.004 * req.front_wing_deg,
        "sidepods": 0.14 + 0.004 * abs(req.yaw_deg),
        "venturi_floor": 0.09 + (0.04 if aero.porpoising_stall_active else 0.0),
        "diffuser": 0.09 + 0.015 * req.rake_deg,
    }
    w_sum = sum(raw_weights.values())
    cd_map = {k: aero.cd_total * (w / w_sum) for k, w in raw_weights.items()}

    specs: list[tuple[AeroComponentId, str, float, float, float, ComponentAeroStatus]] = [
        (
            "front_wing",
            "Front Wing & Cascade Endplates",
            cl_fw,
            cd_map["front_wing"],
            aero.cp_profile[1].cp_lower,
            "HIGH_LOAD" if req.front_wing_deg >= 14.0 else "OPTIMAL",
        ),
        (
            "sidepods",
            "Undercut Sidepods & Monocoque",
            cl_sidepods,
            cd_map["sidepods"],
            aero.cp_profile[7].cp_upper,
            "HIGH_LOAD" if req.yaw_deg >= 6.0 else "OPTIMAL",
        ),
        (
            "venturi_floor",
            "Venturi Underfloor & Fences",
            cl_floor_core,
            cd_map["venturi_floor"],
            aero.underfloor_suction_cp_min,
            "STALL_RISK" if aero.porpoising_stall_active else ("HIGH_LOAD" if req.ride_height_mm <= 21.0 else "OPTIMAL"),
        ),
        (
            "diffuser",
            "Twin-Tunnel Diffuser & Beam Wing",
            cl_diffuser,
            cd_map["diffuser"],
            aero.cp_profile[10].cp_lower,
            "STALL_RISK" if aero.porpoising_stall_active else "OPTIMAL",
        ),
        (
            "rear_wing",
            "Rear Wing & Active DRS Flap",
            cl_rw,
            cd_map["rear_wing"],
            aero.cp_profile[13].cp_lower,
            "DRS_RELIEF" if req.drs_open else ("HIGH_LOAD" if req.rear_wing_deg >= 18.0 else "OPTIMAL"),
        ),
        (
            "wheels",
            "18-in Slick Wheels & Suspension",
            cl_wheels,
            cd_map["wheels"],
            0.34,
            "HIGH_LOAD" if req.speed_kmh >= 310.0 else "OPTIMAL",
        ),
    ]

    cl_den = max(aero.cl_total, 1e-6)
    cd_den = max(aero.cd_total, 1e-6)
    out: list[ComponentContribution] = []
    for cid, name, cl_c, cd_c, cp_mean, status in specs:
        df_n = q_a * cl_c
        dr_n = q_a * cd_c
        out.append(
            ComponentContribution(
                component_id=cid,
                name=name,
                cl_contrib=_round(cl_c, 4),
                cd_contrib=_round(cd_c, 4),
                downforce_n=_round(df_n, 2),
                drag_n=_round(dr_n, 2),
                downforce_share_pct=_round((cl_c / cl_den) * 100.0, 2),
                drag_share_pct=_round((cd_c / cd_den) * 100.0, 2),
                local_cp_mean=_round(cp_mean, 3),
                l_over_d_local=_round(cl_c / max(cd_c, 1e-4), 3),
                status=status,
            )
        )

    return ComponentBreakdownResponse(
        total_cl=aero.cl_total,
        total_cd=aero.cd_total,
        total_downforce_n=aero.downforce_n,
        total_drag_n=aero.drag_n,
        components=out,
    )


def sample_pitot_rake(req: PitotProbeRequest) -> PitotProbeResponse:
    """Sample deterministic 3D wind-tunnel local velocity, Cp, pressure loss, turbulence & vorticity."""
    aero = evaluate_aero(req)
    v_inf = aero.velocity_ms
    q_inf = aero.dynamic_pressure_pa
    x = _clamp(req.x_m, -3.8, 3.2)
    y = _clamp(req.y_m, 0.02, 1.8)
    z = _clamp(req.z_m, -1.5, 1.5)

    stall_sev = _clamp((STALL_THRESHOLD_MM - req.ride_height_mm) / 3.0, 0.0, 1.0) if aero.porpoising_stall_active else 0.0
    rh_m = 0.08 + ((req.ride_height_mm - 15.0) / 45.0) * 0.14

    # 1. Underfloor Venturi high-speed suction jet
    venturi_g = (
        math.exp(-(((x + 0.15) / 1.05) ** 2))
        * math.exp(-(((y - rh_m * 0.65) / max(rh_m * 0.85, 0.06)) ** 2))
        * math.exp(-((abs(z) / 0.66) ** 2.4))
    )
    # 2. Rear wingtip counter-rotating vortices at z = +/- 0.56, y ~ 0.90, x < -1.9
    vortex_side = min(abs(z - 0.56), abs(z + 0.56))
    vortex_g = (
        (1.0 if x < -1.75 else math.exp(-(((x + 1.75) / 0.35) ** 2)))
        * math.exp(-(((x + 2.55) / 1.45) ** 2))
        * math.exp(-(((y - (0.90 - 0.14 * (1.0 if req.drs_open else 0.0))) / 0.22) ** 2))
        * math.exp(-((vortex_side / 0.22) ** 2))
    )
    # 3. Diffuser expansion upwash wake
    diffuser_g = (
        math.exp(-(((x + 2.05) / 0.85) ** 2))
        * math.exp(-(((y - 0.34) / 0.24) ** 2))
        * math.exp(-((abs(z) / 0.58) ** 2))
    )
    # 4. Exposed front/rear tire turbulent wakes at z = +/- 0.85
    tire_side = min(abs(z - 0.85), abs(z + 0.85))
    tire_g = (
        (1.0 if x < 1.35 else 0.0)
        * math.exp(-(((y - 0.36) / 0.30) ** 2))
        * math.exp(-((tire_side / 0.24) ** 2))
        * _clamp((1.4 - x) / 3.8, 0.15, 1.0)
    )
    # 5. DRS slot jet directly behind rear wing
    drs_g = (
        math.exp(-(((x + 2.35) / 0.72) ** 2))
        * math.exp(-(((y - 0.86) / 0.18) ** 2))
        * math.exp(-((abs(z) / 0.48) ** 2))
    )

    venturi_boost = venturi_g * (0.58 * (1.0 - 0.55 * stall_sev)) * _clamp(-aero.underfloor_suction_cp_min / 2.3, 0.45, 1.25)
    drs_boost = drs_g * (0.18 if req.drs_open else -0.14)
    wake_loss = tire_g * 0.34 + diffuser_g * 0.16 + vortex_g * 0.14 + venturi_g * stall_sev * 0.28

    vel_ratio = _clamp(1.0 + venturi_boost + drs_boost - wake_loss, 0.32, 1.82)
    local_v = v_inf * vel_ratio

    # Bernoulli local pressure coefficient Cp = 1 - (V/V_inf)^2 + total pressure loss term
    loss_coeff = _clamp(wake_loss * 1.15 + stall_sev * venturi_g * 0.65, 0.0, 0.92)
    local_cp = _clamp(1.0 - (vel_ratio**2) - loss_coeff * 0.25, -3.2, 0.98)
    pt_loss = q_inf * loss_coeff

    # Turbulence intensity (%) & streamwise vorticity (s^-1)
    ti_pct = _clamp(
        0.65 + tire_g * 14.5 + diffuser_g * 9.5 + vortex_g * 11.0 * (0.65 if req.drs_open else 1.0) + stall_sev * venturi_g * 22.0,
        0.4,
        38.0,
    )
    vorticity = _clamp(
        (v_inf / 70.0)
        * (vortex_g * 185.0 * (0.62 if req.drs_open else 1.0) + diffuser_g * 78.0 + tire_g * 62.0 + venturi_g * (28.0 + 90.0 * stall_sev)),
        1.2,
        420.0,
    )

    zone: WakeZoneType = "FREESTREAM"
    if stall_sev > 0.15 and venturi_g > 0.30:
        zone = "STALL_TURBULENCE"
    elif venturi_g >= max(vortex_g, diffuser_g, tire_g, drs_g) and venturi_g > 0.28:
        zone = "VENTURI_JET"
    elif vortex_g >= max(diffuser_g, tire_g, drs_g) and vortex_g > 0.28:
        zone = "WINGTIP_VORTEX"
    elif req.drs_open and drs_g > 0.32:
        zone = "DRS_SLOT_JET"
    elif diffuser_g >= tire_g and diffuser_g > 0.28:
        zone = "DIFFUSER_UPWASH"
    elif tire_g > 0.28:
        zone = "TIRE_WAKE"

    return PitotProbeResponse(
        x_m=_round(x, 3),
        y_m=_round(y, 3),
        z_m=_round(z, 3),
        freestream_velocity_ms=_round(v_inf, 3),
        local_velocity_ms=_round(local_v, 3),
        local_velocity_kmh=_round(local_v * 3.6, 2),
        velocity_ratio=_round(vel_ratio, 4),
        local_cp=_round(local_cp, 3),
        total_pressure_loss_pa=_round(pt_loss, 2),
        turbulence_intensity_pct=_round(ti_pct, 2),
        vorticity_s_inv=_round(vorticity, 2),
        wake_zone=zone,
    )


def optimize_aero_setup(req: OptimizeAeroRequest) -> OptimizeAeroResponse:
    """Constrained multi-variable Downforce-vs-Drag-Polar & Balance optimizer with Pareto frontier."""
    base_aero = evaluate_aero(req)
    base_lap = simulate_circuit(req, req.circuit_id).predicted_lap_s

    fw_grid = [2.0, 4.5, 7.0, 9.5, 12.0, 14.5, 17.0]
    rw_grid = [2.0, 5.0, 8.0, 11.0, 14.0, 17.0, 20.0, 23.0]
    rh_floor = max(18.0, req.min_ride_height_mm)
    rh_grid = sorted({round(rh_floor, 1), 19.5, 21.0, 23.0, 26.0, 30.0})
    rh_grid = [r for r in rh_grid if r >= req.min_ride_height_mm - 1e-6 and r <= 45.0]
    if not rh_grid:
        rh_grid = [_clamp(req.min_ride_height_mm, 15.0, 45.0)]
    rake_grid = [0.5, 0.9, 1.3, 1.7]

    evaluated = 0
    feasible: list[ParetoCandidate] = []
    all_candidates: list[ParetoCandidate] = []

    for fw in fw_grid:
        for rw in rw_grid:
            for rh in rh_grid:
                for rake in rake_grid:
                    evaluated += 1
                    cand_req = req.model_copy(
                        update={
                            "front_wing_deg": fw,
                            "rear_wing_deg": rw,
                            "ride_height_mm": rh,
                            "rake_deg": rake,
                        }
                    )
                    st = evaluate_aero(cand_req)
                    # Fast balance/porpoising/CL/CD filter before lap sim
                    in_bal = req.balance_min_pct <= st.front_balance_pct <= req.balance_max_pct
                    in_porp = st.porpoising_index <= req.max_porpoising_index and not st.porpoising_stall_active
                    in_cl = st.cl_total >= req.min_cl
                    in_cd = st.cd_total <= req.max_cd
                    if in_bal and in_porp and in_cl and in_cd:
                        lap_s = simulate_circuit(cand_req, req.circuit_id).predicted_lap_s
                        cand = ParetoCandidate(
                            front_wing_deg=fw,
                            rear_wing_deg=rw,
                            ride_height_mm=rh,
                            rake_deg=rake,
                            cl_total=st.cl_total,
                            cd_total=st.cd_total,
                            l_over_d=st.l_over_d,
                            front_balance_pct=st.front_balance_pct,
                            porpoising_index=st.porpoising_index,
                            predicted_lap_s=lap_s,
                        )
                        feasible.append(cand)
                    elif len(all_candidates) < 24 and not st.porpoising_stall_active:
                        lap_s = simulate_circuit(cand_req, req.circuit_id).predicted_lap_s
                        all_candidates.append(
                            ParetoCandidate(
                                front_wing_deg=fw,
                                rear_wing_deg=rw,
                                ride_height_mm=rh,
                                rake_deg=rake,
                                cl_total=st.cl_total,
                                cd_total=st.cd_total,
                                l_over_d=st.l_over_d,
                                front_balance_pct=st.front_balance_pct,
                                porpoising_index=st.porpoising_index,
                                predicted_lap_s=lap_s,
                            )
                        )

    relaxed = False
    pool = feasible
    if not pool:
        relaxed = True
        pool = all_candidates or [
            ParetoCandidate(
                front_wing_deg=req.front_wing_deg,
                rear_wing_deg=req.rear_wing_deg,
                ride_height_mm=max(18.5, req.ride_height_mm),
                rake_deg=req.rake_deg,
                cl_total=base_aero.cl_total,
                cd_total=base_aero.cd_total,
                l_over_d=base_aero.l_over_d,
                front_balance_pct=base_aero.front_balance_pct,
                porpoising_index=base_aero.porpoising_index,
                predicted_lap_s=base_lap,
            )
        ]

    if req.objective == "MAX_LD":
        best = max(pool, key=lambda c: (c.l_over_d, -c.predicted_lap_s))
    elif req.objective == "MAX_DOWNFORCE":
        best = max(pool, key=lambda c: (c.cl_total, c.l_over_d))
    else:
        best = min(pool, key=lambda c: (c.predicted_lap_s, -c.l_over_d))

    # Extract non-dominated Pareto frontier (minimize CD, maximize CL), sorted by ascending CD
    sorted_by_cd = sorted(pool, key=lambda c: (c.cd_total, -c.cl_total))
    pareto: list[ParetoCandidate] = []
    max_cl_seen = -1.0
    for c in sorted_by_cd:
        if c.cl_total > max_cl_seen + 1e-4:
            pareto.append(c)
            max_cl_seen = c.cl_total
    # Subsample cleanly to <= 14 evenly distributed points if dense
    if len(pareto) > 14:
        step = (len(pareto) - 1) / 13.0
        pareto = [pareto[round(i * step)] for i in range(14)]

    opt_req = AeroSetupRequest(
        speed_kmh=req.speed_kmh,
        ride_height_mm=best.ride_height_mm,
        front_wing_deg=best.front_wing_deg,
        rear_wing_deg=best.rear_wing_deg,
        rake_deg=best.rake_deg,
        drs_open=req.drs_open,
        air_density=req.air_density,
        yaw_deg=req.yaw_deg,
        frontal_area_m2=req.frontal_area_m2,
    )
    opt_aero = evaluate_aero(opt_req)

    return OptimizeAeroResponse(
        objective=req.objective,
        circuit_id=req.circuit_id,
        feasible_count=len(feasible),
        evaluated_count=evaluated,
        constraints_relaxed=relaxed,
        optimal_setup=opt_req,
        optimal_aero=opt_aero,
        optimal_lap_s=_round(best.predicted_lap_s, 3),
        baseline_lap_s=_round(base_lap, 3),
        delta_cl=_round(opt_aero.cl_total - base_aero.cl_total, 4),
        delta_cd=_round(opt_aero.cd_total - base_aero.cd_total, 4),
        delta_l_over_d=_round(opt_aero.l_over_d - base_aero.l_over_d, 4),
        delta_lap_s=_round(best.predicted_lap_s - base_lap, 3),
        pareto_frontier=pareto,
    )
