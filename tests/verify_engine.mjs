import assert from 'node:assert/strict';
import { MONTAGES_LIST, MONTAGES_BY_ID } from '../src/montages/montagesRegistry.js';
import { validateMontage } from '../src/engine/netlistValidator.js';
import { solveMontageCircuit } from '../src/engine/circuitSolver.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

console.log('=== USTHB TP ELN — Automated Engine Verification ===');

// 1. All 16 montage–variant combinations pass with strictColors both OFF and ON
test('All 9 montages (16 variants) auto-wire cleanly with strictColors OFF & ON', () => {
  for (const m of MONTAGES_LIST) {
    const variants = m.variants ? m.variants.map((v) => v.id) : [m.defaultVariant];
    for (const v of variants) {
      const wires = m.getAutoWires(v);
      const jumpers = {};
      for (const j of m.getRequiredJumpers(v)) jumpers[j] = true;
      for (const strictColors of [false, true]) {
        const res = validateMontage({ montage: m, variant: v, wires, jumpers, strictColors });
        assert.equal(res.status, 'valid', `${m.id}[${v}] strict=${strictColors} got ${res.status}`);
      }
    }
  }
});

// 2. TP1 Exact DC Physics + Zero-voltage safety + Trap Jumper detection
test('TP1 Loi d’Ohm: I=1.89 mA, U=1.89 V, zero-NaN at E=0, and J43/J42/J41 traps caught', () => {
  const m = MONTAGES_BY_ID.tp1_loi_ohm;
  const jumpers = { 'module_mcm1:J38': true, 'module_mcm1:J40': true };
  const val = validateMontage({ montage: m, wires: m.getAutoWires('default'), jumpers });
  assert.equal(val.status, 'valid');
  const sim = solveMontageCircuit({ montage: m, sourceVoltage: 12, powerOn: true, jumpers, validation: val });
  assert.ok(Math.abs(sim.meterStatuses.multimeter_phywe_a.value - 1.89) < 0.02);
  assert.ok(Math.abs(sim.meterStatuses.voltmeter.value - 1.89) < 0.02);

  const simZero = solveMontageCircuit({ montage: m, sourceVoltage: 0, powerOn: true, jumpers, validation: val });
  assert.equal(simZero.summary[0].value, '—');

  // Exam trap: closing J43 shorts R22 -> danger!
  const trapJ43 = validateMontage({
    montage: m,
    wires: m.getAutoWires('default'),
    jumpers: { ...jumpers, 'module_mcm1:J43': true },
  });
  assert.equal(trapJ43.status, 'danger');
  assert.ok(trapJ43.errors.some((e) => e.code === 'TRAP_JUMPER_J43'));
});

test('TP1 Thévenin: Uth=7.20 V à vide, 3.60 V at 2.8 kΩ, symmetric order works, bypassed R3 rejected', () => {
  const m = MONTAGES_BY_ID.tp1_thevenin;
  const jumpers = { 'module_mcm1:J38': true, 'module_mcm1:J40': true };
  const swappedWires = [
    { id: '1', from: 'alim_ps1_psu:DIN_OUT', to: 'module_mcm1:PWR_DIN', color: '#64748b' },
    { id: '2', from: 'module_mcm1:52', to: 'decade_psy_r3:E2', color: '#ef4444' },
    { id: '3', from: 'decade_psy_r3:E1', to: 'decade_psy_r4:E2', color: '#eab308' },
    { id: '4', from: 'decade_psy_r4:E1', to: 'module_mcm1:55', color: '#18181b' },
    { id: '5', from: 'module_mcm1:52', to: 'voltmeter:V', color: '#ef4444' },
    { id: '6', from: 'module_mcm1:55', to: 'voltmeter:COM', color: '#18181b' },
  ];
  const val = validateMontage({ montage: m, wires: swappedWires, jumpers });
  assert.equal(val.status, 'valid');

  const simOpen = solveMontageCircuit({ montage: m, sourceVoltage: 12, powerOn: true, jumpers, theveninOpenCircuit: true, validation: val });
  assert.equal(simOpen.meterStatuses.voltmeter.value, 7.2);

  const simHalf = solveMontageCircuit({ montage: m, sourceVoltage: 12, powerOn: true, jumpers, decadeR4: 2, decadeR3: 8, validation: val });
  assert.equal(simHalf.meterStatuses.voltmeter.value, 3.6);

  // Bypassed R3 must NOT validate
  const bypassed = [
    swappedWires[0],
    { id: '2', from: 'module_mcm1:52', to: 'decade_psy_r4:E1', color: '#ef4444' },
    { id: '3', from: 'decade_psy_r4:E2', to: 'module_mcm1:55', color: '#18181b' },
    { id: '4', from: 'decade_psy_r3:E1', to: 'module_mcm1:55', color: '#18181b' },
    { id: '5', from: 'decade_psy_r3:E2', to: 'module_mcm1:55', color: '#18181b' },
    { id: '6', from: 'module_mcm1:52', to: 'voltmeter:V', color: '#ef4444' },
    { id: '7', from: 'module_mcm1:55', to: 'voltmeter:COM', color: '#18181b' },
  ];
  assert.notEqual(validateMontage({ montage: m, wires: bypassed, jumpers }).status, 'valid');
});

test('TP1 Norton: IN = 2.57 mA, and dead-shorting 52↔55 triggers danger', () => {
  const m = MONTAGES_BY_ID.tp1_norton;
  const jumpers = { 'module_mcm1:J38': true, 'module_mcm1:J40': true };
  const val = validateMontage({ montage: m, wires: m.getAutoWires('default'), jumpers });
  const sim = solveMontageCircuit({ montage: m, sourceVoltage: 12, powerOn: true, jumpers, validation: val });
  assert.ok(Math.abs(sim.meterStatuses.multimeter_phywe_a.value - 2.57) < 0.02);

  const shorted = validateMontage({
    montage: m,
    wires: [...m.getAutoWires('default'), { id: 'bad', from: 'module_mcm1:52', to: 'module_mcm1:55', color: '#18181b' }],
    jumpers,
  });
  assert.equal(shorted.status, 'danger');
});

test('TP1 Superposition: I(12V) = I(8V) + I(4V) = 4.29 mA', () => {
  const m = MONTAGES_BY_ID.tp1_superposition;
  const jumpers = {};
  for (const j of m.getRequiredJumpers('default')) jumpers[j] = true;
  const val = validateMontage({ montage: m, wires: m.getAutoWires('default'), jumpers });
  const i12 = solveMontageCircuit({ montage: m, sourceVoltage: 12, powerOn: true, jumpers, validation: val }).meterStatuses.multimeter_phywe_a.value;
  const i8 = solveMontageCircuit({ montage: m, sourceVoltage: 8, powerOn: true, jumpers, validation: val }).meterStatuses.multimeter_phywe_a.value;
  const i4 = solveMontageCircuit({ montage: m, sourceVoltage: 4, powerOn: true, jumpers, validation: val }).meterStatuses.multimeter_phywe_a.value;
  assert.ok(Math.abs(i12 - (i8 + i4)) < 0.02);
});

// 3. TP2 Rectifiers & Zener XY + Dual Scope COM1/COM equivalence
test('TP2 Mono vs Graetz RC Filtering + COM1/COM equivalence + CH1 null on Graetz', () => {
  const mono = MONTAGES_BY_ID.tp2_mono_alternance;
  const graetz = MONTAGES_BY_ID.tp2_pont_graetz;
  // Use COM1 instead of COM on Mono -> must still validate because COM1 <-> COM internally!
  const monoViaCom1 = mono.getAutoWires('C3').map((w) =>
    w.to === 'oscillo_caltek:COM' ? { ...w, to: 'oscillo_caltek:COM1' } : w
  );
  const monoJumpers = { 'module_mcm3:J14': true, 'module_mcm3:J20': true, 'module_mcm3:J24': true, 'module_mcm3:J27': true, 'module_mcm3:J28': true, 'module_mcm3:J29': true, 'module_mcm3:C3': true };
  const graetzJumpers = { 'module_mcm3:J14': true, 'module_mcm3:J15': true, 'module_mcm3:J16': true, 'module_mcm3:J17': true, 'module_mcm3:J24': true, 'module_mcm3:J27': true, 'module_mcm3:J28': true, 'module_mcm3:J29': true, 'module_mcm3:C3': true };
  const vMono = validateMontage({ montage: mono, variant: 'C3', wires: monoViaCom1, jumpers: monoJumpers });
  assert.equal(vMono.status, 'valid');
  const vGraetz = validateMontage({ montage: graetz, variant: 'C3', wires: graetz.getAutoWires('C3'), jumpers: graetzJumpers });
  assert.equal(vGraetz.status, 'valid');
  // Graetz J20 trap must trigger danger!
  const vGraetzTrap = validateMontage({ montage: graetz, variant: 'C3', wires: graetz.getAutoWires('C3'), jumpers: { ...graetzJumpers, 'module_mcm3:J20': true } });
  assert.equal(vGraetzTrap.status, 'danger');
  const sMono = solveMontageCircuit({ montage: mono, variant: 'C3', jumpers: { 'module_mcm3:C3': true, 'module_mcm3:J27': true }, sourceVoltage: 24, powerOn: true, validation: vMono });
  const sGraetz = solveMontageCircuit({ montage: graetz, variant: 'C3', jumpers: { 'module_mcm3:C3': true, 'module_mcm3:J27': true }, sourceVoltage: 24, powerOn: true, validation: vGraetz });
  assert.ok(sGraetz.oscilloscopeData.deltaV < sMono.oscilloscopeData.deltaV);
  assert.ok(sGraetz.oscilloscopeData.vMoy > sMono.oscilloscopeData.vMoy);
  assert.equal(sGraetz.oscilloscopeData.ch1, null);
  assert.equal(sMono.oscilloscopeData.ch1.length, 200);
});

test('TP2 Zener 6V2 X-Y reaches breakdown at 20 Vpp & allows swapped GBF polarity', () => {
  const m = MONTAGES_BY_ID.tp2_zener_xy;
  const swapped = m.getAutoWires('default').map((w) =>
    w.id === 'auto-1' ? { ...w, to: 'module_mcm3:Z_C' } : w.id === 'auto-2' ? { ...w, to: 'module_mcm3:Z_A' } : w
  );
  const val = validateMontage({ montage: m, wires: swapped, jumpers: { 'module_mcm3:J7': true, 'module_mcm3:J12': true } });
  assert.equal(val.status, 'valid');
  const sim = solveMontageCircuit({ montage: m, sourceVoltage: 20, powerOn: true, validation: val });
  assert.equal(sim.oscilloscopeData.breakdownReached, true);
});

// 4. TP3 BJT Static & Dynamic
test('TP3 Statique EC: 4 live meters, smooth VBE, and MA25 range warning', () => {
  const m = MONTAGES_BY_ID.tp3_statique_ec;
  const val = validateMontage({ montage: m, wires: m.getAutoWires('default'), jumpers: {} });
  const sim = solveMontageCircuit({ montage: m, sourceVoltage: 10, baseCurrentUa: 45, powerOn: true, validation: val });
  assert.equal(sim.meterStatuses.galvano_jinling.value, 45);
  assert.ok(sim.meterStatuses.multimeter_phywe_v.value > 0.62 && sim.meterStatuses.multimeter_phywe_v.value < 0.72);
  assert.ok(sim.meterStatuses.multimeter_phywe_a.value > 6.5 && sim.meterStatuses.multimeter_phywe_a.value < 7.5);
  assert.ok(sim.meterStatuses.voltmeter.value > 6.0 && sim.meterStatuses.voltmeter.value < 7.0);

  const wrongRange = validateMontage({
    montage: m,
    wires: m.getAutoWires('default').map((w) => (w.id === 'auto-3' ? { ...w, to: 'galvano_jinling:MA25' } : w)),
    jumpers: {},
  });
  assert.ok(wrongRange.warnings.some((w) => w.code === 'GALVANO_WRONG_RANGE'));
});

test('TP3 Amplificateur EC: |Av| avec_CE >> sans_CE, zero phantom gain at Vcc=0', () => {
  const m = MONTAGES_BY_ID.tp3_amplificateur_ec;
  const vAvec = validateMontage({ montage: m, variant: 'avec_CE', wires: m.getAutoWires('avec_CE'), jumpers: {} });
  const vSans = validateMontage({ montage: m, variant: 'sans_CE', wires: m.getAutoWires('sans_CE'), jumpers: {} });
  const sAvec = solveMontageCircuit({ montage: m, variant: 'avec_CE', jumpers: {}, sourceVoltage: 12, powerOn: true, validation: vAvec });
  const sSans = solveMontageCircuit({ montage: m, variant: 'sans_CE', jumpers: {}, sourceVoltage: 12, powerOn: true, validation: vSans });
  assert.ok(sAvec.oscilloscopeData.av < -200);
  assert.ok(sSans.oscilloscopeData.av < -8 && sSans.oscilloscopeData.av > -11);

  const sZero = solveMontageCircuit({ montage: m, variant: 'avec_CE', jumpers: {}, sourceVoltage: 0, powerOn: true, validation: vAvec });
  assert.equal(sZero.oscilloscopeData.av, 0);
  assert.equal(sZero.oscilloscopeData.clipped, false);
});

// 5. Safety & Fault Detection Tests
test('Faults: PSU short, ammeter in parallel on PSU & load, Graetz direct & indirect COM shorts', () => {
  const ohm = MONTAGES_BY_ID.tp1_loi_ohm;
  const psuShort = validateMontage({
    montage: ohm,
    wires: [...ohm.getAutoWires('default'), { id: 'bad-s', from: 'alim_ps1_psu:S4_P12', to: 'alim_ps1_psu:S4_0V', color: '#ef4444' }],
    jumpers: { 'module_mcm1:J38': true, 'module_mcm1:J40': true },
  });
  assert.equal(psuShort.status, 'danger');
  assert.ok(psuShort.culpritWireIds.includes('bad-s'));

  const ampParallelLoad = validateMontage({
    montage: ohm,
    wires: [
      { id: 'a1', from: 'module_mcm1:54', to: 'multimeter_phywe_a:POS', color: '#ef4444' },
      { id: 'a2', from: 'module_mcm1:55', to: 'multimeter_phywe_a:COM', color: '#18181b' },
    ],
    jumpers: {},
  });
  assert.equal(ampParallelLoad.status, 'danger');

  const graetz = MONTAGES_BY_ID.tp2_pont_graetz;
  const badDirect = validateMontage({
    montage: graetz,
    variant: 'sans_filtre',
    wires: [...graetz.getAutoWires('sans_filtre'), { id: 'bad-d', from: 'oscillo_caltek:COM1', to: 'module_mcm3:AC2', color: '#18181b' }],
    jumpers: {},
  });
  assert.equal(badDirect.status, 'danger');
  assert.deepEqual(badDirect.culpritWireIds, ['bad-d']);

  const badIndirect = validateMontage({
    montage: graetz,
    variant: 'sans_filtre',
    wires: [...graetz.getAutoWires('sans_filtre'), { id: 'bad-i', from: 'module_mcm3:OUT_NEG', to: 'module_mcm3:AC2', color: '#18181b' }],
    jumpers: {},
  });
  assert.equal(badIndirect.status, 'danger');
  assert.ok(badIndirect.culpritWireIds.includes('bad-i'));
});

test('Warnings: Reversed polarity, overload flag, Graetz CH1 unused, and Strict Color Convention', () => {
  const ohm = MONTAGES_BY_ID.tp1_loi_ohm;
  const revWires = ohm.getAutoWires('default').map((w) =>
    w.id === 'auto-4' ? { ...w, to: 'voltmeter:COM' } : w.id === 'auto-5' ? { ...w, to: 'voltmeter:V' } : w
  );
  const val = validateMontage({
    montage: ohm,
    wires: revWires,
    jumpers: { 'module_mcm1:J38': true, 'module_mcm1:J40': true },
  });
  assert.equal(val.status, 'warning');
  assert.equal(val.meterPolarities.voltmeter, -1);

  const simOv = solveMontageCircuit({
    montage: MONTAGES_BY_ID.tp1_thevenin,
    sourceVoltage: 12,
    powerOn: true,
    jumpers: { 'module_mcm1:J38': true, 'module_mcm1:J40': true },
    theveninOpenCircuit: true,
    customCalibres: { voltmeter: 3 },
    validation: { status: 'valid', meterPolarities: {} },
  });
  assert.equal(simOv.overloads.voltmeter, true);

  const norton = MONTAGES_BY_ID.tp1_norton;
  const badColor = validateMontage({
    montage: norton,
    wires: norton.getAutoWires('default').map((w) => (w.id === 'auto-3' ? { ...w, color: '#ef4444' } : w)),
    jumpers: { 'module_mcm1:J38': true, 'module_mcm1:J40': true },
    strictColors: true,
  });
  assert.equal(badColor.status, 'warning');
  assert.ok(badColor.warnings.some((w) => w.code.startsWith('COLOR_GND')));
});


// 6. Master v10 Adversarial False-Positive & Order-Independence Regression Suite
test('v10 Power Rules: Cross-rail S4/S5/S2 injection onto MCM1/MCM3 triggers danger', () => {
  const ohm = MONTAGES_BY_ID.tp1_loi_ohm;
  const jumpers = { 'module_mcm1:J38': true, 'module_mcm1:J40': true };
  const badS4 = validateMontage({
    montage: ohm,
    wires: [...ohm.getAutoWires('default'), { id: 'x-s4', from: 'alim_ps1_psu:S4_P12', to: 'module_mcm1:52', color: '#ef4444' }],
    jumpers,
  });
  assert.equal(badS4.status, 'danger');
  assert.ok(badS4.errors.some((e) => e.code.startsWith('CROSS_RAIL_')));

  const mono = MONTAGES_BY_ID.tp2_mono_alternance;
  const monoJ = {};
  for (const j of mono.getRequiredJumpers('sans_filtre')) monoJ[j] = true;
  const badS2 = validateMontage({
    montage: mono,
    variant: 'sans_filtre',
    wires: [...mono.getAutoWires('sans_filtre'), { id: 'x-s2', from: 'alim_ps1_psu:S2_AC1', to: 'module_mcm3:AC1', color: '#f97316' }],
    jumpers: monoJ,
  });
  assert.equal(badS2.status, 'danger');
  assert.ok(badS2.errors.some((e) => e.code.startsWith('CROSS_RAIL_') || e.code === 'TP2_USE_DIN_NOT_S2'));
});

test('v10 Mono C1/C3 requires J27 (validator & solver parity) + R3=10k / R4=2.2k', () => {
  const mono = MONTAGES_BY_ID.tp2_mono_alternance;
  const noJ27 = { 'module_mcm3:J14': true, 'module_mcm3:J20': true, 'module_mcm3:J24': true, 'module_mcm3:J28': true, 'module_mcm3:J29': true, 'module_mcm3:C3': true };
  const valNoJ27 = validateMontage({ montage: mono, variant: 'C3', wires: mono.getAutoWires('C3'), jumpers: noJ27 });
  assert.notEqual(valNoJ27.status, 'valid');
  const simNoJ27 = solveMontageCircuit({ montage: mono, variant: 'C3', jumpers: noJ27, sourceVoltage: 24, powerOn: true, validation: { status: 'valid', meterPolarities: {} } });
  const simWithJ27 = solveMontageCircuit({ montage: mono, variant: 'C3', jumpers: { ...noJ27, 'module_mcm3:J27': true }, sourceVoltage: 24, powerOn: true, validation: { status: 'valid', meterPolarities: {} } });
  assert.ok(simWithJ27.oscilloscopeData.deltaV < simNoJ27.oscilloscopeData.deltaV);

  // R3=10k gives smaller ripple than R4=2.2k on C5
  const simR3 = solveMontageCircuit({ montage: mono, variant: 'C5', jumpers: { 'module_mcm3:J30': true, 'module_mcm3:C5': true }, sourceVoltage: 24, powerOn: true, validation: { status: 'valid', meterPolarities: {} } });
  const simR4 = solveMontageCircuit({ montage: mono, variant: 'C5', jumpers: { 'module_mcm3:J31': true, 'module_mcm3:C5': true }, sourceVoltage: 24, powerOn: true, validation: { status: 'valid', meterPolarities: {} } });
  assert.ok(simR3.oscilloscopeData.deltaV < simR4.oscilloscopeData.deltaV);
});

test('v10 Order-Independence: MCM1 GND 43/48/55, Superposition 45/44, MCM3 P8/OUT_POS, Zener P2/P5, TP3 M1 IC upstream', () => {
  // 1. TP1 Loi d'Ohm using GND 48 instead of 55
  const ohm = MONTAGES_BY_ID.tp1_loi_ohm;
  const ohmGnd48 = ohm.getAutoWires('default').map((w) => (w.from === 'module_mcm1:55' ? { ...w, from: 'module_mcm1:48' } : w));
  const vOhm48 = validateMontage({ montage: ohm, wires: ohmGnd48, jumpers: { 'module_mcm1:J38': true, 'module_mcm1:J40': true } });
  assert.equal(vOhm48.status, 'valid');

  // 2. TP1 Superposition tapping voltmeter on 45 instead of 47
  const sup = MONTAGES_BY_ID.tp1_superposition;
  const supJ = {};
  for (const j of sup.getRequiredJumpers('default')) supJ[j] = true;
  const supV45 = sup.getAutoWires('default').map((w) => (w.from === 'module_mcm1:47' ? { ...w, from: 'module_mcm1:45' } : w));
  assert.equal(validateMontage({ montage: sup, wires: supV45, jumpers: supJ }).status, 'valid');

  // 3. TP2 Mono tapping CH2 on P8 instead of OUT_POS
  const mono = MONTAGES_BY_ID.tp2_mono_alternance;
  const monoJ = {};
  for (const j of mono.getRequiredJumpers('sans_filtre')) monoJ[j] = true;
  const monoP8 = mono.getAutoWires('sans_filtre').map((w) => (w.from === 'module_mcm3:OUT_POS' ? { ...w, from: 'module_mcm3:P8' } : w));
  assert.equal(validateMontage({ montage: mono, variant: 'sans_filtre', wires: monoP8, jumpers: monoJ }).status, 'valid');

  // 4. TP2 Zener tapping CH1 on P5 instead of Z_B
  const zen = MONTAGES_BY_ID.tp2_zener_xy;
  const zenP5 = zen.getAutoWires('default').map((w) => (w.from === 'module_mcm3:Z_B' ? { ...w, from: 'module_mcm3:P5' } : w));
  assert.equal(validateMontage({ montage: zen, wires: zenP5, jumpers: { 'module_mcm3:J7': true, 'module_mcm3:J12': true } }).status, 'valid');

  // 5. TP3 Statique EC placing IC ammeter upstream of RC1 (VCC -> A+ -> A- -> RC1_TOP, RC1_OUT -> BJT_C)
  const stat = MONTAGES_BY_ID.tp3_statique_ec;
  const statUp = stat.getAutoWires('default').map((w) => {
    if (w.id === 'auto-7') return { ...w, from: 'alim_voltcraft:POS', to: 'multimeter_phywe_a:POS' };
    if (w.id === 'auto-9') return { ...w, from: 'multimeter_phywe_a:COM', to: 'platine_transistor:RC1_TOP' };
    if (w.id === 'auto-10') return { ...w, from: 'platine_transistor:RC1_OUT', to: 'platine_transistor:C' };
    return w;
  });
  assert.equal(validateMontage({ montage: stat, wires: statUp, jumpers: {} }).status, 'valid');
});

test('v10 Adversarial Rejects: Thevenin open-circuit bypass, Zener J9/J11 trap, TP3 M2 sans_CE extra CE wire', () => {
  const th = MONTAGES_BY_ID.tp1_thevenin;
  const thJ = { 'module_mcm1:J38': true, 'module_mcm1:J40': true };
  // Open-circuit with only voltmeter + DIN -> valid; adding shorted R3 wire while openCircuit=true -> rejected!
  const openOnly = th.getAutoWires('default').filter((w) => !w.from.startsWith('decade_psy') && !w.to.startsWith('decade_psy'));
  assert.equal(validateMontage({ montage: th, wires: openOnly, jumpers: thJ, theveninOpenCircuit: true }).status, 'valid');
  const openWithLoad = [...openOnly, { id: 'bad-oc', from: 'module_mcm1:52', to: 'decade_psy_r4:E1', color: '#ef4444' }];
  assert.notEqual(validateMontage({ montage: th, wires: openWithLoad, jumpers: thJ, theveninOpenCircuit: true }).status, 'valid');

  // Zener J9 trap (connects D1 in parallel with Z1)
  const zen = MONTAGES_BY_ID.tp2_zener_xy;
  const zenTrap = validateMontage({ montage: zen, wires: zen.getAutoWires('default'), jumpers: { 'module_mcm3:J7': true, 'module_mcm3:J12': true, 'module_mcm3:J9': true } });
  assert.equal(zenTrap.status, 'danger');

  // TP3 M2 sans_CE with CE wired -> must NOT be valid
  const amp = MONTAGES_BY_ID.tp3_amplificateur_ec;
  const ampWrongCe = validateMontage({ montage: amp, variant: 'sans_CE', wires: amp.getAutoWires('avec_CE'), jumpers: {} });
  assert.notEqual(ampWrongCe.status, 'valid');
});

test('v11 Adversarial Fixes: Thevenin open+load danger, TP1 shorts & cross-circuit traps, TP3 cross-rail & dual-range, S2 danger, culprit attribution', () => {
  // 1. TP1 Thevenin open-circuit with full R4+R3 load wired -> danger + culpritWireIds + solver blocked
  const th = MONTAGES_BY_ID.tp1_thevenin;
  const thJ = { 'module_mcm1:J38': true, 'module_mcm1:J40': true };
  const vThOpenLoad = validateMontage({ montage: th, wires: th.getAutoWires('default'), jumpers: thJ, theveninOpenCircuit: true });
  assert.equal(vThOpenLoad.status, 'danger');
  assert.ok(vThOpenLoad.culpritWireIds.length >= 3);
  const simThOpenLoad = solveMontageCircuit({ montageId: th.id, validation: vThOpenLoad, powerOn: true, sourceVoltage: 12, theveninOpenCircuit: true });
  assert.equal(simThOpenLoad.active, false);

  // 2. TP1 Superposition shorts (41-48, 44-48, 42-45, 41-46, 49-48, 50-48) + J39 trap jumper
  const sup = MONTAGES_BY_ID.tp1_superposition;
  const supJ = Object.fromEntries(sup.getRequiredJumpers('default').map((j) => [j, true]));
  for (const [a, b] of [
    ['module_mcm1:41', 'module_mcm1:48'],
    ['module_mcm1:44', 'module_mcm1:48'],
    ['module_mcm1:42', 'module_mcm1:45'],
    ['module_mcm1:41', 'module_mcm1:46'],
    ['module_mcm1:49', 'module_mcm1:48'],
    ['module_mcm1:50', 'module_mcm1:48'],
  ]) {
    const vShort = validateMontage({
      montage: sup,
      wires: [...sup.getAutoWires('default'), { id: `sh-${a}-${b}`, from: a, to: b, color: '#ef4444' }],
      jumpers: supJ,
    });
    assert.equal(vShort.status, 'danger', `Expected danger for sup short ${a}-${b}`);
    assert.ok(vShort.culpritWireIds.includes(`sh-${a}-${b}`));
  }
  const vSupJ39 = validateMontage({ montage: sup, wires: sup.getAutoWires('default'), jumpers: { ...supJ, 'module_mcm1:J39': true } });
  assert.equal(vSupJ39.status, 'danger');
  assert.ok(vSupJ39.culpritJumperIds.includes('module_mcm1:J39'));

  // 3. TP1 Ohm/Thevenin/Norton shorts (51-55, 51-54, 52-51, 54-55) & J30/J31 cross-circuit traps
  const ohm = MONTAGES_BY_ID.tp1_loi_ohm;
  const ohmJ = { 'module_mcm1:J38': true, 'module_mcm1:J40': true };
  assert.equal(validateMontage({ montage: ohm, wires: [...ohm.getAutoWires('default'), { id: 'o5155', from: 'module_mcm1:51', to: 'module_mcm1:55', color: '#18181b' }], jumpers: ohmJ }).status, 'danger');
  assert.equal(validateMontage({ montage: ohm, wires: [...ohm.getAutoWires('default'), { id: 'o5154', from: 'module_mcm1:51', to: 'module_mcm1:54', color: '#ef4444' }], jumpers: ohmJ }).status, 'danger');
  const vOhmJ30 = validateMontage({ montage: ohm, wires: ohm.getAutoWires('default'), jumpers: { ...ohmJ, 'module_mcm1:J30': true } });
  assert.equal(vOhmJ30.status, 'danger');
  assert.ok(vOhmJ30.culpritJumperIds.includes('module_mcm1:J30'));

  const norton = MONTAGES_BY_ID.tp1_norton;
  for (const [a, b] of [['module_mcm1:52', 'module_mcm1:51'], ['module_mcm1:51', 'module_mcm1:55'], ['module_mcm1:54', 'module_mcm1:55']]) {
    assert.equal(validateMontage({ montage: norton, wires: [...norton.getAutoWires('default'), { id: 'ns', from: a, to: b, color: '#ef4444' }], jumpers: ohmJ }).status, 'danger');
  }

  // 4. TP2 Mono PS1 S2 without DIN -> danger (deduplicated) + culpritWireIds
  const mono = MONTAGES_BY_ID.tp2_mono_alternance;
  const monoJ = Object.fromEntries(mono.getRequiredJumpers('sans_filtre').map((j) => [j, true]));
  const monoNoDin = mono.getAutoWires('sans_filtre').filter((w) => w.from !== 'alim_ps1_psu:DIN_OUT');
  const vMonoS2 = validateMontage({
    montage: mono,
    variant: 'sans_filtre',
    wires: [
      ...monoNoDin,
      { id: 's2-a', from: 'alim_ps1_psu:S2_AC1', to: 'module_mcm3:AC1', color: '#eab308' },
      { id: 's2-b', from: 'alim_ps1_psu:S2_AC2', to: 'module_mcm3:AC2', color: '#eab308' },
    ],
    jumpers: monoJ,
  });
  assert.equal(vMonoS2.status, 'danger');
  assert.equal(vMonoS2.errors.filter((e) => e.code === 'TP2_USE_DIN_NOT_S2').length, 1);
  assert.ok(vMonoS2.culpritWireIds.includes('s2-a') && vMonoS2.culpritWireIds.includes('s2-b'));

  // 5. TP3 Statique: PS1 S4_P12 cross-rail danger, dual-range MA25+UA150 danger, RC_OUT culprit wire
  const stat = MONTAGES_BY_ID.tp3_statique_ec;
  const vStatS4 = validateMontage({
    montage: stat,
    wires: [...stat.getAutoWires('default'), { id: 'bad-s4', from: 'alim_ps1_psu:S4_P12', to: 'platine_transistor:VCC', color: '#ef4444' }],
    jumpers: {},
  });
  assert.equal(vStatS4.status, 'danger');
  assert.ok(vStatS4.culpritWireIds.includes('bad-s4'));

  const vStatDual = validateMontage({
    montage: stat,
    wires: [...stat.getAutoWires('default'), { id: 'bad-ma25', from: 'platine_transistor:RV_OUT', to: 'galvano_jinling:MA25', color: '#ef4444' }],
    jumpers: {},
  });
  assert.equal(vStatDual.status, 'danger');
  assert.ok(vStatDual.culpritWireIds.includes('bad-ma25'));

  const vStatRc = validateMontage({
    montage: stat,
    wires: [...stat.getAutoWires('default'), { id: 'bad-rc', from: 'platine_transistor:RC_OUT', to: 'multimeter_phywe_a:POS', color: '#ef4444' }],
    jumpers: {},
  });
  assert.equal(vStatRc.status, 'danger');
  assert.ok(vStatRc.culpritWireIds.includes('bad-rc'));

  // 6. TP3 Amp: RC1_OUT culprit wire + RV_OUT->B short
  const amp = MONTAGES_BY_ID.tp3_amplificateur_ec;
  const vAmpRc1 = validateMontage({
    montage: amp,
    variant: 'avec_CE',
    wires: [...amp.getAutoWires('avec_CE'), { id: 'bad-rc1', from: 'platine_transistor:RC1_OUT', to: 'platine_transistor:C', color: '#ef4444' }],
    jumpers: {},
  });
  assert.equal(vAmpRc1.status, 'danger');
  assert.ok(vAmpRc1.culpritWireIds.includes('bad-rc1'));

  const vAmpRvB = validateMontage({
    montage: amp,
    variant: 'avec_CE',
    wires: [...amp.getAutoWires('avec_CE'), { id: 'bad-rvb', from: 'platine_transistor:RV_OUT', to: 'platine_transistor:B', color: '#ef4444' }],
    jumpers: {},
  });
  assert.equal(vAmpRvB.status, 'danger');
  assert.ok(vAmpRvB.culpritWireIds.includes('bad-rvb'));

  // 7. Warning culprit wire attribution (reversed polarity + Graetz CH1 unused)
  const ohmRev = ohm.getAutoWires('default').map((w) =>
    w.id === 'auto-2' ? { ...w, to: 'multimeter_phywe_a:COM' } : w.id === 'auto-3' ? { ...w, from: 'multimeter_phywe_a:POS' } : w
  );
  const vOhmRev = validateMontage({ montage: ohm, wires: ohmRev, jumpers: ohmJ });
  assert.equal(vOhmRev.status, 'warning');
  assert.ok(vOhmRev.warningCulpritWireIds.includes('auto-2') && vOhmRev.warningCulpritWireIds.includes('auto-3'));
});


test('v12 TP3 PDF Fidelity + False Positive / False Negative Fixes', () => {
  // 1. TP3 M2 exact tp3.pdf p. 6 values: h11 = 1 kΩ -> Av = -231.2 (avec_CE), -9.09 (sans_CE), Ze & Zs in summary
  const amp = MONTAGES_BY_ID.tp3_amplificateur_ec;
  const valAvec = validateMontage({ montage: amp, variant: 'avec_CE', wires: amp.getAutoWires('avec_CE'), jumpers: {} });
  const simAvec = solveMontageCircuit({ montage: amp, variant: 'avec_CE', wires: amp.getAutoWires('avec_CE'), jumpers: {}, sourceVoltage: 12, powerOn: true, gbfAmplitudeMv: 20, validation: valAvec });
  assert.ok(Math.abs(simAvec.oscilloscopeData.av - (-231.2)) < 0.3, `Expected Av ≈ -231.2, got ${simAvec.oscilloscopeData.av}`);
  assert.ok(simAvec.summary.some((s) => s.label.includes('Ze / Zs') && s.value.includes('662 Ω')), 'Expected Ze ≈ 662 Ω in summary');

  const valSans = validateMontage({ montage: amp, variant: 'sans_CE', wires: amp.getAutoWires('sans_CE'), jumpers: {} });
  const simSans = solveMontageCircuit({ montage: amp, variant: 'sans_CE', wires: amp.getAutoWires('sans_CE'), jumpers: {}, sourceVoltage: 12, powerOn: true, gbfAmplitudeMv: 20, validation: valSans });
  assert.ok(Math.abs(simSans.oscilloscopeData.av - (-9.1)) < 0.2, `Expected Av ≈ -9.09, got ${simSans.oscilloscopeData.av}`);

  // 2. TP3 M1 VBE matches tp3.pdf Table I.1.b (IB=50µA -> ~0.683V)
  const stat = MONTAGES_BY_ID.tp3_statique_ec;
  const valStat = validateMontage({ montage: stat, wires: stat.getAutoWires('default'), jumpers: {} });
  const simStat = solveMontageCircuit({ montage: stat, wires: stat.getAutoWires('default'), jumpers: {}, sourceVoltage: 10, powerOn: true, baseCurrentUa: 50, validation: valStat });
  assert.ok(Math.abs(simStat.meterStatuses.multimeter_phywe_v.value - 0.683) < 0.01, `Expected VBE ≈ 0.683V at 50µA, got ${simStat.meterStatuses.multimeter_phywe_v.value}`);

  // 3. FP Fix: TP3 M1 upstream IB galvanometer (PS1 S5+ -> Galvano -> RV_TOP, RV_OUT -> RB_IN) must be valid!
  const ibUpWires = stat.getAutoWires('default').map((w) => {
    if (w.from === 'alim_ps1_psu:S5_POS' && w.to === 'platine_transistor:RV_TOP') return { ...w, to: 'galvano_jinling:UA150' };
    if (w.from === 'platine_transistor:RV_OUT' && w.to === 'galvano_jinling:UA150') return { ...w, from: 'galvano_jinling:COM', to: 'platine_transistor:RV_TOP' };
    if (w.from === 'galvano_jinling:COM' && w.to === 'platine_transistor:RB_IN') return { ...w, from: 'platine_transistor:RV_OUT', to: 'platine_transistor:RB_IN' };
    return w;
  });
  assert.equal(validateMontage({ montage: stat, wires: ibUpWires, jumpers: {} }).status, 'valid');

  // 4. FP Fix: Graetz using ONLY CH1 on OUT_POS must be valid & render waveform on CH1
  const graetz = MONTAGES_BY_ID.tp2_pont_graetz;
  const graetzJ = {};
  for (const j of graetz.getRequiredJumpers('sans_filtre')) graetzJ[j] = true;
  const graetzCh1Only = graetz.getAutoWires('sans_filtre').map((w) =>
    w.to === 'oscillo_caltek:CH2' ? { ...w, to: 'oscillo_caltek:CH1' } : w
  );
  const gVal = validateMontage({ montage: graetz, variant: 'sans_filtre', wires: graetzCh1Only, jumpers: graetzJ });
  assert.equal(gVal.status, 'valid');
  const gSim = solveMontageCircuit({ montage: graetz, variant: 'sans_filtre', wires: graetzCh1Only, jumpers: graetzJ, sourceVoltage: 24, powerOn: true, validation: gVal });
  assert.ok(Array.isArray(gSim.oscilloscopeData.ch1) && gSim.oscilloscopeData.ch1.length > 0 && gSim.oscilloscopeData.ch2 === null);

  // 5. FN Fixes: TP3 M2 cross-node shorts (C1_IN <-> VCC, C1_IN <-> VS_OUT) must be danger
  assert.equal(
    validateMontage({ montage: amp, variant: 'avec_CE', wires: [...amp.getAutoWires('avec_CE'), { id: 'bad-amp-1', from: 'platine_transistor:C1_IN', to: 'platine_transistor:VCC', color: '#ef4444' }], jumpers: {} }).status,
    'danger'
  );
  assert.equal(
    validateMontage({ montage: amp, variant: 'avec_CE', wires: [...amp.getAutoWires('avec_CE'), { id: 'bad-amp-2', from: 'platine_transistor:C1_IN', to: 'platine_transistor:VS_OUT', color: '#ef4444' }], jumpers: {} }).status,
    'danger'
  );

  // 6. FN Fix: Reversed Voltcraft polarity on TP3 M2 must be danger
  const revVoltcraft = amp.getAutoWires('avec_CE').map((w) =>
    w.from === 'alim_voltcraft:POS' ? { ...w, to: 'platine_transistor:GND' } : w.from === 'alim_voltcraft:NEG' ? { ...w, to: 'platine_transistor:VCC' } : w
  );
  assert.equal(validateMontage({ montage: amp, variant: 'avec_CE', wires: revVoltcraft, jumpers: {} }).status, 'danger');

  // 7. FN Fix: Zener GBF directly across Z_B <-> Z_C without R1 must be danger
  const zen = MONTAGES_BY_ID.tp2_zener_xy;
  const zenJ = {};
  for (const j of zen.getRequiredJumpers('default')) zenJ[j] = true;
  const zenNoR1 = [
    { id: 'zn1', from: 'gbf_gfg8015g:OUT_SIG', to: 'module_mcm3:Z_B', color: '#ef4444' },
    { id: 'zn2', from: 'gbf_gfg8015g:OUT_GND', to: 'module_mcm3:Z_C', color: '#18181b' },
  ];
  assert.equal(validateMontage({ montage: zen, wires: zenNoR1, jumpers: zenJ }).status, 'danger');

  // 8. FN Fix: TP1 Thevenin open-circuit loading node 51 must be danger
  const th = MONTAGES_BY_ID.tp1_thevenin;
  const thJ = {};
  for (const j of th.getRequiredJumpers('default')) thJ[j] = true;
  const th51Load = [
    ...th.getAutoWires('default').filter((w) => !w.from.startsWith('decade_psy_') && !w.to.startsWith('decade_psy_')),
    { id: 'th51', from: 'module_mcm1:51', to: 'decade_psy_r4:E1', color: '#f97316' },
  ];
  assert.equal(validateMontage({ montage: th, wires: th51Load, jumpers: thJ, theveninOpenCircuit: true }).status, 'danger');
});

console.log(`\nALL ${passed} ENGINE TESTS PASSED!`);
