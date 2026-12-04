"""Cross-language golden_vectors.json parity tests for Python FastAPI solver."""

from __future__ import annotations

import json
import math
from pathlib import Path
import pytest

from app.physics import (
    compute_component_breakdown,
    evaluate_aero,
    export_fia_setup,
    generate_aero_map_csv,
    generate_openfoam_control_dict,
    optimize_aero_setup,
    sample_pitot_rake,
    simulate_circuit,
)
from app.schemas import AeroSetupRequest, ExportSetupRequest, OptimizeAeroRequest, PitotProbeRequest

GOLDEN_PATH = Path(__file__).resolve().parents[3] / "tests" / "golden_vectors.json"
GOLDEN = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))


@pytest.mark.parametrize("vec", GOLDEN["evaluate_vectors"], ids=lambda v: v["id"])
def test_golden_evaluate_component_lap_and_export_parity(vec: dict) -> None:
    setup = vec["setup"]
    cid = vec["circuit_id"]
    exp = vec["expected"]

    req = AeroSetupRequest(**setup)
    ev = evaluate_aero(req)
    comp = compute_component_breakdown(req)
    sim = simulate_circuit(req, cid)
    fia = export_fia_setup(ExportSetupRequest(**setup, circuit_id=cid))

    assert math.isclose(ev.dynamic_pressure_pa, exp["dynamic_pressure_pa"], abs_tol=1e-2)
    assert math.isclose(ev.cl_total, exp["cl_total"], abs_tol=1e-4)
    assert math.isclose(ev.cd_total, exp["cd_total"], abs_tol=1e-4)
    assert math.isclose(ev.l_over_d, exp["l_over_d"], abs_tol=1e-4)
    assert math.isclose(ev.downforce_n, exp["downforce_n"], abs_tol=0.1)
    assert math.isclose(ev.drag_n, exp["drag_n"], abs_tol=0.1)
    assert math.isclose(ev.front_balance_pct, exp["front_balance_pct"], abs_tol=1e-2)
    assert math.isclose(ev.porpoising_index, exp["porpoising_index"], abs_tol=1e-2)
    assert ev.porpoising_stall_active is exp["porpoising_stall_active"]
    assert math.isclose(ev.underfloor_suction_cp_min, exp["underfloor_suction_cp_min"], abs_tol=1e-3)
    assert ev.stall_regime == exp["stall_regime"]
    assert math.isclose(sim.predicted_lap_s, exp["predicted_lap_s"], abs_tol=1e-3)
    assert math.isclose(sim.vmax_kmh, exp["vmax_kmh"], abs_tol=0.1)
    assert fia.certificate_id == exp["certificate_id"]
    assert fia.setup_fingerprint_sha256 == exp["setup_fingerprint_sha256"]
    assert fia.fia_overall_status == exp["fia_overall_status"]

    # Exact component conservation invariants
    assert len(comp.components) == 6
    cl_sum = sum(c.cl_contrib for c in comp.components)
    cd_sum = sum(c.cd_contrib for c in comp.components)
    df_sum = sum(c.downforce_n for c in comp.components)
    dr_sum = sum(c.drag_n for c in comp.components)
    assert math.isclose(cl_sum, ev.cl_total, abs_tol=1e-3)
    assert math.isclose(cd_sum, ev.cd_total, abs_tol=1e-3)
    assert math.isclose(df_sum, ev.downforce_n, abs_tol=2.0)
    assert math.isclose(dr_sum, ev.drag_n, abs_tol=2.0)
    assert math.isclose(cl_sum, exp["component_cl_sum"], abs_tol=1e-3)
    assert math.isclose(cd_sum, exp["component_cd_sum"], abs_tol=1e-3)


@pytest.mark.parametrize("vec", GOLDEN["pitot_vectors"], ids=lambda v: v["id"])
def test_golden_pitot_probe_parity(vec: dict) -> None:
    req = PitotProbeRequest(**vec["request"])
    res = sample_pitot_rake(req)
    exp = vec["expected"]

    assert math.isclose(res.local_velocity_ms, exp["local_velocity_ms"], abs_tol=1e-3)
    assert math.isclose(res.velocity_ratio, exp["velocity_ratio"], abs_tol=1e-4)
    assert math.isclose(res.local_cp, exp["local_cp"], abs_tol=1e-3)
    assert math.isclose(res.total_pressure_loss_pa, exp["total_pressure_loss_pa"], abs_tol=0.05)
    assert math.isclose(res.turbulence_intensity_pct, exp["turbulence_intensity_pct"], abs_tol=0.02)
    assert math.isclose(res.vorticity_s_inv, exp["vorticity_s_inv"], abs_tol=0.05)
    assert res.wake_zone == exp["wake_zone"]


@pytest.mark.parametrize("vec", GOLDEN["optimize_vectors"], ids=lambda v: v["id"])
def test_golden_optimizer_parity(vec: dict) -> None:
    req = OptimizeAeroRequest(**vec["request"])
    res = optimize_aero_setup(req)
    exp = vec["expected"]

    assert res.feasible_count == exp["feasible_count"]
    assert res.evaluated_count == exp["evaluated_count"]
    assert res.optimal_setup.front_wing_deg == exp["optimal_front_wing_deg"]
    assert res.optimal_setup.rear_wing_deg == exp["optimal_rear_wing_deg"]
    assert res.optimal_setup.ride_height_mm == exp["optimal_ride_height_mm"]
    assert res.optimal_setup.rake_deg == exp["optimal_rake_deg"]
    assert math.isclose(res.optimal_aero.cl_total, exp["optimal_cl"], abs_tol=1e-4)
    assert math.isclose(res.optimal_aero.cd_total, exp["optimal_cd"], abs_tol=1e-4)
    assert math.isclose(res.optimal_aero.l_over_d, exp["optimal_l_over_d"], abs_tol=1e-4)
    assert math.isclose(res.optimal_lap_s, exp["optimal_lap_s"], abs_tol=1e-3)
    assert len(res.pareto_frontier) == exp["pareto_count"]


def test_openfoam_control_dict_and_aero_map_standards() -> None:
    req = AeroSetupRequest(speed_kmh=300.0, ride_height_mm=21.0, yaw_deg=4.0, drs_open=True)
    foam = generate_openfoam_control_dict(req, "monza")
    assert "FoamFile" in foam
    assert "object      controlDict;" in foam
    assert "forceCoeffs1" in foam
    assert "patches         (frontWing sidepods venturiFloor diffuser rearWing wheels);" in foam
    assert "magUInf         83.333;" in foam

    aero_map = generate_aero_map_csv(req)
    lines = aero_map.strip().splitlines()
    assert lines[0].startswith("ride_height_mm,speed_kmh,cl_total,cd_total")
    assert len(lines) == 1 + 6 * 4
