"""Unit tests for Vortex CFD Aero physics solver (Venturi suction, stall, drag polar, lap sim, FIA)."""

from __future__ import annotations

import math
import pytest

from app.physics import (
    ASPECT_RATIO,
    BASELINE_SETUP,
    CHAR_LENGTH_M,
    DRS_DOWNFORCE_REDUCTION,
    DRS_DRAG_REDUCTION,
    GRAVITY_MS2,
    OSWALD_E,
    STALL_THRESHOLD_MM,
    compute_drag_polar,
    evaluate_aero,
    export_fia_setup,
    run_lap_sim,
    simulate_circuit,
)
from app.schemas import AeroSetupRequest, ExportSetupRequest, LapSimRequest


def test_dynamic_pressure_exact_formula() -> None:
    req = AeroSetupRequest(speed_kmh=300.0, air_density=1.225)
    res = evaluate_aero(req)
    v = 300.0 / 3.6
    expected_q = 0.5 * 1.225 * (v**2)
    assert math.isclose(res.dynamic_pressure_pa, expected_q, rel_tol=1e-4)
    assert math.isclose(res.velocity_ms, v, rel_tol=1e-4)


def test_dynamic_pressure_scales_quadratically_with_speed() -> None:
    r1 = evaluate_aero(AeroSetupRequest(speed_kmh=140.0))
    r2 = evaluate_aero(AeroSetupRequest(speed_kmh=280.0))
    assert math.isclose(r2.dynamic_pressure_pa / r1.dynamic_pressure_pa, 4.0, rel_tol=1e-3)


def test_dynamic_pressure_scales_linearly_with_air_density() -> None:
    r_alt = evaluate_aero(AeroSetupRequest(speed_kmh=280.0, air_density=1.0))
    r_sea = evaluate_aero(AeroSetupRequest(speed_kmh=280.0, air_density=1.25))
    assert math.isclose(r_sea.dynamic_pressure_pa / r_alt.dynamic_pressure_pa, 1.25, rel_tol=1e-3)


def test_downforce_force_equation_fl_equals_q_a_cl() -> None:
    req = AeroSetupRequest(speed_kmh=260.0, frontal_area_m2=1.52, air_density=1.20)
    res = evaluate_aero(req)
    expected_fl = res.dynamic_pressure_pa * req.frontal_area_m2 * res.cl_total
    assert math.isclose(res.downforce_n, expected_fl, rel_tol=1e-3)
    assert math.isclose(res.downforce_kgf, res.downforce_n / GRAVITY_MS2, rel_tol=1e-3)


def test_drag_force_and_aero_power_equations() -> None:
    req = AeroSetupRequest(speed_kmh=310.0, frontal_area_m2=1.48)
    res = evaluate_aero(req)
    expected_fd = res.dynamic_pressure_pa * req.frontal_area_m2 * res.cd_total
    expected_kw = (expected_fd * res.velocity_ms) / 1000.0
    assert math.isclose(res.drag_n, expected_fd, rel_tol=1e-3)
    assert math.isclose(res.aero_power_kw, expected_kw, rel_tol=1e-3)


def test_induced_plus_parasitic_drag_polar_equation() -> None:
    req = AeroSetupRequest(speed_kmh=280.0, drs_open=False)
    res = evaluate_aero(req)
    expected_cd_induced = (res.cl_closed**2) / (math.pi * OSWALD_E * ASPECT_RATIO)
    assert math.isclose(res.cd_induced, expected_cd_induced, rel_tol=1e-3)
    assert math.isclose(res.cd_closed, res.cd0_parasitic + res.cd_induced, rel_tol=1e-3)
    assert math.isclose(res.cd_total, res.cd_closed, rel_tol=1e-4)


def test_reynolds_number_calculation() -> None:
    req = AeroSetupRequest(speed_kmh=252.0, air_density=1.225)
    res = evaluate_aero(req)
    v = 252.0 / 3.6
    expected_re = (1.225 * v * CHAR_LENGTH_M) / 1.81e-5
    assert math.isclose(res.reynolds_number, expected_re, rel_tol=1e-4)
    assert math.isclose(res.reynolds_millions, expected_re / 1e6, rel_tol=1e-3)


def test_venturi_ground_effect_suction_increases_as_ride_height_lowers_to_18mm() -> None:
    heights = [60.0, 45.0, 32.0, 24.0, 20.0, 18.0]
    cl_floors = [evaluate_aero(AeroSetupRequest(ride_height_mm=h)).cl_floor for h in heights]
    for prev, curr in zip(cl_floors, cl_floors[1:]):
        assert curr > prev


def test_porpoising_stall_onset_strictly_below_18mm() -> None:
    at_18 = evaluate_aero(AeroSetupRequest(ride_height_mm=18.0))
    at_17_5 = evaluate_aero(AeroSetupRequest(ride_height_mm=17.5))
    at_15 = evaluate_aero(AeroSetupRequest(ride_height_mm=15.0))

    assert at_18.porpoising_stall_active is False
    assert at_17_5.porpoising_stall_active is True
    assert at_15.porpoising_stall_active is True
    assert at_17_5.stall_regime == "VENTURI_STALL_PORPOISING"
    assert at_15.stall_regime == "VENTURI_STALL_PORPOISING"

    # Sharp downforce loss when choked below 18mm
    assert at_17_5.cl_floor < at_18.cl_floor
    assert at_15.cl_floor < at_18.cl_floor * 0.65
    # Porpoising index and resonance frequency spike
    assert at_15.porpoising_index >= 85.0
    assert at_15.porpoising_freq_hz >= 6.0
    # Suction Cp collapses toward less negative pressure
    assert at_15.underfloor_suction_cp_min > at_18.underfloor_suction_cp_min


def test_stall_regime_classifications_across_ride_heights() -> None:
    assert evaluate_aero(AeroSetupRequest(ride_height_mm=16.5)).stall_regime == "VENTURI_STALL_PORPOISING"
    assert evaluate_aero(AeroSetupRequest(ride_height_mm=20.0)).stall_regime == "PEAK_SUCTION_MARGIN"
    assert evaluate_aero(AeroSetupRequest(ride_height_mm=28.0)).stall_regime == "OPTIMAL_GROUND_EFFECT"
    assert evaluate_aero(AeroSetupRequest(ride_height_mm=50.0)).stall_regime == "HIGH_RIDE_LOW_SUCTION"


def test_drs_open_exact_drag_and_downforce_deltas() -> None:
    closed = evaluate_aero(AeroSetupRequest(drs_open=False))
    opened = evaluate_aero(AeroSetupRequest(drs_open=True))

    assert math.isclose(opened.cd_total, closed.cd_total * (1.0 - DRS_DRAG_REDUCTION), rel_tol=1e-3)
    assert math.isclose(opened.cl_total, closed.cl_total * (1.0 - DRS_DOWNFORCE_REDUCTION), rel_tol=1e-3)
    assert opened.drs_drag_reduction_pct == 22.0
    assert opened.drs_downforce_reduction_pct == 14.0
    assert closed.drs_drag_reduction_pct == 0.0
    assert closed.drs_downforce_reduction_pct == 0.0
    # L/D improves with DRS open (0.86 / 0.78 > 1.10)
    assert opened.l_over_d > closed.l_over_d


def test_drs_open_shifts_aero_balance_forward() -> None:
    closed = evaluate_aero(AeroSetupRequest(drs_open=False))
    opened = evaluate_aero(AeroSetupRequest(drs_open=True))
    assert opened.front_balance_pct > closed.front_balance_pct
    assert opened.cl_rear < closed.cl_rear


def test_aero_balance_sums_to_100_and_responds_to_wing_angles() -> None:
    base = evaluate_aero(AeroSetupRequest(front_wing_deg=8.5, rear_wing_deg=12.0))
    more_front = evaluate_aero(AeroSetupRequest(front_wing_deg=16.0, rear_wing_deg=12.0))
    more_rear = evaluate_aero(AeroSetupRequest(front_wing_deg=8.5, rear_wing_deg=22.0))

    assert math.isclose(base.front_balance_pct + base.rear_balance_pct, 100.0, abs_tol=0.05)
    assert more_front.front_balance_pct > base.front_balance_pct
    assert more_rear.front_balance_pct < base.front_balance_pct


def test_balance_states_understeer_neutral_oversteer() -> None:
    understeer = evaluate_aero(AeroSetupRequest(front_wing_deg=1.0, rear_wing_deg=22.0, ride_height_mm=24.0))
    neutral = evaluate_aero(AeroSetupRequest(front_wing_deg=8.5, rear_wing_deg=12.0, ride_height_mm=24.0))
    oversteer = evaluate_aero(AeroSetupRequest(front_wing_deg=17.5, rear_wing_deg=1.0, ride_height_mm=24.0))

    assert understeer.balance_state == "UNDERSTEER_BIASED"
    assert neutral.balance_state == "BALANCED_NEUTRAL"
    assert oversteer.balance_state == "OVERSTEER_BIASED"


def test_rake_angle_increases_venturi_downforce() -> None:
    flat = evaluate_aero(AeroSetupRequest(rake_deg=0.0, ride_height_mm=24.0))
    raked = evaluate_aero(AeroSetupRequest(rake_deg=1.5, ride_height_mm=24.0))
    assert raked.cl_floor > flat.cl_floor


def test_yaw_angle_reduces_downforce_and_increases_parasitic_drag() -> None:
    straight = evaluate_aero(AeroSetupRequest(yaw_deg=0.0))
    crosswind = evaluate_aero(AeroSetupRequest(yaw_deg=8.0))
    assert crosswind.cl_total < straight.cl_total
    assert crosswind.cd0_parasitic > straight.cd0_parasitic


def test_cp_profile_has_16_ordered_stations_with_venturi_throat_suction() -> None:
    res = evaluate_aero(BASELINE_SETUP)
    assert len(res.cp_profile) == 16
    xs = [s.x_norm for s in res.cp_profile]
    assert xs == sorted(xs)
    assert xs[0] == 0.0 and xs[-1] == 1.0
    throat = next(s for s in res.cp_profile if "Venturi Throat" in s.zone)
    assert throat.cp_lower <= -2.0
    assert throat.delta_cp > 2.0


def test_drag_polar_curve_properties() -> None:
    polar = compute_drag_polar(BASELINE_SETUP)
    assert polar.stall_threshold_mm == STALL_THRESHOLD_MM
    assert len(polar.polar_curve) == 13
    # Higher rear wing increases both CL and CD monotonically
    for p1, p2 in zip(polar.polar_curve, polar.polar_curve[1:]):
        assert p2.rear_wing_deg > p1.rear_wing_deg
        assert p2.cl_closed > p1.cl_closed
        assert p2.cd_closed > p1.cd_closed
        assert p2.cd_drs < p2.cd_closed
        assert p2.l_over_d_drs > p2.l_over_d_closed
    assert polar.optimal_ld_point in polar.polar_curve


def test_ride_height_sweep_bounds_and_stall_transition() -> None:
    polar = compute_drag_polar(BASELINE_SETUP)
    sweep = polar.ride_height_sweep
    assert sweep[0].ride_height_mm == 15.0
    assert sweep[-1].ride_height_mm == 60.0
    stalled = [p for p in sweep if p.porpoising_stall_active]
    attached = [p for p in sweep if not p.porpoising_stall_active]
    assert all(p.ride_height_mm < 18.0 for p in stalled)
    assert all(p.ride_height_mm >= 18.0 for p in attached)
    peak_point = max(sweep, key=lambda p: p.cl_floor)
    assert peak_point.ride_height_mm == 18.0


def test_lap_sim_baseline_has_zero_delta_on_all_circuits() -> None:
    for cid in ("monza", "monaco", "silverstone"):
        sim = simulate_circuit(BASELINE_SETUP, cid)  # type: ignore[arg-type]
        assert math.isclose(sim.total_delta_s, 0.0, abs_tol=0.002)
        for sec in sim.sectors:
            assert math.isclose(sec.delta_s, 0.0, abs_tol=0.002)


def test_monza_favors_low_drag_over_high_downforce() -> None:
    low_drag = AeroSetupRequest(front_wing_deg=3.5, rear_wing_deg=4.0, ride_height_mm=21.5, rake_deg=0.6)
    high_df = AeroSetupRequest(front_wing_deg=15.5, rear_wing_deg=21.0, ride_height_mm=22.0, rake_deg=1.3)
    monza_low = simulate_circuit(low_drag, "monza")
    monza_high = simulate_circuit(high_df, "monza")
    assert monza_low.predicted_lap_s < monza_high.predicted_lap_s - 0.5
    assert monza_low.vmax_kmh > monza_high.vmax_kmh + 15.0


def test_monaco_favors_high_downforce_over_low_drag() -> None:
    low_drag = AeroSetupRequest(front_wing_deg=3.5, rear_wing_deg=4.0, ride_height_mm=21.5, rake_deg=0.6)
    high_df = AeroSetupRequest(front_wing_deg=15.5, rear_wing_deg=21.0, ride_height_mm=22.0, rake_deg=1.3)
    monaco_low = simulate_circuit(low_drag, "monaco")
    monaco_high = simulate_circuit(high_df, "monaco")
    assert monaco_high.predicted_lap_s < monaco_low.predicted_lap_s - 0.5
    assert monaco_high.peak_lateral_g > monaco_low.peak_lateral_g


def test_silverstone_favors_balanced_high_ld_setup() -> None:
    low_drag = AeroSetupRequest(front_wing_deg=1.5, rear_wing_deg=1.0, ride_height_mm=30.0, rake_deg=0.3)
    balanced = AeroSetupRequest(front_wing_deg=9.0, rear_wing_deg=11.5, ride_height_mm=20.0, rake_deg=0.9)
    high_drag = AeroSetupRequest(front_wing_deg=17.5, rear_wing_deg=24.0, ride_height_mm=26.0, rake_deg=1.5)
    s_low = simulate_circuit(low_drag, "silverstone")
    s_bal = simulate_circuit(balanced, "silverstone")
    s_high = simulate_circuit(high_drag, "silverstone")
    assert s_bal.predicted_lap_s < s_low.predicted_lap_s
    assert s_bal.predicted_lap_s < s_high.predicted_lap_s


def test_porpoising_stall_penalizes_lap_time_on_all_circuits() -> None:
    clean = AeroSetupRequest(ride_height_mm=20.0, front_wing_deg=8.5, rear_wing_deg=12.0)
    stalled = AeroSetupRequest(ride_height_mm=15.5, front_wing_deg=8.5, rear_wing_deg=12.0)
    for cid in ("monza", "monaco", "silverstone"):
        c_clean = simulate_circuit(clean, cid)  # type: ignore[arg-type]
        c_stall = simulate_circuit(stalled, cid)  # type: ignore[arg-type]
        assert c_stall.predicted_lap_s > c_clean.predicted_lap_s + 0.8
        assert c_stall.porpoising_penalty_s > 0.5


def test_sector_deltas_sum_to_total_delta() -> None:
    req = LapSimRequest(circuit_id="silverstone", front_wing_deg=11.0, rear_wing_deg=14.0, ride_height_mm=20.5)
    res = run_lap_sim(req)
    assert len(res.all_circuits) == 3
    for circuit in res.all_circuits:
        sec_sum = sum(s.delta_s for s in circuit.sectors)
        assert math.isclose(sec_sum, circuit.total_delta_s, abs_tol=0.01)


def test_export_fia_setup_pass_vs_fail_on_porpoising_stall() -> None:
    pass_res = export_fia_setup(ExportSetupRequest(ride_height_mm=24.0, front_wing_deg=8.5, rear_wing_deg=12.0))
    fail_res = export_fia_setup(ExportSetupRequest(ride_height_mm=16.0, front_wing_deg=8.5, rear_wing_deg=12.0))

    assert pass_res.fia_overall_status == "PASS"
    assert fail_res.fia_overall_status == "FAIL"
    rh_check = next(c for c in fail_res.compliance_checks if c.code == "FIA-TD039-RH")
    assert rh_check.status == "FAIL"


def test_export_fia_setup_deterministic_sha256_and_csv() -> None:
    req = ExportSetupRequest(circuit_id="monza", team_name="Vortex Lab", session_label="Q3-RUN2")
    r1 = export_fia_setup(req)
    r2 = export_fia_setup(req)
    assert r1.setup_fingerprint_sha256 == r2.setup_fingerprint_sha256
    assert len(r1.setup_fingerprint_sha256) == 64
    assert r1.certificate_id.startswith("FIA-VTX-MON-")
    assert "parameter,value,unit" in r1.csv_telemetry
    assert "dynamic_pressure_q" in r1.csv_telemetry
    assert "l_over_d" in r1.csv_telemetry


def test_export_fia_setup_changes_hash_when_setup_changes() -> None:
    r1 = export_fia_setup(ExportSetupRequest(rear_wing_deg=10.0))
    r2 = export_fia_setup(ExportSetupRequest(rear_wing_deg=14.0))
    assert r1.setup_fingerprint_sha256 != r2.setup_fingerprint_sha256


@pytest.mark.parametrize(
    "speed,rh,fw,rw",
    [
        (60.0, 15.0, 0.0, 0.0),
        (380.0, 60.0, 18.0, 24.0),
        (220.0, 18.0, 9.0, 12.0),
        (340.0, 21.0, 4.0, 5.0),
    ],
)
def test_extreme_boundary_setups_are_finite_and_positive(speed: float, rh: float, fw: float, rw: float) -> None:
    res = evaluate_aero(AeroSetupRequest(speed_kmh=speed, ride_height_mm=rh, front_wing_deg=fw, rear_wing_deg=rw))
    assert res.dynamic_pressure_pa > 0
    assert res.cl_total > 0
    assert res.cd_total > 0
    assert res.l_over_d > 0
    assert res.downforce_n > 0
    assert res.drag_n > 0
    assert 0.0 < res.front_balance_pct < 100.0
