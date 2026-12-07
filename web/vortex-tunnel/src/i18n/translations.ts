/** Bilingual EN / VI dictionary for Vortex CFD Aero v3.0 (zero emojis). */

export type Lang = "en" | "vi";

export interface TranslationDict {
  brandTitle: string;
  brandSubtitle: string;
  versionBadge: string;
  engineTwinBadge: string;
  drsOpenLabel: string;
  drsClosedLabel: string;
  stallAlertBanner: string;
  tab01: string;
  tab02: string;
  tab03: string;
  tab04: string;
  tab01Short: string;
  tab02Short: string;
  tab03Short: string;
  tab04Short: string;
  camIso: string;
  camDiffuser: string;
  camSide: string;
  toggleStreamlines: string;
  toggleCpMap: string;
  webglMode: string;
  svgFallbackMode: string;
  controlsTitle: string;
  presetsLabel: string;
  resetBaseline: string;
  speedLabel: string;
  rideHeightLabel: string;
  stallThresholdHint: string;
  frontWingLabel: string;
  rearWingLabel: string;
  rakeLabel: string;
  yawLabel: string;
  airDensityLabel: string;
  frontalAreaLabel: string;
  drsActuatorLabel: string;
  drsEffectHint: string;
  kpiDynamicPressure: string;
  kpiDownforce: string;
  kpiDrag: string;
  kpiEfficiency: string;
  kpiBalance: string;
  kpiReynolds: string;
  kpiPorpoising: string;
  kpiAeroPower: string;
  frontAbbr: string;
  rearAbbr: string;
  balanceUndersteer: string;
  balanceNeutral: string;
  balanceOversteer: string;
  regimeStall: string;
  regimeMargin: string;
  regimeOptimal: string;
  regimeHighRide: string;
  cpChartTitle: string;
  cpChartSubtitle: string;
  cpUpperLegend: string;
  cpLowerLegend: string;
  cpSuctionCore: string;
  cpStationLabel: string;
  polarTitle: string;
  polarSubtitle: string;
  polarClosedCurve: string;
  polarDrsCurve: string;
  polarCurrentPoint: string;
  polarOptimalLd: string;
  dragSplitTitle: string;
  parasiticDragLabel: string;
  inducedDragLabel: string;
  porpoiseLabTitle: string;
  porpoiseLabSubtitle: string;
  stallZoneLabel: string;
  suctionPeakLabel: string;
  porpoiseFreqLabel: string;
  cpMinLabel: string;
  floorShareLabel: string;
  lapSimTitle: string;
  lapSimSubtitle: string;
  applyOptimalBtn: string;
  baselineLapLabel: string;
  predictedLapLabel: string;
  deltaLabel: string;
  vmaxTrapLabel: string;
  peakLatGLabel: string;
  drsGainLabel: string;
  porpoisePenLabel: string;
  sectorCol: string;
  characterCol: string;
  baseTimeCol: string;
  predTimeCol: string;
  deltaCol: string;
  avgSpeedCol: string;
  latGCol: string;
  comparativeTitle: string;
  comparativeSubtitle: string;
  fasterLabel: string;
  slowerLabel: string;
  fiaTitle: string;
  fiaSubtitle: string;
  teamNameLabel: string;
  sessionLabelField: string;
  targetCircuitField: string;
  notesField: string;
  certificateLabel: string;
  fingerprintLabel: string;
  overallStatusLabel: string;
  downloadJsonBtn: string;
  downloadCsvBtn: string;
  copySpecBtn: string;
  copiedToast: string;
  checkCodeCol: string;
  checkParamCol: string;
  checkMeasuredCol: string;
  checkLimitCol: string;
  checkStatusCol: string;
  telemetryPreviewTitle: string;
  loadingModule: string;
  footerLeft: string;
  footerRight: string;
  orbitHint: string;
  hudPause: string;
  hudPlay: string;
  hudResetCam: string;
  hudPausedGpu: string;
  hudReducedGpu: string;
  shortcutsBtn: string;
  shortcutsTitle: string;
  shortcutTabs: string;
  shortcutPlayPause: string;
  shortcutResetCam: string;
  shortcutLocale: string;
  shortcutLegend: string;
  shortcutClose: string;
  camTop: string;
  camVortex: string;
  sectionSliceOff: string;
  sectionSliceLong: string;
  sectionSliceLat: string;
  pitotRakeToggle: string;
  pitotLiveTitle: string;
  pitotPanelTitle: string;
  lightingStudio: string;
  lightingSchlieren: string;
  aeroTreeTitle: string;
  componentTreeLabel: string;
  allAssemblies: string;
  resetShort: string;
  lockBaselineShort: string;
  wingTrimLabel: string;
  transientDockTitle: string;
  transientRunBtn: string;
  transientScrubberLabel: string;
  speedShort: string;
  yawShort: string;
  frontRhShort: string;
  rearRhShort: string;
  oscilloscopeTitle: string;
  solverDrawerTitle: string;
  drawerInspect: string;
  drawerCompare: string;
  drawerOptimize: string;
  drawerPolar: string;
  drawerExport: string;
  fullCarBreakdownTitle: string;
  abDiffTitle: string;
  optimizerTitle: string;
  applyOptimizerBtn: string;
  apiLiveBadge: string;
  apiTwinBadge: string;
  seqBarTitle: string;
  seqAutoCycle: string;
  seqPhaseLaminar: string;
  seqPhaseAoa: string;
  seqPhasePiv: string;
  seqPhaseMach: string;
  soundOffPill: string;
  soundOnPill: string;
  soundAriaLabel: string;
  tourOffPill: string;
  tourOnPill: string;
  tourAriaLabel: string;
  tourStopPitotGantry: string;
  tourStopPivDiffuser: string;
  tourStopFrontWing: string;
  tourStopWindTunnel: string;
}

export const TRANSLATIONS: Record<Lang, TranslationDict> = {
  en: {
    brandTitle: "VORTEX CFD AERO",
    brandSubtitle: "3D Wind-Tunnel, Venturi Ground-Effect CFD & F1 Aero-Balance Studio",
    versionBadge: "v3.0 GOLD",
    engineTwinBadge: "SOLVER: VENTURI-CFD TWIN",
    drsOpenLabel: "DRS OPEN (-22% CD / -14% CL)",
    drsClosedLabel: "DRS CLOSED",
    stallAlertBanner: "VENTURI THROAT STALL ACTIVE (< 18.0 MM) — PORPOISING OSCILLATION DETECTED",
    tab01: "01 // 3D WIND TUNNEL & GROUND EFFECT",
    tab02: "02 // DRAG POLAR (CL vs CD) & PORPOISING LAB",
    tab03: "03 // CIRCUIT LAP-TIME SIMULATOR (MONZA/MONACO/SILVERSTONE)",
    tab04: "04 // FIA AERO SETUP & TELEMETRY EXPORT",
    tab01Short: "01 // 3D TUNNEL",
    tab02Short: "02 // DRAG POLAR",
    tab03Short: "03 // LAP SIM",
    tab04Short: "04 // FIA EXPORT",
    camIso: "ISO",
    camDiffuser: "DIFFUSER",
    camSide: "SIDE",
    toggleStreamlines: "FLOW",
    toggleCpMap: "CP MAP",
    webglMode: "WEBGL 3D",
    svgFallbackMode: "SVG SCHEMATIC",
    controlsTitle: "WIND-TUNNEL AERODYNAMIC CONTROLS",
    presetsLabel: "AERO PACKAGES",
    resetBaseline: "RESET BASELINE",
    speedLabel: "Freestream Airspeed",
    rideHeightLabel: "Underfloor Ride Height",
    stallThresholdHint: "Critical Venturi Stall < 18.0 mm",
    frontWingLabel: "Front Wing Flap Angle",
    rearWingLabel: "Rear Wing Main/Flap Angle",
    rakeLabel: "Chassis Floor Rake",
    yawLabel: "Crosswind Yaw Angle",
    airDensityLabel: "Air Density (rho)",
    frontalAreaLabel: "Reference Area (A)",
    drsActuatorLabel: "Rear Wing DRS Actuator",
    drsEffectHint: "-22% Total Drag / -14% Downforce / Forward CoP Shift",
    kpiDynamicPressure: "DYNAMIC PRESSURE q",
    kpiDownforce: "DOWNFORCE F_L",
    kpiDrag: "TOTAL DRAG F_D",
    kpiEfficiency: "AERO EFFICIENCY L/D",
    kpiBalance: "AERO BALANCE (F/R)",
    kpiReynolds: "REYNOLDS NUMBER Re",
    kpiPorpoising: "PORPOISING INDEX",
    kpiAeroPower: "AERO DRAG POWER",
    frontAbbr: "F",
    rearAbbr: "R",
    balanceUndersteer: "UNDERSTEER BIASED",
    balanceNeutral: "NEUTRAL BALANCED",
    balanceOversteer: "OVERSTEER BIASED",
    regimeStall: "VENTURI STALL / PORPOISING",
    regimeMargin: "PEAK SUCTION MARGIN",
    regimeOptimal: "OPTIMAL GROUND EFFECT",
    regimeHighRide: "HIGH RIDE / LOW SUCTION",
    cpChartTitle: "LONGITUDINAL SURFACE PRESSURE DISTRIBUTION (Cp)",
    cpChartSubtitle: "Upper Body vs Venturi Underfloor Suction Envelope (x/L = 0.00 Nose -> 1.00 Diffuser Exit)",
    cpUpperLegend: "Upper Body Cp",
    cpLowerLegend: "Underfloor Venturi Cp",
    cpSuctionCore: "Venturi Throat Min Cp",
    cpStationLabel: "Active Station",
    polarTitle: "AERODYNAMIC DRAG POLAR (CL vs CD)",
    polarSubtitle: "CD = CD0 + CL^2 / (pi * e * AR) across Rear Wing Trim (0-24 deg), DRS Closed vs Open",
    polarClosedCurve: "DRS Closed Polar",
    polarDrsCurve: "DRS Open Polar (-22% CD)",
    polarCurrentPoint: "Current Setup",
    polarOptimalLd: "Max L/D Peak",
    dragSplitTitle: "DRAG DECOMPOSITION & COMPONENT LIFT",
    parasiticDragLabel: "Parasitic Drag (CD0)",
    inducedDragLabel: "Induced Drag (CL^2 / pi*e*AR)",
    porpoiseLabTitle: "VENTURI GROUND-EFFECT & PORPOISING STALL CURVE (15 -> 60 mm)",
    porpoiseLabSubtitle: "Underfloor Suction CL & Oscillation Risk Index vs Ride Height (Stall Threshold = 18.0 mm)",
    stallZoneLabel: "PORPOISING STALL ZONE (<18mm)",
    suctionPeakLabel: "Peak Attached Suction (18.0 mm)",
    porpoiseFreqLabel: "Resonance Freq",
    cpMinLabel: "Peak Suction Cp_min",
    floorShareLabel: "Underfloor CL Share",
    lapSimTitle: "TRACK SECTOR LAP-TIME DELTA SOLVER",
    lapSimSubtitle: "Quasi-Steady Power-Drag & Lateral-G Cornering Balance across Monza, Monaco & Silverstone",
    applyOptimalBtn: "APPLY CIRCUIT OPTIMAL AERO",
    baselineLapLabel: "Baseline Lap",
    predictedLapLabel: "Predicted Lap",
    deltaLabel: "Lap Delta",
    vmaxTrapLabel: "Vmax Speed Trap",
    peakLatGLabel: "Peak Lateral G",
    drsGainLabel: "DRS Lap Gain",
    porpoisePenLabel: "Porpoising Penalty",
    sectorCol: "Sector",
    characterCol: "Circuit Profile",
    baseTimeCol: "Baseline",
    predTimeCol: "Predicted",
    deltaCol: "Delta",
    avgSpeedCol: "Avg Speed",
    latGCol: "Peak G",
    comparativeTitle: "3-CIRCUIT CROSS-TRACK DELTA COMPARISON",
    comparativeSubtitle: "How your current aero configuration performs simultaneously on Low-Drag, High-DF & Balanced circuits",
    fasterLabel: "FASTER VS BASELINE",
    slowerLabel: "SLOWER VS BASELINE",
    fiaTitle: "FIA TECHNICAL HOMOLOGATION & TELEMETRY EXPORT",
    fiaSubtitle: "Automated TD039 Ride-Height / Porpoising Audit, Balance Window & Deterministic SHA-256 Setup Fingerprint",
    teamNameLabel: "Engineering Team",
    sessionLabelField: "Session Identifier",
    targetCircuitField: "Homologation Circuit",
    notesField: "Race Engineer Setup Notes",
    certificateLabel: "Certificate ID",
    fingerprintLabel: "SHA-256 Setup Fingerprint",
    overallStatusLabel: "FIA Compliance",
    downloadJsonBtn: "EXPORT JSON SETUP",
    downloadCsvBtn: "EXPORT CSV TELEMETRY",
    copySpecBtn: "COPY SPEC SHEET",
    copiedToast: "COPIED TO CLIPBOARD",
    checkCodeCol: "FIA Code",
    checkParamCol: "Inspection Parameter",
    checkMeasuredCol: "Measured Value",
    checkLimitCol: "Regulation Window",
    checkStatusCol: "Status",
    telemetryPreviewTitle: "CSV TELEMETRY PAYLOAD PREVIEW",
    loadingModule: "Initializing CFD Visualization Module...",
    footerLeft: "VORTEX CFD AERO v3.0 // Alpine Wind-Tunnel Daylight Telemetry Suite",
    footerRight: "Python 3.12 FastAPI + TypeScript Physics Twin + Three.js WebGL",
    orbitHint: "Drag 360 deg | Scroll zoom | Right-drag pan",
    hudPause: "PAUSE",
    hudPlay: "PLAY",
    hudResetCam: "RESET",
    hudPausedGpu: "PAUSED | 0 GPU",
    hudReducedGpu: "REDUCED | 0 GPU",
    shortcutsBtn: "KEYS",
    shortcutsTitle: "TUNNEL KEYBOARD SHORTCUTS",
    shortcutTabs: "Switch CFD workbench tabs",
    shortcutPlayPause: "Play / Pause 3D tunnel airflow",
    shortcutResetCam: "Reset 3D camera smoothly",
    shortcutLocale: "Toggle EN / VI language",
    shortcutLegend: "Toggle shortcut legend",
    shortcutClose: "Close legend",
    camTop: "TOP",
    camVortex: "VORTEX",
    sectionSliceOff: "SLICE",
    sectionSliceLong: "SLICE Y-X",
    sectionSliceLat: "SLICE Y-Z",
    pitotRakeToggle: "PITOT",
    pitotLiveTitle: "3D KIEL-PROBE PITOT RAKE",
    pitotPanelTitle: "3D PITOT-RAKE WAKE PROBE",
    lightingStudio: "STUDIO",
    lightingSchlieren: "DAYLIGHT",
    aeroTreeTitle: "AERO ASSEMBLY TREE",
    componentTreeLabel: "6-COMPONENT TREE",
    allAssemblies: "ALL",
    resetShort: "RST",
    lockBaselineShort: "LOCK A",
    wingTrimLabel: "AERO TRIM & DENSITY",
    transientDockTitle: "TRANSIENT TIME-DOMAIN SCRUBBER",
    transientRunBtn: "PLAY LAP",
    transientScrubberLabel: "Transient timeline seconds",
    speedShort: "SPEED",
    yawShort: "YAW (0-12)",
    frontRhShort: "FRONT RIDE H",
    rearRhShort: "REAR RIDE H",
    oscilloscopeTitle: "LIVE TELEMETRY OSCILLOSCOPE",
    solverDrawerTitle: "CFD SOLVER & COMPARE",
    drawerInspect: "INSPECT",
    drawerCompare: "A/B",
    drawerOptimize: "OPT",
    drawerPolar: "POLAR",
    drawerExport: "EXPORT",
    fullCarBreakdownTitle: "6-ASSEMBLY FORCE SPLIT",
    abDiffTitle: "A/B BASELINE VS ACTIVE DIFF",
    optimizerTitle: "CONSTRAINED L/D OPTIMIZER",
    applyOptimizerBtn: "APPLY OPTIMAL TO 3D TUNNEL",
    apiLiveBadge: "LIVE API",
    apiTwinBadge: "DETERMINISTIC TWIN",
    seqBarTitle: "TEST SEQUENCE",
    seqAutoCycle: "AUTO",
    seqPhaseLaminar: "Front-Wing Ground-Effect",
    seqPhaseAoa: "Pitot-Rake Traverse",
    seqPhasePiv: "Laser-PIV Diffuser",
    seqPhaseMach: "Full Wind Tunnel",
    soundOffPill: "SOUND: OFF",
    soundOnPill: "SOUND: ON",
    soundAriaLabel: "Toggle procedural wind-tunnel audio foley",
    tourOffPill: "TOUR",
    tourOnPill: "TOUR: ON",
    tourAriaLabel: "Toggle cinematic guided wind-tunnel camera tour",
    tourStopPitotGantry: "Pitot-Rake Gantry",
    tourStopPivDiffuser: "Laser-PIV Diffuser",
    tourStopFrontWing: "Front-Wing Ground-Effect",
    tourStopWindTunnel: "Full Wind Tunnel",
  },
  vi: {
    brandTitle: "VORTEX CFD AERO",
    brandSubtitle: "Ham Gio Khi Dong Hoc 3D, Hieu Ung Mat Dat Venturi & Can Bang F1",
    versionBadge: "v3.0 GOLD",
    engineTwinBadge: "BO GIAI: SONG SINH VENTURI-CFD",
    drsOpenLabel: "DRS MO (-22% CD / -14% CL)",
    drsClosedLabel: "DRS DONG",
    stallAlertBanner: "CANH BAO THAT LUONG VENTURI (< 18.0 MM) — DAO DONG PORPOISING KICH HOAT",
    tab01: "01 // HAM GIO 3D & HIEU UNG MAT DAT",
    tab02: "02 // BIEU DO CUC LUC CAN (CL/CD) & PORPOISING",
    tab03: "03 // MO PHONG VONG DUA (MONZA/MONACO/SILVERSTONE)",
    tab04: "04 // CAU HINH FIA & XUAT DU LIEU DO LUONG",
    tab01Short: "01 // HAM GIO 3D",
    tab02Short: "02 // CL vs CD",
    tab03Short: "03 // VONG DUA",
    tab04Short: "04 // XUAT FIA",
    camIso: "GOC HAM GIO ISO",
    camDiffuser: "GAM KHUYEN TAN VENTURI",
    camSide: "MAT CAT NGANG",
    toggleStreamlines: "DONG KHI 3D",
    toggleCpMap: "BAN DO AP SUAT CP",
    webglMode: "WEBGL 3D",
    svgFallbackMode: "SO DO SVG",
    controlsTitle: "BANG DIEU KHIEN KHI DONG HOC HAM GIO",
    presetsLabel: "GOI CAU HINH NHANH",
    resetBaseline: "VE MAC DINH",
    speedLabel: "Van Toc Dong Khi Tu Do",
    rideHeightLabel: "Khoang Sang Gam Xe (h_ride)",
    stallThresholdHint: "Nguong That Luong Venturi < 18.0 mm",
    frontWingLabel: "Goc Canh Gio Truoc",
    rearWingLabel: "Goc Canh Gio Sau",
    rakeLabel: "Goc Chuc Gam Xe (Rake)",
    yawLabel: "Goc Gio Ngang (Yaw)",
    airDensityLabel: "Mat Do Khong Khi (rho)",
    frontalAreaLabel: "Dien Tich Can Truoc (A)",
    drsActuatorLabel: "Co Cau Mo Canh DRS Sau",
    drsEffectHint: "Giam 22% Luc Can / Giam 14% Luc Ep / Dich Tam Ap Ve Truoc",
    kpiDynamicPressure: "AP SUAT DONG q",
    kpiDownforce: "LUC EP XUONG F_L",
    kpiDrag: "TONG LUC CAN F_D",
    kpiEfficiency: "HIEU SUAT L/D",
    kpiBalance: "CAN BANG KHI DONG (T/S)",
    kpiReynolds: "SO REYNOLDS Re",
    kpiPorpoising: "CHI SO PORPOISING",
    kpiAeroPower: "CONG SUAT CAN GIO",
    frontAbbr: "T",
    rearAbbr: "S",
    balanceUndersteer: "THIEN THIEU LAI",
    balanceNeutral: "CAN BANG TRUNG TINH",
    balanceOversteer: "THIEN THUA LAI",
    regimeStall: "THAT LUONG / PORPOISING",
    regimeMargin: "BIEN HUT CUC DAI",
    regimeOptimal: "HIEU UNG MAT DAT TOI UU",
    regimeHighRide: "GAM CAO / HUT YEU",
    cpChartTitle: "PHAN BO HE SO AP SUAT BE MAT DOC THAN XE (Cp)",
    cpChartSubtitle: "Than Tren vs Vung Hut Gam Venturi (x/L = 0.00 Mui Xe -> 1.00 Cua Ra Khuech Tan)",
    cpUpperLegend: "Cp Be Mat Tren",
    cpLowerLegend: "Cp Gam Hut Venturi",
    cpSuctionCore: "Cp Hut Cuc Dai Tai Co Venturi",
    cpStationLabel: "Tram Do Hien Tai",
    polarTitle: "DUONG CONG CUC LUC CAN (CL vs CD)",
    polarSubtitle: "CD = CD0 + CL^2 / (pi * e * AR) theo Goc Canh Sau (0-24 do), DRS Dong vs Mo",
    polarClosedCurve: "Duong Cuc DRS Dong",
    polarDrsCurve: "Duong Cuc DRS Mo (-22% CD)",
    polarCurrentPoint: "Diem Hoat Dong",
    polarOptimalLd: "Dinh Hieu Suat L/D",
    dragSplitTitle: "PHAN TACH LUC CAN & LUC EP THANH PHAN",
    parasiticDragLabel: "Luc Can Ky Sinh (CD0)",
    inducedDragLabel: "Luc Can Cam Ung (CL^2 / pi*e*AR)",
    porpoiseLabTitle: "DUONG CONG HIEU UNG MAT DAT VENTURI & PORPOISING (15 -> 60 mm)",
    porpoiseLabSubtitle: "Luc Ep Gam CL & Chi So Rung Lac theo Khoang Sang Gam (Nguong That Luong = 18.0 mm)",
    stallZoneLabel: "VUNG THAT LUONG (<18mm)",
    suctionPeakLabel: "Dinh Hut Bam Dong (18.0 mm)",
    porpoiseFreqLabel: "Tan So Cong Huong",
    cpMinLabel: "Ap Suat Hut Cp_min",
    floorShareLabel: "Ti Trong Luc Ep Gam",
    lapSimTitle: "BO GIAI CHENH LECH THOI GIAN SECTOR DUONG DUA",
    lapSimSubtitle: "Can Bang Cong Suat - Luc Can & Gia Toc Ngang tai Monza, Monaco & Silverstone",
    applyOptimalBtn: "AP DUNG CAU HINH TOI UU DUONG DUA",
    baselineLapLabel: "Vong Chuan",
    predictedLapLabel: "Vong Du Bao",
    deltaLabel: "Chenh Lech",
    vmaxTrapLabel: "Toc Do Cuc Dai Vmax",
    peakLatGLabel: "Gia Toc Ngang Max",
    drsGainLabel: "Loi Ich DRS",
    porpoisePenLabel: "Phat Porpoising",
    sectorCol: "Sector",
    characterCol: "Dac Tinh Doan",
    baseTimeCol: "Chuan",
    predTimeCol: "Du Bao",
    deltaCol: "Chenh Lech",
    avgSpeedCol: "Toc Do TB",
    latGCol: "G Ngang",
    comparativeTitle: "SO SANH CHENH LECH DONG THOI 3 DUONG DUA",
    comparativeSubtitle: "Danh gia hieu qua cung mot goi khi dong hoc tren duong dua Can Thap, Luc Ep Cao & Can Bang",
    fasterLabel: "NHANH HON CHUAN",
    slowerLabel: "CHAM HON CHUAN",
    fiaTitle: "KIEM DINH KY THUAT FIA & XUAT TELEMETRY",
    fiaSubtitle: "Kiem Tra Nguong Gam TD039 / Porpoising, Cua So Can Bang & Van Tay Cau Hinh SHA-256",
    teamNameLabel: "Doi Ky Thuat",
    sessionLabelField: "Ma Phien Thu Nghiem",
    targetCircuitField: "Duong Dua Kiem Dinh",
    notesField: "Ghi Chu Ky Su Duong Dua",
    certificateLabel: "Ma Chung Nhan FIA",
    fingerprintLabel: "Van Tay Cau Hinh SHA-256",
    overallStatusLabel: "Trang Thai FIA",
    downloadJsonBtn: "TAI XUONG JSON",
    downloadCsvBtn: "TAI XUONG CSV",
    copySpecBtn: "SAO CHEP BANG THONG SO",
    copiedToast: "DA SAO CHEP VAO BO NHO",
    checkCodeCol: "Ma FIA",
    checkParamCol: "Hang Muc Kiem Tra",
    checkMeasuredCol: "Gia Tri Do",
    checkLimitCol: "Gioi Han Quy Dinh",
    checkStatusCol: "Ket Qua",
    telemetryPreviewTitle: "XEM TRUOC DU LIEU CSV TELEMETRY",
    loadingModule: "Dang khoi tao mo-dun truc quan CFD...",
    footerLeft: "VORTEX CFD AERO v3.0 // Bo Cong Cu Ham Gio Khi Dong Hoc",
    footerRight: "Python 3.12 FastAPI + Song Sinh Vat Ly TypeScript + Three.js WebGL",
    orbitHint: "Kéo xoay 360° | Cuộn phóng to/nhỏ | Chuột phải dịch",
    hudPause: "TAM DUNG",
    hudPlay: "CHAY",
    hudResetCam: "DAT LAI",
    hudPausedGpu: "TAM DUNG | 0 GPU",
    hudReducedGpu: "GIAM CHUYEN DONG | 0 GPU",
    shortcutsBtn: "PHIM TAT",
    shortcutsTitle: "PHIM TAT HAM GIO CFD",
    shortcutTabs: "Chuyen doi 4 tab CFD",
    shortcutPlayPause: "Tam dung / chay dong khi 3D",
    shortcutResetCam: "Dat lai goc camera 3D muot",
    shortcutLocale: "Chuyen doi ngon ngu EN / VI",
    shortcutLegend: "Bat / tat bang phim tat",
    shortcutClose: "Dong bang phim tat",
    camTop: "NHIN TU TREN",
    camVortex: "XOAY DUOI CANH",
    sectionSliceOff: "TAT MAT CAT",
    sectionSliceLong: "MAT CAT Y-X",
    sectionSliceLat: "MAT CAT Y-Z",
    pitotRakeToggle: "DAU DO PITOT",
    pitotLiveTitle: "DAU DO KHI DONG PITOT 3D",
    pitotPanelTitle: "CAM BIEN PITOT VUNG XOAY",
    lightingStudio: "HAM GIO TOI",
    lightingSchlieren: "ANH SANG SCHLIEREN",
    aeroTreeTitle: "CAY CUM KHI DONG",
    componentTreeLabel: "6 CUM KHI DONG HOC",
    allAssemblies: "TAT CA",
    resetShort: "MAC DINH",
    lockBaselineShort: "KHOA A",
    wingTrimLabel: "TINH CHINH CANH & KHI",
    transientDockTitle: "THANH THOI GIAN QUA DO",
    transientRunBtn: "CHAY VONG",
    transientScrubberLabel: "Thanh truot thoi gian qua do",
    speedShort: "TOC DO",
    yawShort: "YAW (0-12)",
    frontRhShort: "GAM TRUOC",
    rearRhShort: "GAM SAU",
    oscilloscopeTitle: "DAO DONG KY TELEMETRY",
    solverDrawerTitle: "BO GIAI & SO SANH CFD",
    drawerInspect: "SOI CUM",
    drawerCompare: "SO SANH",
    drawerOptimize: "TOI UU",
    drawerPolar: "CUC LUC",
    drawerExport: "XUAT FILE",
    fullCarBreakdownTitle: "PHAN BO LUC 6 CUM XE",
    abDiffTitle: "SO SANH A/B CO SO VS HIEN TAI",
    optimizerTitle: "TOI UU DA BIEN CO RANG BUOC",
    applyOptimizerBtn: "AP DUNG TOI UU VAO HAM GIO 3D",
    apiLiveBadge: "LIVE API",
    apiTwinBadge: "DETERMINISTIC TWIN",
    seqBarTitle: "CHUỖI THỬ NGHIỆM",
    seqAutoCycle: "TỰ ĐỘNG",
    seqPhaseLaminar: "Hiệu Ứng Cánh Trước",
    seqPhaseAoa: "Quét Giàn Pitot",
    seqPhasePiv: "Laser PIV Khuếch Tán",
    seqPhaseMach: "Toàn Hầm Gió CFD",
    soundOffPill: "ÂM: TẮT",
    soundOnPill: "ÂM: BẬT",
    soundAriaLabel: "Bật hoặc tắt âm thanh mô phỏng hầm gió",
    tourOffPill: "TOUR",
    tourOnPill: "TOUR: BẬT",
    tourAriaLabel: "Bật hoặc tắt chế độ tham quan camera điện ảnh",
    tourStopPitotGantry: "Giàn Robot Pitot",
    tourStopPivDiffuser: "Laser PIV Khuếch Tán",
    tourStopFrontWing: "Hiệu Ứng Cánh Trước",
    tourStopWindTunnel: "Toàn Hầm Gió",
  },
};
