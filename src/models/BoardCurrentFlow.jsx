import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const NO_RAYCAST = () => null;

// Fixed upper-bound capacities so InstancedMeshes never remount GPU buffers
const MAX_RIBBONS = 64;
const MAX_BEADS = 128;

// Shared geometries/materials (2 InstancedMesh draw calls total!)
const RIBBON_GEO = new THREE.PlaneGeometry(1, 0.0028);
RIBBON_GEO.rotateX(-Math.PI / 2);

const BEAD_GEO = new THREE.ConeGeometry(0.0032, 0.0085, 6);
BEAD_GEO.rotateX(Math.PI / 2);

const BLOCKED_RING_GEO = new THREE.RingGeometry(0.0058, 0.0090, 22);
const BLOCKED_RING_MAT = new THREE.MeshBasicMaterial({
  color: '#ef4444',
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.95,
  depthWrite: false,
});

const COLOR_FEED = new THREE.Color('#facc15'); // Gold: +12V / IB feed
const COLOR_DC = new THREE.Color('#34d399');   // Emerald: rectified DC / IC
const COLOR_AC = new THREE.Color('#fb923c');   // Orange: 24V~ AC input
const COLOR_SIG = new THREE.Color('#c084fc');  // Violet: AC amplifier signal
const COLOR_GND = new THREE.Color('#38bdf8');  // Cyan: GND / return path

function segLength(a, b) {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function defaultPrefixForBoard(boardType) {
  if (boardType === 'mcm1') return 'module_mcm1';
  if (boardType === 'mcm3') return 'module_mcm3';
  if (boardType === 'platine') return 'platine_transistor';
  return '';
}

function makeJumperChecker(jumpers = {}, boardType = '', instrumentId = '') {
  const prefix = instrumentId || defaultPrefixForBoard(boardType);
  return (id) => {
    if (prefix && jumpers[`${prefix}:${id}`]) return true;
    if (jumpers[id]) return true;
    if (!instrumentId && prefix) {
      for (const k of Object.keys(jumpers)) {
        if (jumpers[k] && k.startsWith(prefix) && k.endsWith(`:${id}`)) {
          return true;
        }
      }
    }
    return false;
  };
}

function hasWireOn(wires = [], term) {
  return wires.some((w) => w.from === term || w.to === term);
}

/**
 * Filter capacitor branches: show AC ripple charge/discharge oscillation (ac: true)
 * rather than fake steady DC current flowing through a capacitor!
 * C1 & C3 require J27 closed to complete their return to the bottom rail.
 */
function pushFilterCapBranches(paths, j) {
  const hasTop = j('C1') || j('C3');
  const hasBot = j('C2') || j('C4');
  if (j('C1') && (j('J27') || hasBot)) {
    paths.push({ pts: [[0.082, -0.074], [0.082, 0.014]], color: COLOR_SIG, ac: true, speed: 0.55, scale: 0.72 });
    if (j('J27')) {
      paths.push({ pts: [[0.082, 0.014], [0.130, 0.014], [0.130, 0.058]], color: COLOR_GND, ac: true, speed: 0.55, scale: 0.7 });
    }
  }
  if (j('C3') && (j('J27') || hasBot)) {
    paths.push({ pts: [[0.114, -0.074], [0.114, 0.014]], color: COLOR_SIG, ac: true, speed: 0.55, scale: 0.72 });
    if (j('J27')) {
      paths.push({ pts: [[0.114, 0.014], [0.130, 0.014], [0.130, 0.058]], color: COLOR_GND, ac: true, speed: 0.55, scale: 0.7 });
    }
  }
  if (j('C2') && hasTop && !j('J27')) {
    paths.push({ pts: [[0.082, 0.014], [0.082, 0.058]], color: COLOR_SIG, ac: true, speed: 0.55, scale: 0.72 });
  }
  if (j('C4') && hasTop && !j('J27')) {
    paths.push({ pts: [[0.114, 0.014], [0.114, 0.058]], color: COLOR_SIG, ac: true, speed: 0.55, scale: 0.72 });
  }
  if (j('C5')) {
    paths.push({ pts: [[0.162, -0.074], [0.162, 0.058]], color: COLOR_SIG, ac: true, speed: 0.55, scale: 0.72 });
  }
}

/**
 * Builds active trace paths + blocked jumper rings.
 * For Pont de Graetz, each path is tagged with `cycleMask`:
 *   0 = always active (both half-cycles), 1 = Alternance + only, 2 = Alternance - only.
 * This lets us switch Graetz half-cycles inside the animation tick with ZERO React re-renders!
 */
function buildFlowPaths(boardType, jumpers = {}, montageId = '', instrumentId = '', wires = [], isEnergized = false) {
  const j = makeJumperChecker(jumpers, boardType, instrumentId);
  const paths = [];
  const blocked = [];
  const prefix = instrumentId || defaultPrefixForBoard(boardType);

  if (boardType === 'mcm1') {
    const isCircuitsII = montageId === 'tp1_superposition';
    const showC2 = isCircuitsII || j('J30') || j('J31') || j('J32') || j('J34') || j('J36');
    const showC3 = !isCircuitsII || j('J38') || j('J40') || j('J41');

    if (showC2) {
      if (!j('J30') && !j('J31') && isCircuitsII) {
        blocked.push([-0.212, 0.044], [-0.164, 0.032]);
      }
      if (j('J30') && !j('J32')) {
        blocked.push([-0.164, 0.068]);
      }
      const feed45 = j('J31') || (j('J30') && j('J32'));
      const hasExt45_46 =
        (hasWireOn(wires, `${prefix}:45`) || (j('J32') && hasWireOn(wires, `${prefix}:44`))) &&
        (hasWireOn(wires, `${prefix}:46`) || hasWireOn(wires, `${prefix}:49`));
      if (feed45 && !j('J33') && !hasExt45_46) {
        blocked.push([-0.096, 0.048]);
      }
      if (feed45 && !j('J34') && !j('J36')) {
        blocked.push([-0.034, 0.034]);
      }

      if (isEnergized) {
        paths.push({ pts: [[-0.212, 0.018], [-0.212, 0.044]], color: COLOR_FEED });
        if (j('J30')) {
          paths.push({ pts: [[-0.212, 0.044], [-0.212, 0.122]], color: COLOR_FEED });
          paths.push({ pts: [[-0.212, 0.122], [-0.212, 0.144], [-0.074, 0.144]], color: COLOR_GND });
          paths.push({ pts: [[-0.200, 0.096], [-0.164, 0.096], [-0.164, 0.068]], color: COLOR_FEED });
          if (j('J32')) {
            paths.push({ pts: [[-0.164, 0.068], [-0.164, 0.048], [-0.118, 0.048], [-0.118, 0.018]], color: COLOR_FEED });
          }
        }
        if (j('J31')) {
          paths.push({ pts: [[-0.164, 0.018], [-0.164, 0.048], [-0.118, 0.048], [-0.118, 0.018]], color: COLOR_FEED });
        }

        if (feed45 && (j('J33') || hasExt45_46)) {
          if (j('J33')) {
            paths.push({ pts: [[-0.118, 0.018], [-0.118, 0.048], [-0.074, 0.048], [-0.074, 0.018]], color: COLOR_FEED });
          }
          const topEndX = j('J36') ? 0.008 : -0.034;
          paths.push({ pts: [[-0.074, 0.018], [topEndX, 0.018]], color: COLOR_FEED });

          let hasLoad = false;
          if (j('J34')) {
            hasLoad = true;
            if (j('J35')) {
              paths.push({ pts: [[-0.034, 0.018], [-0.034, 0.086], [-0.052, 0.086], [-0.052, 0.112], [-0.014, 0.112]], color: COLOR_FEED });
            } else {
              paths.push({ pts: [[-0.034, 0.018], [-0.034, 0.112], [-0.014, 0.112]], color: COLOR_FEED });
            }
          }
          if (j('J36')) {
            hasLoad = true;
            paths.push({ pts: [[0.008, 0.018], [0.008, 0.112], [-0.014, 0.112]], color: COLOR_FEED });
          }
          if (hasLoad) {
            if (j('J37')) {
              paths.push({ pts: [[-0.014, 0.112], [0.016, 0.112], [0.016, 0.144], [-0.074, 0.144]], color: COLOR_GND });
            } else {
              paths.push({ pts: [[-0.014, 0.112], [-0.014, 0.144], [-0.074, 0.144]], color: COLOR_GND });
            }
          }
        }
      }
    }

    if (showC3) {
      const isExternalLoad = montageId === 'tp1_thevenin' || montageId === 'tp1_norton';
      const hasExt52_53 = hasWireOn(wires, `${prefix}:52`) && hasWireOn(wires, `${prefix}:53`);
      if (!j('J38')) {
        blocked.push([0.078, 0.030]);
      } else if (!j('J40') && !j('J41')) {
        blocked.push([0.158, 0.046]);
      } else if (!isExternalLoad && !j('J42') && !hasExt52_53) {
        blocked.push([0.146, 0.086]);
      }

      if (isEnergized && j('J38') && !j('J39')) {
        if (j('J41')) {
          paths.push({ pts: [[0.078, 0.018], [0.148, 0.018]], color: COLOR_FEED });
          paths.push({ pts: [[0.148, 0.018], [0.200, 0.018]], color: COLOR_GND });
        }
        paths.push({ pts: [[0.078, 0.018], [0.078, 0.046], [0.120, 0.046]], color: COLOR_FEED });
        paths.push({ pts: [[0.120, 0.046], [0.120, 0.148], [0.100, 0.148]], color: COLOR_GND });
        paths.push({ pts: [[0.120, 0.046], [0.158, 0.046]], color: COLOR_FEED });

        if (j('J40')) {
          paths.push({ pts: [[0.158, 0.046], [0.174, 0.046], [0.174, 0.068]], color: COLOR_FEED });
        }
        if (j('J41')) {
          paths.push({
            pts: [
              [0.148, 0.018], [0.148, 0.005], [0.244, 0.005], [0.244, 0.046],
              [0.174, 0.046], [0.174, 0.068],
            ],
            color: COLOR_FEED,
          });
        }
        if ((j('J40') || j('J41')) && isExternalLoad && hasWireOn(wires, `${prefix}:55`)) {
          paths.push({ pts: [[0.146, 0.148], [0.100, 0.148]], color: COLOR_GND });
        }

        if ((j('J40') || j('J41')) && !isExternalLoad && (j('J42') || hasExt52_53)) {
          if (j('J42')) {
            paths.push({ pts: [[0.174, 0.068], [0.146, 0.068], [0.146, 0.104], [0.174, 0.104]], color: COLOR_FEED });
          }
          if (j('J43')) {
            paths.push({ pts: [[0.174, 0.104], [0.174, 0.114], [0.206, 0.114], [0.206, 0.148], [0.100, 0.148]], color: COLOR_GND });
          } else {
            paths.push({ pts: [[0.174, 0.104], [0.174, 0.148], [0.100, 0.148]], color: COLOR_GND });
          }
        }
      }
    }
  } else if (boardType === 'mcm3') {
    const isZener = montageId === 'tp2_zener_xy';
    if (isZener) {
      if (!j('J7')) blocked.push([-0.212, -0.046]);
      if (!j('J12')) blocked.push([-0.124, -0.038]);

      if (isEnergized && j('J7') && j('J12')) {
        paths.push({ pts: [[-0.236, -0.074], [-0.236, -0.046], [-0.188, -0.046], [-0.188, -0.074]], color: COLOR_AC, ac: true });
        paths.push({ pts: [[-0.188, -0.074], [-0.124, -0.074]], color: COLOR_AC, ac: true });
        paths.push({ pts: [[-0.124, -0.074], [-0.124, 0.058]], color: COLOR_DC, ac: true });
        paths.push({ pts: [[-0.124, 0.058], [-0.236, 0.058]], color: COLOR_GND, ac: true });
      }
    } else {
      const isFullBridge = j('J14') && j('J15') && j('J16') && j('J17');
      const hasLoad = j('J29') || j('J30') || j('J31');
      const maxRx = j('J31') ? 0.266 : j('J30') ? 0.238 : 0.210;
      const hasExt7_8 = hasWireOn(wires, `${prefix}:P7`) && hasWireOn(wires, `${prefix}:P8`);
      const canCross7_8 = j('J28') || hasExt7_8;

      if (montageId === 'tp2_pont_graetz' && !isFullBridge) {
        if (!j('J14')) blocked.push([-0.014, -0.074]);
        if (!j('J15')) blocked.push([-0.014, 0.058]);
        if (!j('J16')) blocked.push([0.018, -0.074]);
        if (!j('J17')) blocked.push([0.018, 0.058]);
      } else if (!isFullBridge && !j('J14') && !j('J16') && !j('J18')) {
        blocked.push([-0.014, -0.074]);
      }
      if (!canCross7_8) blocked.push([0.186, -0.046]);
      if (!hasLoad) blocked.push([0.210, -0.026]);
      if (!isFullBridge && hasLoad && !j('J20') && !j('J15') && !j('J17')) {
        blocked.push([0.066, 0.014]);
      }
      if ((j('C1') || j('C3')) && !j('J27')) {
        blocked.push([0.130, 0.036]);
      }

      if (isEnergized && isFullBridge && hasLoad && canCross7_8) {
        // Alternance + (cycleMask = 1): AC1 -> D3(J14) -> top rail -> load -> D6(J17) -> AC2
        paths.push({ pts: [[-0.044, -0.024], [-0.014, -0.024]], color: COLOR_AC, cycleMask: 1 });
        paths.push({ pts: [[-0.014, -0.024], [-0.014, -0.074], [0.018, -0.074]], color: COLOR_DC, cycleMask: 1 });
        paths.push({ pts: [[maxRx, 0.058], [0.018, 0.058], [0.018, 0.014], [-0.044, 0.014]], color: COLOR_GND, cycleMask: 1 });

        // Alternance - (cycleMask = 2): AC2 -> D5(J16) -> top rail -> load -> D4(J15) -> AC1
        paths.push({ pts: [[-0.044, 0.014], [0.018, 0.014]], color: COLOR_AC, cycleMask: 2 });
        paths.push({ pts: [[0.018, 0.014], [0.018, -0.074]], color: COLOR_DC, cycleMask: 2 });
        paths.push({ pts: [[maxRx, 0.058], [-0.014, 0.058], [-0.014, -0.024], [-0.044, -0.024]], color: COLOR_GND, cycleMask: 2 });

        // Shared DC rail & load (cycleMask = 0, always flowing in same direction!)
        paths.push({ pts: [[0.018, -0.074], [0.114, -0.074]], color: COLOR_DC, cycleMask: 0 });
        if (j('J24')) {
          paths.push({ pts: [[0.114, -0.074], [0.114, -0.046], [0.162, -0.046], [0.162, -0.074]], color: COLOR_DC, cycleMask: 0 });
        } else {
          paths.push({ pts: [[0.114, -0.074], [0.162, -0.074]], color: COLOR_DC, cycleMask: 0 });
        }

        pushFilterCapBranches(paths, j);

        if (j('J28')) {
          paths.push({ pts: [[0.162, -0.074], [0.162, -0.046], [0.210, -0.046], [0.210, -0.074]], color: COLOR_DC, cycleMask: 0 });
        }
        if (j('J29')) paths.push({ pts: [[0.210, -0.074], [0.210, 0.058]], color: COLOR_DC, cycleMask: 0 });
        if (j('J30')) paths.push({ pts: [[0.210, -0.074], [0.238, -0.074], [0.238, 0.058]], color: COLOR_DC, cycleMask: 0 });
        if (j('J31')) paths.push({ pts: [[0.210, -0.074], [0.266, -0.074], [0.266, 0.058]], color: COLOR_DC, cycleMask: 0 });
      } else if (isEnergized && !isFullBridge) {
        const hasTopDiode = j('J14') || j('J16') || j('J18');
        const hasReturn = j('J20') || j('J15') || j('J17');
        if (hasTopDiode && hasLoad && hasReturn && canCross7_8) {
          paths.push({ pts: [[-0.044, -0.024], [-0.014, -0.024]], color: COLOR_AC, ac: true });
          paths.push({ pts: [[-0.044, 0.014], [0.066, 0.014]], color: COLOR_AC, ac: true });

          if (j('J14')) paths.push({ pts: [[-0.014, -0.024], [-0.014, -0.074]], color: COLOR_DC });
          if (j('J16')) paths.push({ pts: [[0.018, 0.014], [0.018, -0.074]], color: COLOR_DC });
          if (j('J18')) paths.push({ pts: [[0.050, -0.010], [0.050, -0.074]], color: COLOR_DC });

          const startX = j('J14') ? -0.014 : j('J16') ? 0.018 : 0.050;
          paths.push({ pts: [[startX, -0.074], [0.114, -0.074]], color: COLOR_DC });
          if (j('J24')) {
            paths.push({ pts: [[0.114, -0.074], [0.114, -0.046], [0.162, -0.046], [0.162, -0.074]], color: COLOR_DC });
          } else {
            paths.push({ pts: [[0.114, -0.074], [0.162, -0.074]], color: COLOR_DC });
          }

          pushFilterCapBranches(paths, j);

          if (j('J28')) {
            paths.push({ pts: [[0.162, -0.074], [0.162, -0.046], [0.210, -0.046], [0.210, -0.074]], color: COLOR_DC });
          }
          if (j('J29')) paths.push({ pts: [[0.210, -0.074], [0.210, 0.058]], color: COLOR_DC });
          if (j('J30')) paths.push({ pts: [[0.210, -0.074], [0.238, -0.074], [0.238, 0.058]], color: COLOR_DC });
          if (j('J31')) paths.push({ pts: [[0.210, -0.074], [0.266, -0.074], [0.266, 0.058]], color: COLOR_DC });

          if (j('J20')) {
            paths.push({ pts: [[maxRx, 0.058], [0.130, 0.058], [0.130, 0.014], [0.066, 0.014]], color: COLOR_GND });
          }
          if (j('J15')) {
            paths.push({ pts: [[maxRx, 0.058], [-0.014, 0.058], [-0.014, -0.024]], color: COLOR_GND });
          }
          if (j('J17')) {
            paths.push({ pts: [[maxRx, 0.058], [0.018, 0.058], [0.018, 0.014]], color: COLOR_GND });
          }
        }
      }
    }
  } else if (boardType === 'platine' && isEnergized) {
    const isAmp = montageId === 'tp3_amplificateur_ec';
    if (isAmp) {
      const hasCeBypass = hasWireOn(wires, `${prefix}:CE_TOP`);
      // Bias divider R1/R2 -> GND
      paths.push({ pts: [[0.184, -0.104], [-0.094, -0.104], [-0.094, 0.012]], color: COLOR_FEED, speed: 0.65, scale: 0.88 });
      paths.push({ pts: [[-0.094, 0.012], [-0.094, 0.114], [0.184, 0.114]], color: COLOR_GND, speed: 0.75, scale: 0.88 });
      // Collector DC: +Vcc -> RC (2.2k, x=0.018) -> C-E -> RE (x=0.076) -> GND
      paths.push({ pts: [[0.184, -0.104], [0.018, -0.104], [0.018, -0.046]], color: COLOR_DC, speed: 1.35, scale: 1.15 });
      paths.push({ pts: [[0.046, -0.012], [0.042, 0.012], [0.046, 0.038]], color: COLOR_DC, speed: 1.35, scale: 1.15 });
      paths.push({ pts: [[0.076, 0.062], [0.076, 0.114], [0.184, 0.114]], color: COLOR_GND, speed: 1.2 });
      // AC input via C1, AC output via C2 -> RL, and CE decoupling bypass when wired
      paths.push({ pts: [[-0.148, 0.012], [-0.094, 0.012]], color: COLOR_SIG, ac: true, speed: 1.25 });
      paths.push({ pts: [[0.108, -0.004], [0.184, -0.004]], color: COLOR_SIG, ac: true, speed: 1.35, scale: 1.15 });
      paths.push({ pts: [[0.184, 0.062], [0.184, 0.114]], color: COLOR_SIG, ac: true, speed: 1.2 });
      if (hasCeBypass) {
        paths.push({ pts: [[0.076, 0.062], [0.130, 0.062], [0.130, 0.114]], color: COLOR_SIG, ac: true, speed: 1.3, scale: 0.95 });
      }
    } else {
      // Statique EC: +EB -> RV -> RB -> B -> E (yellow IB), +EC -> RC1 (500Ω, x=0.062) -> C -> E (green IC)
      paths.push({ pts: [[-0.148, -0.104], [-0.148, -0.040]], color: COLOR_FEED, speed: 0.65, scale: 0.88 });
      paths.push({ pts: [[-0.054, 0.012], [0.008, 0.012], [0.036, 0.012]], color: COLOR_FEED, speed: 0.65, scale: 0.88 });
      paths.push({ pts: [[0.018, -0.104], [0.062, -0.104], [0.062, -0.046]], color: COLOR_DC, speed: 1.35, scale: 1.15 });
      paths.push({ pts: [[0.046, -0.012], [0.042, 0.012], [0.046, 0.038]], color: COLOR_DC, speed: 1.35, scale: 1.15 });
      paths.push({ pts: [[0.046, 0.038], [0.046, 0.114], [0.184, 0.114]], color: COLOR_GND, speed: 1.1 });
    }
  }

  // Deduplicate blocked rings
  const uniqBlocked = [];
  const seen = new Set();
  for (const pt of blocked) {
    const key = `${pt[0].toFixed(3)},${pt[1].toFixed(3)}`;
    if (!seen.has(key)) {
      seen.add(key);
      uniqBlocked.push(pt);
    }
  }

  return { paths, blocked: uniqBlocked };
}

/**
 * Plain-French live explanation of the current path and jumper roles for the HUD bar.
 */
export function describeCurrentFlow({
  montageId = '',
  jumpers = {},
  powerOn = false,
  simulationActive = false,
  activeInstrumentIds = [],
}) {
  const hasMcm3 = activeInstrumentIds.some((id) => id.startsWith('module_mcm3'));
  const hasMcm1 = activeInstrumentIds.some((id) => id.startsWith('module_mcm1'));
  const hasPlatine = activeInstrumentIds.some((id) => id.startsWith('platine_transistor'));

  const boardType =
    montageId.startsWith('tp2_') || (!montageId && hasMcm3)
      ? 'mcm3'
      : montageId.startsWith('tp3_') || (!montageId && hasPlatine)
        ? 'platine'
        : hasMcm1 || montageId.startsWith('tp1_')
          ? 'mcm1'
          : '';

  if (!boardType) {
    return { status: 'preview', text: 'Ajoutez une carte (MCM1, MCM3 ou Platine BJT) pour visualiser le courant.' };
  }

  if (!powerOn) {
    return {
      status: 'preview',
      text: 'Alim OFF — allumez l’alimentation (et validez le câblage) pour voir circuler le courant.',
    };
  }

  if (!simulationActive) {
    return {
      status: 'blocked',
      text: 'Circuit incomplet ou défaut détecté — terminez le câblage (et les pontets) pour que le courant circule.',
    };
  }

  const j = makeJumperChecker(jumpers, boardType, '');

  if (boardType === 'mcm3') {
    if (montageId === 'tp2_zener_xy') {
      if (!j('J7')) return { status: 'blocked', text: 'Bloqué à J7 : fermez J7 pour relier la borne 1 (GBF) vers la Zener.' };
      if (!j('J12')) return { status: 'blocked', text: 'Bloqué à J12 : fermez J12 pour connecter la diode Zener Z1 (6.2V).' };
      return { status: 'flowing', text: 'GBF 20Vpp → Borne 1 (A) → J7 → Borne 2 → J12 → Zener Z1 (6.2V) → retour Borne 4 (C)' };
    }

    const loadNames = [];
    if (j('J29')) loadNames.push('R2 1k (J29)');
    if (j('J30')) loadNames.push('R3 10k (J30)');
    if (j('J31')) loadNames.push('R4 2.2k (J31)');
    const loadLabel = loadNames.length ? loadNames.join(' + ') : null;

    const hasTopCap = j('C1') || j('C3');
    const filterCaps = [];
    if (j('C1') && (j('J27') || j('C2') || j('C4'))) filterCaps.push('C1 10µF');
    if (j('C2') && hasTopCap && !j('J27')) filterCaps.push('C2 10µF');
    if (j('C3') && (j('J27') || j('C2') || j('C4'))) filterCaps.push('C3 100µF');
    if (j('C4') && hasTopCap && !j('J27')) filterCaps.push('C4 100µF');
    if (j('C5')) filterCaps.push('C5 470µF');
    const filterNote = filterCaps.length ? ` · Filtrage ${filterCaps.join('+')}` : '';
    const bridgeNote = `${j('J24') ? 'J24 shunt L, ' : ''}${j('J28') ? 'J28 shunt 7–8' : 'liaison 7–8'}`;

    if (montageId === 'tp2_pont_graetz' || (j('J14') && j('J15') && j('J16') && j('J17'))) {
      if (!loadLabel) return { status: 'blocked', text: 'Bloqué avant la charge : fermez J29 pour relier R2 (1k).' };
      return {
        status: 'flowing',
        text: `Alt + : GBF(AC1) → D3(J14) → ${loadLabel} → D6(J17)  |  Alt − : GBF(AC2) → D5(J16) → ${loadLabel} → D4(J15) (${bridgeNote}${filterNote})`,
      };
    }

    const topDiode = j('J14') ? 'D3 (J14)' : j('J16') ? 'D5 (J16)' : j('J18') ? 'D7 (J18)' : null;
    const retJmp = j('J20') ? 'J20' : j('J17') ? 'J17' : j('J15') ? 'J15' : null;
    if (!topDiode) return { status: 'blocked', text: 'Bloqué avant la diode : fermez J14 (D3) pour redresser le signal.' };
    if (!loadLabel) return { status: 'blocked', text: 'Bloqué avant la charge : fermez J29 pour relier R2 (1k).' };
    if (!retJmp) return { status: 'blocked', text: 'Retour ouvert : fermez J20 pour boucler R2− vers AC2.' };
    return {
      status: 'flowing',
      text: `GBF(AC1) → ${topDiode} → rail + (${bridgeNote}) → ${loadLabel} → retour ${retJmp} → AC2${filterNote}`,
    };
  }

  if (boardType === 'mcm1') {
    if (montageId === 'tp1_superposition') {
      const mid45 = j('J33') ? 'J33 (shunt A)' : '45–(A)–46';
      return {
        status: 'flowing',
        text: `+12V → ${j('J31') ? 'J31' : 'J30→RV5→J32'} → ${mid45} → ${j('J34') ? 'J34(R15)' : ''}${j('J34') && j('J36') ? '+' : ''}${j('J36') ? 'J36(R16)' : ''} → Masse`,
      };
    }
    const feedJmp = j('J40') ? 'J40' : 'J41';
    if (montageId === 'tp1_thevenin') {
      return { status: 'flowing', text: `+12V → J38 → R19–R20–R21 → ${feedJmp} → Borne 52 (A) → Boîtes PSY R4+R3 → Masse 55 (B)` };
    }
    if (montageId === 'tp1_norton') {
      return { status: 'flowing', text: `+12V → J38 → R19–R20–R21 → ${feedJmp} → Borne 52 (A) → Ampèremètre IN → Masse 55 (B)` };
    }
    const mid = j('J42') ? 'J42 (shunt A)' : '52–(A)–53';
    const end = j('J43') ? 'J43 (shunt R22)' : 'R22';
    return { status: 'flowing', text: `+12V → J38 → R19–R20–R21 → ${feedJmp} → ${mid} → ${end} → Masse 55` };
  }

  if (montageId === 'tp3_amplificateur_ec') {
    return {
      status: 'flowing',
      text: 'Jaune : Pont R1/R2 · Vert IC (mA, β≈110) : +VCC → RC (2.2k) → C–E → RE → GND · Violet AC : GBF → C1 → B → C2 → RL (+ CE si découplée)',
    };
  }
  return {
    status: 'flowing',
    text: 'Jaune IB (µA) : +EB → RV → RB (8k) → B–E · Vert IC (mA, β≈150) : +EC → RC1 (500 Ω) → C–E → GND',
  };
}

/**
 * High-performance, physics-accurate 2-draw-call WebGL Current Flow overlay.
 * - Strictly gated on `powerOn && simulationActive` (zero fake current when OFF or unvalidated).
 * - Zero React re-renders during Graetz half-cycle switching (toggles instance scales in-place).
 * - Throttled ~20 FPS tick that auto-pauses when tab is hidden or circuit is not energized.
 */
function BoardCurrentFlow({
  boardType,
  instrumentId = '',
  y = 0.0252,
  jumpers = {},
  powerOn = false,
  simulationActive = false,
  wires = [],
  montageId = '',
}) {
  const { invalidate } = useThree();
  const ribbonRef = useRef(null);
  const instRef = useRef(null);
  const phaseRef = useRef(0);
  const halfCycleRef = useRef(0);
  const lastSwitchRef = useRef(0);

  const isEnergized = Boolean(powerOn && simulationActive);

  const { paths, blocked } = useMemo(
    () => buildFlowPaths(boardType, jumpers, montageId, instrumentId, wires, isEnergized),
    [boardType, jumpers, montageId, instrumentId, wires, isEnergized]
  );

  const { ribbons, beads, hasCycleSplit } = useMemo(() => {
    const ribbonList = [];
    const beadList = [];
    const spacing = 0.048;
    let cycleSplit = false;

    for (const path of paths) {
      const { pts, color, ac = false, speed = 1.0, scale = 1.0, cycleMask = 0 } = path;
      if (cycleMask !== 0) cycleSplit = true;
      const segs = [];
      let totalLen = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const len = segLength(a, b);
        if (len < 0.0005) continue;
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        if (ribbonList.length < MAX_RIBBONS) {
          ribbonList.push({
            mx: (a[0] + b[0]) * 0.5,
            mz: (a[1] + b[1]) * 0.5,
            len: len + 0.0024,
            rotY: -Math.atan2(dz, dx),
            color,
            cycleMask,
          });
        }
        segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], len, start: totalLen });
        totalLen += len;
      }
      if (totalLen < 0.005) continue;
      const count = Math.max(1, Math.min(7, Math.round(totalLen / spacing)));
      for (let k = 0; k < count; k++) {
        if (beadList.length >= MAX_BEADS) break;
        beadList.push({
          segs,
          totalLen,
          offset: k / count,
          color,
          ac,
          speed,
          scale,
          cycleMask,
        });
      }
    }

    return { ribbons: ribbonList, beads: beadList, hasCycleSplit: cycleSplit };
  }, [paths]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  const updateRibbonMatrices = (activeHalf) => {
    const mesh = ribbonRef.current;
    if (!mesh) return;
    mesh.count = ribbons.length;
    for (let i = 0; i < ribbons.length; i++) {
      const r = ribbons[i];
      const visible = r.cycleMask === 0 || (r.cycleMask === 1 && activeHalf === 0) || (r.cycleMask === 2 && activeHalf === 1);
      if (visible) {
        dummy.position.set(r.mx, y + 0.0009, r.mz);
        dummy.rotation.set(0, r.rotY, 0);
        dummy.scale.set(r.len, 1, 1);
      } else {
        dummy.position.set(0, -10, 0);
        dummy.scale.set(0, 0, 0);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  const updateBeadMatrices = (phase, activeHalf) => {
    const mesh = instRef.current;
    if (!mesh) return;
    mesh.count = beads.length;
    if (beads.length === 0) return;

    for (let i = 0; i < beads.length; i++) {
      const b = beads[i];
      const visible = b.cycleMask === 0 || (b.cycleMask === 1 && activeHalf === 0) || (b.cycleMask === 2 && activeHalf === 1);
      if (!visible) {
        dummy.position.set(0, -10, 0);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      let t;
      let dirSign = 1;
      if (b.ac) {
        const wave = Math.sin((phase * b.speed + b.offset) * Math.PI * 2);
        dirSign = Math.cos((phase * b.speed + b.offset) * Math.PI * 2) >= 0 ? 1 : -1;
        t = (b.offset + 0.16 * wave + 1) % 1;
      } else {
        t = (b.offset + phase * b.speed) % 1;
      }

      const dist = t * b.totalLen;
      let seg = b.segs[b.segs.length - 1];
      for (let s = 0; s < b.segs.length; s++) {
        if (dist <= b.segs[s].start + b.segs[s].len) {
          seg = b.segs[s];
          break;
        }
      }
      const localT = seg.len > 0 ? Math.max(0, Math.min(1, (dist - seg.start) / seg.len)) : 0;
      const x = seg.ax + (seg.bx - seg.ax) * localT;
      const z = seg.az + (seg.bz - seg.az) * localT;
      const dx = (seg.bx - seg.ax) * dirSign;
      const dz = (seg.bz - seg.az) * dirSign;
      const yaw = Math.atan2(dx, dz);

      dummy.position.set(x, y + 0.0024, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(b.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  // Upload static ribbon colors + initial matrices synchronously
  useLayoutEffect(() => {
    const mesh = ribbonRef.current;
    if (!mesh) return;
    for (let i = 0; i < ribbons.length; i++) {
      mesh.setColorAt(i, ribbons[i].color);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    updateRibbonMatrices(halfCycleRef.current);
    invalidate();
  }, [ribbons, y, dummy, invalidate]);

  // Upload static bead colors + initial matrices synchronously
  useLayoutEffect(() => {
    const mesh = instRef.current;
    if (!mesh) return;
    for (let i = 0; i < beads.length; i++) {
      mesh.setColorAt(i, beads[i].color);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    updateBeadMatrices(phaseRef.current, halfCycleRef.current);
    invalidate();
  }, [beads, y, dummy, invalidate]);

  // Smooth R3F-native ticker (single scheduler, opaque 2-draw-call GPU path, auto-pauses when hidden)
  useFrame((state, delta) => {
    if (!isEnergized || beads.length === 0 || document.hidden) return;
    const dt = Math.min(delta, 0.08);
    phaseRef.current = (phaseRef.current + dt * 0.46) % 1000;
    const now = performance.now();
    if (hasCycleSplit && now - lastSwitchRef.current >= 2600) {
      halfCycleRef.current = halfCycleRef.current === 0 ? 1 : 0;
      lastSwitchRef.current = now;
      updateRibbonMatrices(halfCycleRef.current);
    }
    updateBeadMatrices(phaseRef.current, halfCycleRef.current);
    state.invalidate();
  });

  // Kick-start demand loop when energized and resume cleanly on tab focus
  useEffect(() => {
    if (!isEnergized || beads.length === 0) return undefined;
    lastSwitchRef.current = performance.now();
    invalidate();
    const onVis = () => {
      if (!document.hidden) invalidate();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [isEnergized, beads.length, invalidate]);

  return (
    <group>
      <instancedMesh
        ref={ribbonRef}
        args={[RIBBON_GEO, null, MAX_RIBBONS]}
        frustumCulled={false}
        raycast={NO_RAYCAST}
      >
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>

      <instancedMesh
        ref={instRef}
        args={[BEAD_GEO, null, MAX_BEADS]}
        frustumCulled={false}
        raycast={NO_RAYCAST}
      >
        <meshBasicMaterial color="#ffffff" />
      </instancedMesh>

      {blocked.map(([bx, bz], idx) => (
        <mesh
          key={`blk-${idx}`}
          position={[bx, y + 0.0028, bz]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={BLOCKED_RING_GEO}
          material={BLOCKED_RING_MAT}
          raycast={NO_RAYCAST}
        />
      ))}
    </group>
  );
}

export default React.memo(BoardCurrentFlow);
