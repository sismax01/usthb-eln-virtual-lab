import { UnionFind } from './unionFind.js';
import { getTerminalPolarity } from '../montages/instrumentCatalog.js';

function findFaultWireIds(wires, startA, startB, extraBridges = []) {
  const adj = new Map();
  const addEdge = (u, v, wireId) => {
    if (!adj.has(u)) adj.set(u, []);
    if (!adj.has(v)) adj.set(v, []);
    adj.get(u).push({ to: v, wireId });
    adj.get(v).push({ to: u, wireId });
  };
  for (const w of wires) addEdge(w.from, w.to, w.id);
  for (const [u, v] of extraBridges) addEdge(u, v, null);

  const visited = new Set([startA]);
  const queue = [{ node: startA, path: [] }];
  while (queue.length > 0) {
    const { node, path } = queue.shift();
    if (node === startB) return path.filter(Boolean);
    for (const edge of adj.get(node) || []) {
      if (!visited.has(edge.to)) {
        visited.add(edge.to);
        queue.push({ node: edge.to, path: [...path, edge.wireId] });
      }
    }
  }
  return [];
}

function getInternalEquivalences(montageId, jumpers = {}) {
  const common = [
    // Real CALTEK CA8020: CH1 COM and CH2 COM share a common internal oscilloscope ground!
    ['oscillo_caltek:COM1', 'oscillo_caltek:COM'],
    // Real Platine Transistor: top red +Vcc rail (R1+, +EC, +Vcc) & bottom black GND rail (GND1, GND)
    ['platine_transistor:R1_TOP', 'platine_transistor:RC1_TOP'],
    ['platine_transistor:RC1_TOP', 'platine_transistor:VCC'],
    ['platine_transistor:GND_L', 'platine_transistor:GND'],
  ];

  switch (montageId) {
    case 'tp1_loi_ohm':
    case 'tp1_thevenin':
    case 'tp1_norton':
      return [
        ...common,
        ['module_mcm1:43', 'module_mcm1:48'],
        ['module_mcm1:48', 'module_mcm1:55'],
        ['module_mcm1:53', 'module_mcm1:54'],
      ];
    case 'tp1_superposition': {
      const list = [
        ...common,
        ['module_mcm1:43', 'module_mcm1:48'],
        ['module_mcm1:48', 'module_mcm1:55'],
        ['module_mcm1:46', 'module_mcm1:47'],
        ['module_mcm1:46', 'module_mcm1:49'],
      ];
      if (jumpers['module_mcm1:J32']) list.push(['module_mcm1:44', 'module_mcm1:45']);
    if (jumpers['module_mcm1:J36']) list.push(['module_mcm1:49', 'module_mcm1:50']);
      return list;
    }
    case 'tp2_mono_alternance': {
      const list = [...common, ['module_mcm3:P8', 'module_mcm3:OUT_POS']];
      if (jumpers['module_mcm3:J28']) list.push(['module_mcm3:P7', 'module_mcm3:P8']);
      if (jumpers['module_mcm3:J20'] && jumpers['module_mcm3:J27']) list.push(['module_mcm3:AC2', 'module_mcm3:OUT_NEG']);
      return list;
    }
    case 'tp2_pont_graetz': {
      const list = [...common, ['module_mcm3:P8', 'module_mcm3:OUT_POS']];
      if (jumpers['module_mcm3:J28']) list.push(['module_mcm3:P7', 'module_mcm3:P8']);
      return list;
    }
    case 'tp2_zener_xy': {
      const list = [...common, ['module_mcm3:P2', 'module_mcm3:P5']];
      if (jumpers['module_mcm3:J7']) {
        list.push(['module_mcm3:Z_B', 'module_mcm3:P2']);
      }
      return list;
    }
    default:
      return common;
  }
}

const TRAP_JUMPER_ERRORS = {
  'module_mcm1:J39': {
    title: '⚠ Piège MCM1 : Pontet J39 court-circuite +12V à la masse !',
    message: 'Sur le vrai module MCM1, J39 met l’entrée de R19 à la masse (uniquement pour mesurer Rth passif avec J38 ouvert). Avec J38 fermé, fermer J39 crée un court-circuit direct ! Retire J39.',
  },
  'module_mcm1:J43': {
    title: '⚠ Piège examen : Pontet J43 court-circuite R22 !',
    message: 'Le pontet J43 est en parallèle sur R22 (54–55) : le fermer court-circuite la résistance inconnue R22. Retire J43 !',
  },
  'module_mcm1:J42': {
    title: '⚠ Pontet J42 court-circuite l’ampèremètre !',
    message: 'Le pontet J42 relie directement 52 et 53, ce qui shunte le milliampèremètre PHYWE (I lu = 0 mA). Retire J42 !',
  },
  'module_mcm1:J41': {
    title: '⚠ Mauvaise branche : J41 sélectionne RV6 !',
    message: 'Le pontet J41 branche le potentiomètre RV6 au lieu de R21. Retire J41 et ferme J40.',
  },
  'module_mcm1:J33': {
    title: '⚠ Pontet J33 court-circuite l’ampèremètre (45–46) !',
    message: 'Fermer J33 shunte le milliampèremètre entre 45 et 46 (I lu = 0 mA). Retire J33 !',
  },
  'module_mcm1:J37': {
    title: '⚠ Pontet J37 court-circuite R18 !',
    message: 'Fermer J37 court-circuite R18 (2.2 kΩ) à la masse, ce qui fausse Req = 2.80 kΩ. Retire J37 !',
  },
  'module_mcm1:J30': {
    title: '⚠ Pontet J30 inutile (Circuit II)',
    message: 'Le pontet J30 alimente le Circuit II (Superposition) qui n’est pas utilisé dans ce montage. Retire J30 !',
  },
  'module_mcm1:J31': {
    title: '⚠ Pontet J31 court-circuite le potentiomètre RV5 !',
    message: 'Fermer J31 applique +12V directement sans passer par RV5 (impossible de régler 8V et 4V). Retire J31 et ferme J32 !',
  },
  'module_mcm3:J8': {
    title: '⚠ Mauvaise diode : J8 sélectionne D1 (pas Z1) !',
    message: 'Tu as inséré D1 au lieu de la diode Zener Z1 (6V2). Retire J8 et ferme J12.',
  },
  'module_mcm3:J9': {
    title: '⚠ Mauvaise diode : J9 relie la cathode de D1 !',
    message: 'En mode Zener (Z1 6V2), laisse D1 déconnectée (retire J8 et J9).',
  },
  'module_mcm3:J10': {
    title: '⚠ Mauvaise diode : J10 sélectionne D2 (pas Z1) !',
    message: 'Tu as inséré D2 au lieu de la diode Zener Z1 (6V2). Retire J10 et ferme J12.',
  },
  'module_mcm3:J11': {
    title: '⚠ Mauvaise diode : J11 relie la cathode de D2 !',
    message: 'En mode Zener (Z1 6V2), laisse D2 déconnectée (retire J10 et J11).',
  },
  'module_mcm3:J18': {
    title: '⚠ Diode D7 en trop (J18) !',
    message: 'La diode D7 (J18–J19) ne fait partie ni du montage Mono-Alternance ni du Pont de Graetz. Retire J18 !',
  },
  'module_mcm3:J19': {
    title: '⚠ Diode D7 en trop (J19) !',
    message: 'La diode D7 (J18–J19) ne fait partie ni du montage Mono-Alternance ni du Pont de Graetz. Retire J19 !',
  },
  'module_mcm3:J20': {
    title: '⚠ Piège Graetz : Pontet J20 court-circuite le pont !',
    message: 'En Pont de Graetz (double alternance), J20 doit rester OUVERT sinon il court-circuite la diode D6 vers AC2 (GBF GND). Retire J20 !',
  },
  'module_mcm3:J15': {
    title: '⚠ Diode D4 en trop (Montage Mono-Alternance) !',
    message: 'Le redressement mono-alternance n’utilise que la diode D3 (J14) + J20. Retire J15.',
  },
  'module_mcm3:J16': {
    title: '⚠ Diode D5 en trop (Montage Mono-Alternance) !',
    message: 'Le redressement mono-alternance n’utilise que la diode D3 (J14) + J20. Retire J16.',
  },
  'module_mcm3:J17': {
    title: '⚠ Diode D6 en trop (Montage Mono-Alternance) !',
    message: 'Le redressement mono-alternance n’utilise que la diode D3 (J14) + J20. Retire J17.',
  },
  'module_mcm3:J1': {
    title: '⚠ Alimentation interne CCI (+Vcc) en conflit avec le GBF !',
    message: 'Retire J1 : en mode X-Y Zener, seul le GBF externe doit alimenter la branche R1–Z1.',
  },
  'module_mcm3:J2': {
    title: '⚠ Alimentation interne CCI (−Vcc) en conflit avec le GBF !',
    message: 'Retire J2 : en mode X-Y Zener, seul le GBF externe doit alimenter la branche R1–Z1.',
  },
  'module_mcm3:J3': {
    title: '⚠ Alimentation interne CCI (24V~) en conflit avec le GBF !',
    message: 'Retire J3 : en mode X-Y Zener, seul le GBF externe doit alimenter la branche R1–Z1.',
  },
  'module_mcm3:J4': {
    title: '⚠ Retour interne CCI (24V~) en conflit avec le GBF !',
    message: 'Retire J4 pour isoler CCI des alimentations internes.',
  },
  'module_mcm3:J5': {
    title: '⚠ Retour interne CCI (+Vcc) en conflit avec le GBF !',
    message: 'Retire J5 pour isoler CCI des alimentations internes.',
  },
  'module_mcm3:J6': {
    title: '⚠ Retour interne CCI (−Vcc) en conflit avec le GBF !',
    message: 'Retire J6 pour isoler CCI des alimentations internes.',
  },
  'module_mcm3:J13': {
    title: '⚠ Pontet J13 inutile (branche RV1)',
    message: 'Retire J13 : il court-circuite la branche 5–6 vers RV1.',
  },
};

export function validateMontage({
  montage,
  variant = 'default',
  wires = [],
  jumpers = {},
  strictColors = false,
  theveninOpenCircuit = false,
  ch2Invert = true,
  forceXY = true,
}) {
  if (!montage) {
    return {
      status: 'incomplete',
      errors: [],
      warnings: [],
      checklist: [],
      culpritWireIds: [],
      culpritJumperIds: [],
      warningCulpritWireIds: [],
      meterPolarities: {},
    };
  }

  const internalEq = getInternalEquivalences(montage.id, jumpers);

  const uf = new UnionFind();
  for (const [u, v] of internalEq) uf.union(u, v);
  for (const w of wires) uf.union(w.from, w.to);

  const lowZBridges = [
    ['multimeter_phywe_a:POS', 'multimeter_phywe_a:COM'],
    ['galvano_jinling:UA150', 'galvano_jinling:COM'],
    ['galvano_jinling:MA25', 'galvano_jinling:COM'],
  ];
  const lowZ = new UnionFind();
  for (const [u, v] of internalEq) lowZ.union(u, v);
  for (const [u, v] of lowZBridges) lowZ.union(u, v);
  for (const w of wires) lowZ.union(w.from, w.to);

  const errors = [];
  const warnings = [];
  const culpritSet = new Set();
  const culpritJumperSet = new Set();
  const warningCulpritSet = new Set();

  const addWarning = (code, title, message, wireIds = []) => {
    for (const wid of wireIds) {
      if (wid) warningCulpritSet.add(wid);
    }
    if (warnings.some((w) => w.code === code)) return;
    warnings.push({ code, title, message });
  };

  const addError = (code, title, message, pairA, pairB, includeLowZ = false) => {
    if (errors.some((e) => e.code === code)) return;
    errors.push({ code, title, message });
    if (pairA && pairB) {
      const bridges = includeLowZ ? [...internalEq, ...lowZBridges] : internalEq;
      for (const wid of findFaultWireIds(wires, pairA, pairB, bridges)) {
        culpritSet.add(wid);
      }
    }
  };

  // ==================== LAYER 1: SAFETY & SHORT-CIRCUIT CHECKS ====================
  const powerPairs = [
    ['alim_ps1_psu:S4_P12', 'alim_ps1_psu:S4_0V', 'Alimentation PS1 (+12V / 0V)'],
    ['alim_ps1_psu:S5_POS', 'alim_ps1_psu:S5_NEG', 'Alimentation PS1 S5 (+ / −)'],
    ['alim_ps1_psu:S2_AC1', 'alim_ps1_psu:S2_AC2', 'Secondaire 24V~ (PS1 S2)'],
    ['module_mcm3:AC1', 'module_mcm3:AC2', 'Entrée AC (MCM3 AC1 / AC2)'],
    ['alim_voltcraft:POS', 'alim_voltcraft:NEG', 'Alimentation Voltcraft (+ / −)'],
    ['gbf_gfg8015g:OUT_SIG', 'gbf_gfg8015g:OUT_GND', 'Sortie GBF (OUT / GND)'],
    ['platine_transistor:VCC', 'platine_transistor:GND', 'Rail Platine (+Vcc / GND)'],
  ];

  for (const [a, b, label] of powerPairs) {
    if (uf.connected(a, b)) {
      addError(
        `SHORT_${a}_${b}`,
        `Court-circuit direct (${label})`,
        `Les deux bornes de ${label} sont reliées directement ensemble ! Retire le câble fautif.`,
        a,
        b,
        false
      );
    } else if (lowZ.connected(a, b)) {
      addError(
        `AMMETER_PARALLEL_${a}_${b}`,
        `Ampèremètre en parallèle sur ${label}`,
        `Un ampèremètre (résistance quasi nulle) est branché directement aux bornes de ${label}. Il doit toujours être câblé en SÉRIE !`,
        a,
        b,
        true
      );
    }
  }

  // Cross-rail power injection guard: forbid front PS1 S4/S5/S2 banana feeds onto MCM1/MCM3 (and S4/S2 onto Platine BJT in TP3 Statique)
  const dinWired =
    uf.connected('alim_ps1_psu:DIN_OUT', 'module_mcm1:PWR_DIN') ||
    uf.connected('alim_ps1_psu:DIN_OUT', 'module_mcm3:PWR_DIN');
  if (
    montage.id.startsWith('tp1_') ||
    montage.id === 'tp3_statique_ec'
  ) {
    const isTp3Stat = montage.id === 'tp3_statique_ec';
    const frontRailTerms = isTp3Stat
      ? [
          ['alim_ps1_psu:S4_P12', 'PS1 S4 (+12V)'],
          ['alim_ps1_psu:S4_0V', 'PS1 S4 (0V)'],
          ['alim_ps1_psu:S2_AC1', 'PS1 S2 (24V~)'],
          ['alim_ps1_psu:S2_AC2', 'PS1 S2 (24V~)'],
        ]
      : [
          ['alim_ps1_psu:S4_P12', 'PS1 S4 (+12V)'],
          ['alim_ps1_psu:S4_0V', 'PS1 S4 (0V)'],
          ['alim_ps1_psu:S5_POS', 'PS1 S5 (+)'],
          ['alim_ps1_psu:S5_NEG', 'PS1 S5 (−)'],
          ['alim_ps1_psu:S2_AC1', 'PS1 S2 (24V~)'],
          ['alim_ps1_psu:S2_AC2', 'PS1 S2 (24V~)'],
        ];
    const boardEndpoints = new Set();
    for (const w of wires) {
      const isBoardNode = (n) =>
        isTp3Stat
          ? n.startsWith('platine_transistor:')
          : n.startsWith('module_mcm1:') || n.startsWith('module_mcm3:');
      if (isBoardNode(w.from)) boardEndpoints.add(w.from);
      if (isBoardNode(w.to)) boardEndpoints.add(w.to);
    }
    for (const [railTerm, railLabel] of frontRailTerms) {
      let touchedNode = null;
      for (const bn of boardEndpoints) {
        if (uf.connected(railTerm, bn)) {
          touchedNode = bn;
          break;
        }
      }
      if (touchedNode) {
        for (const wid of findFaultWireIds(wires, railTerm, touchedNode, internalEq)) {
          culpritSet.add(wid);
        }
        for (const w of wires) {
          if (w.from === railTerm || w.to === railTerm) culpritSet.add(w.id);
        }
        if (isTp3Stat) {
          addError(
            `CROSS_RAIL_${railTerm}`,
            `⚠ Conflit d’alimentation : ${railLabel} branchée sur la Platine BJT !`,
            `En TP3 Statique, utilise uniquement PS1 S5 (1.3–24V) pour le circuit Base et Voltcraft pour le circuit Collecteur — ne relie jamais ${railLabel} à la platine.`,
            null,
            null,
            false
          );
        } else {
          addError(
            `CROSS_RAIL_${railTerm}`,
            `⚠ Conflit d’alimentation : ${railLabel} branchée sur la carte !`,
            `La carte est déjà alimentée par le câble DIN POWER : ne reliez jamais ${railLabel} en plus sur les bornes de la carte (risque de court-circuit entre sources).`,
            null,
            null,
            false
          );
        }
      }
    }
  }

  // TP2 Graetz critical checks: COM ≠ AC1/AC2/GBF & CH1 warning
  if (montage.id === 'tp2_pont_graetz') {
    const acNodes = [
      'module_mcm3:AC1',
      'module_mcm3:AC2',
      'gbf_gfg8015g:OUT_SIG',
      'gbf_gfg8015g:OUT_GND',
    ];
    let hasComShort = false;
    let hasOutNegShort = false;
    const graetzPaths = [];
    for (const ac of acNodes) {
      if (uf.connected('oscillo_caltek:COM', ac)) {
        hasComShort = true;
        const p = findFaultWireIds(wires, 'oscillo_caltek:COM', ac, internalEq);
        if (p.length > 0) graetzPaths.push(p);
      }
      if (uf.connected('module_mcm3:OUT_NEG', ac)) {
        hasOutNegShort = true;
        const p = findFaultWireIds(wires, 'module_mcm3:OUT_NEG', ac, internalEq);
        if (p.length > 0) graetzPaths.push(p);
      }
    }
    if (graetzPaths.length > 0) {
      const minLen = Math.min(...graetzPaths.map((p) => p.length));
      for (const p of graetzPaths) {
        if (p.length === minLen) {
          for (const wid of p) culpritSet.add(wid);
        }
      }
    }
    if (hasComShort) {
      addError(
        'GRAETZ_COM_SHORT',
        '⚠ Court-circuit de masse (COM ≠ AC / GBF)',
        'Dans le pont de Graetz, COM1 et COM sont reliés en interne dans l’oscilloscope CALTEK : ne reliez JAMAIS COM ou COM1 à l’entrée AC/GBF (cela court-circuite D6). Reliez COM uniquement à R2−.',
        null,
        null,
        false
      );
    } else if (hasOutNegShort) {
      addError(
        'GRAETZ_OUTNEG_SHORT',
        '⚠ Court-circuit Pont de Graetz (R2− relié à AC / GBF)',
        'La sortie négative R2− du pont de Graetz ne doit pas être reliée à l’entrée alternative (AC1/AC2 ou GBF : court-circuit de D6). Retirez le câble rouge.',
        null,
        null,
        false
      );
    }
    const ch1Wires = wires.filter((w) => w.from === 'oscillo_caltek:CH1' || w.to === 'oscillo_caltek:CH1').map((w) => w.id);
    const ch2Wires = wires.filter((w) => w.from === 'oscillo_caltek:CH2' || w.to === 'oscillo_caltek:CH2').map((w) => w.id);
    const ch1OnOutPos = uf.connected('oscillo_caltek:CH1', 'module_mcm3:OUT_POS');
    const ch2OnOutPos = uf.connected('oscillo_caltek:CH2', 'module_mcm3:OUT_POS');
    if (ch1OnOutPos && ch2Wires.length > 0 && !ch2OnOutPos) {
      addWarning(
        'GRAETZ_CH2_UNUSED',
        'Voie CH2 inutile sur le Pont de Graetz',
        'CH1 mesure déjà R2+ : retirez le câble parasite sur CH2 (une seule voie sur R2+ avec COM sur R2−).',
        ch2Wires
      );
    } else if (ch1Wires.length > 0 && (ch2Wires.length > 0 || !ch1OnOutPos)) {
      addWarning(
        'GRAETZ_CH1_UNUSED',
        'Voie CH1 inutile sur le Pont de Graetz',
        'La masse COM étant sur R2−, n’utilisez qu’une seule voie (CH2 ou CH1) sur R2+ avec COM sur R2−.',
        ch1Wires
      );
    }
  }
  const graetzUsesCh1Only =
    montage.id === 'tp2_pont_graetz' &&
    uf.connected('oscillo_caltek:CH1', 'module_mcm3:OUT_POS') &&
    !wires.some((w) => w.from === 'oscillo_caltek:CH2' || w.to === 'oscillo_caltek:CH2');

  // Node-separation & component-bypass checks per montage
  // Order-independent check for TP3 M1: allow IC ammeter upstream of RC1 & IB galvanometer upstream of RV
  const tp3IcUpstreamValid =
    montage.id === 'tp3_statique_ec' &&
    uf.connected('platine_transistor:RC1_OUT', 'platine_transistor:C') &&
    !uf.connected('alim_voltcraft:POS', 'platine_transistor:RC1_TOP') &&
    ((uf.connected('alim_voltcraft:POS', 'multimeter_phywe_a:POS') &&
      uf.connected('multimeter_phywe_a:COM', 'platine_transistor:RC1_TOP')) ||
      (uf.connected('alim_voltcraft:POS', 'multimeter_phywe_a:COM') &&
        uf.connected('multimeter_phywe_a:POS', 'platine_transistor:RC1_TOP')));

  const tp3IbUpstreamValid =
    montage.id === 'tp3_statique_ec' &&
    uf.connected('platine_transistor:RV_OUT', 'platine_transistor:RB_IN') &&
    !uf.connected('alim_ps1_psu:S5_POS', 'platine_transistor:RV_TOP') &&
    ((uf.connected('alim_ps1_psu:S5_POS', 'galvano_jinling:UA150') &&
      uf.connected('galvano_jinling:COM', 'platine_transistor:RV_TOP')) ||
      (uf.connected('alim_ps1_psu:S5_POS', 'galvano_jinling:COM') &&
        uf.connected('galvano_jinling:UA150', 'platine_transistor:RV_TOP')));

  const tp3IcLowSideValid =
    montage.id === 'tp3_statique_ec' &&
    uf.connected('platine_transistor:RC1_OUT', 'platine_transistor:C') &&
    !uf.connected('alim_voltcraft:NEG', 'platine_transistor:GND') &&
    ((uf.connected('platine_transistor:GND', 'multimeter_phywe_a:POS') &&
      uf.connected('multimeter_phywe_a:COM', 'alim_voltcraft:NEG')) ||
      (uf.connected('platine_transistor:GND', 'multimeter_phywe_a:COM') &&
        uf.connected('multimeter_phywe_a:POS', 'alim_voltcraft:NEG')));

  const tp3IbLowSideValid =
    montage.id === 'tp3_statique_ec' &&
    uf.connected('platine_transistor:RV_OUT', 'platine_transistor:RB_IN') &&
    !uf.connected('alim_ps1_psu:S5_NEG', 'platine_transistor:GND') &&
    ((uf.connected('platine_transistor:GND', 'galvano_jinling:UA150') &&
      uf.connected('galvano_jinling:COM', 'alim_ps1_psu:S5_NEG')) ||
      (uf.connected('platine_transistor:GND', 'galvano_jinling:COM') &&
        uf.connected('galvano_jinling:UA150', 'alim_ps1_psu:S5_NEG')));

  const tp3VoltmetersSwapped =
    montage.id === 'tp3_statique_ec' &&
    ((uf.connected('platine_transistor:B', 'voltmeter:V') && uf.connected('platine_transistor:E', 'voltmeter:COM')) ||
      (uf.connected('platine_transistor:B', 'voltmeter:COM') && uf.connected('platine_transistor:E', 'voltmeter:V'))) &&
    ((uf.connected('platine_transistor:C', 'multimeter_phywe_v:POS') && uf.connected('platine_transistor:E', 'multimeter_phywe_v:COM')) ||
      (uf.connected('platine_transistor:C', 'multimeter_phywe_v:COM') && uf.connected('platine_transistor:E', 'multimeter_phywe_v:POS')));

  const scopeChannelsSwapped =
    montage.id === 'tp3_amplificateur_ec' &&
    uf.connected('platine_transistor:C1_IN', 'oscillo_caltek:CH2') &&
    uf.connected('platine_transistor:VS_OUT', 'oscillo_caltek:CH1');

  const forbiddenMerges = {
    tp1_loi_ohm: [
      ['module_mcm1:52', 'module_mcm1:55', 'Borne 52 (A) court-circuitée à la masse 55'],
      ['module_mcm1:52', 'module_mcm1:53', 'Ampèremètre court-circuité entre 52 et 53'],
      ['module_mcm1:54', 'module_mcm1:55', 'Résistance R22 court-circuitée (54 ↔ 55)'],
      ['module_mcm1:52', 'module_mcm1:51', 'Résistance R21/R24 court-circuitée (52 ↔ 51)'],
      ['module_mcm1:51', 'module_mcm1:55', 'Nœud 51 court-circuité à la masse (51 ↔ 55)'],
      ['module_mcm1:51', 'module_mcm1:54', 'Branche R21 + ampèremètre court-circuitée (51 ↔ 54)'],
    ],
    tp1_thevenin: [
      ['module_mcm1:52', 'module_mcm1:55', 'Sortie Thévenin (52) court-circuitée à la masse (55)'],
      ['module_mcm1:52', 'module_mcm1:53', 'R22 doit être débranchée en Thévenin (laisser 52–53 ouvert)'],
      ['module_mcm1:52', 'module_mcm1:51', 'Résistance R21/R24 court-circuitée (52 ↔ 51)'],
      ['module_mcm1:51', 'module_mcm1:55', 'Nœud 51 court-circuité à la masse (51 ↔ 55)'],
      ['module_mcm1:51', 'module_mcm1:53', 'Nœud interne 51 relié à R22 (51 ↔ 53)'],
      ['module_mcm1:51', 'module_mcm1:54', 'Nœud interne 51 relié à R22 (51 ↔ 54)'],
      ['module_mcm1:54', 'module_mcm1:55', 'Résistance R22 court-circuitée (54 ↔ 55)'],
      ['decade_psy_r4:E1', 'decade_psy_r4:E2', 'Boîte R4 court-circuitée (E1 ↔ E2)'],
      ['decade_psy_r3:E1', 'decade_psy_r3:E2', 'Boîte R3 court-circuitée (E1 ↔ E2)'],
    ],
    tp1_norton: [
      ['module_mcm1:52', 'module_mcm1:55', 'Ampèremètre Norton court-circuité directement entre 52 et 55'],
      ['module_mcm1:52', 'module_mcm1:53', 'R22 ne doit pas être branchée en parallèle sur l’ampèremètre Norton (52 ↔ 53)'],
      ['module_mcm1:52', 'module_mcm1:51', 'Résistance R21/R24 court-circuitée (52 ↔ 51)'],
      ['module_mcm1:51', 'module_mcm1:55', 'Nœud 51 court-circuité à la masse (51 ↔ 55)'],
      ['module_mcm1:51', 'module_mcm1:53', 'Nœud interne 51 relié à R22 (51 ↔ 53)'],
      ['module_mcm1:51', 'module_mcm1:54', 'Nœud interne 51 relié à R22 (51 ↔ 54)'],
      ['module_mcm1:54', 'module_mcm1:55', 'Résistance R22 court-circuitée (54 ↔ 55)'],
      ['multimeter_phywe_a:POS', 'multimeter_phywe_a:COM', 'Bornes +mA et COM court-circuitées'],
    ],
    tp1_superposition: [
      ['module_mcm1:45', 'module_mcm1:46', 'Ampèremètre court-circuité entre 45 et 46'],
      ['module_mcm1:46', 'module_mcm1:48', 'Charge R15/R16/R18 court-circuitée à la masse 48'],
      ['module_mcm1:45', 'module_mcm1:48', 'Sortie RV5 (45) court-circuitée à la masse (48)'],
      ['module_mcm1:41', 'module_mcm1:45', 'Potentiomètre RV5 court-circuité (41 ↔ 45)'],
      ['module_mcm1:41', 'module_mcm1:48', 'Court-circuit direct +12V ↔ masse (41 ↔ 48)'],
      ['module_mcm1:44', 'module_mcm1:48', 'Curseur RV5 court-circuité à la masse (44 ↔ 48)'],
      ['module_mcm1:42', 'module_mcm1:45', 'Potentiomètre RV5 shunté (42 ↔ 45)'],
      ['module_mcm1:41', 'module_mcm1:46', 'RV5 et ampèremètre court-circuités (41 ↔ 46)'],
      ['module_mcm1:42', 'module_mcm1:48', 'Court-circuit direct +12V ↔ masse via J30 (42 ↔ 48)'],
      ['module_mcm1:42', 'module_mcm1:46', 'RV5 et ampèremètre court-circuités (42 ↔ 46)'],
      ['module_mcm1:44', 'module_mcm1:46', 'Ampèremètre court-circuité via curseur RV5 (44 ↔ 46)'],
      ['module_mcm1:41', 'module_mcm1:49', 'RV5 et ampèremètre court-circuités (41 ↔ 49)'],
      ['module_mcm1:45', 'module_mcm1:49', 'Ampèremètre court-circuité entre 45 et 49'],
      ['module_mcm1:49', 'module_mcm1:48', 'Branche R16/R18 court-circuitée à la masse (49 ↔ 48)'],
      ['module_mcm1:50', 'module_mcm1:48', 'Branche R16/R18 court-circuitée à la masse (50 ↔ 48)'],
    ],
    tp2_mono_alternance: [
      ['module_mcm3:OUT_POS', 'module_mcm3:OUT_NEG', 'Charge R2 court-circuitée (R2+ ↔ R2−) — retirez le câble entre R2+ et R2−'],
      ['module_mcm3:P7', 'module_mcm3:OUT_NEG', 'Rail redressé (Borne 7) court-circuité à la masse (7 ↔ R2−) — retirez ce câble'],
      ['module_mcm3:AC1', 'module_mcm3:OUT_POS', 'Diode D3 court-circuitée (AC1 ↔ R2+) — ne reliez jamais AC1 directement à R2+'],
      ['module_mcm3:AC1', 'module_mcm3:P7', 'Diode D3 court-circuitée (AC1 ↔ Borne 7) — retirez ce câble'],
      ['module_mcm3:AC2', 'module_mcm3:OUT_POS', 'Entrée AC2 court-circuitée sur R2+ (AC2 ↔ R2+) — retirez ce câble'],
      ['module_mcm3:AC2', 'module_mcm3:P7', 'Entrée AC2 court-circuitée sur Borne 7 (AC2 ↔ 7) — retirez ce câble'],
      ['module_mcm3:AC1', 'module_mcm3:OUT_NEG', 'Entrée AC1 court-circuitée à la masse (AC1 ↔ R2−) — retirez ce câble'],
      ['gbf_gfg8015g:OUT_SIG', 'module_mcm3:OUT_POS', 'Sortie GBF reliée directement sur R2+ (diode D3 court-circuitée / condensateur polarisé en AC) — branchez GBF sur AC1/AC2'],
      ['gbf_gfg8015g:OUT_GND', 'module_mcm3:OUT_POS', 'Masse GBF reliée directement sur R2+ — branchez GBF sur AC1/AC2'],
    ],
    tp2_pont_graetz: [
      ['module_mcm3:OUT_POS', 'module_mcm3:OUT_NEG', 'Charge R2 court-circuitée (R2+ ↔ R2−) — retirez le câble entre R2+ et R2−'],
      ['module_mcm3:P7', 'module_mcm3:OUT_NEG', 'Rail redressé (Borne 7) court-circuité à la masse (7 ↔ R2−) — retirez ce câble'],
      ['module_mcm3:AC1', 'module_mcm3:OUT_POS', 'Diode D3 court-circuitée (AC1 ↔ R2+) — ne reliez jamais AC1 directement à R2+'],
      ['module_mcm3:AC1', 'module_mcm3:P7', 'Diode D3 court-circuitée (AC1 ↔ Borne 7) — retirez ce câble'],
      ['module_mcm3:AC2', 'module_mcm3:OUT_POS', 'Diode D5 court-circuitée (AC2 ↔ R2+) — ne reliez jamais AC2 directement à R2+'],
      ['module_mcm3:AC2', 'module_mcm3:P7', 'Diode D5 court-circuitée (AC2 ↔ Borne 7) — retirez ce câble'],
      ['gbf_gfg8015g:OUT_SIG', 'module_mcm3:OUT_POS', 'Sortie GBF reliée directement sur R2+ (pont de diodes court-circuité) — branchez GBF sur AC1/AC2'],
      ['gbf_gfg8015g:OUT_GND', 'module_mcm3:OUT_POS', 'Masse GBF reliée directement sur R2+ — branchez GBF sur AC1/AC2'],
    ],
    tp2_zener_xy: [
      ['module_mcm3:Z_A', 'module_mcm3:Z_B', 'Résistance R1 court-circuitée (Borne 1 ↔ Borne 3) — retirez ce câble'],
      ['module_mcm3:Z_B', 'module_mcm3:Z_C', 'Diode Zener Z1 court-circuitée (Borne 3 ↔ Borne 4) — retirez ce câble'],
      ['module_mcm3:P2', 'module_mcm3:Z_C', 'Diode Zener Z1 court-circuitée (Borne 2 ↔ Borne 4) — retirez ce câble'],
      ['module_mcm3:P5', 'module_mcm3:Z_C', 'Diode Zener Z1 court-circuitée (Borne 5 ↔ Borne 4) — retirez ce câble'],
      ['module_mcm3:P5', 'module_mcm3:P6', 'Branche Zener/RV1 court-circuitée (Borne 5 ↔ Borne 6) — retirez ce câble'],
      ['module_mcm3:Z_A', 'module_mcm3:Z_C', 'Sortie GBF court-circuitée (Borne 1 ↔ Borne 4) — retirez ce câble'],
      ['module_mcm3:Z_B', 'module_mcm3:P6', 'Branche Zener court-circuitée (Borne 3 ↔ Borne 6) — retirez ce câble'],
      ['module_mcm3:Z_A', 'module_mcm3:P6', 'Potentiomètre RV1 (Borne 6) relié sur Borne 1 — retirez ce câble'],
      ['module_mcm3:Z_C', 'module_mcm3:P6', 'Potentiomètre RV1 (Borne 6) relié sur Borne 4 — retirez ce câble'],
    ],
    tp3_statique_ec: [
      ['platine_transistor:B', 'platine_transistor:E', 'Jonction Base–Émetteur court-circuitée (B ↔ E)'],
      ['platine_transistor:C', 'platine_transistor:E', 'Jonction Collecteur–Émetteur court-circuitée (C ↔ E)'],
      ['platine_transistor:B', 'platine_transistor:C', 'Base et Collecteur court-circuités (B ↔ C)'],
      ...(!(tp3IcUpstreamValid || tp3IcLowSideValid)
        ? [['platine_transistor:RC1_OUT', 'platine_transistor:C', 'Milliampèremètre IC court-circuité (RC1 ↔ C)']]
        : []),
      ['platine_transistor:RC1_TOP', 'platine_transistor:RC1_OUT', 'Résistance collecteur RC1 court-circuitée (RC1+ ↔ RC1)'],
      ['platine_transistor:RB_IN', 'platine_transistor:B', 'Résistance de base RB court-circuitée (RB ↔ B)'],
      ['platine_transistor:RV_TOP', 'platine_transistor:RV_OUT', 'Rhéostat RV court-circuité (RV+ ↔ RV)'],
      ['platine_transistor:RV_TOP', 'platine_transistor:B', 'Alimentation +EB (RV+) reliée directement à la Base (sans RB/RV)'],
      ['alim_ps1_psu:S5_POS', 'platine_transistor:B', 'Alimentation PS1 (S5+) reliée directement à la Base (sans RB/RV)'],
      ['platine_transistor:VCC', 'platine_transistor:B', 'Alimentation +EC (+Vcc) court-circuitée directement sur la Base'],
      ['platine_transistor:RV_TOP', 'platine_transistor:C', 'Conflit d’alimentations : +EB (RV+) relié au Collecteur (C)'],
      ['platine_transistor:RV_TOP', 'platine_transistor:RC1_OUT', 'Conflit d’alimentations : +EB (RV+) relié à RC1'],
      ['platine_transistor:RV_OUT', 'platine_transistor:C', 'Sortie RV reliée au Collecteur (C)'],
      ['platine_transistor:RC1_OUT', 'platine_transistor:B', 'Sortie RC1 reliée à la Base (B)'],
      ['platine_transistor:RB_IN', 'platine_transistor:VCC', 'Entrée RB reliée directement à +EC (+Vcc)'],
      ['platine_transistor:RB_IN', 'platine_transistor:C', 'Entrée RB reliée au Collecteur (C)'],
      ['platine_transistor:RV_OUT', 'platine_transistor:GND', 'Sortie RV court-circuitée à la masse (IB = 0)'],
      ['platine_transistor:RB_IN', 'platine_transistor:GND', 'Entrée RB court-circuitée à la masse (IB = 0)'],
      ['platine_transistor:C1_OUT', 'platine_transistor:B', 'Pont AC C1 relié à la base en étude statique'],
      ['platine_transistor:C1_IN', 'platine_transistor:B', 'Borne AC C1_IN reliée à la base en étude statique'],
      ['platine_transistor:C1_IN', 'platine_transistor:C', 'Borne AC C1_IN reliée au collecteur en étude statique'],
      ['platine_transistor:C2_IN', 'platine_transistor:B', 'Borne AC C2_IN reliée à la base en étude statique'],
      ['platine_transistor:VS_OUT', 'platine_transistor:B', 'Sortie AC Vs reliée à la base en étude statique'],
      ['platine_transistor:VS_OUT', 'platine_transistor:C', 'Sortie AC Vs reliée au collecteur en étude statique'],
      ...(!(tp3IbUpstreamValid || tp3IbLowSideValid)
        ? [['platine_transistor:RV_OUT', 'platine_transistor:RB_IN', 'Galvanomètre IB court-circuité (RV ↔ RB)']]
        : []),
      ['platine_transistor:C', 'platine_transistor:RE_TOP', 'Résistance d’émetteur RE reliée au collecteur en étude statique'],
      ['platine_transistor:C', 'platine_transistor:CE_TOP', 'Condensateur CE relié au collecteur en étude statique'],
      ['platine_transistor:C', 'platine_transistor:RL_TOP', 'Charge AC RL reliée au collecteur en étude statique'],
      ['platine_transistor:B', 'platine_transistor:RE_TOP', 'Résistance RE reliée à la base en étude statique'],
      ['platine_transistor:B', 'platine_transistor:CE_TOP', 'Condensateur CE relié à la base en étude statique'],
      ['platine_transistor:C', 'platine_transistor:C1_OUT', 'Pont R1/R2 (C1_OUT) relié au collecteur en étude statique'],
      ['alim_ps1_psu:S5_POS', 'alim_voltcraft:POS', 'Conflit d’alimentations : PS1 (S5+) reliée à Voltcraft (+)'],
      ['platine_transistor:RV_TOP', 'platine_transistor:VCC', 'Conflit d’alimentations : +EB (RV+) relié à +EC (+Vcc)'],
      ['alim_voltcraft:GND', 'alim_voltcraft:POS', 'Borne terre châssis Voltcraft (⏚) court-circuitée sur (+)'],
      ['alim_voltcraft:GND', 'platine_transistor:VCC', 'Borne terre châssis Voltcraft (⏚) court-circuitée sur +EC (+Vcc)'],
    ],
    tp3_amplificateur_ec: [
      ['platine_transistor:B', 'platine_transistor:E', 'Jonction Base–Émetteur court-circuitée (B ↔ E)'],
      ['platine_transistor:C', 'platine_transistor:E', 'Jonction Collecteur–Émetteur court-circuitée (C ↔ E)'],
      ['platine_transistor:B', 'platine_transistor:C', 'Base et Collecteur court-circuités (B ↔ C)'],
      ['platine_transistor:RB_IN', 'platine_transistor:B', 'Résistance statique RB reliée à la base en mode amplificateur AC'],
      ['platine_transistor:RV_OUT', 'platine_transistor:B', 'Sortie statique RV reliée à la base en mode amplificateur AC'],
      ['platine_transistor:RV_OUT', 'platine_transistor:C1_OUT', 'Sortie statique RV reliée au couplage C1 en mode amplificateur AC'],
      ['platine_transistor:B', 'platine_transistor:GND', 'Base court-circuitée à la masse'],
      ['platine_transistor:C', 'platine_transistor:GND', 'Collecteur court-circuité à la masse'],
      ['platine_transistor:E', 'platine_transistor:GND', 'Émetteur court-circuité à la masse (RE = 220 Ω shuntée)'],
      ['platine_transistor:VS_OUT', 'platine_transistor:GND', 'Sortie Vs court-circuitée à la masse'],
      ['platine_transistor:C1_IN', 'platine_transistor:GND', 'Entrée GBF (Ve) court-circuitée à la masse'],
      ['platine_transistor:C1_IN', 'platine_transistor:C1_OUT', 'Condensateur de liaison C1 court-circuité (Ve ↔ C1)'],
      ['platine_transistor:C2_IN', 'platine_transistor:VS_OUT', 'Condensateur de sortie C2 court-circuité (C2 ↔ Vs)'],
      ['platine_transistor:VCC', 'platine_transistor:B', 'Base court-circuitée directement à +Vcc (R1 shuntée)'],
      ['platine_transistor:VCC', 'platine_transistor:C', 'Collecteur court-circuité directement à +Vcc (RC shuntée)'],
      ['platine_transistor:VCC', 'platine_transistor:E', 'Émetteur court-circuité directement à +Vcc'],
      ['platine_transistor:C1_IN', 'platine_transistor:VCC', 'Conflit source : entrée GBF (Ve) reliée directement à +Vcc'],
      ['platine_transistor:C1_IN', 'platine_transistor:VS_OUT', 'Entrée GBF (Ve) court-circuitée sur la sortie (Vs)'],
      ['platine_transistor:C1_IN', 'platine_transistor:C', 'Entrée GBF (Ve) reliée directement au collecteur (C)'],
      ['platine_transistor:C1_IN', 'platine_transistor:E', 'Entrée GBF (Ve) reliée directement à l’émetteur (E)'],
      ['platine_transistor:E', 'platine_transistor:VS_OUT', 'Émetteur (E) court-circuité sur la sortie (Vs)'],
      ['platine_transistor:B', 'platine_transistor:VS_OUT', 'Base (B) court-circuitée sur la sortie (Vs)'],
      ['platine_transistor:CE_TOP', 'platine_transistor:B', 'Condensateur CE relié à la base (court-circuit AC)'],
      ['platine_transistor:CE_TOP', 'platine_transistor:C', 'Condensateur CE relié au collecteur (court-circuit AC)'],
      ['platine_transistor:CE_TOP', 'platine_transistor:VS_OUT', 'Condensateur CE relié à la sortie Vs (court-circuit AC)'],
      ['platine_transistor:CE_TOP', 'platine_transistor:C1_IN', 'Condensateur CE relié à l’entrée GBF (court-circuit AC)'],
      ['platine_transistor:CE_TOP', 'platine_transistor:VCC', 'Condensateur CE relié à +Vcc'],
      ['platine_transistor:CE_TOP', 'platine_transistor:GND', 'Condensateur CE court-circuité à la masse (CE+ ↔ GND)'],
      ['platine_transistor:VS_OUT', 'platine_transistor:VCC', 'Sortie AC Vs court-circuitée sur le rail +Vcc'],
      ['gbf_gfg8015g:OUT_SIG', 'platine_transistor:GND', 'Sortie GBF (OUT) court-circuitée à la masse (fils GBF inversés ?)'],
      ['gbf_gfg8015g:OUT_GND', 'platine_transistor:C1_IN', 'Masse GBF (GND) reliée sur l’entrée Ve (fils GBF inversés ?)'],
      ['alim_voltcraft:GND', 'alim_voltcraft:POS', 'Borne terre châssis Voltcraft (⏚) court-circuitée sur +12V'],
      ['alim_voltcraft:GND', 'platine_transistor:VCC', 'Borne terre châssis Voltcraft (⏚) court-circuitée sur +Vcc'],
    ],
  };

  for (const [a, b, title] of forbiddenMerges[montage.id] || []) {
    if (uf.connected(a, b)) {
      addError(`MERGE_${a}_${b}`, title, 'Retirez le câble qui relie directement ces deux bornes.', a, b, false);
    }
  }

  // Ammeter in parallel across load
  const loadParallelChecks = {
    tp1_loi_ohm: [
      ['module_mcm1:54', 'module_mcm1:55', 'la charge R22'],
      ['module_mcm1:52', 'module_mcm1:55', 'la sortie du Circuit III (52–55)'],
      ['module_mcm1:51', 'module_mcm1:52', 'la résistance R21 (51–52)'],
      ['module_mcm1:51', 'module_mcm1:55', 'le nœud 51 et la masse 55'],
    ],
    tp1_norton: [
      ['module_mcm1:51', 'module_mcm1:52', 'la résistance R21 (51–52)'],
      ['module_mcm1:51', 'module_mcm1:55', 'le nœud 51 et la masse 55'],
      ['module_mcm1:54', 'module_mcm1:55', 'la charge R22 (54–55)'],
    ],
    tp1_superposition: [
      ['module_mcm1:46', 'module_mcm1:48', 'la charge R15/R16/R18'],
      ['module_mcm1:45', 'module_mcm1:48', 'la sortie RV5 (45–48)'],
      ['module_mcm1:41', 'module_mcm1:48', 'l’alimentation +12V (41–48)'],
      ['module_mcm1:42', 'module_mcm1:48', 'le haut de RV5 (42–48)'],
      ['module_mcm1:44', 'module_mcm1:48', 'le curseur RV5 (44–48)'],
    ],
    tp3_statique_ec: [
      ['platine_transistor:C', 'platine_transistor:E', 'C–E du transistor'],
      ['platine_transistor:B', 'platine_transistor:E', 'la jonction B–E du transistor'],
      ['platine_transistor:B', 'platine_transistor:C', 'la jonction B–C du transistor'],
      ['platine_transistor:RC1_TOP', 'platine_transistor:RC1_OUT', 'la résistance collecteur RC1'],
      ['platine_transistor:RC1_OUT', 'platine_transistor:GND', 'la sortie RC1 et la masse'],
      ['platine_transistor:RB_IN', 'platine_transistor:B', 'la résistance de base RB'],
      ['platine_transistor:RV_TOP', 'platine_transistor:RV_OUT', 'le potentiomètre RV'],
      ['platine_transistor:RV_OUT', 'platine_transistor:GND', 'la sortie RV et la masse'],
    ],
  };
  for (const [a, b, label] of loadParallelChecks[montage.id] || []) {
    if (montage.id === 'tp1_loi_ohm' && a === 'module_mcm1:54' && b === 'module_mcm1:55' && uf.connected('module_mcm1:52', 'module_mcm1:55')) continue;
    if (!uf.connected(a, b) && lowZ.connected(a, b)) {
      addError(
        `AMMETER_LOAD_${a}_${b}`,
        `Ampèremètre en parallèle sur ${label}`,
        `Un ampèremètre court-circuite ${label}. Placez-le uniquement en SÉRIE !`,
        a,
        b,
        true
      );
    }
  }

  // ==================== LAYER 2: ORDER-INDEPENDENT CHECKLIST & POLARITY ====================
  const meterPolarities = {};
  const checkPolarity = (meterId, posTerm, negTerm, expectedHigh, expectedLow, meterName) => {
    const normal = uf.connected(posTerm, expectedHigh) && uf.connected(negTerm, expectedLow);
    const swapped = uf.connected(posTerm, expectedLow) && uf.connected(negTerm, expectedHigh);
    if (swapped && !normal) {
      meterPolarities[meterId] = -1;
      const revWires = wires
        .filter((w) => w.from === posTerm || w.to === posTerm || w.from === negTerm || w.to === negTerm)
        .map((w) => w.id);
      addWarning(
        `POLARITY_${meterId}`,
        `Polarité inversée (${meterName})`,
        `Les bornes + et COM de ${meterName} sont inversées : l’aiguille dévie en sens négatif.`,
        revWires
      );
      return true;
    }
    meterPolarities[meterId] = 1;
    return normal;
  };

  // Strict symmetric series check for TP1 Thevenin
  const theveninSeriesValid = () => {
    const r4 = ['decade_psy_r4:E1', 'decade_psy_r4:E2'];
    const r3 = ['decade_psy_r3:E1', 'decade_psy_r3:E2'];
    const A = 'module_mcm1:52';
    const B = 'module_mcm1:55';
    if (uf.connected(r4[0], r4[1]) || uf.connected(r3[0], r3[1]) || uf.connected(A, B)) return false;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        if (
          uf.connected(A, r4[i]) &&
          uf.connected(r4[1 - i], r3[j]) &&
          uf.connected(r3[1 - j], B) &&
          !uf.connected(r4[1 - i], A) &&
          !uf.connected(r4[1 - i], B) &&
          !uf.connected(r4[1 - i], 'module_mcm1:53') &&
          !uf.connected(r4[1 - i], 'module_mcm1:51')
        ) {
          return true;
        }
        if (
          uf.connected(A, r3[i]) &&
          uf.connected(r3[1 - i], r4[j]) &&
          uf.connected(r4[1 - j], B) &&
          !uf.connected(r3[1 - i], A) &&
          !uf.connected(r3[1 - i], B) &&
          !uf.connected(r3[1 - i], 'module_mcm1:53') &&
          !uf.connected(r3[1 - i], 'module_mcm1:51')
        ) {
          return true;
        }
      }
    }
    return false;
  };

  const tp2ZenerGbfWired =
    (uf.connected('gbf_gfg8015g:OUT_SIG', 'module_mcm3:Z_A') &&
      uf.connected('gbf_gfg8015g:OUT_GND', 'module_mcm3:Z_C')) ||
    (uf.connected('gbf_gfg8015g:OUT_SIG', 'module_mcm3:Z_C') &&
      uf.connected('gbf_gfg8015g:OUT_GND', 'module_mcm3:Z_A'));

  const tp2RectifierGbfWired =
    (montage.id === 'tp2_mono_alternance' || montage.id === 'tp2_pont_graetz') &&
    ((uf.connected('gbf_gfg8015g:OUT_SIG', 'module_mcm3:AC1') &&
      uf.connected('gbf_gfg8015g:OUT_GND', 'module_mcm3:AC2')) ||
      (uf.connected('gbf_gfg8015g:OUT_SIG', 'module_mcm3:AC2') &&
        uf.connected('gbf_gfg8015g:OUT_GND', 'module_mcm3:AC1')));

  const gbfInverted =
    ((montage.id === 'tp2_mono_alternance' || montage.id === 'tp2_pont_graetz') &&
      uf.connected('gbf_gfg8015g:OUT_SIG', 'module_mcm3:AC2') &&
      uf.connected('gbf_gfg8015g:OUT_GND', 'module_mcm3:AC1')) ||
    (montage.id === 'tp2_zener_xy' &&
      uf.connected('gbf_gfg8015g:OUT_SIG', 'module_mcm3:Z_C') &&
      uf.connected('gbf_gfg8015g:OUT_GND', 'module_mcm3:Z_A'));

  const monoChannelsSwapped =
    montage.id === 'tp2_mono_alternance' &&
    uf.connected('module_mcm3:AC1', 'oscillo_caltek:CH2') &&
    uf.connected('module_mcm3:OUT_POS', 'oscillo_caltek:CH1');

  const zenerChannelsSwapped =
    montage.id === 'tp2_zener_xy' &&
    uf.connected('module_mcm3:Z_A', 'oscillo_caltek:CH1') &&
    uf.connected('module_mcm3:Z_C', 'oscillo_caltek:CH2');

  if (zenerChannelsSwapped) {
    const swappedWires = wires
      .filter((w) => w.from.startsWith('oscillo_caltek:CH') || w.to.startsWith('oscillo_caltek:CH'))
      .map((w) => w.id);
    addWarning(
      'ZENER_CHANNELS_SWAPPED',
      'Voies CH1 / CH2 inversées (axes X/Y transposés)',
      'CH1 est sur Borne 1 (A) et CH2 sur Borne 4 (C) : la caractéristique X-Y sera transposée (pour le schéma TP2, mettez CH1 sur 4 (C) et CH2 sur 1 (A)).',
      swappedWires
    );
  }

  // FN fix: GBF directly across Zener Z1 (Z_B / P2 / P5 <-> Z_C) without limiting resistor R1
  if (montage.id === 'tp2_zener_xy') {
    const zenerCathodeNodes = ['module_mcm3:Z_B', 'module_mcm3:P2', 'module_mcm3:P5'];
    let hitCathode = null;
    let hitGbfTerm = null;
    for (const node of zenerCathodeNodes) {
      if (uf.connected('gbf_gfg8015g:OUT_SIG', node) && uf.connected('gbf_gfg8015g:OUT_GND', 'module_mcm3:Z_C')) {
        hitCathode = node;
        hitGbfTerm = 'gbf_gfg8015g:OUT_SIG';
        break;
      }
      if (uf.connected('gbf_gfg8015g:OUT_SIG', 'module_mcm3:Z_C') && uf.connected('gbf_gfg8015g:OUT_GND', node)) {
        hitCathode = node;
        hitGbfTerm = 'gbf_gfg8015g:OUT_GND';
        break;
      }
    }
    if (hitCathode) {
      for (const wid of findFaultWireIds(wires, hitGbfTerm, hitCathode, internalEq)) {
        culpritSet.add(wid);
      }
      addError(
        'ZENER_DIRECT_NO_R1',
        '⚠ GBF branché directement sur la Zener Z1 sans résistance R1 !',
        'Sans la résistance de limitation R1 (2.2 kΩ), le GBF détruit la diode Zener Z1. Branchez le GBF sur la Borne 1 (A) et non sur les bornes 2, 3 (B) ou 5 !',
        null,
        null,
        false
      );
    }
    if (ch2Invert === false) {
      addWarning(
        'ZENER_CH2_INV_OFF',
        'Inversion CH2 (INV) désactivée',
        'Ouvrez l’oscilloscope et activez CH2 INV pour afficher le courant ID dans le bon sens (vers le haut).'
      );
    }
    if (forceXY === false) {
      addWarning(
        'ZENER_XY_MODE_OFF',
        'Mode X-Y désactivé sur l’oscilloscope',
        'Ouvrez l’oscilloscope et passez en mode X-Y pour tracer la caractéristique I(V) de la Zener.'
      );
    }
  }

  // FN fix: Unused-block MCM1 terminal guard (Circuits II vs Circuits III; common GND 43/48/55 remains allowed)
  if (montage.id === 'tp1_loi_ohm' || montage.id === 'tp1_thevenin' || montage.id === 'tp1_norton') {
    const forbiddenC2Terms = new Set(['41', '42', '44', '45', '46', '47', '49', '50']);
    const stray = wires.filter((w) => {
      const f = w.from.startsWith('module_mcm1:') ? w.from.split(':')[1] : '';
      const t = w.to.startsWith('module_mcm1:') ? w.to.split(':')[1] : '';
      return forbiddenC2Terms.has(f) || forbiddenC2Terms.has(t);
    });
    if (stray.length > 0) {
      for (const sw of stray) culpritSet.add(sw.id);
      addError(
        'MCM1_UNUSED_CIRCUIT2_WIRE',
        'Câble branché sur le bloc Circuits II (inutilisé)',
        'Ce montage utilise uniquement le bloc Circuits III (bornes 51–55). Retirez tout câble branché sur les bornes 41–50.',
        null,
        null,
        false
      );
    }
  } else if (montage.id === 'tp1_superposition') {
    const forbiddenC3Terms = new Set(['51', '52', '53', '54']);
    const stray = wires.filter((w) => {
      const f = w.from.startsWith('module_mcm1:') ? w.from.split(':')[1] : '';
      const t = w.to.startsWith('module_mcm1:') ? w.to.split(':')[1] : '';
      return forbiddenC3Terms.has(f) || forbiddenC3Terms.has(t);
    });
    if (stray.length > 0) {
      for (const sw of stray) culpritSet.add(sw.id);
      addError(
        'MCM1_UNUSED_CIRCUIT3_WIRE',
        'Câble branché sur le bloc Circuits III (inutilisé)',
        'Le montage Superposition utilise uniquement le bloc Circuits II (bornes 41–50). Retirez tout câble sur 51–54.',
        null,
        null,
        false
      );
    }
  }

  // FN fix: Unused-block MCM3 terminal guard
  if (montage.id === 'tp2_mono_alternance' || montage.id === 'tp2_pont_graetz') {
    const forbiddenCciTerms = new Set(['Z_A', 'Z_B', 'Z_C', 'P2', 'P5', 'P6', 'PWR_DIN']);
    const stray = wires.filter((w) => {
      const a = w.from.startsWith('module_mcm3:') ? w.from.split(':')[1] : null;
      const b = w.to.startsWith('module_mcm3:') ? w.to.split(':')[1] : null;
      return (a && forbiddenCciTerms.has(a)) || (b && forbiddenCciTerms.has(b));
    });
    if (stray.length > 0) {
      for (const sw of stray) culpritSet.add(sw.id);
      addError(
        'MCM3_WRONG_BLOCK_CCI',
        '⚠ Câble branché sur le mauvais bloc MCM3 (CCI au lieu de CCII)',
        'Le redressement se câble uniquement sur le bloc droit CCII (AC1, AC2, 7, 8, R2+, R2−). Retirez les câbles reliés au bloc CCI (bornes 1 à 6) ou POWER.',
        null,
        null,
        false
      );
    }
  } else if (montage.id === 'tp2_zener_xy') {
    const forbiddenCciiTerms = new Set(['AC1', 'AC2', 'P7', 'P8', 'OUT_POS', 'OUT_NEG', 'PWR_DIN']);
    const stray = wires.filter((w) => {
      const a = w.from.startsWith('module_mcm3:') ? w.from.split(':')[1] : null;
      const b = w.to.startsWith('module_mcm3:') ? w.to.split(':')[1] : null;
      return (a && forbiddenCciiTerms.has(a)) || (b && forbiddenCciiTerms.has(b));
    });
    if (stray.length > 0) {
      for (const sw of stray) culpritSet.add(sw.id);
      addError(
        'MCM3_WRONG_BLOCK_CCII',
        '⚠ Câble branché sur le mauvais bloc MCM3 (CCII au lieu de CCI)',
        'La caractéristique Zener se câble uniquement sur le bloc gauche CCI (bornes 1, 2, 3, 4, 5). Retirez les câbles reliés au bloc CCII ou POWER.',
        null,
        null,
        false
      );
    }
  }

  // TP2 probe-to-COM short warning
  if (montage.id === 'tp2_mono_alternance' || montage.id === 'tp2_pont_graetz' || montage.id === 'tp2_zener_xy' || montage.id === 'tp3_amplificateur_ec') {
    for (const ch of ['CH1', 'CH2']) {
      const chTerm = `oscillo_caltek:${ch}`;
      if (uf.connected(chTerm, 'oscillo_caltek:COM')) {
        const pWires = findFaultWireIds(wires, chTerm, 'oscillo_caltek:COM', internalEq);
        addWarning(
          `SCOPE_${ch}_SHORTED_COM`,
          `Sonde ${ch} reliée à la masse COM (0 V)`,
          `La voie ${ch} est court-circuitée sur la masse COM de l’oscilloscope : elle affichera 0 V. Déplacez ${ch} sur la borne de mesure.`,
          pWires
        );
      }
    }
  }

  // FN fix: Voltcraft chassis earth (⏚) must not be tied to active signal/bias nodes
  if (montage.id === 'tp3_statique_ec' || montage.id === 'tp3_amplificateur_ec') {
    const vcGndBadWires = wires
      .filter((w) => {
        if (w.from !== 'alim_voltcraft:GND' && w.to !== 'alim_voltcraft:GND') return false;
        const other = w.from === 'alim_voltcraft:GND' ? w.to : w.from;
        return !['alim_voltcraft:NEG', 'platine_transistor:GND', 'platine_transistor:GND_L', 'oscillo_caltek:COM', 'oscillo_caltek:COM1'].includes(other);
      })
      .map((w) => w.id);
    if (vcGndBadWires.length > 0) {
      for (const wid of vcGndBadWires) culpritSet.add(wid);
      addError(
        'TP3_VOLTCRAFT_EARTH_STRAY',
        'Borne terre châssis Voltcraft (⏚) reliée au circuit',
        'Utilisez la borne noire (−) pour la masse du circuit, pas la borne jaune terre châssis (⏚).',
        null,
        null,
        false
      );
    }
  }

  // FN fix: Symmetric AC-only terminal guard in TP3 Statique EC
  if (montage.id === 'tp3_statique_ec') {
    const acOnlyTerms = [
      'platine_transistor:C1_IN',
      'platine_transistor:C1_OUT',
      'platine_transistor:C2_IN',
      'platine_transistor:VS_OUT',
      'platine_transistor:RE_TOP',
      'platine_transistor:CE_TOP',
      'platine_transistor:RL_TOP',
    ];
    const acOnlyWires = wires
      .filter((w) => acOnlyTerms.includes(w.from) || acOnlyTerms.includes(w.to))
      .map((w) => w.id);
    if (acOnlyWires.length > 0) {
      for (const wid of acOnlyWires) culpritSet.add(wid);
      addError(
        'TP3_AC_TERMINAL_IN_STATIQUE',
        'Borne d’amplificateur AC (C1 / C2 / RE / CE / RL) câblée en étude statique',
        'Les bornes AC (C1, C2, RE, CE, RL) ne servent qu’au montage Amplificateur EC (M2). Retirez ce câble en étude statique.',
        null,
        null,
        false
      );
    }
  }

  // FN fix: Reversed power supply polarity on TP3 (skip when PSU itself is already dead-shorted)
  if (montage.id === 'tp3_statique_ec' || montage.id === 'tp3_amplificateur_ec') {
    const vcShorted = uf.connected('alim_voltcraft:POS', 'alim_voltcraft:NEG');
    const vcPosGnd = !vcShorted && uf.connected('alim_voltcraft:POS', 'platine_transistor:GND');
    const vcNegVcc = !vcShorted && uf.connected('alim_voltcraft:NEG', 'platine_transistor:VCC');
    if (vcPosGnd || vcNegVcc) {
      if (vcPosGnd) for (const wid of findFaultWireIds(wires, 'alim_voltcraft:POS', 'platine_transistor:GND', internalEq)) culpritSet.add(wid);
      if (vcNegVcc) for (const wid of findFaultWireIds(wires, 'alim_voltcraft:NEG', 'platine_transistor:VCC', internalEq)) culpritSet.add(wid);
      addError(
        'TP3_VOLTCRAFT_REVERSED',
        '⚠ Polarité d’alimentation Voltcraft inversée !',
        'Les bornes + et − de l’alimentation EC/VCC sont inversées sur la platine transistor (risque de destruction du 2N2222A et des condensateurs chimiques).',
        null,
        null,
        false
      );
    }
    if (montage.id === 'tp3_statique_ec') {
      const s5Shorted = uf.connected('alim_ps1_psu:S5_POS', 'alim_ps1_psu:S5_NEG');
      const s5PosGnd = !s5Shorted && uf.connected('alim_ps1_psu:S5_POS', 'platine_transistor:GND');
      const s5NegRv = !s5Shorted && uf.connected('alim_ps1_psu:S5_NEG', 'platine_transistor:RV_TOP');
      if (s5PosGnd || s5NegRv) {
        if (s5PosGnd) for (const wid of findFaultWireIds(wires, 'alim_ps1_psu:S5_POS', 'platine_transistor:GND', internalEq)) culpritSet.add(wid);
        if (s5NegRv) for (const wid of findFaultWireIds(wires, 'alim_ps1_psu:S5_NEG', 'platine_transistor:RV_TOP', internalEq)) culpritSet.add(wid);
        addError(
          'TP3_PS1_S5_REVERSED',
          '⚠ Polarité d’alimentation Base (PS1 S5) inversée !',
          'Les bornes + et − de PS1 S5 (EB) sont inversées sur le circuit de base.',
          null,
          null,
          false
        );
      }
    }
  }

  const isTheveninSeriesOk = montage.id === 'tp1_thevenin' && theveninSeriesValid();

  if (montage.id === 'tp1_loi_ohm') {
    checkPolarity('multimeter_phywe_a', 'multimeter_phywe_a:POS', 'multimeter_phywe_a:COM', 'module_mcm1:52', 'module_mcm1:53', 'PHYWE mA');
    checkPolarity('voltmeter', 'voltmeter:V', 'voltmeter:COM', 'module_mcm1:54', 'module_mcm1:55', 'GANZ PDV');
  } else if (montage.id === 'tp1_thevenin') {
    checkPolarity('voltmeter', 'voltmeter:V', 'voltmeter:COM', 'module_mcm1:52', 'module_mcm1:55', 'GANZ PDV');
  } else if (montage.id === 'tp1_norton') {
    checkPolarity('multimeter_phywe_a', 'multimeter_phywe_a:POS', 'multimeter_phywe_a:COM', 'module_mcm1:52', 'module_mcm1:55', 'PHYWE mA');
  } else if (montage.id === 'tp1_superposition') {
    checkPolarity('multimeter_phywe_a', 'multimeter_phywe_a:POS', 'multimeter_phywe_a:COM', 'module_mcm1:45', 'module_mcm1:46', 'PHYWE mA');
    const supVHigh =
      uf.connected('voltmeter:V', 'module_mcm1:45') || uf.connected('voltmeter:COM', 'module_mcm1:45')
        ? 'module_mcm1:45'
        : jumpers['module_mcm1:J32'] &&
          (uf.connected('voltmeter:V', 'module_mcm1:44') || uf.connected('voltmeter:COM', 'module_mcm1:44'))
        ? 'module_mcm1:44'
        : 'module_mcm1:47';
    checkPolarity('voltmeter', 'voltmeter:V', 'voltmeter:COM', supVHigh, 'module_mcm1:48', 'GANZ PDV');
  } else if (montage.id === 'tp3_statique_ec') {
    const ma25Wires = wires.filter((w) => w.from === 'galvano_jinling:MA25' || w.to === 'galvano_jinling:MA25').map((w) => w.id);
    const ua150Wires = wires.filter((w) => w.from === 'galvano_jinling:UA150' || w.to === 'galvano_jinling:UA150').map((w) => w.id);
    if (ma25Wires.length > 0 && ua150Wires.length > 0) {
      for (const wid of ma25Wires) culpritSet.add(wid);
      addError(
        'GALVANO_DUAL_RANGE',
        '⚠ Double calibre Galvano (±25 mA et ±150 µA simultanés)',
        'Le shunt ±25 mA branché en parallèle sur ±150 µA court-circuite la mesure de IB. Retire le câble sur ±25 mA !',
        null,
        null,
        false
      );
    } else if (ma25Wires.length > 0) {
      addWarning(
        'GALVANO_WRONG_RANGE',
        'Calibre Galvano trop grand (±25 mA)',
        'Le courant de base IB est de l’ordre du microampère : branchez sur la borne ±150 µA (pas ±25 mA).',
        ma25Wires
      );
    }
    const rcOutWires = wires.filter((w) => w.from === 'platine_transistor:RC_OUT' || w.to === 'platine_transistor:RC_OUT').map((w) => w.id);
    if (rcOutWires.length > 0) {
      for (const wid of rcOutWires) culpritSet.add(wid);
      addError(
        'TP3_RC_INSTEAD_OF_RC1',
        'Mauvaise résistance collecteur (RC au lieu de RC1)',
        'Pour l’étude statique, branchez le milliampèremètre sur RC1 (500 Ω) et non RC (2.2 kΩ).',
        null,
        null,
        false
      );
    }
    if (tp3IbUpstreamValid) {
      checkPolarity('galvano_jinling', 'galvano_jinling:UA150', 'galvano_jinling:COM', 'alim_ps1_psu:S5_POS', 'platine_transistor:RV_TOP', 'Galvano µA');
    } else if (tp3IbLowSideValid) {
      checkPolarity('galvano_jinling', 'galvano_jinling:UA150', 'galvano_jinling:COM', 'platine_transistor:GND', 'alim_ps1_psu:S5_NEG', 'Galvano µA');
    } else {
      checkPolarity('galvano_jinling', 'galvano_jinling:UA150', 'galvano_jinling:COM', 'platine_transistor:RV_OUT', 'platine_transistor:RB_IN', 'Galvano µA');
    }
    if (tp3IcUpstreamValid) {
      checkPolarity('multimeter_phywe_a', 'multimeter_phywe_a:POS', 'multimeter_phywe_a:COM', 'alim_voltcraft:POS', 'platine_transistor:RC1_TOP', 'PHYWE mA (IC)');
    } else if (tp3IcLowSideValid) {
      checkPolarity('multimeter_phywe_a', 'multimeter_phywe_a:POS', 'multimeter_phywe_a:COM', 'platine_transistor:GND', 'alim_voltcraft:NEG', 'PHYWE mA (IC)');
    } else {
      checkPolarity('multimeter_phywe_a', 'multimeter_phywe_a:POS', 'multimeter_phywe_a:COM', 'platine_transistor:RC1_OUT', 'platine_transistor:C', 'PHYWE mA (IC)');
    }
    if (tp3VoltmetersSwapped) {
      checkPolarity('voltmeter', 'voltmeter:V', 'voltmeter:COM', 'platine_transistor:B', 'platine_transistor:E', 'GANZ PDV (VBE)');
      checkPolarity('multimeter_phywe_v', 'multimeter_phywe_v:POS', 'multimeter_phywe_v:COM', 'platine_transistor:C', 'platine_transistor:E', 'PHYWE V (VCE)');
    } else {
      checkPolarity('multimeter_phywe_v', 'multimeter_phywe_v:POS', 'multimeter_phywe_v:COM', 'platine_transistor:B', 'platine_transistor:E', 'PHYWE V (VBE)');
      checkPolarity('voltmeter', 'voltmeter:V', 'voltmeter:COM', 'platine_transistor:C', 'platine_transistor:E', 'GANZ PDV (VCE)');
    }
  }

  const ceWired = montage.id === 'tp3_amplificateur_ec' && uf.connected('platine_transistor:RE_TOP', 'platine_transistor:CE_TOP');
  if (montage.id === 'tp3_amplificateur_ec') {
    const rc1OutWires = wires.filter((w) => w.from === 'platine_transistor:RC1_OUT' || w.to === 'platine_transistor:RC1_OUT').map((w) => w.id);
    if (rc1OutWires.length > 0) {
      for (const wid of rc1OutWires) culpritSet.add(wid);
      addError(
        'TP3_RC1_INSTEAD_OF_RC',
        'Mauvaise résistance collecteur (RC1 au lieu de RC)',
        'Pour l’amplificateur AC, utilisez RC (2.2 kΩ) et non RC1 (500 Ω).',
        null,
        null,
        false
      );
    }
    const staticOnlyTerms = ['platine_transistor:RB_IN', 'platine_transistor:RV_TOP', 'platine_transistor:RV_OUT'];
    const staticOnlyWires = wires
      .filter((w) => staticOnlyTerms.includes(w.from) || staticOnlyTerms.includes(w.to))
      .map((w) => w.id);
    if (staticOnlyWires.length > 0) {
      for (const wid of staticOnlyWires) culpritSet.add(wid);
      addError(
        'TP3_STATIC_TERMINAL_IN_AMP',
        'Borne d’étude statique (RB / RV) câblée en mode Amplificateur AC',
        'Les bornes RB et RV servent uniquement à l’étude statique (M1) et ne doivent pas être reliées en mode amplificateur AC (M2).',
        null,
        null,
        false
      );
    }
    if (variant === 'sans_CE' && ceWired) {
      addError(
        'EXTRA_WIRE_CE',
        'Condensateur CE branché en mode sans_CE',
        'La variante sans CE demande de débrancher le pont RE → CE+.',
        'platine_transistor:RE_TOP',
        'platine_transistor:CE_TOP',
        false
      );
    }
  }

  // In TP1 Thevenin open-circuit mode, reject stray decade boxes wired in parallel across 52-55 or tied to 53/54
  const theveninOpenValid =
    montage.id === 'tp1_thevenin' &&
    theveninOpenCircuit &&
    !['decade_psy_r4:E1', 'decade_psy_r4:E2', 'decade_psy_r3:E1', 'decade_psy_r3:E2', 'module_mcm1:53', 'module_mcm1:54'].some(
      (t) => uf.connected('module_mcm1:52', t) || uf.connected('module_mcm1:51', t)
    );
  if (montage.id === 'tp1_thevenin' && theveninOpenCircuit && !theveninOpenValid) {
    for (const w of wires) {
      if (
        w.from.startsWith('decade_psy_') ||
        w.to.startsWith('decade_psy_') ||
        w.from === 'module_mcm1:53' ||
        w.to === 'module_mcm1:53' ||
        w.from === 'module_mcm1:54' ||
        w.to === 'module_mcm1:54'
      ) {
        culpritSet.add(w.id);
      }
    }
    addError(
      'THEVENIN_OPEN_HAS_LOAD',
      '⚠ Boîtes R4/R3 encore reliées en mode À vide',
      'Pour mesurer Uth = 7.20 V à vide, débranche les boîtes de résistances de la borne 52 (ou désactive le mode À vide).',
      null,
      null,
      false
    );
  }

  const checklist = (montage.checklistItems || [])
    .filter((item) => !item.variantOnly || item.variantOnly === variant)
    .map((item) => {
    if (item.type === 'jumper') {
      if (item.jumper === 'module_mcm3:J28') {
        return { ...item, done: Boolean(jumpers[item.jumper] || uf.connected('module_mcm3:P7', 'module_mcm3:P8')) };
      }
      return { ...item, done: Boolean(jumpers[item.jumper]) };
    }
    if (
      montage.id === 'tp1_thevenin' &&
      ['w_r4_top', 'w_r4_r3', 'w_r3_gnd'].includes(item.id)
    ) {
      return { ...item, done: Boolean(isTheveninSeriesOk || theveninOpenValid) };
    }
    if (
      montage.id === 'tp1_superposition' &&
      item.id === 'w_v_1'
    ) {
      const vOnValidHigh =
        uf.connected('voltmeter:V', 'module_mcm1:47') ||
        uf.connected('voltmeter:V', 'module_mcm1:45') ||
        (jumpers['module_mcm1:J32'] && uf.connected('voltmeter:V', 'module_mcm1:44')) ||
        (meterPolarities.voltmeter === -1 &&
          (uf.connected('voltmeter:COM', 'module_mcm1:47') ||
            uf.connected('voltmeter:COM', 'module_mcm1:45') ||
            (jumpers['module_mcm1:J32'] && uf.connected('voltmeter:COM', 'module_mcm1:44'))));
      return { ...item, done: Boolean(vOnValidHigh) };
    }
    if (
      montage.id === 'tp3_statique_ec' &&
      tp3IcUpstreamValid &&
      ['w_ec_p', 'w_ma_1', 'w_ma_2'].includes(item.id)
    ) {
      return { ...item, done: true };
    }
    if (
      montage.id === 'tp3_statique_ec' &&
      tp3IbUpstreamValid &&
      ['w_eb_p', 'w_ua_1', 'w_ua_2'].includes(item.id)
    ) {
      return { ...item, done: true };
    }
    if (
      montage.id === 'tp3_statique_ec' &&
      tp3IcLowSideValid &&
      ['w_ec_n', 'w_ma_1', 'w_ma_2'].includes(item.id)
    ) {
      return { ...item, done: true };
    }
    if (
      montage.id === 'tp3_statique_ec' &&
      tp3IbLowSideValid &&
      ['w_eb_n', 'w_ua_1', 'w_ua_2'].includes(item.id)
    ) {
      return { ...item, done: true };
    }
    if (
      montage.id === 'tp3_statique_ec' &&
      tp3VoltmetersSwapped &&
      ['w_vbe_p', 'w_vbe_n', 'w_vce_p', 'w_vce_n'].includes(item.id)
    ) {
      return { ...item, done: true };
    }
    if (
      montage.id === 'tp3_amplificateur_ec' &&
      scopeChannelsSwapped &&
      ['w_ch1', 'w_ch2'].includes(item.id)
    ) {
      return { ...item, done: true };
    }
    if (
      montage.id === 'tp2_mono_alternance' &&
      monoChannelsSwapped &&
      ['w_ch1', 'w_ch2'].includes(item.id)
    ) {
      return { ...item, done: true };
    }
    if (
      montage.id === 'tp2_zener_xy' &&
      zenerChannelsSwapped &&
      ['w_ch1_c', 'w_ch2_a'].includes(item.id)
    ) {
      return { ...item, done: true };
    }
    if (
      montage.id === 'tp2_pont_graetz' &&
      graetzUsesCh1Only &&
      item.id === 'w_ch2'
    ) {
      return { ...item, done: true };
    }
    if (
      (montage.id === 'tp2_mono_alternance' || montage.id === 'tp2_pont_graetz') &&
      ['w_gbf_ac1', 'w_gbf_ac2'].includes(item.id) &&
      tp2RectifierGbfWired
    ) {
      return { ...item, done: true };
    }
    if (
      montage.id === 'tp2_zener_xy' &&
      ['w_gbf_a', 'w_gbf_c'].includes(item.id) &&
      tp2ZenerGbfWired
    ) {
      return { ...item, done: true };
    }
    let done = uf.connected(item.a, item.b);
    if (!done) {
      for (const [mId, pol] of Object.entries(meterPolarities)) {
        if (pol === -1 && (item.a.startsWith(`${mId}:`) || item.b.startsWith(`${mId}:`))) {
          done = true;
        }
      }
    }
    return { ...item, done };
  });

  const requiredJumpers = montage.getRequiredJumpers ? montage.getRequiredJumpers(variant) : [];
  const dynamicJumpers = [];
  for (const jKey of requiredJumpers) {
    if (!checklist.some((c) => c.type === 'jumper' && c.jumper === jKey)) {
      const shortId = jKey.split(':')[1];
      const silkMap = {
        C1: 'J21 (Filtre C1 = 10 µF)',
        C2: 'J22 (Filtre C2 = 10 µF)',
        C3: 'J23 (Filtre C3 = 100 µF)',
        C4: 'J26 (Filtre C4 = 100 µF)',
        C5: 'J25 (Filtre C5 = 470 µF)',
        J27: 'J27 (Masse des filtres C1/C3 → R2−)',
      };
      const labelTxt = silkMap[shortId] ? `Fermer ${silkMap[shortId]}` : `Insérer le pontet ${shortId}`;
      dynamicJumpers.push({
        id: `jmp_${shortId}`,
        type: 'jumper',
        jumper: jKey,
        label: labelTxt,
        done: Boolean(jumpers[jKey]),
      });
    }
  }
  if (dynamicJumpers.length > 0) {
    const j29Idx = checklist.findIndex((c) => c.jumper === 'module_mcm3:J29');
    if (j29Idx >= 0) checklist.splice(j29Idx + 1, 0, ...dynamicJumpers);
    else checklist.push(...dynamicJumpers);
  }

  const forbiddenJumpers = montage.getForbiddenJumpers ? montage.getForbiddenJumpers(variant) : [];
  for (const jKey of forbiddenJumpers) {
    if (jumpers[jKey]) {
      culpritJumperSet.add(jKey);
      const shortId = jKey.split(':')[1];
      const trap = TRAP_JUMPER_ERRORS[jKey];
      if (trap) {
        const msg =
          jKey === 'module_mcm1:J39' && !jumpers['module_mcm1:J38']
            ? 'Le pontet J39 met R19 à la masse (mode mesure Rth passif) — retire J39 pour le montage alimenté.'
            : trap.message;
        addError(`TRAP_JUMPER_${shortId}`, trap.title, msg, null, null, false);
      } else if (jKey === 'module_mcm3:J30' || jKey === 'module_mcm3:J31') {
        const rName = jKey === 'module_mcm3:J30' ? 'R3 = 10 kΩ' : 'R4 = 2.2 kΩ';
        addError(
          `EXTRA_JUMPER_${shortId}`,
          `Mauvaise charge : ${shortId} (${rName})`,
          `Le TP utilise la charge R2 = 1 kΩ (J29). Retire le pontet ${shortId}.`,
          null,
          null,
          false
        );
      } else if (jKey === 'module_mcm3:J27') {
        const j27Msg =
          variant === 'sans_filtre'
            ? 'En mode Sans filtre, laisse tous les pontets de filtrage (J21, J23, J25 et J27) OUVERTS.'
            : variant === 'C5'
              ? 'Le condensateur C5 (J25) possède déjà son propre retour masse : retire J27.'
              : 'La variante sélectionnée demande de retirer le pontet J27.';
        addError('EXTRA_JUMPER_J27', 'Pontet J27 en trop', j27Msg, null, null, false);
      } else {
        const silkMap = { C1: 'J21 (C1 10 µF)', C2: 'J22 (C2 10 µF)', C3: 'J23 (C3 100 µF)', C4: 'J26 (C4 100 µF)', C5: 'J25 (C5 470 µF)' };
        const dispName = silkMap[shortId] || shortId;
        addError(
          `EXTRA_JUMPER_${shortId}`,
          `Pontet ${dispName} en trop`,
          `La variante sélectionnée demande de retirer le pontet ${dispName}.`,
          null,
          null,
          false
        );
      }
    }
  }

  if (strictColors) {
    for (const w of wires) {
      const polA = getTerminalPolarity(w.from);
      const polB = getTerminalPolarity(w.to);
      if (polA === 'neg' && polB === 'neg' && w.color === '#ef4444') {
        addWarning(
          `COLOR_GND_${w.id}`,
          'Convention couleur (Masse en rouge)',
          'Évite d’utiliser un câble ROUGE pour une liaison de masse (COM/GND) — utilise Noir ou Bleu.',
          [w.id]
        );
      }
      if (polA === 'pos' && polB === 'pos' && w.color === '#18181b') {
        addWarning(
          `COLOR_POS_${w.id}`,
          'Convention couleur (+ en noir)',
          'Évite d’utiliser un câble NOIR pour une liaison positive (+12V/+Vcc) — utilise Rouge.',
          [w.id]
        );
      }
    }
  }

  const allDone = checklist.length > 0 && checklist.every((c) => c.done);
  let status = 'incomplete';
  if (errors.length > 0) status = 'danger';
  else if (allDone && warnings.length > 0) status = 'warning';
  else if (allDone) status = 'valid';

  return {
    status,
    errors,
    warnings,
    checklist,
    culpritWireIds: Array.from(culpritSet),
    culpritJumperIds: Array.from(culpritJumperSet),
    warningCulpritWireIds: Array.from(warningCulpritSet),
    meterPolarities,
    ceWired,
    graetzUsesCh1Only,
    monoChannelsSwapped,
    zenerChannelsSwapped,
    gbfInverted,
    tp3VoltmetersSwapped,
    scopeChannelsSwapped,
  };
}
