/**
 * USTHB L2 Automatique — TP Électronique Fondamentale 1 (TP ELN)
 * Catalog of all 11 Hero Lab Instruments (13 catalog variants) in strict metric scale (1 unit = 1 m).
 * 1-to-1 faithful to the real USTHB lab hardware photos:
 *  - PS1-PSU/EV right-side DIN power output -> MCM1 / MCM3 POWER DIN input
 *  - Full real active zones on MCM1 (Circuits II & III), MCM3 (CCI & CCII), and 20-socket Platine Transistor
 *  - Dual BNC-to-banana CH1/CH2 + COM pairs on CALTEK CA8020
 *  - Real right-edge terminals on PSY Decade Boxes R4 & R3
 */

export const INSTRUMENT_CATALOG = {
  module_mcm1: {
    id: 'module_mcm1',
    modelCode: '01',
    name: 'Module EV MCM1 (DC Circuits)',
    shortName: 'MCM1',
    category: 'board',
    specs: 'Circuits II (41–50, J30–J37) & III (51–55, J38–J43) · Alim DIN',
    footprint: { width: 0.60, depth: 0.36, height: 0.022 },
    color: '#1f7a3d',
    defaultPosition: [0.0, 0, 0.18],
    jumpers: [
      // === CIRCUITS II (Superposition) — photo-faithful mcm1_clean_01a.jpg ===
      { id: 'J30', label: 'J30 (+12V → RV5)', orientation: 'V', localPos: [-0.212, 0.024, 0.044] },
      { id: 'J31', label: 'J31 (+12V direct — sans RV5)', orientation: 'V', localPos: [-0.164, 0.024, 0.032] },
      { id: 'J32', label: 'J32 (Curseur RV5 44 → 45)', orientation: 'V', localPos: [-0.164, 0.024, 0.068] },
      { id: 'J33', label: 'J33 (Shunt Ampèremètre 45–46)', orientation: 'H', localPos: [-0.094, 0.024, 0.048] },
      { id: 'J34', label: 'J34 (Branche R15)', orientation: 'V', localPos: [-0.034, 0.024, 0.034] },
      { id: 'J35', label: 'J35 (Court-circuite R17)', orientation: 'V', localPos: [-0.056, 0.024, 0.106] },
      { id: 'J36', label: 'J36 (Branche R16)', orientation: 'V', localPos: [0.008, 0.024, 0.046] },
      { id: 'J37', label: 'J37 (Court-circuite R18)', orientation: 'V', localPos: [0.016, 0.024, 0.128] },
      // === CIRCUITS III (Ohm / Thévenin / Norton) — photo-faithful vertical 52-(A)-53 & inline H J40/J41 ===
      { id: 'J38', label: 'J38 (+12V → R19)', orientation: 'V', localPos: [0.078, 0.024, 0.030] },
      { id: 'J39', label: 'J39 (Mise à la masse R19 — ⚠ OUVERT si J38 fermé !)', orientation: 'V', localPos: [0.078, 0.024, 0.098] },
      { id: 'J40', label: 'J40 (R21 → Borne 52)', orientation: 'H', localPos: [0.160, 0.024, 0.052] },
      { id: 'J41', label: 'J41 (RV6 → Borne 52 — au lieu de R21)', orientation: 'H', localPos: [0.188, 0.024, 0.052] },
      { id: 'J42', label: 'J42 (Shunt Ampèremètre 52–53)', orientation: 'V', localPos: [0.146, 0.024, 0.084] },
      { id: 'J43', label: 'J43 (Shunt R22 — piège examen !)', orientation: 'V', localPos: [0.206, 0.024, 0.128] },
    ],
    terminals: [
      { id: 'PWR_DIN', label: 'MCM1 Entrée Alim DIN (POWER)', shortLabel: 'POWER', socketColor: '#18181b', polarity: 'din', localPos: [0.254, 0.0285, -0.143], labelOffset: [0, 0.030, -0.012] },
      // === CIRCUITS II (Superposition) — all 10 real 2mm sockets ===
      { id: '41', label: 'MCM1 Borne 41 (+12V)', shortLabel: '41', socketColor: '#d4af37', localPos: [-0.212, 0.024, 0.018], labelOffset: [-0.010, 0.022, -0.006] },
      { id: '42', label: 'MCM1 Borne 42 (Haut RV5)', shortLabel: '42', socketColor: '#d4af37', localPos: [-0.212, 0.024, 0.070], labelOffset: [-0.010, 0.022, 0] },
      { id: '43', label: 'MCM1 Borne 43 (Bas RV5)', shortLabel: '43', socketColor: '#18181b', polarity: 'neg', localPos: [-0.212, 0.024, 0.122], labelOffset: [-0.010, 0.022, 0.006] },
      { id: '44', label: 'MCM1 Borne 44 (Curseur RV5)', shortLabel: '44', socketColor: '#d4af37', localPos: [-0.164, 0.024, 0.096], labelOffset: [-0.008, 0.022, 0.006] },
      { id: '45', label: 'MCM1 Borne 45 (mA+)', shortLabel: '45', socketColor: '#dc2626', polarity: 'pos', localPos: [-0.118, 0.024, 0.018], labelOffset: [-0.006, 0.022, -0.008] },
      { id: '46', label: 'MCM1 Borne 46 (mA−)', shortLabel: '46', socketColor: '#2563eb', localPos: [-0.070, 0.024, 0.018], labelOffset: [0.006, 0.022, -0.008] },
      { id: '47', label: 'MCM1 Borne 47 (V+)', shortLabel: '47', socketColor: '#dc2626', polarity: 'pos', localPos: [-0.070, 0.024, 0.106], labelOffset: [-0.006, 0.022, 0.006] },
      { id: '48', label: 'MCM1 Borne 48 (V− GND)', shortLabel: '48', socketColor: '#18181b', polarity: 'neg', localPos: [-0.070, 0.024, 0.144], labelOffset: [-0.006, 0.022, 0.010] },
      { id: '49', label: 'MCM1 Borne 49 (Avant J36)', shortLabel: '49', socketColor: '#d4af37', localPos: [0.008, 0.024, 0.018], labelOffset: [0.008, 0.022, -0.006] },
      { id: '50', label: 'MCM1 Borne 50 (Avant R16)', shortLabel: '50', socketColor: '#d4af37', localPos: [0.008, 0.024, 0.074], labelOffset: [0.008, 0.022, 0] },
      // === CIRCUITS III (Ohm / Thévenin / Norton) — photo-faithful vertical 52-(A)-53 & collinear J42-54-55 ===
      { id: '51', label: 'MCM1 Borne 51 (Branche R23/R24)', shortLabel: '51', socketColor: '#d4af37', localPos: [0.148, 0.024, 0.018], labelOffset: [0, 0.022, -0.008] },
      { id: '52', label: 'MCM1 Borne 52 (Point A / mA+)', shortLabel: '52', socketColor: '#dc2626', polarity: 'pos', localPos: [0.174, 0.024, 0.064], labelOffset: [0.008, 0.022, -0.004] },
      { id: '53', label: 'MCM1 Borne 53 (mA− / R22 haut)', shortLabel: '53', socketColor: '#2563eb', localPos: [0.174, 0.024, 0.104], labelOffset: [0.008, 0.022, 0] },
      { id: '54', label: 'MCM1 Borne 54 (V+ R22)', shortLabel: '54', socketColor: '#dc2626', polarity: 'pos', localPos: [0.146, 0.024, 0.114], labelOffset: [-0.008, 0.022, 0] },
      { id: '55', label: 'MCM1 Borne 55 (Point B / GND)', shortLabel: '55', socketColor: '#18181b', polarity: 'neg', localPos: [0.146, 0.024, 0.148], labelOffset: [-0.008, 0.022, 0.010] },
    ],
  },

  module_mcm3: {
    id: 'module_mcm3',
    modelCode: '02',
    name: 'Module EV MCM3 (Diodes & Redressement)',
    shortName: 'MCM3',
    category: 'board',
    specs: 'CCI (1–6, D1/D2/Z1) · CCII (7–8, D3–D6, C1–C5, R2–R4) · Alim DIN',
    footprint: { width: 0.625, depth: 0.375, height: 0.022 },
    color: '#1f7a3d',
    defaultPosition: [-0.12, 0, 0.18],
    jumpers: [
      // === Block 1 (CCI: J1–J13 — photo-faithful mcm3_real.jpg, vertical 5-(A)-6 + J13) ===
      { id: 'J1', label: 'J1 (Alim +Vcc CCI)', orientation: 'H', localPos: [-0.268, 0.024, -0.074] },
      { id: 'J2', label: 'J2 (Alim −Vcc CCI)', orientation: 'H', localPos: [-0.268, 0.024, -0.052] },
      { id: 'J3', label: 'J3 (Alim 24V~ CCI)', orientation: 'H', localPos: [-0.268, 0.024, -0.030] },
      { id: 'J4', label: 'J4 (Retour 24V~ CCI)', orientation: 'H', localPos: [-0.268, 0.024, 0.014] },
      { id: 'J5', label: 'J5 (Retour +Vcc CCI)', orientation: 'H', localPos: [-0.268, 0.024, 0.036] },
      { id: 'J6', label: 'J6 (Retour −Vcc CCI)', orientation: 'H', localPos: [-0.268, 0.024, 0.058] },
      { id: 'J7', label: 'J7 (Liaison R1 → Bus Diodes 2–5)', orientation: 'H', localPos: [-0.212, 0.024, -0.046] },
      { id: 'J8', label: 'J8 (Diode D1 haut)', orientation: 'V', localPos: [-0.188, 0.024, -0.044] },
      { id: 'J9', label: 'J9 (Diode D1 bas)', orientation: 'V', localPos: [-0.188, 0.024, 0.034] },
      { id: 'J10', label: 'J10 (Diode D2 haut)', orientation: 'V', localPos: [-0.154, 0.024, -0.044] },
      { id: 'J11', label: 'J11 (Diode D2 bas)', orientation: 'V', localPos: [-0.154, 0.024, 0.034] },
      { id: 'J12', label: 'J12 (Diode Zener Z1 6V2)', orientation: 'V', localPos: [-0.124, 0.024, -0.038] },
      { id: 'J13', label: 'J13 (Shunt Ampèremètre 5–6)', orientation: 'V', localPos: [-0.068, 0.024, -0.046] },
      // === Block 2 (CCII: J14–J31 — photo-faithful mcm3_top_photo_02a.jpg) ===
      { id: 'J14', label: 'J14 (Diode D3 — Mono & Graetz)', orientation: 'V', localPos: [-0.014, 0.024, -0.074] },
      { id: 'J15', label: 'J15 (Diode D4 — Pont de Graetz)', orientation: 'V', localPos: [-0.014, 0.024, 0.058] },
      { id: 'J16', label: 'J16 (Diode D5 — Pont de Graetz)', orientation: 'V', localPos: [0.018, 0.024, -0.074] },
      { id: 'J17', label: 'J17 (Diode D6 — Pont de Graetz)', orientation: 'V', localPos: [0.018, 0.024, 0.058] },
      { id: 'J18', label: 'J18 (Diode D7 haut)', orientation: 'V', localPos: [0.050, 0.024, -0.074] },
      { id: 'J19', label: 'J19 (Diode D7 / Pont bas)', orientation: 'V', localPos: [0.050, 0.024, 0.032] },
      { id: 'J20', label: 'J20 (Retour Mono direct AC2 — ⚠ OUVERT en Graetz !)', orientation: 'H', localPos: [0.066, 0.024, 0.014] },
      { id: 'C1', silkLabel: 'J21', label: 'J21 · Filtre C1 (10 µF)', orientation: 'V', localPos: [0.082, 0.024, -0.074] },
      { id: 'C2', silkLabel: 'J22', label: 'J22 · Filtre C2 (10 µF)', orientation: 'V', localPos: [0.082, 0.024, 0.058] },
      { id: 'C3', silkLabel: 'J23', label: 'J23 · Filtre C3 (100 µF)', orientation: 'V', localPos: [0.114, 0.024, -0.074] },
      { id: 'C4', silkLabel: 'J26', label: 'J26 · Filtre C4 (100 µF)', orientation: 'V', localPos: [0.114, 0.024, 0.058] },
      { id: 'J24', label: 'J24 (Shunt Inductance L — rail haut)', orientation: 'H', localPos: [0.138, 0.024, -0.046] },
      { id: 'C5', silkLabel: 'J25', label: 'J25 · Filtre C5 (470 µF)', orientation: 'V', localPos: [0.162, 0.024, -0.026] },
      { id: 'J27', label: 'J27 (Retour Masse Bus C1/C3)', orientation: 'V', localPos: [0.130, 0.024, 0.036] },
      { id: 'J28', label: 'J28 (Shunt Ampèremètre 7–8)', orientation: 'H', localPos: [0.186, 0.024, -0.046] },
      { id: 'J29', label: 'J29 (Charge R2 = 1 kΩ)', orientation: 'V', localPos: [0.210, 0.024, -0.026] },
      { id: 'J30', label: 'J30 (Charge R3 = 10 kΩ)', orientation: 'V', localPos: [0.238, 0.024, -0.026] },
      { id: 'J31', label: 'J31 (Charge R4 = 2.2 kΩ)', orientation: 'V', localPos: [0.266, 0.024, -0.026] },
    ],
    terminals: [
      { id: 'PWR_DIN', label: 'MCM3 Entrée Alim DIN (POWER)', shortLabel: 'POWER', socketColor: '#18181b', polarity: 'din', localPos: [0.264, 0.0285, -0.146], labelOffset: [0, 0.030, -0.012] },
      // CCI sockets 1–6 (vertical 5-(A)-6 on right column; P2 collinear with J8/D1/J9)
      { id: 'Z_A', label: 'CCI Borne 1 / Nœud A (Entrée R1)', shortLabel: '1 (A)', socketColor: '#dc2626', polarity: 'pos', localPos: [-0.236, 0.024, -0.074], labelOffset: [0, 0.024, -0.008] },
      { id: 'P2', label: 'CCI Borne 2 (Sortie mA)', shortLabel: '2', socketColor: '#d4af37', localPos: [-0.188, 0.024, -0.074], labelOffset: [0, 0.024, -0.008] },
      { id: 'Z_B', label: 'CCI Borne 3 / Nœud B (Masse Virt. R1–Z1)', shortLabel: '3 (B)', socketColor: '#18181b', polarity: 'neg', localPos: [-0.236, 0.024, -0.008], labelOffset: [0.012, 0.022, 0] },
      { id: 'Z_C', label: 'CCI Borne 4 / Nœud C (Anode Z1)', shortLabel: '4 (C)', socketColor: '#2563eb', localPos: [-0.236, 0.024, 0.058], labelOffset: [0.012, 0.022, 0.010] },
      { id: 'P5', label: 'CCI Borne 5 (mA Z1+)', shortLabel: '5', socketColor: '#d4af37', localPos: [-0.088, 0.024, -0.074], labelOffset: [0, 0.024, -0.008] },
      { id: 'P6', label: 'CCI Borne 6 (mA Z1−)', shortLabel: '6', socketColor: '#d4af37', localPos: [-0.088, 0.024, -0.018], labelOffset: [0, 0.024, 0.008] },
      // CCII sockets AC1/AC2, inline 7–8 (collinear with C5 & R2), R2+, R2−
      { id: 'AC1', label: 'CCII Entrée AC1 (Milieu D3–D4)', shortLabel: 'AC1', socketColor: '#eab308', localPos: [-0.044, 0.024, -0.024], labelOffset: [-0.010, 0.024, -0.008] },
      { id: 'AC2', label: 'CCII Entrée AC2 (Milieu D5–D6)', shortLabel: 'AC2', socketColor: '#eab308', localPos: [-0.044, 0.024, 0.014], labelOffset: [-0.010, 0.024, 0.010] },
      { id: 'P7', label: 'CCII Borne 7 (Amont R2)', shortLabel: '7', socketColor: '#d4af37', localPos: [0.162, 0.024, -0.074], labelOffset: [0, 0.024, -0.008] },
      { id: 'P8', label: 'CCII Borne 8 (Aval mA)', shortLabel: '8', socketColor: '#d4af37', localPos: [0.210, 0.024, -0.074], labelOffset: [0, 0.024, -0.008] },
      { id: 'OUT_POS', label: 'CCII Sortie + R2 (Haut R2)', shortLabel: 'R2+', socketColor: '#dc2626', polarity: 'pos', localPos: [0.288, 0.024, -0.074], labelOffset: [0.010, 0.024, -0.008] },
      { id: 'OUT_NEG', label: 'CCII Sortie − R2 (Masse R2)', shortLabel: 'R2−', socketColor: '#18181b', polarity: 'neg', localPos: [0.288, 0.024, 0.058], labelOffset: [0.010, 0.024, 0.010] },
    ],
  },

  platine_transistor: {
    id: 'platine_transistor',
    modelCode: '03',
    name: 'Platine Étude du Transistor (2N2222A)',
    shortName: 'Platine BJT',
    category: 'board',
    specs: '20 bornes réelles (4 mm) · NPN 2N2222A · RB=8k · RC1=500Ω · R1=18k · R2=2.2k · RC=2.2k · RE=220Ω · RL=47k',
    footprint: { width: 0.44, depth: 0.30, height: 0.066 },
    color: '#e2e8f0',
    defaultPosition: [-0.02, 0, 0.18],
    jumpers: [],
    terminals: [
      // === TOP RAIL: 4 RED SOCKETS (min 37.6mm clearance across all 20 sockets) ===
      { id: 'RV_TOP', label: 'Platine BJT (RV+ / +EB)', shortLabel: 'RV+', socketColor: '#dc2626', polarity: 'pos', localPos: [-0.148, 0.042, -0.104], labelOffset: [0, 0.024, -0.012] },
      { id: 'R1_TOP', label: 'Platine BJT (Haut R1 / +Vcc)', shortLabel: 'R1+', socketColor: '#dc2626', polarity: 'pos', localPos: [-0.094, 0.042, -0.104], labelOffset: [0, 0.024, -0.012] },
      { id: 'RC1_TOP', label: 'Platine BJT (+EC / Rail RC)', shortLabel: '+EC', socketColor: '#dc2626', polarity: 'pos', localPos: [0.018, 0.042, -0.104], labelOffset: [-0.018, 0.024, 0.006] },
      { id: 'VCC', label: 'Platine BJT (+Vcc / +12V)', shortLabel: '+Vcc', socketColor: '#dc2626', polarity: 'pos', localPos: [0.184, 0.042, -0.104], labelOffset: [0, 0.024, -0.012] },

      // === POTENTIOMETER BOTTOM (1 BLACK SOCKET) ===
      { id: 'RV_OUT', label: 'Platine BJT (Curseur RV)', shortLabel: 'RV', socketColor: '#18181b', localPos: [-0.148, 0.042, -0.040], labelOffset: [-0.012, 0.024, 0] },

      // === MIDDLE ROW: BLUE & BLACK SOCKETS ===
      { id: 'C1_IN', label: 'Platine BJT (Entrée Ve / C1)', shortLabel: 'Ve', socketColor: '#2563eb', localPos: [-0.148, 0.042, 0.012], labelOffset: [-0.012, 0.024, 0.006] },
      { id: 'C1_OUT', label: 'Platine BJT (Nœud R1–R2–C1)', shortLabel: 'C1', socketColor: '#2563eb', localPos: [-0.094, 0.042, 0.012], labelOffset: [0, 0.024, -0.010] },
      { id: 'RB_IN', label: 'Platine BJT (Entrée RB)', shortLabel: 'RB', socketColor: '#2563eb', localPos: [-0.054, 0.042, 0.012], labelOffset: [0, 0.024, 0.010] },
      { id: 'B', label: 'Platine BJT (Base B)', shortLabel: 'B', socketColor: '#18181b', localPos: [0.008, 0.042, 0.012], labelOffset: [-0.008, 0.026, 0.010] },
      { id: 'RC_OUT', label: 'Platine BJT (Sortie RC 2.2kΩ)', shortLabel: 'RC', socketColor: '#2563eb', localPos: [0.018, 0.042, -0.046], labelOffset: [-0.010, 0.024, -0.006] },
      { id: 'RC1_OUT', label: 'Platine BJT (Sortie RC1)', shortLabel: 'RC1', socketColor: '#2563eb', localPos: [0.062, 0.042, -0.046], labelOffset: [0.010, 0.024, -0.006] },
      { id: 'C', label: 'Platine BJT (Collecteur C)', shortLabel: 'C', socketColor: '#18181b', localPos: [0.046, 0.042, -0.012], labelOffset: [0.010, 0.026, 0] },
      { id: 'E', label: 'Platine BJT (Émetteur E)', shortLabel: 'E', socketColor: '#18181b', polarity: 'neg', localPos: [0.046, 0.042, 0.038], labelOffset: [-0.008, 0.024, 0.008] },
      { id: 'C2_IN', label: 'Platine BJT (Entrée C2)', shortLabel: 'C2', socketColor: '#2563eb', localPos: [0.108, 0.042, -0.004], labelOffset: [0, 0.024, -0.010] },
      { id: 'VS_OUT', label: 'Platine BJT (Sortie Vs / C2)', shortLabel: 'Vs', socketColor: '#2563eb', localPos: [0.184, 0.042, -0.004], labelOffset: [0.012, 0.024, -0.006] },

      // === LOWER ROW: 3 BLUE SOCKETS (RE, CE, RL) ===
      { id: 'RE_TOP', label: 'Platine BJT (Haut RE 220Ω)', shortLabel: 'RE', socketColor: '#2563eb', localPos: [0.076, 0.042, 0.062], labelOffset: [0, 0.024, -0.008] },
      { id: 'CE_TOP', label: 'Platine BJT (Haut CE)', shortLabel: 'CE+', socketColor: '#2563eb', localPos: [0.130, 0.042, 0.062], labelOffset: [0, 0.024, -0.008] },
      { id: 'RL_TOP', label: 'Platine BJT (Haut RL 47kΩ)', shortLabel: 'RL', socketColor: '#2563eb', localPos: [0.184, 0.042, 0.062], labelOffset: [0.012, 0.024, -0.006] },

      // === BOTTOM GROUND RAIL: 2 BLACK SOCKETS ===
      { id: 'GND_L', label: 'Platine BJT (Masse Gauche)', shortLabel: 'GND1', socketColor: '#18181b', polarity: 'neg', localPos: [-0.094, 0.042, 0.114], labelOffset: [0, 0.024, 0.012] },
      { id: 'GND', label: 'Platine BJT (Masse GND)', shortLabel: 'GND', socketColor: '#18181b', polarity: 'neg', localPos: [0.184, 0.042, 0.114], labelOffset: [0.010, 0.024, 0.012] },
    ],
  },

  alim_ps1_psu: {
    id: 'alim_ps1_psu',
    modelCode: '04',
    name: 'Alimentation EV PS1-PSU/EV',
    shortName: 'PS1-PSU/EV',
    category: 'source',
    specs: 'Sortie DIN latérale (MCM1/MCM3) · S5: 1.3–24V DC · S2: 24V~ · S4: ±12V',
    footprint: { width: 0.38, depth: 0.20, height: 0.16 },
    color: '#8b8d8a',
    defaultPosition: [0.0, 0, -0.18],
    terminals: [
      // Right-side DIN power output (powers EV MCM1 & EV MCM3 via 1 grey DIN umbilical cord!)
      { id: 'DIN_OUT', label: 'PS1 Sortie DIN Latérale (MCM1/MCM3)', shortLabel: 'DIN', socketColor: '#18181b', polarity: 'din', localPos: [0.193, 0.045, 0.045], rotation: [0, 0, -Math.PI / 2], exitDir: [1, 0, 0], labelOffset: [0.020, 0.028, 0] },
      // Front-panel banana ports (centered inside S5/S2/S4 boxes, clear of borders & polarity labels)
      { id: 'S5_NEG', label: 'PS1 S5 − (Var DC)', shortLabel: 'S5−', socketColor: '#18181b', polarity: 'neg', localPos: [-0.158, 0.052, 0.102], rotation: [Math.PI / 2, 0, 0], labelOffset: [-0.012, 0.028, 0.014] },
      { id: 'S5_POS', label: 'PS1 S5 + (1.3–24V)', shortLabel: 'S5+', socketColor: '#dc2626', polarity: 'pos', localPos: [-0.125, 0.052, 0.102], rotation: [Math.PI / 2, 0, 0], labelOffset: [0.006, 0.028, 0.014] },
      { id: 'S2_AC1', label: 'PS1 S2 24V~ (1)', shortLabel: '24V~', socketColor: '#eab308', localPos: [-0.022, 0.052, 0.102], rotation: [Math.PI / 2, 0, 0], labelOffset: [-0.008, 0.028, 0.014] },
      { id: 'S2_AC2', label: 'PS1 S2 24V~ (2)', shortLabel: '24V~', socketColor: '#eab308', localPos: [0.010, 0.052, 0.102], rotation: [Math.PI / 2, 0, 0], labelOffset: [0.008, 0.028, 0.014] },
      { id: 'S4_0V', label: 'PS1 S4 0V (Masse)', shortLabel: '0V', socketColor: '#18181b', polarity: 'neg', localPos: [0.132, 0.052, 0.102], rotation: [Math.PI / 2, 0, 0], labelOffset: [-0.006, 0.028, 0.014] },
      { id: 'S4_P12', label: 'PS1 S4 +12V DC', shortLabel: '+12V', socketColor: '#dc2626', polarity: 'pos', localPos: [0.162, 0.052, 0.102], rotation: [Math.PI / 2, 0, 0], labelOffset: [0.012, 0.028, 0.014] },
    ],
  },

  alim_voltcraft: {
    id: 'alim_voltcraft',
    modelCode: '05',
    name: 'Alimentation Voltcraft PS-302A',
    shortName: 'Voltcraft 30V',
    category: 'source',
    specs: '0–30V DC / 2A · Afficheur analogique V/A',
    footprint: { width: 0.22, depth: 0.24, height: 0.14 },
    color: '#b5b6b2',
    defaultPosition: [-0.04, 0, -0.14],
    terminals: [
      { id: 'NEG', label: 'Voltcraft − (Bleu)', shortLabel: '−', socketColor: '#2563eb', polarity: 'neg', localPos: [0.026, 0.038, 0.122], rotation: [Math.PI / 2, 0, 0], labelOffset: [-0.010, 0.030, 0.014] },
      { id: 'GND', label: 'Voltcraft Terre (⏚)', shortLabel: '⏚', socketColor: '#eab308', localPos: [0.056, 0.038, 0.122], rotation: [Math.PI / 2, 0, 0], labelOffset: [0, 0.030, 0.014] },
      { id: 'POS', label: 'Voltcraft + (Rouge)', shortLabel: '+', socketColor: '#dc2626', polarity: 'pos', localPos: [0.086, 0.038, 0.122], rotation: [Math.PI / 2, 0, 0], labelOffset: [0.010, 0.030, 0.014] },
    ],
  },

  gbf_gfg8015g: {
    id: 'gbf_gfg8015g',
    modelCode: '06',
    name: 'GBF GW Instek GFG-8015G',
    shortName: 'GBF 8015G',
    category: 'source',
    specs: '0.2 Hz – 2 MHz · BNC→Banane 50 Ω',
    footprint: { width: 0.24, depth: 0.24, height: 0.10 },
    color: '#7a7165',
    defaultPosition: [-0.54, 0, -0.10],
    terminals: [
      { id: 'OUT_SIG', label: 'GBF Sortie 50Ω (+)', shortLabel: 'OUT', socketColor: '#dc2626', polarity: 'pos', localPos: [0.066, 0.042, 0.132], rotation: [Math.PI / 2, 0, 0], labelOffset: [-0.010, 0.034, 0.014] },
      { id: 'OUT_GND', label: 'GBF Masse (COM)', shortLabel: 'GND', socketColor: '#18181b', polarity: 'neg', localPos: [0.098, 0.042, 0.132], rotation: [Math.PI / 2, 0, 0], labelOffset: [0.012, 0.034, 0.014] },
    ],
  },

  oscillo_caltek: {
    id: 'oscillo_caltek',
    modelCode: '07',
    name: 'Oscilloscope CALTEK CA8020 (20 MHz)',
    shortName: 'CALTEK 20MHz',
    category: 'meter',
    specs: '2 Voies CH1/CH2 (Adaptateurs BNC→Banane) · Mode X-Y',
    footprint: { width: 0.34, depth: 0.28, height: 0.18 },
    color: '#d6cfc2',
    defaultPosition: [0.54, 0, -0.06],
    terminals: [
      // Real dual BNC-to-banana adapters: CH1 (+ / COM1) on left, CH2 (+ / COM) on right (internally common ground!)
      { id: 'CH1', label: 'Oscillo CH1 + (X)', shortLabel: 'CH1', socketColor: '#eab308', polarity: 'pos', localPos: [0.012, 0.036, 0.146], rotation: [Math.PI / 2, 0, 0], labelOffset: [-0.010, 0.032, 0.014] },
      { id: 'COM1', label: 'Oscillo CH1 COM (Masse)', shortLabel: 'COM1', socketColor: '#18181b', polarity: 'neg', localPos: [0.042, 0.036, 0.146], rotation: [Math.PI / 2, 0, 0], labelOffset: [0, 0.022, 0.014] },
      { id: 'CH2', label: 'Oscillo CH2 + (Y)', shortLabel: 'CH2', socketColor: '#2563eb', polarity: 'pos', localPos: [0.104, 0.036, 0.146], rotation: [Math.PI / 2, 0, 0], labelOffset: [-0.008, 0.032, 0.014] },
      { id: 'COM', label: 'Oscillo CH2 COM (Masse)', shortLabel: 'COM', socketColor: '#18181b', polarity: 'neg', localPos: [0.134, 0.036, 0.146], rotation: [Math.PI / 2, 0, 0], labelOffset: [0.010, 0.022, 0.014] },
    ],
  },

  multimeter_phywe_a: {
    id: 'multimeter_phywe_a',
    modelCode: '08A',
    name: 'Milliampèremètre PHYWE 07036.00',
    shortName: 'PHYWE mA',
    category: 'meter',
    specs: 'DC/AC · 1 mA – 3 A · Classe 2.5',
    footprint: { width: 0.14, depth: 0.20, height: 0.075 },
    color: '#e5e7eb',
    defaultPosition: [-0.56, 0, 0.14],
    terminals: [
      { id: 'COM', label: 'PHYWE mA COM (−)', shortLabel: 'COM', socketColor: '#18181b', polarity: 'neg', localPos: [-0.034, 0.077, -0.08], labelOffset: [-0.014, 0.032, -0.008] },
      { id: 'POS', label: 'PHYWE mA +', shortLabel: '+mA', socketColor: '#dc2626', polarity: 'pos', localPos: [0.034, 0.077, -0.08], labelOffset: [0.014, 0.032, -0.008] },
    ],
  },

  multimeter_phywe_v: {
    id: 'multimeter_phywe_v',
    modelCode: '08V',
    name: 'Voltmètre PHYWE 07035.00',
    shortName: 'PHYWE V',
    category: 'meter',
    specs: 'DC/AC · 0.3 V – 300 V · 30 kΩ/V',
    footprint: { width: 0.14, depth: 0.20, height: 0.075 },
    color: '#e5e7eb',
    defaultPosition: [0.46, 0, -0.14],
    terminals: [
      { id: 'COM', label: 'PHYWE V COM (−)', shortLabel: 'COM', socketColor: '#18181b', polarity: 'neg', localPos: [-0.034, 0.077, -0.08], labelOffset: [-0.014, 0.032, -0.008] },
      { id: 'POS', label: 'PHYWE V +', shortLabel: '+V', socketColor: '#dc2626', polarity: 'pos', localPos: [0.034, 0.077, -0.08], labelOffset: [0.014, 0.032, -0.008] },
    ],
  },

  voltmeter: {
    id: 'voltmeter',
    modelCode: '09',
    name: 'Voltmètre Analogique GANZ PDV',
    shortName: 'GANZ PDV',
    category: 'meter',
    specs: 'DC/AC · 3 / 7.5 / 30 / 75 / 150 / 450 V · 5000 Ω/V',
    footprint: { width: 0.26, depth: 0.22, height: 0.088 },
    color: '#8e9398',
    defaultPosition: [0.54, 0, 0.14],
    terminals: [
      { id: 'COM', label: 'GANZ PDV COM (−)', shortLabel: 'COM', socketColor: '#18181b', polarity: 'neg', localPos: [0.088, 0.072, -0.048], labelOffset: [0.014, 0.034, -0.010] },
      { id: 'V', label: 'GANZ PDV + (V)', shortLabel: '+V', socketColor: '#dc2626', polarity: 'pos', localPos: [0.088, 0.072, -0.002], labelOffset: [0.012, 0.034, 0.010] },
    ],
  },

  galvano_jinling: {
    id: 'galvano_jinling',
    modelCode: '10',
    name: 'Galvanomètre Jinling LD0607.4',
    shortName: 'Galvano µA',
    category: 'meter',
    specs: 'Zéro central · ±150 µA / ±25 mA · DC',
    footprint: { width: 0.16, depth: 0.20, height: 0.085 },
    color: '#f5f0e1',
    defaultPosition: [-0.44, 0, 0.17],
    terminals: [
      { id: 'MA25', label: 'Galvano ±25 mA', shortLabel: '25mA', socketColor: '#dc2626', polarity: 'pos', localPos: [-0.048, 0.087, 0.072], labelOffset: [-0.014, 0.032, 0.012] },
      { id: 'UA150', label: 'Galvano ±150 µA', shortLabel: '150µA', socketColor: '#dc2626', polarity: 'pos', localPos: [0, 0.087, 0.072], labelOffset: [0, 0.032, 0.014] },
      { id: 'COM', label: 'Galvano COM (−)', shortLabel: 'COM', socketColor: '#18181b', polarity: 'neg', localPos: [0.048, 0.087, 0.072], labelOffset: [0.014, 0.032, 0.012] },
    ],
  },

  decade_psy_r4: {
    id: 'decade_psy_r4',
    modelCode: '11A',
    name: 'Boîte à Décade PSY Bx R4 (×1 kΩ)',
    shortName: 'PSY R4 (×1k)',
    category: 'passive',
    specs: '0 – 10 kΩ · Pas 1 kΩ · Précision 0.5%',
    footprint: { width: 0.12, depth: 0.12, height: 0.085 },
    color: '#c2591a',
    defaultPosition: [-0.58, 0, 0.06],
    terminals: [
      // Real orange PSY box: both active resistor sockets sit on the right edge!
      { id: 'E1', label: 'PSY R4 Borne 1 (Haut)', shortLabel: 'R4-1', socketColor: '#dc2626', localPos: [0.038, 0.087, -0.036], labelOffset: [0.014, 0.030, -0.008] },
      { id: 'E2', label: 'PSY R4 Borne 2 (Bas)', shortLabel: 'R4-2', socketColor: '#eab308', localPos: [0.038, 0.087, 0.036], labelOffset: [0.014, 0.030, 0.008] },
    ],
  },

  decade_psy_r3: {
    id: 'decade_psy_r3',
    modelCode: '11B',
    name: 'Boîte à Décade PSY Bx R3 (×100 Ω)',
    shortName: 'PSY R3 (×100)',
    category: 'passive',
    specs: '0 – 1 kΩ · Pas 100 Ω · Précision 0.5%',
    footprint: { width: 0.12, depth: 0.12, height: 0.085 },
    color: '#c2591a',
    defaultPosition: [-0.58, 0, 0.25],
    terminals: [
      { id: 'E1', label: 'PSY R3 Borne 1 (Haut)', shortLabel: 'R3-1', socketColor: '#dc2626', localPos: [0.038, 0.087, -0.036], labelOffset: [0.014, 0.030, -0.008] },
      { id: 'E2', label: 'PSY R3 Borne 2 (Bas)', shortLabel: 'R3-2', socketColor: '#eab308', localPos: [0.038, 0.087, 0.036], labelOffset: [0.014, 0.030, 0.008] },
    ],
  },
};

export const OSCILLOSCOPE_SPEC = INSTRUMENT_CATALOG.oscillo_caltek;
export const INSTRUMENT_LIST = Object.values(INSTRUMENT_CATALOG);

export function getCatalogSpec(instanceId) {
  if (!instanceId) return null;
  const baseType = instanceId.split('#')[0];
  return INSTRUMENT_CATALOG[baseType] || null;
}

export function getTerminalWorldPosition(instanceId, terminalId, instrumentPositions = {}) {
  const spec = getCatalogSpec(instanceId);
  if (!spec) return [0, 0.05, 0];
  const instPos = instrumentPositions[instanceId] || spec.defaultPosition || [0, 0, 0];
  const term = spec.terminals.find((t) => t.id === terminalId);
  if (!term) return [instPos[0], instPos[1] + 0.05, instPos[2]];
  return [
    instPos[0] + term.localPos[0],
    instPos[1] + term.localPos[1],
    instPos[2] + term.localPos[2],
  ];
}

export function formatTerminalName(fullId) {
  if (!fullId || !fullId.includes(':')) return fullId || '';
  const [instId, termId] = fullId.split(':');
  const spec = getCatalogSpec(instId);
  if (!spec) return fullId;
  const suffix = instId.includes('#') ? `#${instId.split('#')[1]}` : '';
  const term = spec.terminals.find((t) => t.id === termId);
  return `${spec.shortName}${suffix} (${term ? term.shortLabel : termId})`;
}

export function getJumperWorldPosition(instanceId, jumperId, instrumentPositions = {}) {
  const spec = getCatalogSpec(instanceId);
  if (!spec) return [0, 0.024, 0];
  const instPos = instrumentPositions[instanceId] || spec.defaultPosition || [0, 0, 0];
  const jmp = (spec.jumpers || []).find((j) => j.id === jumperId);
  if (!jmp) return [instPos[0], instPos[1] + 0.024, instPos[2]];
  return [
    instPos[0] + jmp.localPos[0],
    instPos[1] + jmp.localPos[1],
    instPos[2] + jmp.localPos[2],
  ];
}

export function formatJumperName(fullKey) {
  if (!fullKey || !fullKey.includes(':')) return fullKey || '';
  const [instId, jmpId] = fullKey.split(':');
  const spec = getCatalogSpec(instId);
  const jmp = (spec?.jumpers || []).find((j) => j.id === jmpId);
  if (!spec) return fullKey;
  if (jmp?.silkLabel) return `${spec.shortName} ${jmp.silkLabel}/${jmp.id}`;
  return `${spec.shortName} ${jmpId}`;
}

export function getTerminalPolarity(fullId) {
  if (!fullId || !fullId.includes(':')) return null;
  const [instId, termId] = fullId.split(':');
  const spec = getCatalogSpec(instId);
  const term = spec?.terminals.find((t) => t.id === termId);
  return term?.polarity || null;
}
