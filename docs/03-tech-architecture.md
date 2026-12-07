# 03 — Công Nghệ Bên Trong / Tech Stack & Architecture

> Tài liệu phân tích chi tiết kiến trúc hệ thống, phiên bản công nghệ thực tế, động cơ vật lý song sinh Python/TypeScript, đường ống đồ họa WebGL2 8 custom GLSL shaders, chiến lược chống giật lag 60 FPS trên SwiftShader/GPU tích hợp và chuẩn bảo mật OWASP Strict CSP của **Vortex CFD Aero v4.0**.

---

## 1. Bảng Phiên Bản Công Nghệ Thực Tế / Verified Tech Stack

### Frontend CAE Studio (`web/vortex-tunnel/package.json`)
| Layer | Package / Tool | Version | Vai Trò Trong Kiến Trúc |
| --- | --- | --- | --- |
| UI Runtime | `react`, `react-dom` | `^18.3.1` | Concurrent transitions (`startTransition`, `useDeferredValue`) + `React.lazy` code-splitting |
| 3D WebGL Engine | `three` (+ `@types/three`) | `^0.170.0` | Enclosed Rolling-Road Wind Tunnel, PBR Foundry, PMREM IBL, 8 Custom GLSL Shaders |
| Language | `typescript` | `^5.7.2` | `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `ES2020` target |
| Bundler | `vite`, `@vitejs/plugin-react` | `^6.0.3` / `^4.3.4` | Rollup `manualChunks` (`vendor-three`, `vendor-react`, `graphics-aaa`, `workbench-deep`) |
| Test Runner | `vitest` | `^2.1.8` | Physics parity, golden vectors, 3D geometry, Living World director, i18n & docs hygiene |

### Backend Aerodynamic API (`services/cfd-aero-python/requirements.txt`)
| Layer | Package / Tool | Version | Vai Trò Trong Kiến Trúc |
| --- | --- | --- | --- |
| Runtime | Python (`python:3.12-slim`) | `3.12` | Non-root container user `aero` + built-in HTTP `/health` `HEALTHCHECK` |
| Web Framework | `fastapi` | `>=0.115.0,<1.0.0` | OpenAPI 3.1.0 REST solver (`8` endpoints under `/health` and `/api/v1/aero/*`) |
| ASGI Server | `uvicorn[standard]` | `>=0.30.0,<1.0.0` | High-throughput async HTTP server (`0.0.0.0:8000`) |
| Contract Validation | `pydantic` | `>=2.7.0,<3.0.0` | Strict range-bounded physical schemas (`ge`/`le` on airspeed, ride height, wings, yaw) |
| Testing | `pytest`, `httpx` | `>=8.0.0` / `>=0.27.0` | Physics solver tests, FastAPI `TestClient` integration & golden vector parity |

---

## 2. Kiến Trúc Mô-Đun Tổng Thể / Modular Monorepo Architecture

```text
vortex-cfd-aero/
├── services/cfd-aero-python/
│   ├── app/
│   │   ├── main.py                     # 8 FastAPI endpoints + CORS allowlist
│   │   ├── physics.py                  # Venturi CFD, 6-assembly split, Pitot, 4D optimizer, lap sim, FIA export
│   │   └── schemas.py                  # Strict Pydantic v2 contracts
│   ├── tests/                          # pytest unit, API contract & golden_vectors parity suite
│   └── Dockerfile                      # Hardened non-root python:3.12-slim image
├── web/vortex-tunnel/
│   ├── docs/                           # 4 standalone bilingual engineering dossier Markdown files
│   ├── src/
│   │   ├── App.tsx                     # Persistent 3-column CAE shell (canvas never unmounts)
│   │   ├── physics/
│   │   │   ├── aeroPhysics.ts          # Exact 1:1 TypeScript physics twin (1,831 LOC)
│   │   │   └── apiClient.ts            # Zero-error static-host twin default + opt-in ?api=live probe
│   │   ├── engines/
│   │   │   ├── windTunnel3dEngine.ts   # Persistent Three.js wind-tunnel scene & pointer raycasting
│   │   │   ├── formulaCarBuilder.ts    # Watertight super-ellipse lofter (>= 18,000 tris, 6 assemblies)
│   │   │   └── tunnelActivityDirector.ts # Pure TS 4-phase choreography & robotic gantry kinematics state machine
│   │   ├── graphics/
│   │   │   ├── studioStageRuntime.ts   # v2 Anti-Lag WebGL runtime (3-tier GPU, fenceSync, pause hook)
│   │   │   ├── livingTunnelActors.ts   # Overhead 5-Hole Pitot-Rake Gantry, Laser-PIV + Stereo Rig, 9-Nozzle Smoke Comb, AoA Sting
│   │   │   ├── vortexCfdShaders.ts     # 4 core CFD GLSL shaders + 3 procedural PBR stacks
│   │   │   ├── proceduralPbrFoundry.ts # Periodic fBM/Worley/Sobel PBR generator + DisposableRegistry
│   │   │   ├── proceduralPmrem.ts      # Pre-baked ObsidianLabPMREM / AtelierSoftboxPMREM IBL
│   │   │   └── spatialToolsOverlay.ts  # HoverCalloutManager 3D-to-2D leader pin projection
│   │   └── components/                 # Lazy WindTunnel3D, AeroTreeRail, SolverDrawer, TransientDock, ProjectDocsDrawer
├── tests/golden_vectors.json           # Cross-language truth contract (4-decimal & SHA-256 parity)
├── openapi/openapi.yaml                # OpenAPI 3.1.0 contract
└── .github/workflows/ci-and-deploy.yml # Parallel pytest + Vitest + Vite build -> GitHub Pages
```

### Hybrid Deterministic Twin + Opt-In Live API Pattern (`src/physics/apiClient.ts`)
- Mặc định trên static host (như GitHub Pages), `shouldEnableLiveApi()` trả về `false` để chạy hoàn toàn trên **TypeScript Deterministic Twin** (`0` request hỏng, `0` lỗi console, `0` lỗi CSP).
- Khi chạy song song với Docker Compose hoặc reverse proxy cùng origin và mở URL có `?api=live`, `probeApiMode()` kiểm tra `/health` (timeout `1.6s`) và đồng bộ 1:1 với 8 endpoint FastAPI (`/api/v1/aero/evaluate`, `components`, `pitot-probe`, `drag-polar`, `optimize`, `lap-sim`, `export-setup`).

---

## 3. Động Cơ Đồ Họa 3D, Procedural PBR & 8 Custom GLSL Shaders

### 100% Procedural Assets (Zero External Texture Requests)
- **Procedural PBR Foundry (`proceduralPbrFoundry.ts` + `vortexCfdShaders.ts`)**: Tổng hợp `256x256` tileable `DataTexture` stacks (Albedo, Sobel Normal, Roughness, Metalness) với periodic value noise/fBM cho: `twillCarbon`, `forgedCarbon`, `brushedTitanium`, `acousticWalls`, `rollingRoad`, `satinLivery`, và `slickTire`, giúp tốc độ khởi động T=0 nhanh gấp 4 lần so với nạp ảnh ngoài.
- **Robotic Wind-Tunnel Instrumentation (`livingTunnelActors.ts`)**: Hệ thống 5-Hole Pitot-Static Aero-Rake Robotic Gantry (2-DOF analytic IK, 15 đầu cảm biến áp suất), cụm Automated 532nm Laser-PIV Emitter + Stereo-PIV Wall Camera Array, và giàn phun khói 9 vòi CNC anodized-orange dựng hoàn toàn theo thủ tục không dùng bất kỳ file `.glb` hay URL ảnh ngoài nào.
- **Sculpted 2026 Formula Car (`formulaCarBuilder.ts`)**: Dựng thân vỏ kín nước bằng bộ loft đa tiết diện super-ellipse (`buildLoftedFuselage`), tách riêng 6 cụm chọn raycast (`front_wing`, `sidepods`, `venturi_floor`, `diffuser`, `rear_wing`, `wheels`) kèm khớp xoay cánh trước, khớp bản lề DRS sau và lưới phủ `SurfaceCpHeatmapGLSL`.

### 8 Custom GLSL Shaders Tích Hợp Trực Tiếp Trong Scene
| # | Shader Tag / Module | Vai Trò Đồ Họa & Vật Lý |
| --- | --- | --- |
| 1 | `CfdStreamlineRibbonGLSL` (`vortexCfdShaders.ts`) | Hợp nhất **44 dải dòng khí 3D** (chéo 2 mặt vuông góc cho góc nhìn 360 độ) vào **1 draw call**, biến dạng theo góc `Yaw`, dao động `Porpoising` dưới `18mm`, duỗi dòng khi mở `DRS` và xoắn ốc đầu cánh. |
| 2 | `SurfaceCpHeatmapGLSL` (`vortexCfdShaders.ts`) | Nội suy 16 trạm `uCpUpper[16]` / `uCpLower[16]` phủ lên thân xe theo phổ màu Ansys/Star-CCM+ kèm đường đẳng áp và cảnh báo nhấp nháy thắt luồng. |
| 3 | `AeroSectionSliceGLSL` (`vortexCfdShaders.ts`) | Mặt cắt trường vận tốc `Y-X` / `Y-Z` giải tích thời gian thực xuyên qua cổ Venturi, hốc gió và vùng xoáy đuôi kèm khung laser. |
| 4 | `WindTunnelFloorFieldGLSL` (`vortexCfdShaders.ts`) | Vết áp suất hút 2 kênh Venturi xoay đồng bộ theo góc `Yaw` của xe + lưới hiệu chuẩn PIV trên băng tải cuộn. |
| 5 | `VolumetricFieldGLSL` (`glslShaderLibrary.ts`) | Vòng trường vận tốc Fresnel tại miệng thu gió quạt tuabin 12 cánh (`x = -8.05`). |
| 6 | `smoke-rake-plumes` (`livingTunnelActors.ts`) | 9 dải khói xuất phát đúng đầu 9 vòi phun titan, nâng theo `uRakeLiftY` + `uAoAPitch`, xoáy đuôi trong pha Pitot-Rake Traverse và lóe sáng lục bảo đúng giao điểm `uPivLaserX` của tia laser PIV. |
| 7 | `piv-laser-sheet` (`livingTunnelActors.ts`) | Màn quạt laser **532nm** mở rộng từ đầu phát trần xuống sàn băng tải với dải tán xạ xoáy khuếch tán và hiệu ứng lấp lánh hạt dòng khí. |
| 8 | `mach-shock-cone` (`livingTunnelActors.ts`) | Nón áp suất Mach Fresnel xung quanh xe chuyển sắc từ cyan-amber sang lục bảo khi khóa chứng nhận pha `PH-04`. |
| 9 | `pitot-wake-matrix` (`livingTunnelActors.ts`) | Mạng lưới áp suất trực tiếp 5x3 bên trong giàn Pitot 5 lỗ gắn trần, chuyển màu xanh ngọc -> vàng kim theo độ nhiễu loạn vùng xoáy. |

---

## 4. Chiến Lược 60 FPS, Chống Giật Lag SwiftShader & 0 PointLights

Toàn bộ vòng đời WebGL2 được điều phối bởi **`StudioStageRuntime` (`src/graphics/studioStageRuntime.ts`)**:

1. **Tuyệt Đối `0 PointLights` Trên Toàn Scene**:
   - Cảnh chỉ dùng 1 `HemisphereLight` + 3 `DirectionalLight` (`keyLight`, `fillLight`, `rimLight`) kết hợp bản đồ môi trường pre-baked `ObsidianLabPMREM` và vật liệu phát sáng emissive/unlit cho đầu cảm biến Pitot 5 lỗ, vòi phun khói, cụm quang học Laser-PIV, cổ áp suất thủy lực và vòng xoáy — loại bỏ hoàn toàn chi phí fragment shading đa nguồn sáng điểm và đã được khẳng định bằng unit test tự động (`expect(pointLightCount).toBe(0)`).
2. **Tự Động Phân Tầng 3 Hạng GPU (`detectRenderTier`)**:
   - **Discrete GPU (`high-gpu`)**: `maxDpr = 1.5`, `shadowMapSize = 1024` (`PCFSoftShadowMap`), bật selective half-res (`0.5x`) `UnrealBloomPass`.
   - **Integrated Laptop GPU (Intel Iris/UHD, AMD Radeon)**: `maxDpr = 1.25`, `shadowMapSize = 1024`, tắt bloom để giữ mượt 60 FPS liên tục và hạ dần DPR linh hoạt (`1.0 -> 0.85 -> 0.72`) nếu khung hình chậm.
   - **Software / SwiftShader (`balanced-swiftshader`)**: `maxDpr = 0.85`, `shadowMapSize = 512` (`PCFShadowMap`), tắt bloom, giãn nhịp khung hình `minFrameIntervalMs = 115 ms` giúp Playwright CI và thiết bị không có GPU vẫn phản hồi tức thì.
3. **On-Demand Shadow Baking (`shadowMap.autoUpdate = false`)**:
   - Không bao giờ tính lại shadow map 60 lần/giây khi người dùng chỉ xoay camera. `scheduleShadowInvalidation()` chỉ gọi `invalidateShadows()` sau debounce `180 ms` khi trạng thái hình học thay đổi (`drs_open`, `ride_height_mm`, `yaw_deg`, `sectionMode`, `activityPhase`, `lightingMode`).
4. **Zero-Allocation Loop & GPU Yield Guards**:
   - Cấp phát sẵn `StageScratchPool` (`vec3A..D`, `vec2A..B`, `mat4A..B`, `quatA`, `colorA..B`, `raycaster`) và màu scratch trong `livingTunnelActors.ts` để giữ áp lực GC = `0` trong `requestAnimationFrame`.
   - Ngắt 100% GPU khi tab ẩn (`visibilitychange`), khi canvas ra khỏi khung nhìn (`IntersectionObserver`), trong `220 ms` cuộn chuột, hoặc khi nhận sự kiện **`tvt:pause-bg-webgl`** (được phát bởi chính cửa sổ **ProjectDocsDrawer** khi mở!).
   - Bảo vệ hàng đợi GPU không chặn luồng chính bằng WebGL2 `clientWaitSync` fence, giới hạn hover raycast `<= 22 Hz` với `DOMRect` cache `250 ms`, gộp geometry tĩnh bằng `mergeGeometriesSimple`, và dọn sạch 100% VRAM qua `DisposableRegistry`.

---

## 5. Bảo Mật OWASP Strict CSP & Zero-XSS Rendering

1. **Strict Content Security Policy (`web/vortex-tunnel/index.html`)**:
   ```text
   default-src 'self';
   script-src 'self';
   style-src 'self' 'unsafe-inline';
   font-src 'self' data:;
   img-src 'self' data: blob:;
   connect-src 'self';
   object-src 'none';
   base-uri 'self';
   form-action 'self';
   ```
   - Chặn tuyệt đối script inline, `eval`, nạp tài nguyên từ bên thứ 3, và mọi plugin nhúng (`object-src 'none'`).
2. **Pure React JSX Rendering (Zero `dangerouslySetInnerHTML`)**:
   - Cả ứng dụng CAE lẫn trình đọc tài liệu **`ProjectDocsDrawer.tsx`** đều render 100% qua React JSX elements, kiểm tra giao thức liên kết an toàn (`http:` / `https:` / `mailto:`), không bao giờ dùng `innerHTML` hay `dangerouslySetInnerHTML`.
3. **Backend Container Hardening**:
   - CORS giới hạn tường minh danh sách origin (`localhost:5173`, `127.0.0.1:5173`, `localhost:4173`, `https://tvt987.github.io`), `allow_credentials=False`, Pydantic v2 chặn mọi đầu vào ngoài miền vật lý, và container chạy dưới user phi đặc quyền `aero`.
