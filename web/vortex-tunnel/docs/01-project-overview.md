# 01 — Tổng Quan Dự Án / Project Overview: Vortex CFD Aero v4.0

> **Archetype A2 Motorsport Rolling-Road Wind Tunnel & Active-Aero CAE Studio**
> Full-Stack Deterministic Aerodynamic Physics Engine (Python 3.12 FastAPI + TypeScript 1:1 Twin) + Real-Time Three.js WebGL2 Wind-Tunnel Simulation + Articulated F1 Wind-Tunnel Robotics.

---

## 1. Bối Cảnh & Bài Toán Thực Tế / Domain Problem Statement

### Tiếng Việt
Trong thiết kế khí động học xe đua Công thức (Formula Ground-Effect 2022–2026), kỹ sư khí động học phải giải đồng thời một bài toán đánh đổi phi tuyến gay gắt giữa bốn đại lượng:
1. **Lực ép xuống mặt đường (`Downforce`, `F_L`)** để tăng tốc độ vào cua ngang (`Peak Lateral G`).
2. **Tổng lực cản gió (`Total Drag`, `F_D = F_D0 + F_Di`)** quyết định vận tốc cuối đoạn thẳng (`Vmax`) và công suất tiêu hao khí động (`kW`).
3. **Ngưỡng thắt luồng Venturi & dao động Porpoising (`h_ride < 18.0 mm`)**: hạ gầm quá thấp làm lớp biên (boundary layer) khép kín cổ họng Venturi, gây sụt đột ngột tới `42%` lực hút gầm, tăng lực cản tách dòng và kích hoạt dao động cộng hưởng đứng `4.2–7.8 Hz`.
4. **Cân bằng tâm áp suất Trước/Sau (`Aero Balance %F/%R`)** và biến thiên khi mở cánh gió chủ động **DRS / Active-Aero X-Mode** (`-22% C_D`, `-14% C_L`, dịch tâm áp về trục trước).

Các phần mềm CFD truyền thống (OpenFOAM, Ansys Fluent, Star-CCM+) tiêu tốn hàng giờ tính toán trên cụm máy chủ cho mỗi biến thể cấu hình, khiến vòng lặp khám phá trực giác (design-space exploration), kiểm chứng tuân thủ FIA TD039 và đào tạo kỹ sư trở nên chậm chạp và tốn kém.

### English
Modern Formula Ground-Effect aerodynamics (2022–2026 regulations) requires engineers to solve a tightly coupled, non-linear multi-objective tradeoff across four competing constraints:
1. **Aerodynamic Downforce (`F_L`)** governing cornering grip and peak lateral acceleration (`G`).
2. **Parasitic + Induced Drag (`C_D = C_D0 + C_L^2 / (pi * e * AR)`)** governing straight-line terminal velocity (`Vmax`) and aerodynamic drag power (`kW`).
3. **Underfloor Venturi Choking & Porpoising Stall Cliff (`h_ride < 18.0 mm`)**: lowering the floor past the critical `18.0 mm` throat triggers boundary-layer coalescence, collapsing underfloor suction by up to `-42%`, spiking separation drag, and inducing `4.2–7.8 Hz` vertical oscillation.
4. **Longitudinal Center-of-Pressure Balance (`%F / %R`)** across cornering yaw (`0–12 deg`), braking dive, and rear-wing **DRS / 2026 X-Mode** actuation (`-22.0%` drag, `-14.0%` downforce).

Vortex CFD Aero v4.0 bridges the gap between heavyweight batch RANS solvers and real-time engineering intuition by pairing a **deterministic Python 3.12 FastAPI aerodynamic kernel** with an **exact 1:1 TypeScript client twin** and an **enclosed 3D Rolling-Road Wind Tunnel** running smoothly in the browser.

---

## 2. Mục Tiêu Hệ Thống & Năng Lực Cốt Lõi / System Goals & Flagship Capabilities

| Capability Module | Tiếng Việt (Mô Tả Chức Năng) | English (Engineering Specification) |
| --- | --- | --- |
| **Venturi Ground-Effect Solver** | Tính tức thời `q`, `Re`, `C_L`, `C_D`, `L/D`, phân bổ `C_p` 16 trạm dọc thân xe và phát hiện thắt luồng dưới `18.0 mm`. | Real-time dynamic pressure, Reynolds scaling, 16-station upper/lower `C_p` profile, and strict `< 18.0 mm` Venturi stall cliff modeling. |
| **6-Assembly Force Breakdown** | Phân tách lực ép & lực cản bảo toàn 100% tổng cho 6 cụm: Cánh trước, Hốc gió bên, Gầm Venturi, Bộ khuếch tán, Cánh sau DRS, Bánh xe 18-inch. | Conservation-verified force decomposition (`sum(CL_i) == CL_total`, `sum(CD_i) == CD_total`) across `front_wing`, `sidepods`, `venturi_floor`, `diffuser`, `rear_wing`, and `wheels`. |
| **3D Rolling-Road Wind Tunnel** | Hầm gió khép kín với băng tải thép cuộn, quạt tuabin 12 cánh, xe Formula 2026 dựng khối `>= 18,000` tam giác và 44 dải dòng khí 3D. | Enclosed Three.js WebGL2 test section with scrolling steel belt, 12-blade collector fan, `>= 18k`-tri sculpted Formula car, and 44 merged CFD streamline ribbons. |
| **3D Pitot-Rake & Section Slice** | Đặt đầu dò Kiel-Probe Pitot trực tiếp vào vùng xoáy đuôi (7 vùng khí động) và kéo mặt cắt trường vận tốc `Y-X` / `Y-Z` thời gian thực. | Interactive 3D Kiel-Probe Pitot wake sampler (`V_loc`, `Cp`, `dPt`, `TI%`, vorticity `s^-1`) and real-time GLSL longitudinal/lateral section cutaway planes. |
| **Constrained 4D Optimizer** | Quét lưới đa biến (lên tới `1,344` cấu hình) tìm cực trị `MAX_LD`, `MAX_DOWNFORCE`, hoặc `MIN_LAP_TIME` kèm biên Pareto 14 điểm. | Sweeps 4D setup space (`front_wing`, `rear_wing`, `ride_height`, `rake`) under FIA balance and porpoising constraints with a 14-point Pareto frontier. |
| **3-Circuit Lap-Time Solver** | Giải cân bằng công suất-lực cản (16 vòng Newton-Raphson) và gia tốc cua ngang trên **Monza**, **Monaco**, **Silverstone**. | Quasi-steady sector lap-time delta solver comparing Low-Drag (`Monza`), High-Downforce (`Monaco`), and Balanced (`Silverstone`) tracks simultaneously. |
| **12s Transient Time-Domain Lab** | Tua nhanh / phát chuỗi quá độ 12 giây (Phanh gấp -> Cua góc yaw `10.5 deg` -> Nén gầm Venturi -> Đoạn thẳng mở DRS `340 km/h`). | Deterministic 12-second Silverstone Maggotts-Becketts to Hangar Straight transient playback with live Downforce & Porpoising SVG oscilloscope. |
| **FIA TD039 & OpenFOAM Export** | Kiểm định 5 hạng mục FIA, băm dấu vân tay `SHA-256`, xuất file `OpenFOAM controlDict`, `aero_map.csv`, JSON và báo cáo Markdown. | Automated 5-check FIA technical audit, deterministic `SHA-256` setup fingerprint, `OpenFOAM controlDict` (`forceCoeffs1`), and 6x4 Aero Map CSV export. |

---

## 3. Hệ Thống Thiết Bị Robot Hầm Gió 3D (Wave 21A F1 Wind-Tunnel Instrumentation)

Thay vì một mô hình tĩnh đặt trong không gian trống, hầm gió Vortex CFD Aero v4.0 vận hành như một phòng thử nghiệm F1 thực thụ thông qua bộ điều phối 4 pha (`tunnelActivityDirector.ts`) và các tổ hợp robot đo lường khí động học 3D (`livingTunnelActors.ts`):

- **Cánh Tay Robot Giàn Pitot 5 Lỗ Gắn Trần (Articulated Overhead 5-Hole Pitot-Static Aero-Rake Robotic Gantry)**: Hệ thống ray trượt carbon-titan gắn trần, xe trượt servo anodized-orange, cánh tay robot carbon 2 bậc tự do giải động học ngược (2-DOF IK) và lưới 15 đầu dò Pitot 5 lỗ phát quang xanh ngọc/vàng kim quét sau cánh trước và vùng xoáy cánh sau đồng bộ hoàn toàn với pha thử nghiệm.
- **Giàn Phun Khói 9 Vòi Tự Động (Motorized 9-Nozzle Smoke-Streamline Rake)**: Trụ khí động tiết diện cánh có vòng nâng CNC anodized-orange điều chỉnh cao độ theo pha và 9 vòi phun phát quang phóng 9 dải khói GLSL có độ nâng theo góc tấn AoA và xoáy đuôi xoắn ốc.
- **Hệ Thống Quét Laser-PIV 532nm & Cụm Camera Stereo Gắn Vách (Automated Laser-PIV Optical Sheet Emitter & Stereo-PIV Optics)**: Đầu phát laser Nd:YAG 532nm trượt dọc trần chiếu màn quạt lục bảo quét qua xoáy bộ khuếch tán sau và cánh DRS, tạo vệt tán xạ sáng chính xác tại giao điểm với từng dải khói và được cặp camera quang học tốc độ cao gắn vách bám mục tiêu thời gian thực.
- **Trục Thủy Lực Nâng Góc Tấn AoA & Nón Xung Mach (Hydraulic AoA Sting Actuator & Mach Contour)**: Bệ neo thủy lực phía sau cùng cặp xi-lanh mạ crôm kéo dài dưới gầm xe nâng mũi xe lên `+0.132 rad` (`+0.28 m`), kết thúc bằng nón áp suất Mach và hào quang chốt hồ sơ toàn hầm gió.

---

## 4. Điểm Chuẩn Vật Lý & Giá Trị Kỹ Thuật / Baseline Telemetry & Engineering ROI

Ở cấu hình chuẩn **Silverstone Baseline** (`V = 280 km/h`, `h = 24.0 mm`, `FW = 8.5 deg`, `RW = 12.0 deg`, `Rake = 0.8 deg`, `DRS = Closed`, `rho = 1.225 kg/m^3`, `A = 1.48 m^2`):

| Telemetry Metric | Baseline Value | Physical Significance |
| --- | ---: | --- |
| Dynamic Pressure (`q`) | `3,705.25 Pa` | `0.5 * rho * v^2` at `77.78 m/s` |
| Total Lift Coefficient (`C_L`) | `3.8746` | Generates `21.25 kN` (`~2,167 kgf`) downforce |
| Total Drag Coefficient (`C_D`) | `1.0360` | Produces `5.68 kN` drag (`CD0 + CL^2 / (pi*0.78*10.5)`) |
| Aero Efficiency (`L/D`) | `3.7401` | High-efficiency ground-effect operating point |
| Front / Rear Aero Balance | `45.54% F / 54.46% R` | `BALANCED_NEUTRAL` handling window |
| Venturi Throat Min `C_p` | `-2.313` | `OPTIMAL_GROUND_EFFECT`, `Porpoising Index = 0.0` |
| Silverstone Predicted Lap / `Vmax` | `87.210 s` / `319.2 km/h` | Verified identically in Python FastAPI and TypeScript (`tests/golden_vectors.json`) |

### Engineering & Business ROI
- **Phản hồi tức thời `< 16 ms` (60 FPS)**: Loại bỏ hoàn toàn độ trễ vòng lặp khi khảo sát hàng trăm biến thể cánh gió, độ cao gầm và độ chúi (`rake`), đồng thời vẫn xuất sẵn cấu hình `OpenFOAM controlDict` để đẩy thẳng xuống cụm tính toán RANS khi cần kiểm chứng chi tiết.
- **Kiểm chứng chéo song ngôn ngữ (Cross-Language Parity)**: Mọi công thức giữa backend **Python 3.12 FastAPI** và frontend **TypeScript Twin** đều khớp tới 4 chữ số thập phân và trùng khớp từng byte chữ ký `SHA-256`, đảm bảo kết quả trình diễn tĩnh (GitHub Pages) và kết quả API sản xuất hoàn toàn nhất quán.
- **Chạy mượt trên mọi thiết bị**: Tự động phân tầng GPU rời, GPU tích hợp và phần mềm SwiftShader (`0 PointLights`, shadow bake theo yêu cầu, tạm dừng WebGL khi mở hộp thoại), tuân thủ chặt chẽ OWASP Strict CSP không phụ thuộc CDN ngoài.
