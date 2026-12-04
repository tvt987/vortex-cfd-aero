"""FastAPI integration and contract tests for Vortex CFD Aero v3.0."""

from __future__ import annotations

import math
import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint_ok() -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["service"] == "vortex-cfd-aero"
    assert body["version"] == "4.0.0"
    assert "timestamp" in body


def test_openapi_schema_exposes_all_v1_endpoints() -> None:
    resp = client.get("/openapi.json")
    assert resp.status_code == 200
    paths = resp.json()["paths"]
    for expected in (
        "/health",
        "/api/v1/aero/evaluate",
        "/api/v1/aero/components",
        "/api/v1/aero/pitot-probe",
        "/api/v1/aero/drag-polar",
        "/api/v1/aero/optimize",
        "/api/v1/aero/lap-sim",
        "/api/v1/aero/export-setup",
    ):
        assert expected in paths


def test_evaluate_default_payload() -> None:
    resp = client.post("/api/v1/aero/evaluate", json={})
    assert resp.status_code == 200
    data = resp.json()
    assert data["speed_kmh"] == 280.0
    assert data["ride_height_mm"] == 24.0
    assert data["porpoising_stall_active"] is False
    assert data["l_over_d"] > 3.2
    assert len(data["cp_profile"]) == 16


def test_evaluate_drs_toggle_via_http() -> None:
    r_closed = client.post("/api/v1/aero/evaluate", json={"speed_kmh": 310.0, "drs_open": False}).json()
    r_open = client.post("/api/v1/aero/evaluate", json={"speed_kmh": 310.0, "drs_open": True}).json()
    assert math.isclose(r_open["cd_total"], r_closed["cd_total"] * 0.78, rel_tol=1e-3)
    assert math.isclose(r_open["cl_total"], r_closed["cl_total"] * 0.86, rel_tol=1e-3)
    assert r_open["drs_drag_reduction_pct"] == 22.0
    assert r_open["drs_downforce_reduction_pct"] == 14.0


def test_evaluate_porpoising_stall_via_http() -> None:
    resp = client.post("/api/v1/aero/evaluate", json={"ride_height_mm": 16.0, "speed_kmh": 300.0})
    assert resp.status_code == 200
    data = resp.json()
    assert data["porpoising_stall_active"] is True
    assert data["stall_regime"] == "VENTURI_STALL_PORPOISING"
    assert data["porpoising_index"] > 75.0


def test_drag_polar_endpoint_structure() -> None:
    resp = client.post("/api/v1/aero/drag-polar", json={"ride_height_mm": 22.0, "speed_kmh": 290.0})
    assert resp.status_code == 200
    data = resp.json()
    assert data["stall_threshold_mm"] == 18.0
    assert len(data["polar_curve"]) == 13
    assert len(data["ride_height_sweep"]) == 22
    assert data["optimal_ld_point"]["l_over_d_closed"] >= max(p["l_over_d_closed"] for p in data["polar_curve"]) - 1e-6


@pytest.mark.parametrize("circuit_id", ["monza", "monaco", "silverstone"])
def test_lap_sim_endpoint_each_circuit(circuit_id: str) -> None:
    resp = client.post("/api/v1/aero/lap-sim", json={"circuit_id": circuit_id, "ride_height_mm": 22.0})
    assert resp.status_code == 200
    data = resp.json()
    assert data["selected_circuit"]["circuit_id"] == circuit_id
    assert len(data["selected_circuit"]["sectors"]) == 3
    assert len(data["all_circuits"]) == 3
    assert data["selected_circuit"]["predicted_lap_s"] > 50.0


def test_lap_sim_monza_vs_monaco_tradeoff_via_http() -> None:
    monza_spec = {"circuit_id": "monza", "front_wing_deg": 3.5, "rear_wing_deg": 4.0, "ride_height_mm": 21.5}
    monaco_spec = {"circuit_id": "monza", "front_wing_deg": 15.5, "rear_wing_deg": 21.0, "ride_height_mm": 22.0}
    r1 = client.post("/api/v1/aero/lap-sim", json=monza_spec).json()
    r2 = client.post("/api/v1/aero/lap-sim", json=monaco_spec).json()
    # Low drag faster at Monza
    assert r1["selected_circuit"]["predicted_lap_s"] < r2["selected_circuit"]["predicted_lap_s"]
    # High downforce faster at Monaco inside all_circuits comparison
    monaco_from_r1 = next(c for c in r1["all_circuits"] if c["circuit_id"] == "monaco")
    monaco_from_r2 = next(c for c in r2["all_circuits"] if c["circuit_id"] == "monaco")
    assert monaco_from_r2["predicted_lap_s"] < monaco_from_r1["predicted_lap_s"]


def test_export_setup_endpoint_pass() -> None:
    resp = client.post(
        "/api/v1/aero/export-setup",
        json={
            "circuit_id": "silverstone",
            "team_name": "Vortex Aero Works",
            "session_label": "FP3-QUAL-SIM",
            "notes": "Baseline neutral balance",
            "ride_height_mm": 23.0,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["fia_overall_status"] == "PASS"
    assert len(data["compliance_checks"]) == 5
    assert len(data["setup_fingerprint_sha256"]) == 64
    assert data["certificate_id"].startswith("FIA-VTX-SIL-")
    assert "certificate_id," in data["csv_telemetry"]


def test_export_setup_endpoint_fail_on_low_ride_height() -> None:
    resp = client.post(
        "/api/v1/aero/export-setup",
        json={"circuit_id": "monaco", "ride_height_mm": 15.5},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["fia_overall_status"] == "FAIL"


def test_export_setup_endpoint_warn_on_narrow_margin() -> None:
    resp = client.post(
        "/api/v1/aero/export-setup",
        json={"circuit_id": "silverstone", "ride_height_mm": 18.8, "front_wing_deg": 8.5, "rear_wing_deg": 12.0},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["fia_overall_status"] == "WARN"


def test_export_setup_endpoint_warn_on_high_rake() -> None:
    resp = client.post(
        "/api/v1/aero/export-setup",
        json={"circuit_id": "monaco", "ride_height_mm": 24.0, "rake_deg": 2.3},
    )
    assert resp.status_code == 200
    checks = {c["code"]: c["status"] for c in resp.json()["compliance_checks"]}
    assert checks["FIA-ART3.5-FLOOR"] == "WARN"


@pytest.mark.parametrize(
    "bad_payload",
    [
        {"ride_height_mm": 14.9},
        {"ride_height_mm": 60.5},
        {"speed_kmh": 55.0},
        {"speed_kmh": 390.0},
        {"front_wing_deg": -1.0},
        {"front_wing_deg": 19.0},
        {"rear_wing_deg": 25.0},
        {"rake_deg": 3.0},
        {"air_density": 0.8},
        {"yaw_deg": 15.0},
        {"frontal_area_m2": 1.0},
    ],
)
def test_evaluate_validation_rejects_out_of_range_inputs(bad_payload: dict[str, float]) -> None:
    resp = client.post("/api/v1/aero/evaluate", json=bad_payload)
    assert resp.status_code == 422


def test_lap_sim_rejects_unknown_circuit() -> None:
    resp = client.post("/api/v1/aero/lap-sim", json={"circuit_id": "spa"})
    assert resp.status_code == 422


def test_export_setup_rejects_empty_team_name() -> None:
    resp = client.post("/api/v1/aero/export-setup", json={"team_name": ""})
    assert resp.status_code == 422


def test_cors_allows_github_pages_origin() -> None:
    resp = client.options(
        "/api/v1/aero/evaluate",
        headers={
            "Origin": "https://tvt987.github.io",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert resp.status_code == 200
    assert resp.headers.get("access-control-allow-origin") == "https://tvt987.github.io"


def test_components_endpoint_conserves_cl_and_cd() -> None:
    resp = client.post("/api/v1/aero/components", json={"speed_kmh": 290.0, "ride_height_mm": 21.0})
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["components"]) == 6
    assert math.isclose(sum(c["cl_contrib"] for c in data["components"]), data["total_cl"], abs_tol=1e-3)
    assert math.isclose(sum(c["cd_contrib"] for c in data["components"]), data["total_cd"], abs_tol=1e-3)


def test_pitot_probe_endpoint_venturi_and_vortex() -> None:
    resp = client.post(
        "/api/v1/aero/pitot-probe",
        json={"speed_kmh": 280.0, "ride_height_mm": 22.0, "x_m": -0.1, "y_m": 0.08, "z_m": 0.32},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["wake_zone"] == "VENTURI_JET"
    assert data["velocity_ratio"] > 1.2
    assert data["local_cp"] < -0.8


def test_optimize_endpoint_returns_feasible_pareto_frontier() -> None:
    resp = client.post(
        "/api/v1/aero/optimize",
        json={"circuit_id": "silverstone", "objective": "MAX_LD", "balance_min_pct": 43.5, "balance_max_pct": 46.5},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["feasible_count"] > 10
    assert len(data["pareto_frontier"]) >= 3
    assert 43.5 <= data["optimal_aero"]["front_balance_pct"] <= 46.5
    assert data["optimal_aero"]["porpoising_stall_active"] is False
