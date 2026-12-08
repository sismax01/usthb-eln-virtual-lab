/**
 * USTHB L2 Automatique — TP Électronique Fondamentale 1 (TP ELN)
 * Pure-JS Electronics Physics Engine covering all 9 TP montages (zero NaN/Infinity/phantom-gain bugs).
 */

export const METER_CALIBRES = {
  voltmeter: [3, 7.5, 30, 75, 150],
  multimeter_phywe_v: [0.3, 1, 3, 10, 30, 100, 300],
  multimeter_phywe_a: [1, 3, 10, 30, 100, 300, 1000, 3000],
  galvano_jinling: [150, 25000],
};

export const TP1_R22_OHMS = 1000;

export function getMeterMaxCalibre(baseType) {
  const list = METER_CALIBRES[baseType];
  return list ? list[list.length - 1] : 30;
}

function autoPickCalibre(baseType, absVal) {
  const list = METER_CALIBRES[baseType] || [30];
  for (const c of list) {
    if (absVal <= c * 0.92) return c;
  }
  return list[list.length - 1];
}

function buildMeterStatus({ id, base, label, signedVal, unit, customCalibres, active, centerZero = false }) {
  const absVal = Math.abs(signedVal);
  const cal = customCalibres?.[id] || autoPickCalibre(base, absVal);
  const frac = active ? signedVal / cal : 0;
  const clampedNeedle = centerZero
    ? Math.max(-1.06, Math.min(1.06, frac))
    : Math.max(-0.06, Math.min(1.06, frac));
  const divs = Number((Math.abs(frac) * 100).toFixed(1));
  let status = 'idle';
  if (active) {
    if (Math.abs(frac) > 1.0) status = 'overload';
    else if (signedVal < 0 && !centerZero) status = 'reversed';
    else if (Math.abs(frac) < 0.2) status = 'low';
    else status = 'optimal';
  }
  return {
    needle: clampedNeedle,
    overloaded: status === 'overload',
    entry: {
      id,
      label,
      value: Number(signedVal.toFixed(unit === 'µA' ? 1 : 2)),
      unit,
      calibre: cal,
      calibres: METER_CALIBRES[base] || [30],
      divisions: divs,
      graduations: divs,
      status,
    },
  };
}

function simulateRectifier({ rmsV = 24, fullWave = false, capUf = 0, rLoad = 1000 }) {
  const freq = 50;
  const T = 1 / freq;
  const Em = rmsV * Math.SQRT2;
  const vd = fullWave ? 1.4 : 0.7;
  const sMax = Math.max(0, Em - vd);
  const N = 160;
  const duration = 2 * T;
  const dt = duration / (N - 1);
  const tau = capUf > 0 ? rLoad * (capUf * 1e-6) : 0;

  const ch1 = fullWave ? null : [];
  const ch2 = [];
  let vc = 0;

  if (tau > 0) {
    for (let k = 0; k < 200; k++) {
      const t = (k / 100) * T;
      const e = Em * Math.sin(2 * Math.PI * freq * t);
      const rect = fullWave ? Math.max(0, Math.abs(e) - vd) : Math.max(0, e - vd);
      vc = Math.max(rect, vc * Math.exp(-(T / 100) / tau));
    }
  }

  let sumV = 0;
  let minV = Infinity;
  let maxV = -Infinity;

  for (let i = 0; i < N; i++) {
    const t = i * dt;
    const e = Em * Math.sin(2 * Math.PI * freq * t);
    const rect = fullWave ? Math.max(0, Math.abs(e) - vd) : Math.max(0, e - vd);
    vc = tau > 0 ? Math.max(rect, vc * Math.exp(-dt / tau)) : rect;
    if (ch1) ch1.push(e);
    ch2.push(vc);
    sumV += vc;
    if (vc < minV) minV = vc;
    if (vc > maxV) maxV = vc;
  }

  const vMoy = sumV / N;
  const deltaV = capUf > 0 ? Math.max(0, maxV - minV) : sMax;
  const ripplePct = vMoy > 0.01 ? (deltaV / vMoy) * 100 : 0;

  return {
    mode: 'YT',
    ch1,
    ch2,
    sMax: Number(sMax.toFixed(2)),
    vMoy: Number(vMoy.toFixed(2)),
    deltaV: Number(deltaV.toFixed(2)),
    ripplePct: Number(ripplePct.toFixed(1)),
    iMaxMa: Number(((sMax / rLoad) * 1000).toFixed(2)),
    iMoyMa: Number(((vMoy / rLoad) * 1000).toFixed(2)),
  };
}

function simulateZenerXY({ vpp = 20, r1 = 2200, vz = 6.2, vf = 0.7, ch2Invert = true }) {
  const vp = vpp / 2;
  const rz = 15;
  const rf = 12;
  const N = 160;
  const xyPoints = [];
  const ch1 = [];
  const ch2 = [];

  for (let i = 0; i < N; i++) {
    const theta = (i / (N - 1)) * 2 * Math.PI;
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
    xyPoints.push({ x: vd, y: vy, idMa });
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
  baseCurrentUa = 45,
  gbfAmplitudeMv = 20,
  ch2Invert = true,
  customCalibres = {},
  validation = { status: 'incomplete', meterPolarities: {} },
}) {
  const validCircuit = validation?.status === 'valid' || validation?.status === 'warning';
  const active = Boolean(powerOn && validCircuit);
  const breakerTripped = Boolean(powerOn && validation?.status === 'danger');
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
    const r15Ok = Boolean(jumpers['module_mcm1:J34']) && Boolean(jumpers['module_mcm1:J35']);
    const r16Ok = Boolean(jumpers['module_mcm1:J36']);
    const rPar = r15Ok && r16Ok ? 600 : r15Ok ? 1000 : r16Ok ? 1500 : Infinity;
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
    // Sum parallel filter capacitors accurately
    const capUf =
      (jumpers['module_mcm3:C1'] ? 10 : 0) +
      (jumpers['module_mcm3:C2'] ? 47 : 0) +
      (jumpers['module_mcm3:C3'] ? 100 : 0) +
      (jumpers['module_mcm3:C4'] ? 220 : 0) +
      (jumpers['module_mcm3:C5'] ? 470 : 0);
    const gLoad =
      (jumpers['module_mcm3:J29'] ? 1 / 1000 : 0) +
      (jumpers['module_mcm3:J30'] ? 1 / 4700 : 0) +
      (jumpers['module_mcm3:J31'] ? 1 / 10000 : 0);
    const rLoad = gLoad > 0 ? 1 / gLoad : 1000;
    const rect = simulateRectifier({ rmsV: sourceVoltage, fullWave, capUf, rLoad });
    oscilloscopeData = { active, ...rect };
    if (active) {
      summary.push(
        { label: 'Smax (crête)', value: `${rect.sMax} V` },
        { label: 'Vmoy', value: `${rect.vMoy} V` },
        { label: 'Ondulation ΔV', value: `${rect.deltaV} V` },
        { label: 'Taux ΔV / Vmoy', value: `${rect.ripplePct}%` }
      );
    }
  } else if (montage.id === 'tp2_zener_xy') {
    const zener = simulateZenerXY({ vpp: sourceVoltage, r1: 2200, vz: 6.2, vf: 0.7, ch2Invert });
    oscilloscopeData = { active, ...zener };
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

    // Smooth continuous VBE curve (no discontinuity at 0.5 µA)
    const vbe = Ib_uA > 0 ? 0.58 * (1 - Math.exp(-Ib_uA / 0.8)) + 0.026 * Math.log(1 + Ib_uA / 2) : 0;
    const icActiveMa = (beta * Ib_uA) / 1000;
    const icSatMaxMa = Math.max(0, ((Ec - 0.15) / Rc1) * 1000);
    let icMa = 0;
    let vce = Ec;

    if (Ib_uA <= 0.05 || Ec <= 0.05) {
      icMa = 0;
      vce = Ec;
    } else if (icActiveMa >= icSatMaxMa) {
      icMa = icSatMaxMa * (1 - Math.exp(-Ec / 0.18));
      vce = Math.max(0.05, Ec - (icMa / 1000) * Rc1);
    } else {
      const vceApprox = Math.max(0.2, Ec - (icActiveMa / 1000) * Rc1);
      icMa = Math.min(icSatMaxMa, icActiveMa * (1 + vceApprox / Va));
      vce = Math.max(0.15, Ec - (icMa / 1000) * Rc1);
    }

    pushMeter('galvano_jinling', 'galvano_jinling', 'Galvano (IB)', Ib_uA, 'µA', true);
    pushMeter('multimeter_phywe_v', 'multimeter_phywe_v', 'PHYWE V (VBE)', vbe, 'V');
    pushMeter('multimeter_phywe_a', 'multimeter_phywe_a', 'PHYWE mA (IC)', icMa, 'mA');
    pushMeter('voltmeter', 'voltmeter', 'GANZ PDV (VCE)', vce, 'V');

    if (active) {
      const regime = Ib_uA < 0.5 || Ec < 0.1 ? 'Bloqué' : vce < 0.4 ? 'Saturé' : 'Linéaire actif';
      summary.push(
        { label: 'Régime BJT', value: regime },
        { label: 'Gain statique β', value: Ib_uA >= 0.5 && Ec >= 0.1 ? `${((icMa * 1000) / Ib_uA).toFixed(0)}` : '—' }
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
    const h11 = 1000;

    const Vth = Vcc * (R2 / (R1 + R2));
    const Rth = (R1 * R2) / (R1 + R2);
    const Ib0 = Math.max(0, (Vth - 0.65) / (Rth + (beta + 1) * Re));
    const Ic0 = beta * Ib0;
    const Vce0 = Ic0 > 0 ? Math.max(0.15, Vcc - Ic0 * (Rc + Re)) : Vcc;
    const isBiased = Ic0 > 1e-6 && Vce0 > 0.25;

    const rcParRl = (Rc * Rl) / (Rc + Rl);
    const hasCe = Boolean(validation?.ceWired);
    const av = !isBiased
      ? 0
      : hasCe
      ? -(beta * rcParRl) / h11
      : -(beta * rcParRl) / (h11 + (beta + 1) * Re);

    const vePeak = gbfAmplitudeMv / 1000;
    const maxSwing = isBiased ? Math.max(0, Math.min(Vce0 - 0.2, Ic0 * rcParRl)) : 0;
    const N = 160;
    const ch1 = [];
    const ch2 = [];
    for (let i = 0; i < N; i++) {
      const theta = (i / (N - 1)) * 4 * Math.PI;
      const ve = vePeak * Math.sin(theta);
      const vs = isBiased ? Math.max(-maxSwing, Math.min(maxSwing, av * ve)) : 0;
      ch1.push(ve);
      ch2.push(vs);
    }
    const clipped = isBiased && Math.abs(av * vePeak) > maxSwing;

    oscilloscopeData = {
      active,
      mode: 'YT',
      ch1,
      ch2,
      av: Number(av.toFixed(1)),
      clipped,
    };
    if (active) {
      summary.push(
        { label: 'Point Q (IC0, VCE0)', value: `${(Ic0 * 1000).toFixed(2)} mA · ${Vce0.toFixed(2)} V` },
        { label: 'Gain Av = Vs/Ve', value: isBiased ? `${av.toFixed(1)} (180°)` : '0 (Bloqué)' },
        { label: 'Sortie Vs crête', value: `${Math.min(maxSwing, Math.abs(av * vePeak)).toFixed(2)} V${clipped ? ' (Écrêté!)' : ''}` }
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
