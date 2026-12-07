# 04 — Kỹ Năng Kỹ Thuật Đã Dùng / Engineering Skills Matrix

> Bảng đối chiếu năng lực kỹ thuật cấp **Solution Architect & Senior/Master Engineer** được chứng minh trực tiếp qua từng mô-đun mã nguồn thực tế trong dự án **Vortex CFD Aero v4.0**.

---

## 1. Kiến Trúc Hệ Thống & Thiết Kế Hợp Đồng / Solution Architecture & Contracts

| Kỹ Năng / Competency | Bằng Chứng Thực Thi Trong Mã Nguồn (`vortex-cfd-aero`) | Giá Trị Thực Tiễn (Engineering Impact) |
| --- | --- | --- |
| **Dual-Language Deterministic Physics Twin** | Đồng bộ tuyệt đối `services/cfd-aero-python/app/physics.py` và `web/vortex-tunnel/src/physics/aeroPhysics.ts` qua tập kiểm chứng chung `tests/golden_vectors.json` (khớp `1e-4` cho `CL`/`CD`/`L/D` và khớp từng byte `SHA-256`). | Cho phép ứng dụng chạy tức thời ở 60 FPS không cần backend trên static host nhưng vẫn giữ nguyên 100% độ tin cậy toán học khi nối vào FastAPI sản xuất. |
| **Contract-First REST & Schema Governance** | Đặc tả `openapi/openapi.yaml` (OpenAPI 3.1.0), 8 route trong `app/main.py` với `schemas.py` Pydantic v2 ràng buộc chặt miền vật lý (`speed_kmh: 60..380`, `ride_height_mm: 15..60`, `yaw_deg: 0..12`). | Ngăn lỗi dữ liệu phi vật lý ngay tại biên API và hỗ trợ tích hợp mượt với hệ sinh thái khách hàng/CI. |
| **Zero-Error Resilient Client Probing** | `src/physics/apiClient.ts` dùng `AbortController` timeout + chế độ opt-in `?api=live`, mặc định không gửi request `localhost:8000` mù trên static hosting. | Triệt tiêu 100% lỗi `ERR_CONNECTION_REFUSED` và vi phạm CSP trong mọi môi trường triển khai. |
| **Architecture Decision Records (ADRs)** | Tài liệu hóa quyết định vật lý Venturi & bộ giải vòng đua tại `docs/ADR-001-Venturi-GroundEffect-Physics.md` và `docs/ADR-002-Circuit-Aero-Efficiency-Solver.md`. | Duy trì tính truy vết kiến trúc dài hạn cho đội ngũ kỹ sư tiếp nhận. |

---

## 2. Toán Học Ứng Dụng, Mô Phỏng Vật Lý & Tối Ưu Hóa / Physics & Numerical Methods

| Kỹ Năng / Competency | Bằng Chứng Thực Thi Trong Mã Nguồn | Giá Trị Thực Tiễn |
| --- | --- | --- |
| **Fluid Mechanics & Ground-Effect Modeling** | Phương trình áp suất động `q = 0.5*rho*v^2`, hệ số Reynolds, Drag Polar `CD = CD0 + CL^2/(pi*e*AR)`, lực hút Venturi `(18/h)^0.68`, vực thẳm thắt luồng `< 18.0 mm`, độ xoáy và tổn thất áp suất Pitot-Rake 3D (`samplePitotRake`). | Chuyển hóa vật lý khí động học phức tạp thành hàm giải tích tất định có độ tin cậy cao và giải thích được. |
| **Numerical Root-Finding (Newton-Raphson)** | Giải cân bằng vận tốc đoạn thẳng `P_wheel = 0.5*rho*A*CD*v^3 + Crr*m*g*v` bằng 16 vòng lặp Newton-Raphson kết hợp độ nhạy tải lốp trên 3 đường đua **Monza / Monaco / Silverstone**. | Định lượng chính xác đánh đổi giữa lực cản thấp (Monza), lực ép cực đại (Monaco) và cân bằng (Silverstone). |
| **Constrained Multi-Objective Optimization** | `optimizeAeroSetup` quét không gian tham số 4 chiều (`FW x RW x RH x Rake`, tối đa `1,344` ứng viên) dưới các ràng buộc cân bằng, khoảng sáng gầm và porpoising, trích xuất **Biên Pareto** không bị trội (`<= 14` điểm). | Hỗ trợ kỹ sư đường đua chọn điểm vận hành tối ưu chỉ trong vài mili-giây thay vì dò thủ công. |
| **Pure State-Machine Kinematics** | `src/engines/tunnelActivityDirector.ts` thiết kế hoàn toàn thuần hàm (`immutable state`, `clampDeltaTime`, `smoothstep01`) tách rời khỏi WebGL, dễ kiểm thử đơn vị 100% không cần trình duyệt. | Bảo đảm chuyển pha mượt (`0.16s` blend), không nhảy giật khi chuyển tab (`dt <= 0.05s`) và tái tạo 100% tất định. |

---

## 3. Đồ Họa 3D WebGL2, GLSL Shaders & Procedural Foundry / Graphics Engineering

| Kỹ Năng / Competency | Bằng Chứng Thực Thi Trong Mã Nguồn | Giá Trị Thực Tiễn |
| --- | --- | --- |
| **Custom GLSL Vertex & Fragment Shaders** | Tự viết **8 custom GLSL shaders** (`CfdStreamlineRibbonGLSL`, `SurfaceCpHeatmapGLSL`, `AeroSectionSliceGLSL`, `WindTunnelFloorFieldGLSL`, `VolumetricFieldGLSL`, `smoke-rake-plumes`, `piv-laser-sheet`, `mach-shock-cone`). | Mô phỏng trực quan hóa khoa học chuẩn Ansys/Star-CCM+ và hiệu ứng tương tác tán xạ laser PIV 532nm ngay trên GPU trình duyệt. |
| **Procedural Geometry & Watertight Lofting** | `buildLoftedFuselage` tạo lưới xe Formula 2026 `>= 18,000` tam giác chuẩn pháp tuyến hướng ngoài; `buildMergedCfdStreamlineRibbons` gộp 44 dải dòng khí thành 1 draw call; `buildLivingTunnelActors` dựng giàn robot Pitot 5 lỗ 2-DOF IK, cụm Laser-PIV 532nm + camera Stereo và giàn phun khói 9 tia. | Đạt thẩm mỹ kỹ thuật F1 chuẩn xác mà không cần tải file `.glb` nặng hàng chục MB. |
| **Procedural PBR & PMREM IBL Pipeline** | Tự sinh bản đồ Albedo / Sobel Normal / Roughness / Metalness bằng periodic fBM + Worley noise (`proceduralPbrFoundry.ts`) và ánh sáng môi trường `ObsidianLabPMREM` (tái sử dụng 0ms khi đổi chế độ `Studio` <-> `Daylight`). | Loại bỏ hoàn toàn độ trễ tải texture và đạt tuân thủ tuyệt đối OWASP Strict CSP. |

---

## 4. Kỹ Thuật Hiệu Năng & React 18 Concurrent UI / Performance Engineering

| Kỹ Năng / Competency | Bằng Chứng Thực Thi Trong Mã Nguồn | Giá Trị Thực Tiễn |
| --- | --- | --- |
| **Hardware-Adaptive WebGL Anti-Lag Runtime** | `StudioStageRuntime`: phát hiện 3 hạng GPU (`high-gpu` discrete / integrated / `balanced-swiftshader`), `0 PointLights`, `shadowMap.autoUpdate = false` (debounced `180ms`), WebGL2 `clientWaitSync` non-blocking fence, `220ms` scroll GPU yield, và `tvt:pause-bg-webgl`. | Giữ mượt 60 FPS trên laptop GPU tích hợp và không bao giờ treo trình duyệt trên môi trường SwiftShader CI. |
| **Zero-Allocation Hot Loop & VRAM Hygiene** | `StageScratchPool` cấp phát tĩnh ngoài `rAF`, `DisposableRegistry` theo dõi và giải phóng 100% Geometry/Material/Texture khi unmount, hover raycast throttle `<= 22 Hz` kèm `DOMRect` cache `250 ms`. | Không rò rỉ bộ nhớ VRAM (`reg.count === 0` sau `disposeAll()`) và không tụt khung hình do Garbage Collector. |
| **React 18 Concurrent Rendering & Code Splitting** | `startTransition` + `useDeferredValue` tách luồng kéo thanh trượt khỏi biểu đồ nặng; `React.lazy` + Rollup `manualChunks` (`vendor-three`, `vendor-react`, `graphics-aaa`, `workbench-deep`, `ProjectDocsDrawer`). | Tối ưu thời gian tải đầu tiên (TTI) và giữ nguyên phiên 3D WebGL không bao giờ unmount khi đổi tab. |

---

## 5. Kiểm Thử Tự Động, Bảo Mật & CI/CD / Testing, Security & DevOps Rigor

| Kỹ Năng / Competency | Bằng Chứng Thực Thi Trong Mã Nguồn | Giá Trị Thực Tiễn |
| --- | --- | --- |
| **Multi-Layer Automated Test Pyramid** | Song song **pytest** (backend physics, API contracts, golden vectors) và **Vitest** (physics twin, golden vectors, 3D car geometry & disposal, Living World director & 0-PointLight guard, bilingual i18n zero-emoji, interactive docs dossier). | Phát hiện sai lệch toán học, rò rỉ GPU hoặc hồi quy giao diện trước khi merge. |
| **OWASP Security & Zero-XSS Hygiene** | Strict CSP trong `index.html`, pure React JSX rendering (0 `dangerouslySetInnerHTML`, 0 `eval`), kiểm tra giao thức URL an toàn, non-root Docker user `aero`, và zero-emoji discipline. | An toàn triển khai trực tiếp trên môi trường doanh nghiệp và cổng tĩnh công khai. |
| **Containerization & Automated CI/CD** | `Dockerfile` multi-step + `docker-compose.yml` healthcheck-gated startup + GitHub Actions `.github/workflows/ci-and-deploy.yml` chạy song song Python 3.12 & Node 22 rồi triển khai tự động GitHub Pages. | Quy trình phát hành lặp lại hoàn toàn tự động với cổng kiểm soát chất lượng kép. |
