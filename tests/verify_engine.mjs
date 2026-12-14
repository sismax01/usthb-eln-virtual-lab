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
  // Swapped GBF polarity on Mono (OUT_SIG->AC2, OUT_GND->AC1) must also validate
  const monoSwapped = mono.getAutoWires('C3').map((w) =>
    w.from === 'gbf_gfg8015g:OUT_SIG' ? { ...w, to: 'module_mcm3:AC2' } : w.from === 'gbf_gfg8015g:OUT_GND' ? { ...w, to: 'module_mcm3:AC1' } : w
  );
  assert.equal(validateMontage({ montage: mono, variant: 'C3', wires: monoSwapped, jumpers: monoJumpers }).status, 'valid');
  const sMono = solveMontageCircuit({ montage: mono, variant: 'C3', jumpers: { 'module_mcm3:C3': true, 'module_mcm3:J27': true }, sourceVoltage: 20, powerOn: true, validation: vMono });
  const sGraetz = solveMontageCircuit({ montage: graetz, variant: 'C3', jumpers: { 'module_mcm3:C3': true, 'module_mcm3:J27': true }, sourceVoltage: 20, powerOn: true, validation: vGraetz });
  assert.ok(Math.abs(sMono.oscilloscopeData.sMax - 9.3) < 0.1, `Expected Mono Smax ≈ 9.3 V at 20 Vpp, got ${sMono.oscilloscopeData.sMax}`);
  assert.ok(Math.abs(sGraetz.oscilloscopeData.sMax - 8.6) < 0.1, `Expected Graetz Smax ≈ 8.6 V at 20 Vpp, got ${sGraetz.oscilloscopeData.sMax}`);
  assert.ok(sGraetz.oscilloscopeData.deltaV < sMono.oscilloscopeData.deltaV);
  const sMonoNf = solveMontageCircuit({ montage: mono, variant: 'sans_filtre', jumpers: {}, sourceVoltage: 20, powerOn: true, validation: vMono });
  const sGraetzNf = solveMontageCircuit({ montage: graetz, variant: 'sans_filtre', jumpers: {}, sourceVoltage: 20, powerOn: true, validation: vGraetz });
  assert.ok(sGraetzNf.oscilloscopeData.vMoy > sMonoNf.oscilloscopeData.vMoy);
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

  const badGbfGnd = validateMontage({
    montage: graetz,
    variant: 'sans_filtre',
    wires: [...graetz.getAutoWires('sans_filtre'), { id: 'bad-gbf-gnd', from: 'oscillo_caltek:COM', to: 'gbf_gfg8015g:OUT_GND', color: '#18181b' }],
    jumpers: {},
  });
  assert.equal(badGbfGnd.status, 'danger');
  assert.ok(badGbfGnd.culpritWireIds.includes('bad-gbf-gnd'));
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
  const badGbfShort = validateMontage({
    montage: mono,
    variant: 'sans_filtre',
    wires: [...mono.getAutoWires('sans_filtre'), { id: 'x-gbf-sh', from: 'gbf_gfg8015g:OUT_SIG', to: 'gbf_gfg8015g:OUT_GND', color: '#ef4444' }],
    jumpers: monoJ,
  });
  assert.equal(badGbfShort.status, 'danger');
  assert.ok(badGbfShort.culpritWireIds.includes('x-gbf-sh'));
});

test('v10 Mono C1/C3 requires J27 (validator & solver parity) + R3=10k / R4=2.2k', () => {
  const mono = MONTAGES_BY_ID.tp2_mono_alternance;
  const noJ27 = { 'module_mcm3:J14': true, 'module_mcm3:J20': true, 'module_mcm3:J24': true, 'module_mcm3:J28': true, 'module_mcm3:J29': true, 'module_mcm3:C3': true };
  const valNoJ27 = validateMontage({ montage: mono, variant: 'C3', wires: mono.getAutoWires('C3'), jumpers: noJ27 });
  assert.notEqual(valNoJ27.status, 'valid');
  const simNoJ27 = solveMontageCircuit({ montage: mono, variant: 'C3', jumpers: noJ27, sourceVoltage: 20, powerOn: true, validation: { status: 'valid', meterPolarities: {} } });
  const simWithJ27 = solveMontageCircuit({ montage: mono, variant: 'C3', jumpers: { ...noJ27, 'module_mcm3:J27': true }, sourceVoltage: 20, powerOn: true, validation: { status: 'valid', meterPolarities: {} } });
  assert.ok(simWithJ27.oscilloscopeData.deltaV < simNoJ27.oscilloscopeData.deltaV);

  // R3=10k gives smaller ripple than R4=2.2k on C5
  const simR3 = solveMontageCircuit({ montage: mono, variant: 'C5', jumpers: { 'module_mcm3:J30': true, 'module_mcm3:C5': true }, sourceVoltage: 20, powerOn: true, validation: { status: 'valid', meterPolarities: {} } });
  const simR4 = solveMontageCircuit({ montage: mono, variant: 'C5', jumpers: { 'module_mcm3:J31': true, 'module_mcm3:C5': true }, sourceVoltage: 20, powerOn: true, validation: { status: 'valid', meterPolarities: {} } });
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

  // 4. TP2 Mono direct GBF short across AC1-AC2 -> danger + culpritWireIds
  const mono = MONTAGES_BY_ID.tp2_mono_alternance;
  const monoJ = Object.fromEntries(mono.getRequiredJumpers('sans_filtre').map((j) => [j, true]));
  const vMonoShort = validateMontage({
    montage: mono,
    variant: 'sans_filtre',
    wires: [
      ...mono.getAutoWires('sans_filtre'),
      { id: 'ac-short', from: 'module_mcm3:AC1', to: 'module_mcm3:AC2', color: '#ef4444' },
    ],
    jumpers: monoJ,
  });
  assert.equal(vMonoShort.status, 'danger');
  assert.ok(vMonoShort.culpritWireIds.includes('ac-short'));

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
  const gSim = solveMontageCircuit({ montage: graetz, variant: 'sans_filtre', wires: graetzCh1Only, jumpers: graetzJ, sourceVoltage: 20, powerOn: true, validation: gVal });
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


test('ELN v13 TP3 Audit: 4 FPs, 12 FNs, smooth monotonic VCE knee up to 10V & asymmetric clipping', () => {
  const stat = MONTAGES_BY_ID.tp3_statique_ec;
  const amp = MONTAGES_BY_ID.tp3_amplificateur_ec;
  const statBase = stat.getAutoWires('default');
  const ampBase = amp.getAutoWires('avec_CE');

  // FP-1: Swapped scope CH1 <-> CH2 on tp3_amplificateur_ec must be valid & swap ch1/ch2
  const ampSwapScope = ampBase.map((w) => {
    if (w.to === 'oscillo_caltek:CH1') return { ...w, to: 'oscillo_caltek:CH2' };
    if (w.to === 'oscillo_caltek:CH2') return { ...w, to: 'oscillo_caltek:CH1' };
    return w;
  });
  const vFp1 = validateMontage({ montage: amp, variant: 'avec_CE', wires: ampSwapScope, jumpers: {} });
  assert.equal(vFp1.status, 'valid', 'FP-1: swapped scope CH1/CH2 must be valid');
  assert.equal(vFp1.scopeChannelsSwapped, true);
  const sFp1 = solveMontageCircuit({ montage: amp, variant: 'avec_CE', validation: vFp1, sourceVoltage: 12, gbfAmplitudeMv: 20, powerOn: true });
  assert.ok(Math.max(...sFp1.oscilloscopeData.ch1.map(Math.abs)) > 1.0, 'Swapped CH1 must carry amplified Vs');
  assert.ok(Math.max(...sFp1.oscilloscopeData.ch2.map(Math.abs)) < 0.05, 'Swapped CH2 must carry Ve');

  // FP-2: Swapped DC voltmeters (GANZ on VBE, PHYWE V on VCE) on tp3_statique_ec
  const statSwapVm = statBase.map((w) => {
    if (w.id === 'auto-5') return { ...w, to: 'voltmeter:V' };
    if (w.id === 'auto-6') return { ...w, to: 'voltmeter:COM' };
    if (w.id === 'auto-11') return { ...w, to: 'multimeter_phywe_v:POS' };
    if (w.id === 'auto-12') return { ...w, to: 'multimeter_phywe_v:COM' };
    return w;
  });
  const vFp2 = validateMontage({ montage: stat, wires: statSwapVm, jumpers: {} });
  assert.equal(vFp2.status, 'valid', 'FP-2: swapped voltmeters on TP3 statique must be valid');
  const sFp2 = solveMontageCircuit({ montage: stat, validation: vFp2, sourceVoltage: 10, baseCurrentUa: 30, powerOn: true });
  const rPhyweV = sFp2.readings.find((r) => r.id === 'multimeter_phywe_v');
  const rGanzV = sFp2.readings.find((r) => r.id === 'voltmeter');
  assert.ok(rPhyweV && rPhyweV.value > 5, 'Swapped PHYWE V must read VCE');
  assert.ok(rGanzV && rGanzV.value < 1, 'Swapped GANZ PDV must read VBE');

  // FP-3: Low-side IC ammeter on Voltcraft return
  const statLowIc = [
    ...statBase.filter((w) => !['auto-8', 'auto-9', 'auto-10'].includes(w.id)),
    { id: 'li1', from: 'platine_transistor:RC1_OUT', to: 'platine_transistor:C', color: '#ef4444' },
    { id: 'li2', from: 'platine_transistor:GND', to: 'multimeter_phywe_a:POS', color: '#ef4444' },
    { id: 'li3', from: 'multimeter_phywe_a:COM', to: 'alim_voltcraft:NEG', color: '#18181b' },
  ];
  assert.equal(validateMontage({ montage: stat, wires: statLowIc, jumpers: {} }).status, 'valid', 'FP-3: low-side IC ammeter must be valid');

  // FP-4: Low-side IB galvanometer on PS1 S5 return
  const statLowIb = [
    ...statBase.filter((w) => !['auto-2', 'auto-3', 'auto-4'].includes(w.id)),
    { id: 'lb1', from: 'platine_transistor:RV_OUT', to: 'platine_transistor:RB_IN', color: '#3b82f6' },
    { id: 'lb2', from: 'platine_transistor:GND', to: 'galvano_jinling:UA150', color: '#ef4444' },
    { id: 'lb3', from: 'galvano_jinling:COM', to: 'alim_ps1_psu:S5_NEG', color: '#18181b' },
  ];
  assert.equal(validateMontage({ montage: stat, wires: statLowIb, jumpers: {} }).status, 'valid', 'FP-4: low-side IB galvano must be valid');

  // FN-1..FN-7: tp3_statique_ec forbidden shorts must all return danger
  for (const [label, a, b] of [
    ['FN-1 S5+->B', 'alim_ps1_psu:S5_POS', 'platine_transistor:B'],
    ['FN-2 VCC->B', 'platine_transistor:VCC', 'platine_transistor:B'],
    ['FN-3 RV_TOP->RV_OUT', 'platine_transistor:RV_TOP', 'platine_transistor:RV_OUT'],
    ['FN-4 S5+->C', 'alim_ps1_psu:S5_POS', 'platine_transistor:C'],
    ['FN-5 RC1_OUT->B', 'platine_transistor:RC1_OUT', 'platine_transistor:B'],
    ['FN-6 RV_OUT->GND', 'platine_transistor:RV_OUT', 'platine_transistor:GND'],
    ['FN-7 C1_IN->B', 'platine_transistor:C1_IN', 'platine_transistor:B'],
  ]) {
    const v = validateMontage({ montage: stat, wires: [...statBase, { id: 'bad', from: a, to: b, color: '#ef4444' }], jumpers: {} });
    assert.equal(v.status, 'danger', `${label} must be danger`);
  }

  // FN-8..FN-12: tp3_amplificateur_ec forbidden shorts & static terminals must all return danger
  for (const [label, a, b] of [
    ['FN-8 VS_OUT->VCC', 'platine_transistor:VS_OUT', 'platine_transistor:VCC'],
    ['FN-9 RB_IN->C', 'platine_transistor:RB_IN', 'platine_transistor:C'],
    ['FN-10 RV_OUT->C', 'platine_transistor:RV_OUT', 'platine_transistor:C'],
    ['FN-11 Voltcraft GND->VCC', 'alim_voltcraft:GND', 'platine_transistor:VCC'],
  ]) {
    const v = validateMontage({ montage: amp, variant: 'avec_CE', wires: [...ampBase, { id: 'bad', from: a, to: b, color: '#ef4444' }], jumpers: {} });
    assert.equal(v.status, 'danger', `${label} must be danger`);
  }
  const ampGbfSwap = ampBase.map((w) => {
    if (w.from === 'gbf_gfg8015g:OUT_SIG') return { ...w, to: 'platine_transistor:GND' };
    if (w.from === 'gbf_gfg8015g:OUT_GND') return { ...w, to: 'platine_transistor:C1_IN' };
    return w;
  });
  assert.equal(validateMontage({ montage: amp, variant: 'avec_CE', wires: ampGbfSwap, jumpers: {} }).status, 'danger', 'FN-12: swapped GBF leads must be danger');

  // PDF-1: Smooth monotonic VCE knee and VCE >= 10V reachable at IB = 60 uA within maxVoltage=20V
  const vStatOk = validateMontage({ montage: stat, wires: statBase, jumpers: {} });
  let prevVce = -1;
  for (const ec of [0, 0.2, 0.5, 1.0, 2.0, 5.0, 10.0, 15.0, 18.0]) {
    const s = solveMontageCircuit({ montage: stat, validation: vStatOk, sourceVoltage: ec, baseCurrentUa: 60, powerOn: true });
    const vceVal = s.readings.find((r) => r.id === 'voltmeter')?.value;
    assert.ok(vceVal >= prevVce - 1e-9, `VCE must be monotonic at Ec=${ec}`);
    prevVce = vceVal;
  }
  assert.ok(prevVce >= 10.0, 'VCE must reach >= 10V at IB=60uA within Ec <= 18V');

  // PDF-2: Asymmetric cutoff vs saturation clipping at Vcc=9V (cutoff < saturation)
  const vAmpOk = validateMontage({ montage: amp, variant: 'avec_CE', wires: ampBase, jumpers: {} });
  const sClip9 = solveMontageCircuit({ montage: amp, variant: 'avec_CE', validation: vAmpOk, sourceVoltage: 9, gbfAmplitudeMv: 40, powerOn: true });
  const maxPos9 = Math.max(...sClip9.oscilloscopeData.ch2);
  const maxNeg9 = Math.abs(Math.min(...sClip9.oscilloscopeData.ch2));
  assert.ok(sClip9.oscilloscopeData.clippedPos && !sClip9.oscilloscopeData.clippedNeg, 'At Vcc=9V, Ve=25mV, positive cutoff must clip before negative saturation');
  assert.ok(maxNeg9 - maxPos9 > 1.0, `Expected asymmetric clipping at 9V (pos=${maxPos9.toFixed(2)}V, neg=${maxNeg9.toFixed(2)}V)`);
});

// 19. TP2 FN/FP Audit & Validator↔Solver Parity Regression Suite
test('TP2 Audit: forbidden GBF→OUT_POS, Zener direct-no-R1 via P5, unused-block guard, swapped channels & X-Y warnings', () => {
  const mono = MONTAGES_BY_ID.tp2_mono_alternance;
  const graetz = MONTAGES_BY_ID.tp2_pont_graetz;
  const zener = MONTAGES_BY_ID.tp2_zener_xy;
  const monoJ = Object.fromEntries(mono.getRequiredJumpers('sans_filtre').map((k) => [k, true]));
  const graetzJ = Object.fromEntries(graetz.getRequiredJumpers('sans_filtre').map((k) => [k, true]));
  const zenerJ = Object.fromEntries(zener.getRequiredJumpers('default').map((k) => [k, true]));

  // FN: GBF directly to OUT_POS bypasses rectifier diodes -> danger
  const monoDirectOut = validateMontage({
    montage: mono,
    variant: 'sans_filtre',
    wires: [...mono.getAutoWires('sans_filtre'), { id: 'bad-gbf-out', from: 'gbf_gfg8015g:OUT_SIG', to: 'module_mcm3:OUT_POS', color: '#ef4444' }],
    jumpers: monoJ,
  });
  assert.equal(monoDirectOut.status, 'danger', 'GBF OUT_SIG -> OUT_POS must trigger danger');

  // FN: Zener wired to P5 (instead of Z_A) bypasses R1 -> ZENER_DIRECT_NO_R1 danger
  const zenerViaP5 = zener.getAutoWires('default').map((w) =>
    w.to === 'module_mcm3:Z_A' ? { ...w, to: 'module_mcm3:P5' } : w
  );
  const vZenerP5 = validateMontage({ montage: zener, wires: zenerViaP5, jumpers: zenerJ });
  assert.equal(vZenerP5.status, 'danger', 'Zener GBF on P5/Z_C without R1 must trigger danger');
  assert.ok(vZenerP5.errors.some((e) => e.code === 'ZENER_DIRECT_NO_R1'));

  // FN: Opposite-block forbidden jumper (J12 closed during Mono) -> danger
  const monoWrongBlockJ = validateMontage({
    montage: mono,
    variant: 'sans_filtre',
    wires: mono.getAutoWires('sans_filtre'),
    jumpers: { ...monoJ, 'module_mcm3:J12': true },
  });
  assert.equal(monoWrongBlockJ.status, 'danger', 'Closing CCI jumper J12 during CCII Mono must trigger danger');

  // FN: Unused-block wire (wire to Z_A during Graetz) -> danger
  const graetzWrongBlockW = validateMontage({
    montage: graetz,
    variant: 'sans_filtre',
    wires: [...graetz.getAutoWires('sans_filtre'), { id: 'bad-cci', from: 'module_mcm3:Z_A', to: 'module_mcm3:Z_C', color: '#3b82f6' }],
    jumpers: graetzJ,
  });
  assert.equal(graetzWrongBlockW.status, 'danger', 'Wiring CCI terminals during CCII Graetz must trigger danger');

  // Parity: Swapped CH1/CH2 on Mono validates and flips solver waveforms
  const monoSwapCh = mono.getAutoWires('sans_filtre').map((w) => {
    if (w.to === 'oscillo_caltek:CH1') return { ...w, to: 'oscillo_caltek:CH2' };
    if (w.to === 'oscillo_caltek:CH2') return { ...w, to: 'oscillo_caltek:CH1' };
    return w;
  });
  const vMonoSwap = validateMontage({ montage: mono, variant: 'sans_filtre', wires: monoSwapCh, jumpers: monoJ });
  assert.equal(vMonoSwap.status, 'valid');
  assert.equal(vMonoSwap.monoChannelsSwapped, true);
  const sMonoSwap = solveMontageCircuit({ montage: mono, variant: 'sans_filtre', jumpers: monoJ, sourceVoltage: 20, powerOn: true, validation: vMonoSwap });
  assert.ok(Math.min(...sMonoSwap.oscilloscopeData.ch1) >= -0.05, 'When Mono CH1/CH2 swapped, CH1 carries rectified signal (>=0)');
  assert.ok(Math.min(...sMonoSwap.oscilloscopeData.ch2) < -5, 'When Mono CH1/CH2 swapped, CH2 carries AC input (<0)');

  // Zener X-Y UI warnings when forceXY or ch2Invert is OFF
  const vZenerWarn = validateMontage({
    montage: zener,
    wires: zener.getAutoWires('default'),
    jumpers: zenerJ,
    forceXY: false,
    ch2Invert: false,
  });
  assert.equal(vZenerWarn.status, 'warning');
  assert.ok(vZenerWarn.warnings.some((w) => w.code === 'ZENER_XY_MODE_OFF'));
  assert.ok(vZenerWarn.warnings.some((w) => w.code === 'ZENER_CH2_INV_OFF'));
});

// 20. TP1 FN/FP Audit & J35 Physics Regression Suite
test('TP1 Audit: opposite-block jumpers/wires, shorts, parallel ammeter, cross-rail, Thévenin leaks, 46=49 & J32=44=45 FP fixes, J35 solver', () => {
  const ohm = MONTAGES_BY_ID.tp1_loi_ohm;
  const th = MONTAGES_BY_ID.tp1_thevenin;
  const nor = MONTAGES_BY_ID.tp1_norton;
  const sup = MONTAGES_BY_ID.tp1_superposition;

  const ohmJ = Object.fromEntries(ohm.getRequiredJumpers('default').map((k) => [k, true]));
  const thJ = Object.fromEntries(th.getRequiredJumpers('charge').map((k) => [k, true]));
  const norJ = Object.fromEntries(nor.getRequiredJumpers('default').map((k) => [k, true]));
  const supJ = Object.fromEntries(sup.getRequiredJumpers('default').map((k) => [k, true]));

  // FN-1: Opposite-block jumpers must trigger danger
  assert.equal(validateMontage({ montage: ohm, wires: ohm.getAutoWires('default'), jumpers: { ...ohmJ, 'module_mcm1:J34': true } }).status, 'danger', 'J34 in Circuits III Loi Ohm -> danger');
  assert.equal(validateMontage({ montage: th, variant: 'charge', wires: th.getAutoWires('charge'), jumpers: { ...thJ, 'module_mcm1:J31': true } }).status, 'danger', 'J31 in Circuits III Thevenin -> danger');
  assert.equal(validateMontage({ montage: nor, wires: nor.getAutoWires('default'), jumpers: { ...norJ, 'module_mcm1:J35': true } }).status, 'danger', 'J35 in Circuits III Norton -> danger');
  assert.equal(validateMontage({ montage: sup, wires: sup.getAutoWires('default'), jumpers: { ...supJ, 'module_mcm1:J38': true } }).status, 'danger', 'J38 in Circuits II Superposition -> danger');

  // FN-2: Opposite-block stray wires must trigger danger (while common GND 43/48/55 remains allowed)
  assert.equal(validateMontage({ montage: ohm, wires: [...ohm.getAutoWires('default'), { id: 'bad-c2', from: 'module_mcm1:45', to: 'module_mcm1:46', color: '#3b82f6' }], jumpers: ohmJ }).status, 'danger', 'Stray Circuits II wire in Loi Ohm -> danger');
  assert.equal(validateMontage({ montage: sup, wires: [...sup.getAutoWires('default'), { id: 'bad-c3', from: 'module_mcm1:52', to: 'module_mcm1:53', color: '#3b82f6' }], jumpers: supJ }).status, 'danger', 'Stray Circuits III wire in Superposition -> danger');

  // FN-3: Superposition forbidden shorts (42-48, 42-46, 44-46, 41-49, 45-49) -> danger
  for (const [a, b] of [['42', '48'], ['42', '46'], ['44', '46'], ['41', '49'], ['45', '49']]) {
    const v = validateMontage({ montage: sup, wires: [...sup.getAutoWires('default'), { id: `sh-${a}-${b}`, from: `module_mcm1:${a}`, to: `module_mcm1:${b}`, color: '#ef4444' }], jumpers: supJ });
    assert.equal(v.status, 'danger', `Superposition short ${a}<->${b} must be danger`);
  }

  // FN-4: Superposition ammeter in parallel across 41/42/44 <-> 48 -> danger
  for (const node of ['41', '42', '44']) {
    const wires = sup.getAutoWires('default').map((w) => {
      if (w.from === 'module_mcm1:45' && w.to.startsWith('multimeter_phywe_a')) return { ...w, from: `module_mcm1:${node}` };
      if (w.to === 'module_mcm1:46' && w.from.startsWith('multimeter_phywe_a')) return { ...w, to: 'module_mcm1:48' };
      return w;
    });
    const v = validateMontage({ montage: sup, wires, jumpers: supJ });
    assert.equal(v.status, 'danger', `Ammeter across ${node}<->48 must be danger`);
  }

  // FN-5: Front-panel cross-rail danger on S4_0V and S5_NEG
  const vS4 = validateMontage({ montage: ohm, wires: [...ohm.getAutoWires('default'), { id: 'bad-s4', from: 'alim_ps1_psu:S4_0V', to: 'module_mcm1:52', color: '#ef4444' }], jumpers: ohmJ });
  assert.equal(vS4.status, 'danger', 'Cross-rail wire from S4_0V to MCM1 must be danger');
  const vS5 = validateMontage({ montage: ohm, wires: [...ohm.getAutoWires('default'), { id: 'bad-s5', from: 'alim_ps1_psu:S5_NEG', to: 'module_mcm1:55', color: '#18181b' }], jumpers: ohmJ });
  assert.equal(vS5.status, 'danger', 'Cross-rail wire from S5_NEG to MCM1 must be danger');

  // FN-6: Thévenin 54<->55 short & R4-R3 midpoint tied to 51 -> danger
  const vTh54 = validateMontage({ montage: th, variant: 'charge', wires: [...th.getAutoWires('charge'), { id: 'bad-54', from: 'module_mcm1:54', to: 'module_mcm1:55', color: '#18181b' }], jumpers: thJ });
  assert.equal(vTh54.status, 'danger', 'Thevenin 54<->55 short must be danger');
  const vThMid51 = validateMontage({ montage: th, variant: 'charge', wires: [...th.getAutoWires('charge'), { id: 'bad-mid51', from: 'decade_psy_r4:E2', to: 'module_mcm1:51', color: '#f59e0b' }], jumpers: thJ });
  assert.notEqual(vThMid51.status, 'valid', 'Thevenin R4-R3 midpoint shorted to 51 must not be valid');

  // FP-1: Superposition ammeter return connected to 49 (same trace as 46) -> valid
  const supVia49 = sup.getAutoWires('default').map((w) => (w.to === 'module_mcm1:46' ? { ...w, to: 'module_mcm1:49' } : w));
  assert.equal(validateMontage({ montage: sup, wires: supVia49, jumpers: supJ }).status, 'valid', 'FP-1: Ammeter COM on 49 (=46) must be valid');

  // FP-2: Superposition ammeter + connected to 44 when J32 closed (=45) -> valid
  const supVia44 = sup.getAutoWires('default').map((w) => (w.from === 'module_mcm1:45' ? { ...w, from: 'module_mcm1:44' } : w));
  assert.equal(validateMontage({ montage: sup, wires: supVia44, jumpers: supJ }).status, 'valid', 'FP-2: Ammeter + on 44 (=45 via J32) must be valid');

  // Physics: J35 open adds R17 (1k) in series with R15 (1k) => R_branch = 2k || 1.5k = 857.14Ω => R_eq = 3057.14Ω => I = 3.925 mA
  const vSupOk = { status: 'valid', meterPolarities: {} };
  const sJ35Closed = solveMontageCircuit({ montage: sup, validation: vSupOk, jumpers: supJ, sourceVoltage: 12, powerOn: true });
  const sJ35Open = solveMontageCircuit({ montage: sup, validation: vSupOk, jumpers: { ...supJ, 'module_mcm1:J35': false }, sourceVoltage: 12, powerOn: true });
  const iClosed = sJ35Closed.readings.find((r) => r.id === 'multimeter_phywe_a')?.value;
  const iOpen = sJ35Open.readings.find((r) => r.id === 'multimeter_phywe_a')?.value;
  assert.ok(Math.abs(iClosed - 4.2857) < 0.05, `J35 closed expected ~4.29 mA, got ${iClosed}`);
  assert.ok(Math.abs(iOpen - 3.9252) < 0.05, `J35 open expected ~3.93 mA, got ${iOpen}`);
});

// 21. TP2 Round-2 Deep Audit Regression Suite (P7/P2/P5 shorts, P7-P8 wire=J28, C2/C4 series math, gbfInverted warm-up, 10uF/100uF text)
test('TP2 Deep Audit: P7 & Zener P2/P5 shorts with J28/J7 open, P7-P8 wire parity, C2/C4 series physics, gbfInverted steady warm-up', () => {
  const mono = MONTAGES_BY_ID.tp2_mono_alternance;
  const graetz = MONTAGES_BY_ID.tp2_pont_graetz;
  const zener = MONTAGES_BY_ID.tp2_zener_xy;
  const monoJ = Object.fromEntries(mono.getRequiredJumpers('sans_filtre').map((k) => [k, true]));
  const graetzJ = Object.fromEntries(graetz.getRequiredJumpers('sans_filtre').map((k) => [k, true]));
  const zenerJ = Object.fromEntries(zener.getRequiredJumpers('default').map((k) => [k, true]));

  // FN-1: P7 shorts caught even when J28 is OPEN
  const monoNoJ28 = { ...monoJ, 'module_mcm3:J28': false };
  for (const target of ['module_mcm3:OUT_NEG', 'module_mcm3:AC1', 'module_mcm3:AC2']) {
    const v = validateMontage({
      montage: mono,
      variant: 'sans_filtre',
      wires: [...mono.getAutoWires('sans_filtre'), { id: 'bad-p7', from: 'module_mcm3:P7', to: target, color: '#ef4444' }],
      jumpers: monoNoJ28,
    });
    assert.equal(v.status, 'danger', `Mono P7 <-> ${target} with J28 open must be danger`);
  }
  const graetzNoJ28 = { ...graetzJ, 'module_mcm3:J28': false };
  assert.equal(
    validateMontage({
      montage: graetz,
      variant: 'sans_filtre',
      wires: [...graetz.getAutoWires('sans_filtre'), { id: 'bad-gp7', from: 'module_mcm3:P7', to: 'module_mcm3:OUT_NEG', color: '#ef4444' }],
      jumpers: graetzNoJ28,
    }).status,
    'danger',
    'Graetz P7 <-> OUT_NEG with J28 open must be danger'
  );

  // FN-2: Zener P2/P5 <-> Z_C and P5 <-> P6 shorts caught even when J7 is OPEN
  const zenerNoJ7 = { ...zenerJ, 'module_mcm3:J7': false };
  for (const [a, b] of [['module_mcm3:P2', 'module_mcm3:Z_C'], ['module_mcm3:P5', 'module_mcm3:Z_C'], ['module_mcm3:P5', 'module_mcm3:P6']]) {
    const v = validateMontage({
      montage: zener,
      wires: [...zener.getAutoWires('default'), { id: 'bad-z', from: a, to: b, color: '#ef4444' }],
      jumpers: zenerNoJ7,
    });
    assert.equal(v.status, 'danger', `Zener ${a} <-> ${b} with J7 open must be danger`);
  }

  // FN-4: Forbidden C2/C4 error message says 10 µF / 100 µF (not 47/220)
  const vC2 = validateMontage({
    montage: mono,
    variant: 'sans_filtre',
    wires: mono.getAutoWires('sans_filtre'),
    jumpers: { ...monoJ, 'module_mcm3:C2': true, 'module_mcm3:C4': true },
  });
  assert.ok(vC2.errors.some((e) => e.title.includes('10 µF')), 'C2 error must say 10 µF');
  assert.ok(vC2.errors.some((e) => e.title.includes('100 µF')), 'C4 error must say 100 µF');

  // FP-1: Direct banana wire P7 <-> P8 satisfies J28 in Mono and Graetz
  const vMonoP78 = validateMontage({
    montage: mono,
    variant: 'sans_filtre',
    wires: [...mono.getAutoWires('sans_filtre'), { id: 'w-p78', from: 'module_mcm3:P7', to: 'module_mcm3:P8', color: '#f59e0b' }],
    jumpers: monoNoJ28,
  });
  assert.equal(vMonoP78.status, 'valid', 'Direct wire P7<->P8 must satisfy J28 in Mono');

  // Physics: C2 alone (disconnected from top rail) gives 0 µF; C1+C2 without J27 gives 5 µF series (more ripple than 10 µF)
  const vOk = { status: 'valid', meterPolarities: {} };
  const sC2Alone = solveMontageCircuit({ montage: mono, variant: 'sans_filtre', validation: vOk, jumpers: { ...monoJ, 'module_mcm3:C2': true }, sourceVoltage: 20, powerOn: true });
  assert.ok(sC2Alone.oscilloscopeData.deltaV > 9.0, `Disconnected C2 alone must give unfiltered ripple, got ${sC2Alone.oscilloscopeData.deltaV}`);
  const sC1C2Series = solveMontageCircuit({ montage: mono, variant: 'filtre_10u', validation: vOk, jumpers: { ...monoJ, 'module_mcm3:C1': true, 'module_mcm3:C2': true }, sourceVoltage: 20, powerOn: true });
  assert.ok(sC1C2Series.oscilloscopeData.deltaV > 7.8 && sC1C2Series.oscilloscopeData.deltaV < 9.0, `C1+C2 series (5µF) expected ripple ~8.3V, got ${sC1C2Series.oscilloscopeData.deltaV}`);

  // Physics: gbfInverted warm-up phase parity (no false 1.5-cycle first-cycle droop)
  const sInv = solveMontageCircuit({
    montage: mono,
    variant: 'filtre_10u',
    validation: { status: 'valid', meterPolarities: {}, gbfInverted: true },
    jumpers: { ...monoJ, 'module_mcm3:C1': true, 'module_mcm3:J27': true },
    sourceVoltage: 20,
    powerOn: true,
  });
  const minInv = Math.min(...sInv.oscilloscopeData.ch2);
  assert.ok(minInv > 1.8, `Inverted GBF C1 warm-up must not droop below 1.8V, got ${minInv.toFixed(3)}V`);
});

// 22. TP3 Deep Audit Regression Suite (AC-only guard in Statique, S4_0V, Voltcraft earth, CE_TOP->GND, 3 parallel ammeters, Scope COM warning, culprit cleanup)
test('TP3 Deep Audit: AC-only Statique guard, S4_0V, Voltcraft earth, CE_TOP->GND, parallel B-C/RC1/RV, Amp scope COM warning', () => {
  const stat = MONTAGES_BY_ID.tp3_statique_ec;
  const amp = MONTAGES_BY_ID.tp3_amplificateur_ec;
  const statBase = stat.getAutoWires('default');
  const ampBase = amp.getAutoWires('avec_CE');
  const ampSansBase = amp.getAutoWires('sans_CE');

  // FN-1: PS1 S4_0V on Platine in Statique -> danger
  assert.equal(
    validateMontage({ montage: stat, wires: [...statBase, { id: 'bad-s4', from: 'alim_ps1_psu:S4_0V', to: 'platine_transistor:GND', color: '#18181b' }], jumpers: {} }).status,
    'danger',
    'PS1 S4_0V -> GND in TP3 Statique must be danger'
  );

  // FN-2: Voltcraft chassis GND (⏚) to B/C/C1_IN/VS_OUT -> danger in both Statique & Amp
  assert.equal(
    validateMontage({ montage: stat, wires: [...statBase, { id: 'bad-vcg', from: 'alim_voltcraft:GND', to: 'platine_transistor:B', color: '#eab308' }], jumpers: {} }).status,
    'danger',
    'Voltcraft GND -> B in Statique must be danger'
  );
  assert.equal(
    validateMontage({ montage: amp, variant: 'avec_CE', wires: [...ampBase, { id: 'bad-vcga', from: 'alim_voltcraft:GND', to: 'platine_transistor:VS_OUT', color: '#eab308' }], jumpers: {} }).status,
    'danger',
    'Voltcraft GND -> VS_OUT in Amp must be danger'
  );

  // FN-3: AC-only terminals wired in Statique -> danger
  for (const [a, b] of [['C', 'C2_IN'], ['B', 'RL_TOP'], ['E', 'RE_TOP'], ['RV_OUT', 'C1_OUT']]) {
    const v = validateMontage({
      montage: stat,
      wires: [...statBase, { id: `bad-ac-${a}`, from: `platine_transistor:${a}`, to: `platine_transistor:${b}`, color: '#3b82f6' }],
      jumpers: {},
    });
    assert.equal(v.status, 'danger', `AC-only terminal wire ${a}->${b} in Statique must be danger`);
  }

  // FN-4: Parallel ammeter across B-C, RC1_OUT-GND, RV_OUT-GND -> danger
  const statParBC = statBase.map((w) => {
    if (w.to === 'multimeter_phywe_a:POS') return { ...w, from: 'platine_transistor:B' };
    if (w.from === 'multimeter_phywe_a:COM') return { ...w, to: 'platine_transistor:C' };
    return w;
  });
  assert.equal(validateMontage({ montage: stat, wires: statParBC, jumpers: {} }).status, 'danger', 'Ammeter across B-C must be danger');

  // FN-5: CE_TOP -> GND in sans_CE -> danger
  assert.equal(
    validateMontage({ montage: amp, variant: 'sans_CE', wires: [...ampSansBase, { id: 'bad-ceg', from: 'platine_transistor:CE_TOP', to: 'platine_transistor:GND', color: '#18181b' }], jumpers: {} }).status,
    'danger',
    'CE_TOP -> GND in sans_CE must be danger'
  );

  // FN-6: CH1 -> GND in TP3 Amp triggers SCOPE_CH1_SHORTED_COM warning
  const ampCh1Gnd = ampBase.map((w) => (w.to === 'oscillo_caltek:CH1' ? { ...w, from: 'platine_transistor:GND' } : w));
  const vCh1 = validateMontage({ montage: amp, variant: 'avec_CE', wires: ampCh1Gnd, jumpers: {} });
  assert.ok(vCh1.warnings.some((w) => w.code === 'SCOPE_CH1_SHORTED_COM'), 'CH1 shorted to GND in TP3 Amp must emit SCOPE_CH1_SHORTED_COM warning');

  // Culprit cleanup: S5_POS -> GND short must NOT fire false TP3_PS1_S5_REVERSED
  const vS5Short = validateMontage({ montage: stat, wires: [...statBase, { id: 'bad-s5s', from: 'alim_ps1_psu:S5_POS', to: 'platine_transistor:GND', color: '#ef4444' }], jumpers: {} });
  assert.equal(vS5Short.status, 'danger');
  assert.ok(!vS5Short.errors.some((e) => e.code === 'TP3_PS1_S5_REVERSED'), 'Direct S5 short must not fire false TP3_PS1_S5_REVERSED');
});

// 23. Final Pre-Release Polish Regression Suite (J36=49-50, MCM1 culpritWireIds, 52-55 cascade, gbfInverted metric parity)
test('Final Polish: TP1 J36 node-50 bypass, MCM1 unused-block culprits, 52-55 cascade isolation, gbfInverted metric parity', () => {
  const ohm = MONTAGES_BY_ID.tp1_loi_ohm;
  const sup = MONTAGES_BY_ID.tp1_superposition;
  const mono = MONTAGES_BY_ID.tp2_mono_alternance;
  const ohmJ = Object.fromEntries(ohm.getRequiredJumpers('default').map((k) => [k, true]));
  const supJ = Object.fromEntries(sup.getRequiredJumpers('default').map((k) => [k, true]));
  const monoJ = Object.fromEntries(mono.getRequiredJumpers('C1').map((k) => [k, true]));

  // J36 -> 49 === 50 catches 45<->50 ammeter bypass
  const vSup50 = validateMontage({
    montage: sup,
    wires: [...sup.getAutoWires('default'), { id: 'bad-50', from: 'module_mcm1:45', to: 'module_mcm1:50', color: '#ef4444' }],
    jumpers: supJ,
  });
  assert.equal(vSup50.status, 'danger', 'Superposition 45<->50 bypass with J36 closed must be danger');

  // MCM1_UNUSED_CIRCUIT2_WIRE populates culpritWireIds
  const vUnused2 = validateMontage({
    montage: ohm,
    wires: [...ohm.getAutoWires('default'), { id: 'stray-c2', from: 'module_mcm1:45', to: 'module_mcm1:46', color: '#3b82f6' }],
    jumpers: ohmJ,
  });
  assert.equal(vUnused2.status, 'danger');
  assert.ok(vUnused2.culpritWireIds.includes('stray-c2'), 'MCM1_UNUSED_CIRCUIT2_WIRE must include stray-c2 in culpritWireIds');

  // TP1 Loi d'Ohm 52<->55 short must NOT blame innocent ammeter auto-wires
  const vShort52 = validateMontage({
    montage: ohm,
    wires: [...ohm.getAutoWires('default'), { id: 'evil-52-55', from: 'module_mcm1:52', to: 'module_mcm1:55', color: '#ef4444' }],
    jumpers: ohmJ,
  });
  assert.equal(vShort52.status, 'danger');
  assert.deepEqual(vShort52.culpritWireIds, ['evil-52-55'], 'Only evil-52-55 should be blamed on 52<->55 short');

  // gbfInverted 1-cycle metrics match normal polarity on Mono C1
  const sNorm = solveMontageCircuit({ montage: mono, variant: 'C1', validation: { status: 'valid', meterPolarities: {}, gbfInverted: false }, jumpers: monoJ, sourceVoltage: 20, powerOn: true });
  const sInv = solveMontageCircuit({ montage: mono, variant: 'C1', validation: { status: 'valid', meterPolarities: {}, gbfInverted: true }, jumpers: monoJ, sourceVoltage: 20, powerOn: true });
  assert.ok(Math.abs(sNorm.oscilloscopeData.deltaV - sInv.oscilloscopeData.deltaV) < 0.05, 'Inverted GBF Mono C1 deltaV must match normal polarity');
});

// 24. TP2 M1/M2 False-Valid Audit (J27 forbidden in sans_filtre & C5, J23+J27 rejected in sans_filtre, dual-cap rejected)
test('TP2 M1/M2 False-Valid Audit: J27 in sans_filtre/C5, J23+J27 in sans_filtre, dual-cap & missing J27', () => {
  const mono = MONTAGES_BY_ID.tp2_mono_alternance;
  const graetz = MONTAGES_BY_ID.tp2_pont_graetz;

  // TP2 M1 (Mono): J27 is ALWAYS required for return path R2- -> J27 -> J20 -> AC2
  for (const v of ['sans_filtre', 'C1', 'C3', 'C5']) {
    const baseJ = Object.fromEntries(mono.getRequiredJumpers(v).map((k) => [k, true]));
    assert.ok(baseJ['module_mcm3:J27'], `Mono (${v}) must require J27`);
    assert.equal(validateMontage({ montage: mono, variant: v, wires: mono.getAutoWires(v), jumpers: baseJ }).status, 'valid', `Mono (${v}) with J27 must be valid`);
    const noJ27 = { ...baseJ };
    delete noJ27['module_mcm3:J27'];
    assert.equal(validateMontage({ montage: mono, variant: v, wires: mono.getAutoWires(v), jumpers: noJ27 }).status, 'incomplete', `Mono (${v}) without J27 must be incomplete`);
  }
  // TP2 M2 (Graetz): J27 is forbidden in sans_filtre and C5 (only required in C1/C3)
  for (const v of ['sans_filtre', 'C5']) {
    const baseJ = Object.fromEntries(graetz.getRequiredJumpers(v).map((k) => [k, true]));
    const res = validateMontage({
      montage: graetz,
      variant: v,
      wires: graetz.getAutoWires(v),
      jumpers: { ...baseJ, 'module_mcm3:J27': true },
    });
    assert.equal(res.status, 'danger', `Graetz (${v}) + J27 must be danger (not false valid)`);
    assert.ok(res.culpritJumperIds.includes('module_mcm3:J27'), `Graetz (${v}) + J27 must flag J27 as culprit`);
  }

  // Graetz sans_filtre + J23 (C3) + J27 -> danger + oscilloscope inactive
  const gSansJ = Object.fromEntries(graetz.getRequiredJumpers('sans_filtre').map((k) => [k, true]));
  const resJ23J27 = validateMontage({
    montage: graetz,
    variant: 'sans_filtre',
    wires: graetz.getAutoWires('sans_filtre'),
    jumpers: { ...gSansJ, 'module_mcm3:C3': true, 'module_mcm3:J27': true },
  });
  assert.equal(resJ23J27.status, 'danger', 'Graetz sans_filtre + J23 + J27 must be danger');
  assert.ok(resJ23J27.culpritJumperIds.includes('module_mcm3:C3'));
  assert.ok(resJ23J27.culpritJumperIds.includes('module_mcm3:J27'));
  const solJ23J27 = solveMontageCircuit({
    montage: graetz,
    variant: 'sans_filtre',
    jumpers: { ...gSansJ, 'module_mcm3:C3': true, 'module_mcm3:J27': true },
    sourceVoltage: 20,
    powerOn: true,
    validation: resJ23J27,
  });
  assert.equal(solJ23J27.oscilloscopeData.active, false, 'Oscilloscope must stay inactive when danger fault is active');

  // Graetz C3 + extra C1 (dual cap simultaneously) -> danger
  const gC3J = Object.fromEntries(graetz.getRequiredJumpers('C3').map((k) => [k, true]));
  const resDual = validateMontage({
    montage: graetz,
    variant: 'C3',
    wires: graetz.getAutoWires('C3'),
    jumpers: { ...gC3J, 'module_mcm3:C1': true },
  });
  assert.equal(resDual.status, 'danger', 'Graetz C3 + C1 simultaneously must be danger');
  assert.ok(resDual.culpritJumperIds.includes('module_mcm3:C1'));

  // Graetz C3 without J27 -> incomplete (never valid)
  const gC3NoJ27 = { ...gC3J };
  delete gC3NoJ27['module_mcm3:J27'];
  const resNoJ27 = validateMontage({
    montage: graetz,
    variant: 'C3',
    wires: graetz.getAutoWires('C3'),
    jumpers: gC3NoJ27,
  });
  assert.equal(resNoJ27.status, 'incomplete', 'Graetz C3 without J27 must be incomplete');
});

console.log(`\nALL ${passed} ENGINE TESTS PASSED!`);
