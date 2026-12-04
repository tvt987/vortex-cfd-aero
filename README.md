# Vortex CFD Aero v4.0 — Motorsport Rolling-Road Wind Tunnel & Active-Aero CAE Studio

Live Studio: [https://tvt987.github.io/vortex-cfd-aero/](https://tvt987.github.io/vortex-cfd-aero/)

Vortex CFD Aero v4.0 is a full-stack **Archetype A2 Motorsport CFD & Active-Aero CAE Studio** combining a **Python 3.12 FastAPI** physics & optimization backend with a sculpted **2026 Ground-Effect Formula Aero Car** inside an enclosed **Rolling-Road Wind Tunnel** (Three.js + dual PMREM IBL + procedural PBR foundry + 5 custom GLSL shaders), bilingual **EN / VI** persistent CAD/CAE workbench, and an exact 1:1 TypeScript physics twin verified by **`158` automated CI tests** (`79` pytest + `79` Vitest) sharing `tests/golden_vectors.json`.

## Key Engineering Capabilities

1. **Real Aerodynamic & Venturi Ground-Effect Physics**:
   - Dynamic pressure: `q = 0.5 * rho * v^2`
   - Downforce / Lift: `F_L = q * A * C_L`
   - Induced + Parasitic Drag Polar: `C_D = C_D0 + C_L^2 / (pi * e * AR)` (`e = 0.78`, `AR = 10.5`)
   - Reynolds number `Re` with turbulent skin-friction scaling
   - Underfloor Venturi ground-effect suction (`h_ride: 15 mm -> 60 mm`) with **choking / porpoising stall onset strictly below `18.0 mm`** (suction collapse, 4.2-7.8 Hz vertical oscillation, and separation drag penalty)
   - Rear-wing DRS flap actuation (`-22.0%` drag / `-14.0%` downforce / forward Center-of-Pressure shift)
   - Front / Rear aerodynamic balance (`%`) with understeer / neutral / oversteer diagnostics
   - 16-station longitudinal surface pressure coefficient (`Cp`) profile from Front Wing tip to Diffuser exit

2. **Interactive 3D Wind-Tunnel Test Section (Three.js + SVG Fallback)**:
   - Alpine Wind-Tunnel Daylight studio (`#F4F7FA`, `#FFFFFF`, Cobalt `#1D4ED8`, Suction Cyan `#0891B2`, Stall Crimson `#DC2626`)
   - Sculptural F1/Hypercar multi-element Front Wing, Venturi Underfloor Diffuser with strakes, and Rear Wing with live DRS flap hinge actuation
   - Animated 3D laminar canopy, underfloor Venturi, DRS-slot, and trailing wingtip helical vortex streamlines
   - Live surface `Cp` color map overlay, camera presets (`TUNNEL ISO`, `DIFFUSER UNDERFLOOR`, `SIDE PROFILE`), pointer orbit/zoom, strict `replaceChildren()` lifecycle hygiene, and automatic SVG wind-tunnel schematic fallback

3. **4 Interactive Workbench Modules**:
   - `01 // 3D WIND TUNNEL & GROUND EFFECT` — 3D viewport, aerodynamic control rack, live 7-KPI ribbon, and interactive SVG longitudinal `Cp` chart
   - `02 // DRAG POLAR (CL vs CD) & PORPOISING LAB` — SVG Drag Polar (DRS Closed vs Open + iso-L/D rays), 15-60 mm ride-height porpoising stall chart, and drag/lift decomposition bars
   - `03 // CIRCUIT LAP-TIME SIMULATOR (MONZA / MONACO / SILVERSTONE)` — Quasi-steady sector lap-time delta solver with cross-circuit comparison and one-click optimal setup application
   - `04 // FIA AERO SETUP & TELEMETRY EXPORT` — Automated TD039 ride-height/porpoising compliance audit, deterministic SHA-256 setup fingerprint, and JSON / CSV telemetry export

## Monorepo Architecture

```text
vortex-cfd-aero/
├── services/cfd-aero-python/     # Python 3.12 FastAPI aerodynamic solver + 60 pytest tests + Dockerfile
│   ├── app/
│   │   ├── main.py               # /health, /api/v1/aero/{evaluate,drag-polar,lap-sim,export-setup}
│   │   ├── physics.py            # Venturi CFD, drag polar, lap-time solver, FIA compliance
│   │   └── schemas.py            # Strict Pydantic v2 validation contracts
│   └── tests/                    # 60 unit & FastAPI integration tests
├── web/vortex-tunnel/            # React 18 + TS + Vite + Three.js frontend + 50 Vitest tests
│   └── src/
│       ├── physics/              # Exact 1:1 TypeScript physics twin + SHA-256 parity tests
│       ├── components/           # Lazy-loaded WindTunnel3D, DragPolarTab, LapSimTab, FiaExportTab
│       └── i18n/                 # Complete EN / VI bilingual dictionary
├── openapi/openapi.yaml          # OpenAPI 3.1.0 specification
├── docs/                         # ADR-001 (Venturi Physics) & ADR-002 (Circuit Solver)
├── docker-compose.yml            # Multi-service local container orchestration
└── .github/workflows/            # Automated CI (pytest + Vitest + Vite build) & GitHub Pages deploy
```

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Service liveness and physics engine version probe |
| `POST` | `/api/v1/aero/evaluate` | Evaluate dynamic pressure, forces, `C_L`, `C_D`, `L/D`, `Re`, balance, stall, and `Cp` profile |
| `POST` | `/api/v1/aero/drag-polar` | Generate `C_L` vs `C_D` polar curves (DRS closed/open) and `15-60 mm` ride-height sweep |
| `POST` | `/api/v1/aero/lap-sim` | Solve track sector lap-time deltas across Monza, Monaco, and Silverstone |
| `POST` | `/api/v1/aero/export-setup` | Run FIA TD039 technical audit, SHA-256 setup fingerprint, and CSV/JSON export |

## Local Quickstart

### Backend (Python 3.12 FastAPI)

```bash
cd services/cfd-aero-python
pip install -r requirements.txt
PYTHONPATH=. pytest -v
uvicorn app.main:app --reload --port 8000
```

### Frontend (React 18 + Vite + Three.js)

```bash
cd web/vortex-tunnel
npm ci
npm test
npm run dev
```

### Docker Compose

```bash
docker compose up --build
```

## Architecture Decision Records

- [ADR-001: Venturi Underfloor Ground-Effect Physics & Porpoising Stall Model](./docs/ADR-001-Venturi-GroundEffect-Physics.md)
- [ADR-002: Quasi-Steady Circuit Sector Lap-Time & Aero-Efficiency Solver](./docs/ADR-002-Circuit-Aero-Efficiency-Solver.md)
- [OpenAPI 3.1.0 Contract](./openapi/openapi.yaml)
