/**
 * USTHB L2 Automatique — TP Électronique Fondamentale 1 (TP ELN)
 * Pure-JS Electronics Physics Engine covering all 9 TP montages (zero NaN/Infinity/phantom-gain bugs).
 * Calibrated 1-to-1 to real USTHB ELN analog instruments:
 *  - PHYWE 07035.00 (Voltmeter DC: 0.3..300 V, dual scale N=100 / N=30)
 *  - PHYWE 07036.00 (Ammeter DC: 1 mA..3 A, dual scale N=100 / N=30)
 *  - GANZ PDV (Voltmeter DC: 3..450 V, dual scale N=150 / N=30)
 *  - Jinling LD0607.4 (Center-zero Galvanometer: ±150 µA / ±25 mA direct arcs)
 */

export const METER_CALIBRES = {
  voltmeter: [3, 7.5, 30, 75, 150, 450],
  multimeter_phywe_v: [0.3, 1, 3, 10, 30, 100, 300],
  multimeter_phywe_a: [1, 3, 10, 30, 100, 300, 1000, 3000],
  galvano_jinling: [150, 25000],
};

export const TP1_R22_OHMS = 1000;

export function getMeterMaxCalibre(baseType) {
  const list = METER_CALIBRES[baseType];
  return list ? list[list.length - 1] : 30;
}

export function getMeterDefaultManualCalibre(baseType) {
  // Jinling LD0607.4 uses separate physical sockets (±150 µA vs ±25 mA); TP3 wires ±150 µA
  if (baseType === 'galvano_jinling') return 150;
  return getMeterMaxCalibre(baseType);
}

export function formatCalibreLabel(baseType, cal, unit = '') {
  if (baseType === 'galvano_jinling') {
    return cal >= 1000 ? `±${cal / 1000} mA` : `±${cal} µA`;
  }
  if (baseType === 'multimeter_phywe_a') {
    return cal >= 1000 ? `${cal / 1000} A` : `${cal} mA`;
  }
  return `${cal} ${unit}`.trim();
}

export function getScaleMaxForCalibre(baseType, cal) {
  if (baseType === 'voltmeter') {
    // GANZ PDV: 0–30 for 3/30 V; 0–150 for 7.5/75/150/450 V
    return cal === 3 || cal === 30 ? 30 : 150;
  }
  if (baseType === 'multimeter_phywe_v') {
    // PHYWE 07035.00: 0–30 for 0.3/3/30/300 V; 0–100 for 1/10/100 V
    return cal === 0.3 || cal === 3 || cal === 30 || cal === 300 ? 30 : 100;
  }
  if (baseType === 'multimeter_phywe_a') {
    // PHYWE 07036.00: 0–30 for 3/30/300 mA & 3 A; 0–100 for 1/10/100 mA & 1 A
    return cal === 3 || cal === 30 || cal === 300 || cal === 3000 ? 30 : 100;
  }
  if (baseType === 'galvano_jinling') {
    // Center-zero direct arcs: ±150 µA or ±25 mA
    return cal >= 1000 ? 25 : 150;
  }
  return 100;
}

export function autoPickCalibre(baseType, absVal) {
  const list = METER_CALIBRES[baseType] || [30];
  for (const c of list) {
    if (absVal <= c * 0.98) return c;
  }
  return list[list.length - 1];
}

export function buildMeterStatus({ id, base, label, signedVal, unit, customCalibres, active, centerZero = false }) {
  const absVal = Math.abs(signedVal);
  const recommendedCalibre = autoPickCalibre(base, absVal);
  const cal = customCalibres?.[id] || recommendedCalibre;
  const frac = active ? signedVal / cal : 0;
  const clampedNeedle = centerZero
    ? Math.max(-1.06, Math.min(1.06, frac))
    : Math.max(-0.06, Math.min(1.06, frac));

  const scaleMax = getScaleMaxForCalibre(base, cal);
  const absFrac = Math.abs(frac);
  const isReversed = active && signedVal < -1e-4 && !centerZero;
  const percentFS = isReversed ? 0 : Number((Math.min(absFrac, 1.06) * 100).toFixed(1));
  const rawDivs = isReversed ? 0 : centerZero ? frac * scaleMax : absFrac * scaleMax;
  const divs = Math.abs(rawDivs) > 0 && Math.abs(rawDivs) < 1 ? Number(rawDivs.toFixed(2)) : Number(rawDivs.toFixed(1));

  let status = 'idle';
  if (active) {
    if (isReversed) status = 'reversed';
    else if (absFrac > 1.0) status = 'overload';
    else if (absVal <= 1e-4) status = 'zero';
    else if (absFrac < 0.2) status = 'low';
    else status = 'optimal';
  }

  const calibreLabel = formatCalibreLabel(base, cal, unit);
  const valFixed = Number(signedVal.toFixed(unit === 'µA' ? 1 : 2));
  const sym = unit === 'V' ? 'U' : 'I';

  let formulaText = '';
  if (isReversed) {
    formulaText = 'Polarité inversée : aiguille bloquée à gauche (< 0) — inverser + et COM';
  } else if (centerZero) {
    const arcUnit = cal >= 1000 ? 'mA' : 'µA';
    const shownDirect = cal >= 1000 ? (signedVal / 1000).toFixed(2) : signedVal.toFixed(1);
    const plusSign = signedVal > 1e-4 ? '+' : '';
    formulaText = `Lecture directe (${calibreLabel}) : ${plusSign}${shownDirect} ${arcUnit}`;
  } else {
    const cNum = base === 'multimeter_phywe_a' && cal >= 1000 ? cal / 1000 : cal;
    const cUnit = base === 'multimeter_phywe_a' && cal >= 1000 ? 'A' : unit;
    const divStr = Math.abs(rawDivs) > 0 && Math.abs(rawDivs) < 1 ? Math.abs(rawDivs).toFixed(2) : Math.abs(divs).toFixed(1);
    const resShown = base === 'multimeter_phywe_a' && cal >= 1000
      ? `${(Math.abs(signedVal) / 1000).toFixed(3)} A`
      : `${Math.abs(valFixed).toFixed(unit === 'µA' ? 1 : 2)} ${unit}`;
    formulaText = `${sym} = (${cNum} ${cUnit} × ${divStr}) / ${scaleMax} ≈ ${resShown}`;
  }

  return {
    needle: clampedNeedle,
    overloaded: status === 'overload',
    entry: {
      id,
      baseType: base,
      label,
      value: valFixed,
      unit,
      calibre: cal,
      calibreLabel,
      recommendedCalibre,
      calibres: METER_CALIBRES[base] || [30],
      scaleMax,
      divisions: divs,
      graduations: divs,
      percentFS,
      centerZero,
      formulaText,
      status,
    },
  };
}

function simulateRectifier({ vpp = 20, fullWave = false, capUf = 0, rLoad = 1000, secDiv = 0.005, inverted = false }) {
  const freq = 50;
  const T = 1 / freq;
  const Em = vpp / 2;
  const signE = inverted ? -1 : 1;
  const vd = fullWave ? 1.4 : 0.7;
  const sMax = Math.max(0, Em - vd);
  const duration = Math.max(0.001, secDiv * 10);
  const N = Math.min(1200, Math.max(200, Math.ceil(duration * freq * 48)));
  const dt = duration / (N - 1);
  const tau = capUf > 0 ? rLoad * (capUf * 1e-6) : 0;

  const ch1 = fullWave ? null : [];
  const ch2 = [];
  let vc = 0;

  // Steady-state warm-up over 2 full 50 Hz cycles for capacitor voltage (matching signE phase)
  if (tau > 0) {
    for (let k = 0; k < 200; k++) {
      const t = (k / 100) * T;
      const e = signE * Em * Math.sin(2 * Math.PI * freq * t);
      const rect = fullWave ? Math.max(0, Math.abs(e) - vd) : Math.max(0, e - vd);
      vc = Math.max(rect, vc * Math.exp(-(T / 100) / tau));
    }
  }

  // Compute exact 1-cycle metrics independent of displayed secDiv
  let cycleSum = 0;
  let cycleMin = Infinity;
  let cycleMax = -Infinity;
  let vcMetric = vc;
  const M = 200;
  const dtMetric = T / M;
  for (let k = 0; k < M; k++) {
    const t = k * dtMetric;
    const e = signE * Em * Math.sin(2 * Math.PI * freq * t);
    const rect = fullWave ? Math.max(0, Math.abs(e) - vd) : Math.max(0, e - vd);
    vcMetric = tau > 0 ? Math.max(rect, vcMetric * Math.exp(-dtMetric / tau)) : rect;
    cycleSum += vcMetric;
    if (vcMetric < cycleMin) cycleMin = vcMetric;
    if (vcMetric > cycleMax) cycleMax = vcMetric;
  }

  for (let i = 0; i < N; i++) {
    const t = i * dt;
    const e = signE * Em * Math.sin(2 * Math.PI * freq * t);
    const rect = fullWave ? Math.max(0, Math.abs(e) - vd) : Math.max(0, e - vd);
    vc = tau > 0 ? Math.max(rect, vc * Math.exp(-dt / tau)) : rect;
    if (ch1) ch1.push(e);
    ch2.push(vc);
  }

  const vMoy = cycleSum / M;
  const deltaV = capUf > 0 ? Math.max(0, cycleMax - cycleMin) : sMax;
  const ripplePct = vMoy > 0.01 ? (deltaV / vMoy) * 100 : 0;

  return {
    mode: 'YT',
    ch1,
    ch2,
    ch1DcOffset: 0,
    ch2DcOffset: vMoy,
    secDiv,
    sMax: Number(sMax.toFixed(2)),
    vMoy: Number(vMoy.toFixed(2)),
    deltaV: Number(deltaV.toFixed(2)),
    ripplePct: Number(ripplePct.toFixed(1)),
    iMaxMa: Number(((sMax / rLoad) * 1000).toFixed(2)),
    iMoyMa: Number(((vMoy / rLoad) * 1000).toFixed(2)),
  };
}

function simulateZenerXY({ vpp = 20, r1 = 2200, vz = 6.2, vf = 0.7, ch2Invert = true, secDiv = 0.005 }) {
  const vp = vpp / 2;
  const rz = 15;
  const rf = 12;
  const evalZener = (theta) => {
    const vg = vp * Math.sin(theta);
    let vd = vg;
    let idMa = 0;
    if (vg > vf) {
      const iAmp = (vg - vf) / (r1 + rf);
      vd = vf + iAmp * rf;
      idMa = iAmp * 1000;
    } else if (vg < -vz) {
      const iAmp = (vg + vz) / (r1 + rz);
      vd = -vz + iAmp * rz;
      idMa = iAmp * 1000;
    }
    const vy = (ch2Invert ? 1 : -1) * (idMa * r1) / 1000;
    return { vd, vy, idMa };
  };

  // Closed 1-cycle X-Y characteristic
  const xyPoints = [];
  for (let i = 0; i < 160; i++) {
    const { vd, vy, idMa } = evalZener((i / 159) * 2 * Math.PI);
    xyPoints.push({ x: vd, y: vy, idMa });
  }

  // Time-base aware Y-T waveforms (50 Hz GBF)
  const freq = 50;
  const duration = Math.max(0.001, (secDiv || 0.005) * 10);
  const N = Math.min(1200, Math.max(200, Math.ceil(duration * freq * 48)));
  const ch1 = [];
  const ch2 = [];
  for (let i = 0; i < N; i++) {
    const t = (i / (N - 1)) * duration;
    const { vd, vy } = evalZener(2 * Math.PI * freq * t);
    ch1.push(vd);
    ch2.push(vy);
  }

  return {
    mode: 'XY',
    xyPoints,
    ch1,
    ch2,
    vz,
    vf,
    vp,
    breakdownReached: vp > vz,
  };
}

export function solveMontageCircuit({
  montage,
  variant = 'default',
  jumpers = {},
  sourceVoltage = 12,
  powerOn = false,
  decadeR4 = 2,
  decadeR3 = 8,
  theveninOpenCircuit = false,
  baseCurrentUa = 30,
  gbfAmplitudeMv = 20,
  ch2Invert = true,
  secDiv = null,
  customCalibres = {},
  validation = { status: 'incomplete', meterPolarities: {} },
}) {
  const validCircuit = validation?.status === 'valid' || validation?.status === 'warning';
  const active = Boolean(powerOn && validCircuit);
  const breakerTripped = Boolean(validation?.status === 'danger');
  const pol = validation?.meterPolarities || {};

  const needles = {};
  const meterStatuses = {};
  const readings = [];
  const summary = [];
  const overloads = {};
  let oscilloscopeData = { active: false, mode: 'YT' };

  const pushMeter = (id, base, label, val, unit, centerZero = false) => {
    const signed = active ? val * (pol[id] || 1) : 0;
    const { needle, overloaded, entry } = buildMeterStatus({
      id,
      base,
      label,
      signedVal: signed,
      unit,
      customCalibres,
      active,
      centerZero,
    });
    needles[id] = needle;
    meterStatuses[id] = entry;
    readings.push(entry);
    if (overloaded) overloads[id] = true;
  };

  if (!montage) {
    return { active, breakerTripped, needles, meterStatuses, readings, summary, oscilloscopeData, overloads };
  }

  // ==================== TP 1: MCM1 DC CIRCUITS ====================
  if (montage.id === 'tp1_loi_ohm') {
    const closed = Boolean(jumpers['module_mcm1:J38']) && Boolean(jumpers['module_mcm1:J40']);
    const E = closed ? sourceVoltage : 0;
    const Uth = E * 0.6;
    const Rth = 2800;
    const I_mA = (Uth / (Rth + TP1_R22_OHMS)) * 1000;
    const U_R22 = (I_mA / 1000) * TP1_R22_OHMS;

    pushMeter('multimeter_phywe_a', 'multimeter_phywe_a', 'PHYWE mA (I)', I_mA, 'mA');
    pushMeter('voltmeter', 'voltmeter', 'GANZ PDV (U)', U_R22, 'V');
    if (active) {
      const rMeas = I_mA > 0.001 ? `${(U_R22 / (I_mA / 1000)).toFixed(0)} Ω` : '—';
      summary.push(
        { label: 'U / I mesuré', value: rMeas },
        { label: 'Uth (Circuit III)', value: `${Uth.toFixed(2)} V` },
        { label: 'Rth théorique', value: `${(Rth / 1000).toFixed(2)} kΩ` }
      );
    }
  } else if (montage.id === 'tp1_thevenin') {
    const closed = Boolean(jumpers['module_mcm1:J38']) && Boolean(jumpers['module_mcm1:J40']);
    const E = closed ? sourceVoltage : 0;
    const Uth = E * 0.6;
    const Rth = 2800;
    const Rvar = decadeR4 * 1000 + decadeR3 * 100;
    const U_AB = theveninOpenCircuit ? Uth : Rvar <= 0 ? 0 : Uth * (Rvar / (Rth + Rvar));

    pushMeter('voltmeter', 'voltmeter', 'GANZ PDV (UAB)', U_AB, 'V');
    if (active) {
      const halfMatch =
        Uth > 0.5 && !theveninOpenCircuit && Math.abs(U_AB - Uth / 2) < 0.08;
      summary.push(
        { label: 'R_var (R4 + R3)', value: theveninOpenCircuit ? '∞ (À vide)' : `${(Rvar / 1000).toFixed(2)} kΩ` },
        { label: 'Uth à vide', value: `${Uth.toFixed(2)} V` },
        { label: 'Cible Uth / 2', value: `${(Uth / 2).toFixed(2)} V${halfMatch ? ' ✓' : ''}` }
      );
    }
  } else if (montage.id === 'tp1_norton') {
    const closed = Boolean(jumpers['module_mcm1:J38']) && Boolean(jumpers['module_mcm1:J40']);
    const E = closed ? sourceVoltage : 0;
    const Uth = E * 0.6;
    const Rth = 2800;
    const I_N_mA = (Uth / Rth) * 1000;

    pushMeter('multimeter_phywe_a', 'multimeter_phywe_a', 'PHYWE mA (IN)', I_N_mA, 'mA');
    if (active) {
      summary.push(
        { label: 'Courant Norton IN', value: `${I_N_mA.toFixed(2)} mA` },
        { label: 'Vérif. Uth / Rth', value: `${((Uth / Rth) * 1000).toFixed(2)} mA` }
      );
    }
  } else if (montage.id === 'tp1_superposition') {
    const supplyClosed = Boolean(jumpers['module_mcm1:J30']) && Boolean(jumpers['module_mcm1:J32']);
    const E = supplyClosed ? sourceVoltage : 0;
    const j34 = Boolean(jumpers['module_mcm1:J34']);
    const j35 = Boolean(jumpers['module_mcm1:J35']);
    const r15Branch = j34 ? (j35 ? 1000 : 2000) : Infinity; // J35 shunts R17 (1k) in series with R15 (1k)
    const r16Branch = Boolean(jumpers['module_mcm1:J36']) ? 1500 : Infinity;
    const gPar = (Number.isFinite(r15Branch) ? 1 / r15Branch : 0) + (Number.isFinite(r16Branch) ? 1 / r16Branch : 0);
    const rPar = gPar > 0 ? 1 / gPar : Infinity;
    const Req = rPar + 2200;
    const I_mA = Number.isFinite(Req) ? (E / Req) * 1000 : 0;
    const U_R18 = (I_mA / 1000) * 2200;

    pushMeter('multimeter_phywe_a', 'multimeter_phywe_a', 'PHYWE mA (I)', I_mA, 'mA');
    pushMeter('voltmeter', 'voltmeter', 'GANZ PDV (E)', E, 'V');
    if (active) {
      summary.push(
        { label: 'Req (R15∥R16 + R18)', value: Number.isFinite(Req) ? `${(Req / 1000).toFixed(2)} kΩ` : 'Circuit ouvert' },
        { label: 'Tension UR18', value: `${U_R18.toFixed(2)} V` }
      );
    }
  }

  // ==================== TP 2: MCM3 RECTIFIERS & ZENER XY ====================
  else if (montage.id === 'tp2_mono_alternance' || montage.id === 'tp2_pont_graetz') {
    const fullWave = montage.id === 'tp2_pont_graetz';
    const j27Closed = Boolean(jumpers['module_mcm3:J27']);
    const cTop = (jumpers['module_mcm3:C1'] ? 10 : 0) + (jumpers['module_mcm3:C3'] ? 100 : 0);
    const cBot = (jumpers['module_mcm3:C2'] ? 10 : 0) + (jumpers['module_mcm3:C4'] ? 100 : 0);
    // Physically on MCM3 CCII: C1/C3 sit top->mid, C2/C4 sit mid->GND, J27 shorts mid->GND
    const cMidBank = j27Closed
      ? cTop
      : (cTop > 0 && cBot > 0 ? (cTop * cBot) / (cTop + cBot) : 0);
    const capUf = cMidBank + (jumpers['module_mcm3:C5'] ? 470 : 0);
    const gLoad =
      (jumpers['module_mcm3:J29'] ? 1 / 1000 : 0) +
      (jumpers['module_mcm3:J30'] ? 1 / 10000 : 0) +
      (jumpers['module_mcm3:J31'] ? 1 / 2200 : 0);
    const rLoad = gLoad > 0 ? 1 / gLoad : 1000;
    const effectiveSecDiv = secDiv || 0.005;
    const rect = simulateRectifier({
      vpp: sourceVoltage,
      fullWave,
      capUf,
      rLoad,
      secDiv: effectiveSecDiv,
      inverted: Boolean(validation?.gbfInverted),
    });
    if (fullWave && validation?.graetzUsesCh1Only) {
      oscilloscopeData = { active, ...rect, ch1: rect.ch2, ch2: null, ch1DcOffset: rect.ch2DcOffset, ch2DcOffset: 0 };
    } else if (!fullWave && validation?.monoChannelsSwapped) {
      oscilloscopeData = { active, ...rect, ch1: rect.ch2, ch2: rect.ch1, ch1DcOffset: rect.ch2DcOffset, ch2DcOffset: rect.ch1DcOffset };
    } else {
      oscilloscopeData = { active, ...rect };
    }
    if (active) {
      summary.push(
        { label: 'Smax (crête)', value: `${rect.sMax} V` },
        { label: 'Vmoy', value: `${rect.vMoy} V` },
        { label: 'Ondulation ΔV', value: `${rect.deltaV} V` },
        { label: 'Taux ΔV / Vmoy', value: `${rect.ripplePct}%` }
      );
    }
  } else if (montage.id === 'tp2_zener_xy') {
    const zener = simulateZenerXY({ vpp: sourceVoltage, r1: 2200, vz: 6.2, vf: 0.7, ch2Invert, secDiv: secDiv || 0.005 });
    if (validation?.zenerChannelsSwapped) {
      oscilloscopeData = {
        active,
        ...zener,
        ch1: zener.ch2,
        ch2: zener.ch1,
        xyPoints: (zener.xyPoints || []).map((pt) => ({ x: pt.y, y: pt.x })),
      };
    } else {
      oscilloscopeData = { active, ...zener };
    }
    if (active) {
      summary.push(
        { label: 'Tension Zener VZ', value: `${zener.vz.toFixed(1)} V` },
        { label: 'Seuil direct VF', value: `${zener.vf.toFixed(1)} V` },
        { label: 'Régime inverse', value: zener.breakdownReached ? 'Claquage Zener ✓' : 'Vpp trop faible !' }
      );
    }
  }

  // ==================== TP 3: TRANSISTOR 2N2222A ====================
  else if (montage.id === 'tp3_statique_ec') {
    const Ec = sourceVoltage;
    const Ib_uA = Math.max(0, baseCurrentUa);
    const Rc1 = 500;
    const beta = 150;
    const Va = 100;

    const vbe = Ib_uA > 0 ? 0.598 * (1 - Math.exp(-Ib_uA / 0.8)) + 0.026 * Math.log(1 + Ib_uA / 2) : 0;
    const icActiveA = (beta * Ib_uA) * 1e-6;
    let icMa = 0;
    let vce = Ec;

    if (Ib_uA < 0.2 || Ec <= 0.001) {
      icMa = 0;
      vce = Ec;
    } else {
      // Smooth monotonic Ebers-Moll knee + Early effect load-line bisection:
      // VCE + Rc1 * [icActive * tanh(VCE / Vknee) * (1 + VCE / Va)] = Ec
      const vKnee = 0.14;
      let lo = 0;
      let hi = Ec;
      for (let iter = 0; iter < 28; iter++) {
        const mid = 0.5 * (lo + hi);
        const icMid = icActiveA * Math.tanh(mid / vKnee) * (1 + mid / Va);
        if (mid + Rc1 * icMid < Ec) lo = mid;
        else hi = mid;
      }
      vce = 0.5 * (lo + hi);
      icMa = ((Ec - vce) / Rc1) * 1000;
    }

    const vmSwapped = Boolean(validation?.tp3VoltmetersSwapped);
    pushMeter('galvano_jinling', 'galvano_jinling', 'Galvano (IB)', Ib_uA, 'µA', true);
    pushMeter('multimeter_phywe_v', 'multimeter_phywe_v', vmSwapped ? 'PHYWE V (VCE)' : 'PHYWE V (VBE)', vmSwapped ? vce : vbe, 'V');
    pushMeter('multimeter_phywe_a', 'multimeter_phywe_a', 'PHYWE mA (IC)', icMa, 'mA');
    pushMeter('voltmeter', 'voltmeter', vmSwapped ? 'GANZ PDV (VBE)' : 'GANZ PDV (VCE)', vmSwapped ? vbe : vce, 'V');

    if (active) {
      const regime = Ib_uA < 0.2 || Ec < 0.1 ? 'Bloqué' : vce < 0.4 ? 'Saturé' : 'Linéaire actif';
      summary.push(
        { label: 'Régime BJT', value: vce > 10.05 ? `${regime} (⚠ VCE > 10V)` : regime },
        { label: 'Gain statique β', value: Ib_uA >= 0.2 && Ec >= 0.1 ? `${((icMa * 1000) / Ib_uA).toFixed(0)}` : '—' }
      );
    }
  } else if (montage.id === 'tp3_amplificateur_ec') {
    const Vcc = sourceVoltage;
    const R1 = 18000;
    const R2 = 2200;
    const Rc = 2200;
    const Re = 220;
    const Rl = 47000;
    const beta = 110;

    const Vth = Vcc * (R2 / (R1 + R2));
    const Rth = (R1 * R2) / (R1 + R2);
    const Ib0 = Math.max(0, (Vth - 0.65) / (Rth + (beta + 1) * Re));
    const IcSat = Math.max(0, (Vcc - 0.15) / (Rc + Re));
    const Ic0 = Math.min(IcSat, beta * Ib0);
    const Ie0 = Ic0 + (Ic0 < IcSat ? Ib0 : 0);
    const Vce0 = Ic0 > 0 ? Math.max(0.15, Vcc - Ic0 * Rc - Ie0 * Re) : Vcc;
    const isBiased = Ic0 > 1e-6 && Vce0 > 0.25;
    // Per USTHB tp3.pdf p. 6 (I.2): h11 = 1 kΩ at nominal Q-point (VCC = 12 V, Ic0 ≈ 2.74 mA)
    const Ic0Nom = beta * ((12 * (R2 / (R1 + R2)) - 0.65) / (Rth + (beta + 1) * Re));
    const h11 = Ic0 > 1e-6 ? Math.max(500, 1000 * (Ic0Nom / Ic0)) : 1000;

    const rcParRl = (Rc * Rl) / (Rc + Rl);
    const hasCe = Boolean(validation?.ceWired);
    const av = !isBiased
      ? 0
      : hasCe
      ? -(beta * rcParRl) / h11
      : -(beta * rcParRl) / (h11 + (beta + 1) * Re);
    const zinB = hasCe ? h11 : h11 + (beta + 1) * Re;
    const zeOhm = isBiased ? (Rth * zinB) / (Rth + zinB) : Rth;
    const zsOhm = Rc;

    const vePeak = gbfAmplitudeMv / 1000;
    // Asymmetric AC load-line clipping (tp3.pdf Fig. 5.2-5.3):
    // Positive swing clips at cutoff (+Ic0 * (RC || RL)); negative swing clips at saturation (-(Vce0 - 0.2), scaled when RE unbypassed).
    const maxPosSwing = isBiased ? Math.max(0, Ic0 * rcParRl) : 0;
    const satScale = hasCe ? 1 : rcParRl / (rcParRl + Re);
    const maxNegSwing = isBiased ? Math.max(0, (Vce0 - 0.2) * satScale) : 0;
    const effectiveSecDiv = secDiv || 0.0002;
    const freq = 1000;
    const duration = Math.max(0.0001, effectiveSecDiv * 10);
    const N = Math.min(1800, Math.max(200, Math.ceil(duration * freq * 32)));
    const veArr = [];
    const vsArr = [];
    for (let i = 0; i < N; i++) {
      const t = (i / (N - 1)) * duration;
      const theta = 2 * Math.PI * freq * t;
      const ve = vePeak * Math.sin(theta);
      const vs = isBiased ? Math.max(-maxNegSwing, Math.min(maxPosSwing, av * ve)) : 0;
      veArr.push(ve);
      vsArr.push(vs);
    }
    const idealPeak = Math.abs(av * vePeak);
    const clippedPos = isBiased && idealPeak > maxPosSwing;
    const clippedNeg = isBiased && idealPeak > maxNegSwing;
    const clipped = clippedPos || clippedNeg;
    const chSwapped = Boolean(validation?.scopeChannelsSwapped);

    oscilloscopeData = {
      active,
      mode: 'YT',
      ch1: chSwapped ? vsArr : veArr,
      ch2: chSwapped ? veArr : vsArr,
      secDiv: effectiveSecDiv,
      av: Number(av.toFixed(1)),
      clipped,
      clippedPos,
      clippedNeg,
      maxPosSwing: Number(maxPosSwing.toFixed(2)),
      maxNegSwing: Number(maxNegSwing.toFixed(2)),
    };
    if (active) {
      const vsPosPeak = Math.min(maxPosSwing, idealPeak);
      const vsNegPeak = Math.min(maxNegSwing, idealPeak);
      const clipTag = clippedPos && clippedNeg
        ? ' (Écrêté ±!)'
        : clippedPos
        ? ' (Écrêté blocage +!)'
        : clippedNeg
        ? ' (Écrêté sat −!)'
        : '';
      summary.push(
        { label: 'Point Q (IB0, IC0, VCE0, VBE0)', value: `${(Ib0 * 1e6).toFixed(1)} µA · ${(Ic0 * 1000).toFixed(2)} mA · ${Vce0.toFixed(2)} V · ${isBiased ? '0.65' : '0.00'} V` },
        { label: 'Gain Av = Vs/Ve', value: isBiased ? `${av.toFixed(1)} (180°)` : '0 (Bloqué)' },
        { label: 'Impédances Ze / Zs', value: `${zeOhm >= 1000 ? `${(zeOhm / 1000).toFixed(2)} kΩ` : `${zeOhm.toFixed(0)} Ω`} · ${(zsOhm / 1000).toFixed(1)} kΩ` },
        { label: 'Sortie Vs crête', value: `${Math.max(vsPosPeak, vsNegPeak).toFixed(2)} V${clipTag}` }
      );
    }
  }

  return {
    active,
    breakerTripped,
    needles,
    meterStatuses,
    readings,
    summary,
    oscilloscopeData,
    overloads,
  };
}
