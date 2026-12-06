# 02 — Hướng Dẫn Sử Dụng / Interactive User Guide

> Tài liệu hướng dẫn thao tác từng bước toàn bộ không gian CAD/CAE 3 cột của **Vortex CFD Aero v4.0**, chuỗi thử nghiệm 4 pha **Living World**, điều khiển **DRS & Venturi Ground-Effect**, cảm biến **3D Pitot-Rake** và xuất hồ sơ **FIA / OpenFOAM**.

---

## 1. Bố Cục Không Gian Làm Việc / Persistent 3-Column CAE Layout

Khác với ứng dụng nhiều trang phải tải lại canvas 3D, Vortex CFD Aero v4.0 giữ nguyên **Hầm Gió 3D Rolling-Road** luôn sống ở vùng trung tâm (`cad-center-viewport`) trong suốt mọi thao tác:

1. **Thanh Telemetry Đỉnh 48px (`cad-topbar`)**:
   - Hiển thị trực tiếp 6 chỉ số thời gian thực: áp suất động `q (Pa)`, lực ép `DF (kN)`, lực cản `DRAG (kN)`, tỷ số hiệu suất `L/D`, cân bằng khí động `BAL (%F)` và chỉ số dao động `PORP`.
   - Các nút điều khiển nhanh: huy hiệu chế độ giải (`DETERMINISTIC TWIN` / `LIVE API`), nút kích hoạt nhanh **`DRS OPEN` / `DRS CLOSED`**, nút **`Docs & Tech`** mở bộ tài liệu kỹ thuật, nút **`?`** xem bảng phím tắt, và bộ chuyển ngôn ngữ **`EN / VI`**.
2. **Cây Cụm Khí Động Bên Trái (`AeroTreeRail`)**:
   - Liệt kê 6 cụm khí động (`FW`, `SP`, `VF`, `DF`, `RW`, `WH`) kèm đèn trạng thái (`OPTIMAL`, `HIGH_LOAD`, `STALL_RISK`, `DRS_RELIEF`), 5 gói cấu hình nhanh (**Aero Packages**), nút `LOCK A` lưu mốc so sánh A/B và thanh tinh chỉnh góc cánh gió trước/sau, độ chúi (`Rake`), mật độ không khí (`rho`), diện tích cản trước (`A`).
3. **Ngăn Bộ Giải Bên Phải (`SolverDrawer`)**:
   - 5 tab chức năng chuyên sâu (phím tắt `1`–`5`): **`INSPECT`**, **`A/B`**, **`OPT`**, **`POLAR`**, **`EXPORT`**.
4. **Thanh Quá Độ & Dao Động Ký Đáy (`TransientDock`)**:
   - Tua hoặc phát chuỗi vận hành 12 giây, kéo trực tiếp **Tốc độ (`60–340 km/h`)**, **Góc gió ngang Yaw (`0–12 deg`)**, **Khoảng sáng gầm trước (`15–60 mm`)**, **Khoảng sáng gầm sau** và theo dõi biểu đồ dao động ký thời gian thực (`Downforce kN` vs `Porpoising Index`).

---

## 2. Làm Chủ Chuỗi Thử Nghiệm 4 Pha Living World / Test Sequence Choreography

Ở cạnh dưới của cửa sổ 3D là thanh **`TEST SEQUENCE` / `CHUỖI THỬ NGHIỆM`** điều khiển **Kỹ Sư Trưởng Khí Động Học (Chief Aerodynamics Engineer)** trong **Phòng Quan Sát Chiếu Sáng (Observation Gallery)** cùng giàn phun khói, trục thủy lực AoA, tia laser PIV và nón Mach.

- Bật **`AUTO` / `TỰ ĐỘNG`** để hệ thống tự luân chuyển mượt qua 4 pha (tổng chu kỳ `31.0s`).
- Nhấn trực tiếp nút `01`–`04` bất kỳ để khóa góc thử nghiệm mong muốn:

| Pha | Nhãn EN / VI | Thời Lượng | Chuyển Động 3D Trong Hầm Gió & Hành Động Của Kỹ Sư Trưởng |
| --- | --- | ---: | --- |
| **`01`** | **Laminar Smoke** / *Phun Khói Tầng* | `7.5s` | Trục AoA ở vị trí trung tính (`0 rad`), giàn titan phát 7 dải khói tầng màu xanh ngọc (`#22d3ee`) mượt qua mũi và thân xe. Kỹ sư trưởng trong phòng quan sát ở tư thế `observe`, quét mắt theo đường dòng và màn hình Polar OLED. |
| **`02`** | **High-AoA Sweep** / *Nâng Góc Tấn AoA* | `8.0s` | Trục thủy lực phía sau và 2 xi-lanh crôm gầm nâng mũi xe lên `+0.135 rad` (`+0.30 m`). Vòng cảnh báo xoáy đầu cánh sau xoay mạnh màu hổ phách (`#f59e0b`), khói đuôi cuộn xoắn ốc. Kỹ sư trưởng chuyển tư thế `gesture_alert` giơ tay cảnh báo xoáy mạnh. |
| **`03`** | **PIV Laser Scan** / *Quét Laser PIV* | `8.0s` | Giá treo trần trượt đầu phát laser lục bảo **532nm** quét từ mũi xe (`x = +2.05 m`) tới cửa ra khuếch tán (`x = -2.75 m`). Từng dải khói lóe sáng lục bảo đúng tọa độ cắt của mặt phẳng laser; lưới hiệu chuẩn sàn sáng rực. Kỹ sư trưởng nghiêng người `operate_console`, đầu lia theo tia laser để ghi trường vận tốc. |
| **`04`** | **Mach Validation** / *Chốt Hồ Sơ Khí Động* | `7.5s` | Nón xung áp suất **Mach** hình học Fresnel bao quanh thân xe và hào quang xác nhận lục bảo (`#34d399`) bật sáng viền sàn thử nghiệm. Kỹ sư trưởng gật đầu tư thế `sign_off` xác nhận chốt chứng nhận khí động. |

> **Mẹo quan sát Kỹ Sư Trưởng**: Nhấn góc camera **`ISO`** hoặc kéo chuột xoay nhẹ về phía khoang kính `-Z` để nhìn rõ kỹ sư trưởng cùng hai màn hình OLED `LIFT / DRAG POLAR` và `PIV LASER VELOCIMETRY`.

---

## 3. Thao Tác Hầm Gió 3D, Camera & Các Lớp Hiển Thị CFD / 3D Viewport Controls

### Điều Khiển Camera & Góc Nhìn Chuẩn
- **Xoay tự do (Orbit)**: Giữ chuột trái và kéo trên khung 3D.
- **Thu phóng (Zoom)**: Giữ `Ctrl` / `Alt` / `Cmd` + cuộn chuột (ngăn cuộn nhầm trang trên màn hình nhỏ).
- **5 Góc Camera Chuẩn (Top-Left HUD)**:
  - **`ISO`**: Góc nhìn 3/4 tiêu chuẩn thấy trọn xe Formula 2026, giàn phun khói, phòng quan sát và quạt tuabin.
  - **`DIFFUSER`**: Hạ thấp nhìn cận cảnh cổ họng **Venturi** và bộ khuếch tán đôi phía sau.
  - **`SIDE`**: Mặt cắt ngang quan sát góc chúi (`rake`), độ cao gầm (`ride_height_mm`) và chuyển động nâng mũi của trục thủy lực AoA.
  - **`TOP`**: Góc nhìn thẳng từ trên xuống quan sát 44 dải dòng khí và hiện tượng lệch luồng khi tăng góc gió ngang `Yaw`.
  - **`VORTEX`**: Cận cảnh xoáy đầu cánh sau và luồng phụt khe DRS.
  - **`RESET`** (phím `R`): Đưa camera mượt mà về góc `ISO`.

### 6 Lớp Trực Quan CFD (Top-Right HUD)
1. **`FLOW` (`showStreamlines`)**: Bật/tắt 44 dải dòng khí 3D (vòm trên, luồng hút gầm Venturi, xoáy đẩy ngoài bánh trước, luồng khe DRS và 8 dải xoáy xoắn ốc đầu cánh).
2. **`CP MAP` (`showCpHeatmap`)**: Phủ bản đồ áp suất bề mặt `SurfaceCpHeatmapGLSL` 16 trạm theo thang màu Ansys Fluent / Star-CCM+ (`-2.9` hút xanh ngọc -> `+1.0` điểm dừng đỏ thẫm) kèm đường đẳng áp.
3. **`SLICE` (`SLICE Y-X` / `SLICE Y-Z`)**: Bật mặt cắt trường vận tốc 3D xuyên thân xe; kéo thanh trượt nổi phía dưới HUD để quét dọc trục `Z` (`-0.90..+0.90 m`) hoặc ngang trục `X` (`-2.10..+2.10 m`).
4. **`PITOT` (3D Kiel-Probe Pitot Rake)**: Kích hoạt giàn cảm biến Pitot 3D. Nhấp trực tiếp vào bất kỳ điểm nào trong vùng dòng khí 3D (hoặc chọn 4 vị trí mẫu `Venturi Throat`, `Wingtip Vortex`, `Diffuser Exit`, `Tire Wake` trong tab `INSPECT`) để đọc `V_loc`, tỷ số vận tốc, `Cp`, tổn thất áp suất toàn phần `dPt`, cường độ nhiễu loạn `TI%`, độ xoáy `w (s^-1)` và phân loại `wake_zone`.
5. **`STUDIO` / `DAYLIGHT`**: Chuyển tức thời (`0 ms`, tái sử dụng PMREM IBL) giữa chế độ hầm gió tối **Obsidian Studio** và chế độ ánh sáng trắng **Alpine Schlieren Daylight**.
6. **`PAUSE` / `PLAY`** (phím `Space`): Tạm dừng/chạy lại dòng khí và bánh xe quay.

---

## 4. Thử Nghiệm DRS, Venturi Ground-Effect & Ngưỡng Porpoising

### Bước 1 — Quan Sát Hiệu Ứng Gầm Venturi & Vực Thẳm Porpoising (`< 18.0 mm`)
1. Tại thanh đáy **`TransientDock`**, kéo thanh trượt **`FRONT RIDE H`** từ `35.0 mm` xuống dần `20.0 mm` -> `18.0 mm`: lực ép gầm (`venturi_floor` + `diffuser`) tăng mạnh theo quy luật lũy thừa nghịch đảo `(18/h)^0.68`, áp suất tối thiểu `Cp_min` âm sâu hơn và `L/D` tăng vọt.
2. Tiếp tục hạ xuống dưới **`18.0 mm`** (hoặc bấm gói **`Porpoising Stall (16mm)`** bên cột trái):
   - Dải cảnh báo đỏ **`VENTURI THROAT STALL ACTIVE (< 18.0 MM)`** xuất hiện ngay dưới thanh đỉnh kèm tần số cộng hưởng (`4.2–7.8 Hz`).
   - Trên mô hình 3D, khung xe nhún nảy đứng thực tế, dải dòng khí gầm chuyển đỏ nhấp nháy nhiễu loạn và lực ép sụt sâu.

### Bước 2 — Kích Hoạt Cánh Gió Chủ Động DRS / 2026 X-Mode
1. Nhấn nút **`DRS CLOSED`** trên thanh đỉnh để chuyển thành **`DRS OPEN`** (hoặc chọn gói **`Monza Low-Drag`** / **`2026 Active-Aero X-Mode`**).
2. Quan sát lá cánh trên của cánh gió sau tự động xoay mở góc (`-0.58 rad`), dòng khí khe DRS duỗi thẳng, tổng lực cản `C_D` giảm đúng **`22.0%`**, tổng lực ép `C_L` giảm **`14.0%`**, và tâm áp suất dịch nhẹ lên trục trước.

### Bước 3 — So Sánh A/B, Tối Ưu Hóa 4D & Xuất Hồ Sơ FIA / OpenFOAM
1. **So sánh A/B (Tab `2` — `A/B`)**: Nhấn **`LOCK A`** ở cột trái để khóa cấu hình gốc, sau đó chỉnh cánh gió hoặc chọn gói mới -> Tab `A/B` hiển thị tức thì chênh lệch `dCL`, `dCD`, `dL/D`, `dDF`, `dLap (s)` và `dVmax`, hỗ trợ đảo nhanh `Swap A/B`.
2. **Tối ưu đa biến có ràng buộc (Tab `3` — `OPT`)**: Chọn đường đua (`Monza`, `Monaco`, `Silverstone`), chọn hàm mục tiêu (`MAX_LD`, `MAX_DOWNFORCE`, `MIN_LAP_TIME`), đặt cửa sổ cân bằng (`43.5–46.5%`), độ cao gầm tối thiểu và trần Porpoising -> Hệ thống quét lưới 4D, vẽ **Biên Pareto** và cho phép bấm **`APPLY OPTIMAL TO 3D TUNNEL`** để áp thẳng lên xe 3D.
3. **Biểu đồ Cực Lực Cản & Mô Phỏng Đường Đua (Tab `4` — `POLAR`)**: Xem đường cong `C_L vs C_D` (DRS Đóng vs Mở), đường cong Porpoising `15–60 mm` và bảng chênh lệch 3 sector của từng đường đua.
4. **Xuất Hồ Sơ Kỹ Thuật (Tab `5` — `EXPORT`)**: Nhập tên đội, mã phiên thử, ghi chú -> Xem kết quả 5 hạng mục kiểm định FIA TD039, mã vân tay `SHA-256`, xem trước **`OpenFOAM controlDict`** / **`Aero Map CSV`**, tải file `.json` / `.csv` hoặc sao chép bảng thông số Markdown.

---

## 5. Phím Tắt Nhanh / Keyboard Shortcuts

| Phím Tắt | Chức Năng (VI) | Action (EN) |
| --- | --- | --- |
| `1` – `5` | Chuyển nhanh 5 tab của SolverDrawer (`INSPECT`, `A/B`, `OPT`, `POLAR`, `EXPORT`) | Switch right solver drawer panels 1 to 5 |
| `Space` | Tạm dừng / tiếp tục mô phỏng dòng khí 3D | Play / Pause 3D wind-tunnel simulation |
| `R` | Đặt lại góc nhìn camera về `ISO` | Reset 3D camera smoothly to `ISO` |
| `L` | Chuyển đổi ngôn ngữ giao diện `EN` / `VI` | Toggle English / Vietnamese UI dictionary |
| `?` | Bật / tắt bảng chú giải phím tắt | Toggle keyboard shortcut legend popover |
| `Escape` | Đóng hộp thoại phím tắt hoặc cửa sổ Tài Liệu Dự Án | Close shortcuts popover or Project Docs drawer |
