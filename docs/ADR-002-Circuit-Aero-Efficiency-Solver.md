# ADR-002: Quasi-Steady Circuit Sector Lap-Time & Aero-Efficiency Solver

- **Status**: Accepted
- **Date**: 2026-12-04
- **Context**: Vortex CFD Aero v3.0 — Multi-Circuit Aero-Balance Tradeoff Analysis

## Decision

To quantify real-world aerodynamic tradeoffs without heavyweight transient trajectory optimization, Vortex CFD Aero uses a deterministic quasi-steady point-mass sector solver calibrated across three canonical Formula 1 circuits:

| Circuit | Length | Dominant Regime | Recommended Package |
| --- | --- | --- | --- |
| Autodromo Nazionale Monza | 5.793 km | Power / Straight-Line Low Drag | FW 3.5 deg, RW 4.0 deg, h 21.5 mm |
| Circuit de Monaco | 3.337 km | Tight Corners / Peak Downforce | FW 15.5 deg, RW 21.0 deg, h 22.0 mm |
| Silverstone Grand Prix Circuit | 5.891 km | Balanced High-Speed Sweepers + Straights | FW 9.0 deg, RW 11.5 deg, h 20.0 mm |

### Physical Solver Formulation

1. **Power-Drag Straight Equilibrium**:
   - Terminal velocity $v_{\text{str}}$ is solved via 16-iteration Newton-Raphson for both DRS-closed and DRS-open states:
     $$P_{\text{wheel}} = \frac{1}{2} \rho A C_D v^3 + C_{rr} m g v$$
   - Sector straight transit blends corner-exit velocity with DRS-weighted straight-line equilibrium speed.

2. **Lateral Cornering Force Balance with Tire Load Sensitivity**:
   - Maximum corner velocity satisfies:
     $$\frac{m v_c^2}{R_c} = \mu_{\text{eff}} \left(m g + \frac{1}{2} \rho A C_{L,\text{eff}} v_c^2\right)$$
   - Tire load sensitivity introduces mild concave diminishing returns on aerodynamic normal load at extreme $C_L$ while preserving full mechanical grip, whereas quadratic induced drag ($C_L^2 / (\pi e AR)$) increases straight-line losses.
   - Off-neutral aero balance ($|\%F - 45.2\%| > 1.5\%$) and Venturi porpoising stall ($h_{\text{ride}} < 18.0\text{ mm}$) degrade effective tire contact-patch grip and add driver-lift sector penalties.

3. **Zero-Drift Baseline Calibration**:
   - Each sector stores a calibration offset against the reference neutral baseline setup (`h=24mm, fw=8.5 deg, rw=12 deg, rake=0.8 deg`), guaranteeing exact `0.000 s` baseline deltas while preserving physical sensitivity across all aero sweeps.

## Consequences

- Demonstrates authentic cross-circuit aero tradeoffs simultaneously: low-drag wins at Monza, max-downforce wins at Monaco, balanced peak-$L/D$ wins at Silverstone, and porpoising stall penalizes every track.
- Fully deterministic across Python and TypeScript with 110 automated CI tests.
