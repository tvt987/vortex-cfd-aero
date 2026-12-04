# ADR-001: Venturi Underfloor Ground-Effect Physics & Porpoising Stall Model

- **Status**: Accepted
- **Date**: 2026-12-04
- **Context**: Vortex CFD Aero v3.0 — 3D Aerodynamic Wind-Tunnel & Ground-Effect Studio

## Decision

We implement a deterministic, closed-form aerodynamic physics kernel shared identically between the Python 3.12 FastAPI service (`services/cfd-aero-python/app/physics.py`) and the TypeScript client twin (`web/vortex-tunnel/src/physics/aeroPhysics.ts`).

### Core Aerodynamic Equations

1. **Dynamic Pressure & Reynolds Number**:
   - Freestream velocity: $v = V_{\text{km/h}} / 3.6$
   - Dynamic pressure: $q = \frac{1}{2} \rho v^2$
   - Reynolds number: $\text{Re} = \frac{\rho v L_{\text{ref}}}{\mu}$ with $L_{\text{ref}} = 4.6\text{ m}$ and $\mu = 1.81 \times 10^{-5}\text{ Pa}\cdot\text{s}$.
   - Turbulent flat-plate skin-friction scaling factor $f_{\text{Re}} = (\text{Re}_{\text{ref}} / \text{Re})^{0.04}$ clamped to $[0.94, 1.08]$.

2. **Venturi Underfloor Ground-Effect Suction & Porpoising Stall Onset ($h_{\text{ride}} < 18\text{ mm}$)**:
   - In the attached ground-effect regime ($18\text{ mm} \le h_{\text{ride}} \le 60\text{ mm}$), underfloor suction follows an inverse power law scaled by chassis rake expansion:
     $$C_{L,\text{venturi}}(h) = 2.05 \cdot \left(\frac{18.0}{h}\right)^{0.68} \cdot f_{\text{rake}}$$
   - Strictly below $h_{\text{crit}} = 18.0\text{ mm}$, boundary-layer coalescence chokes the Venturi throat, triggering rapid suction collapse (up to $-42\%$ floor lift loss), pressure recovery collapse ($C_{p,\min}$ rises toward ambient), separation drag penalty, and 4.2-7.8 Hz aerodynamic porpoising resonance.

3. **Induced + Parasitic Drag Polar & Exact DRS Flap Actuation**:
   - Closed-DRS drag polar:
     $$C_{D,\text{closed}} = C_{D0} + \frac{C_{L,\text{closed}}^2}{\pi \cdot e \cdot AR}, \quad e = 0.78,\; AR = 10.5$$
   - Opening the Rear Wing DRS flap reduces total drag by **22.0%** ($C_D = 0.78 C_{D,\text{closed}}$) and total downforce by **14.0%** ($C_L = 0.86 C_{L,\text{closed}}$), subtracting the lift loss from the rear wing and shifting the Center of Pressure (CoP) forward.

4. **Front / Rear Aero Balance & Longitudinal $C_p$ Distribution**:
   - Center of Pressure is decomposed across Front Wing, Underfloor Venturi (nominal 44% front share shifting with rake and throat stall), and Rear Wing.
   - Sixteen longitudinal stations ($x/L \in [0, 1]$) model upper-body stagnation and underfloor Venturi suction peaks to drive both the Three.js 3D surface pressure map and SVG $C_p$ distribution plot.

## Consequences

- Zero-latency 60 FPS interactive wind-tunnel updates in the browser with mathematical parity verified against FastAPI down to 4 decimal places and byte-for-byte SHA-256 FIA setup fingerprints.
- Clear educational and engineering demonstration of the 2022+ Formula 1 ground-effect porpoising cliff below `18.0 mm`.
