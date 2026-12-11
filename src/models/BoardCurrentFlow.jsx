import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

const NO_RAYCAST = () => null;

// Fixed upper-bound capacities so InstancedMeshes never remount GPU buffers on jumper toggles
const MAX_RIBBONS = 64;
const MAX_BEADS = 128;

// Shared geometries/materials for zero-allocation rendering (2 InstancedMesh draw calls total!)
// 1. Glowing 3.8mm-wide flat 3D ribbon strips (replaces 1px WebGL lineSegments on Windows DirectX/ANGLE)
const RIBBON_GEO = new THREE.PlaneGeometry(1, 0.0038);
RIBBON_GEO.rotateX(-Math.PI / 2);

// 2. Bold directional current arrows (readable even at full-board zoom)
const BEAD_GEO = new THREE.ConeGeometry(0.0052, 0.014, 6);
// Rotate cone so its tip points along +Z by default (matches yaw = atan2(dx, dz))
BEAD_GEO.rotateX(Math.PI / 2);

const BLOCKED_RING_GEO = new THREE.RingGeometry(0.0078, 0.0124, 20);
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

/**
 * Resolves whether jumper `id` (e.g. 'J14', 'C5') is closed in `jumpers`.
 * Supports prefixed keys (`module_mcm3:J14`, `module_mcm3#2:C5`) and bare keys (`J14`).
 */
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

function pushFilterCapBranches(paths, j, isFullBridge) {
  if (j('C1')) {
    paths.push({ pts: [[0.082, -0.074], [0.082, 0.014]], color: COLOR_DC, speed: 0.65, scale: 0.88 });
    if (isFullBridge && j('J27')) {
      paths.push({ pts: [[0.082, 0.014], [0.130, 0.014], [0.130, 0.058]], color: COLOR_GND, speed: 0.65, scale: 0.85 });
    }
  }
  if (j('C2')) {
    paths.push({ pts: [[0.082, 0.014], [0.082, 0.058]], color: COLOR_DC, speed: 0.65, scale: 0.88 });
  }
  if (j('C3')) {
    paths.push({ pts: [[0.114, -0.074], [0.114, 0.014]], color: COLOR_DC, speed: 0.65, scale: 0.88 });
    if (isFullBridge && j('J27')) {
      paths.push({ pts: [[0.114, 0.014], [0.130, 0.014], [0.130, 0.058]], color: COLOR_GND, speed: 0.65, scale: 0.85 });
    }
  }
  if (j('C4')) {
    paths.push({ pts: [[0.114, 0.014], [0.114, 0.058]], color: COLOR_DC, speed: 0.65, scale: 0.88 });
  }
  if (j('C5')) {
    paths.push({ pts: [[0.146, -0.074], [0.146, 0.058]], color: COLOR_DC, speed: 0.65, scale: 0.88 });
  }
}

function buildFlowPaths(boardType, jumpers = {}, montageId = '', instrumentId = '', halfCycle = 0) {
  const j = makeJumperChecker(jumpers, boardType, instrumentId);
  const paths = [];   // { pts: [[x,z],...], color, ac?: bool, speed?: number, scale?: number }
  const blocked = []; // [[x,z], ...] open jumpers blocking an energized branch

  if (boardType === 'mcm1') {
    const isCircuitsII = montageId === 'tp1_superposition';
    const showC2 = isCircuitsII || j('J30') || j('J31') || j('J32') || j('J34') || j('J36');
    const showC3 = !isCircuitsII || j('J38') || j('J40') || j('J41');

    if (showC2) {
      paths.push({ pts: [[-0.212, 0.018], [-0.212, 0.044]], color: COLOR_FEED });
      if (j('J30')) {
        paths.push({ pts: [[-0.212, 0.044], [-0.212, 0.122]], color: COLOR_FEED });
        paths.push({ pts: [[-0.212, 0.122], [-0.212, 0.144], [-0.155, 0.144]], color: COLOR_GND });
        paths.push({ pts: [[-0.200, 0.096], [-0.172, 0.096], [-0.172, 0.068], [-0.145, 0.068]], color: COLOR_FEED });
        if (j('J32')) {
          paths.push({ pts: [[-0.145, 0.068], [-0.118, 0.068], [-0.118, 0.018]], color: COLOR_FEED });
        } else {
          blocked.push([-0.145, 0.068]);
        }
      } else if (isCircuitsII && !j('J31')) {
        blocked.push([-0.212, 0.044]);
      }

      if (j('J31')) {
        paths.push({ pts: [[-0.156, 0.018], [-0.156, 0.048], [-0.118, 0.048], [-0.118, 0.018]], color: COLOR_FEED });
      } else if (isCircuitsII && !j('J30')) {
        blocked.push([-0.156, 0.036]);
      }

      const feed45 = j('J31') || (j('J30') && j('J32'));
      if (feed45) {
        if (j('J33')) {
          paths.push({ pts: [[-0.118, 0.018], [-0.118, 0.046], [-0.070, 0.046], [-0.070, 0.018]], color: COLOR_FEED });
        } else {
          paths.push({ pts: [[-0.118, 0.018], [-0.070, 0.018]], color: COLOR_FEED });
        }
        paths.push({ pts: [[-0.070, 0.018], [0.008, 0.018]], color: COLOR_FEED });

        let hasLoad = false;
        if (j('J34')) {
          hasLoad = true;
          paths.push({ pts: [[-0.034, 0.018], [-0.034, 0.112]], color: COLOR_FEED });
        } else {
          blocked.push([-0.034, 0.034]);
        }
        if (j('J36')) {
          hasLoad = true;
          paths.push({ pts: [[0.008, 0.018], [0.008, 0.112]], color: COLOR_FEED });
        }
        if (hasLoad) {
          paths.push({ pts: [[0.008, 0.112], [-0.014, 0.112], [-0.014, 0.144]], color: COLOR_GND });
          if (j('J37')) {
            paths.push({ pts: [[0.008, 0.112], [0.016, 0.112], [0.016, 0.144]], color: COLOR_GND });
          }
          paths.push({ pts: [[0.016, 0.144], [-0.155, 0.144]], color: COLOR_GND });
        }
      }
    }

    if (showC3) {
      const isExternalLoad = montageId === 'tp1_thevenin' || montageId === 'tp1_norton';
      if (j('J38')) {
        paths.push({ pts: [[0.078, 0.018], [0.148, 0.018]], color: COLOR_FEED });
        paths.push({ pts: [[0.148, 0.018], [0.200, 0.018]], color: COLOR_GND });
        paths.push({ pts: [[0.078, 0.018], [0.078, 0.052], [0.120, 0.052]], color: COLOR_FEED });
        paths.push({ pts: [[0.120, 0.052], [0.120, 0.148]], color: COLOR_GND });
        paths.push({ pts: [[0.120, 0.052], [0.156, 0.052], [0.156, 0.038], [0.174, 0.038]], color: COLOR_FEED });

        if (j('J40')) {
          paths.push({ pts: [[0.174, 0.038], [0.174, 0.064]], color: COLOR_FEED });
        } else if (!j('J41')) {
          blocked.push([0.174, 0.038]);
        }

        if (j('J41')) {
          paths.push({
            pts: [
              [0.148, 0.018], [0.148, 0.026], [0.236, 0.026], [0.236, 0.037],
              [0.200, 0.037], [0.200, 0.064], [0.174, 0.064],
            ],
            color: COLOR_FEED,
          });
        }

        if ((j('J40') || j('J41')) && (!isExternalLoad || j('J42'))) {
          if (j('J42')) {
            paths.push({ pts: [[0.174, 0.064], [0.146, 0.064], [0.146, 0.104], [0.174, 0.104]], color: COLOR_FEED });
          } else {
            paths.push({ pts: [[0.174, 0.064], [0.174, 0.104]], color: COLOR_FEED });
          }
          if (j('J43')) {
            paths.push({ pts: [[0.174, 0.104], [0.206, 0.104], [0.206, 0.148], [0.120, 0.148]], color: COLOR_GND });
          } else {
            paths.push({ pts: [[0.174, 0.104], [0.174, 0.148], [0.120, 0.148]], color: COLOR_GND });
          }
        }
      } else {
        blocked.push([0.078, 0.030]);
      }
    }
  } else if (boardType === 'mcm3') {
    const isZener = montageId === 'tp2_zener_xy';
    if (isZener) {
      // CCI powered directly by GBF on Borne 1 (Z_A) -> J7 -> Borne 2 -> J12 -> Z1 6V2 -> Borne 4 (Z_C)
      if (j('J7')) {
        paths.push({ pts: [[-0.236, -0.074], [-0.236, -0.046], [-0.194, -0.046], [-0.194, -0.074]], color: COLOR_AC, ac: true });
        paths.push({ pts: [[-0.194, -0.074], [-0.124, -0.074]], color: COLOR_AC, ac: true });
        if (j('J12')) {
          paths.push({ pts: [[-0.124, -0.074], [-0.124, 0.058]], color: COLOR_DC, ac: true });
          paths.push({ pts: [[-0.124, 0.058], [-0.236, 0.058]], color: COLOR_GND, ac: true });
        } else {
          blocked.push([-0.124, -0.038]);
        }
      } else {
        blocked.push([-0.214, -0.046]);
      }
    } else {
      // CCII: Rectifiers, Filtering & Loads
      const isFullBridge = j('J14') && j('J15') && j('J16') && j('J17');
      const hasLoad = j('J29') || j('J30') || j('J31');
      const maxRx = j('J31') ? 0.266 : j('J30') ? 0.240 : 0.214;

      if (isFullBridge) {
        // Pont de Graetz: smoothly alternates Alternance + (AC1 -> D3/J14 -> load -> D6/J17 -> AC2)
        // and Alternance - (AC2 -> D5/J16 -> load -> D4/J15 -> AC1)
        if (halfCycle === 0) {
          paths.push({ pts: [[-0.044, -0.024], [-0.014, -0.024]], color: COLOR_AC });
          paths.push({ pts: [[-0.014, -0.024], [-0.014, -0.074]], color: COLOR_DC });
        } else {
          paths.push({ pts: [[-0.044, 0.014], [0.018, 0.014]], color: COLOR_AC });
          paths.push({ pts: [[0.018, 0.014], [0.018, -0.074]], color: COLOR_DC });
        }

        const startX = halfCycle === 0 ? -0.014 : 0.018;
        paths.push({ pts: [[startX, -0.074], [0.114, -0.074]], color: COLOR_DC });
        if (j('J24')) {
          paths.push({ pts: [[0.114, -0.074], [0.114, -0.046], [0.146, -0.046], [0.146, -0.074]], color: COLOR_DC });
        } else {
          paths.push({ pts: [[0.114, -0.074], [0.146, -0.074]], color: COLOR_DC });
        }
        paths.push({ pts: [[0.146, -0.074], [0.168, -0.074]], color: COLOR_DC });

        pushFilterCapBranches(paths, j, true);

        if (j('J28')) {
          paths.push({ pts: [[0.168, -0.074], [0.168, -0.046], [0.208, -0.046], [0.208, -0.074]], color: COLOR_DC });
        } else {
          paths.push({ pts: [[0.168, -0.074], [0.208, -0.074]], color: COLOR_DC });
        }

        if (j('J29')) paths.push({ pts: [[0.208, -0.074], [0.214, -0.074], [0.214, 0.058]], color: COLOR_DC });
        if (j('J30')) paths.push({ pts: [[0.208, -0.074], [0.240, -0.074], [0.240, 0.058]], color: COLOR_DC });
        if (j('J31')) paths.push({ pts: [[0.208, -0.074], [0.266, -0.074], [0.266, 0.058]], color: COLOR_DC });
        if (!hasLoad) {
          blocked.push([0.214, -0.048]);
        } else if (halfCycle === 0) {
          paths.push({ pts: [[maxRx, 0.058], [0.018, 0.058], [0.018, 0.014], [-0.044, 0.014]], color: COLOR_GND });
        } else {
          paths.push({ pts: [[maxRx, 0.058], [-0.014, 0.058], [-0.014, -0.024], [-0.044, -0.024]], color: COLOR_GND });
        }
      } else {
        // Mono-Alternance or partial bridge setup
        paths.push({ pts: [[-0.044, -0.024], [-0.014, -0.024]], color: COLOR_AC, ac: true });
        paths.push({ pts: [[-0.044, 0.014], [0.050, 0.014]], color: COLOR_AC, ac: true });

        const hasTopDiode = j('J14') || j('J16') || j('J18');
        if (j('J14')) paths.push({ pts: [[-0.014, -0.024], [-0.014, -0.074]], color: COLOR_DC });
        if (j('J16')) paths.push({ pts: [[0.018, 0.014], [0.018, -0.074]], color: COLOR_DC });
        if (j('J18')) paths.push({ pts: [[0.050, 0.014], [0.050, -0.074]], color: COLOR_DC });
        if (!hasTopDiode) {
          blocked.push([-0.014, -0.074]);
        }

        if (montageId === 'tp2_pont_graetz') {
          if (!j('J14')) blocked.push([-0.014, -0.074]);
          if (!j('J15')) blocked.push([-0.014, 0.058]);
          if (!j('J16')) blocked.push([0.018, -0.074]);
          if (!j('J17')) blocked.push([0.018, 0.058]);
        }

        if (hasTopDiode) {
          const startX = j('J14') ? -0.014 : j('J16') ? 0.018 : 0.050;
          paths.push({ pts: [[startX, -0.074], [0.114, -0.074]], color: COLOR_DC });
          if (j('J24')) {
            paths.push({ pts: [[0.114, -0.074], [0.114, -0.046], [0.146, -0.046], [0.146, -0.074]], color: COLOR_DC });
          } else {
            paths.push({ pts: [[0.114, -0.074], [0.146, -0.074]], color: COLOR_DC });
          }
          paths.push({ pts: [[0.146, -0.074], [0.168, -0.074]], color: COLOR_DC });

          pushFilterCapBranches(paths, j, false);

          if (j('J28')) {
            paths.push({ pts: [[0.168, -0.074], [0.168, -0.046], [0.208, -0.046], [0.208, -0.074]], color: COLOR_DC });
          } else {
            paths.push({ pts: [[0.168, -0.074], [0.208, -0.074]], color: COLOR_DC });
          }

          if (j('J29')) paths.push({ pts: [[0.208, -0.074], [0.214, -0.074], [0.214, 0.058]], color: COLOR_DC });
          if (j('J30')) paths.push({ pts: [[0.208, -0.074], [0.240, -0.074], [0.240, 0.058]], color: COLOR_DC });
          if (j('J31')) paths.push({ pts: [[0.208, -0.074], [0.266, -0.074], [0.266, 0.058]], color: COLOR_DC });
          if (!hasLoad) {
            blocked.push([0.214, -0.048]);
          } else {
            const hasReturn = j('J20') || j('J15') || j('J17') || j('J19') || j('J27');
            if (j('J20')) {
              paths.push({ pts: [[maxRx, 0.058], [0.130, 0.058], [0.130, 0.014], [0.050, 0.014]], color: COLOR_GND });
            }
            if (j('J15')) {
              paths.push({ pts: [[maxRx, 0.058], [-0.014, 0.058], [-0.014, -0.024]], color: COLOR_GND });
            }
            if (j('J17')) {
              paths.push({ pts: [[maxRx, 0.058], [0.018, 0.058], [0.018, 0.014]], color: COLOR_GND });
            }
            if (!hasReturn) {
              blocked.push([0.050, 0.014]);
            }
          }
        }
      }
    }
  } else if (boardType === 'platine') {
    const isAmp = montageId === 'tp3_amplificateur_ec';

    if (isAmp) {
      // Base polarization divider + IB (Gold)
      paths.push({ pts: [[0.184, -0.104], [-0.094, -0.104], [-0.094, 0.012]], color: COLOR_FEED, speed: 0.65, scale: 0.88 });
      paths.push({ pts: [[-0.094, 0.012], [-0.094, 0.114]], color: COLOR_GND, speed: 0.65, scale: 0.88 });
      paths.push({ pts: [[-0.054, 0.012], [0.008, 0.012], [0.036, 0.012]], color: COLOR_FEED, speed: 0.65, scale: 0.88 });
      // Collector-Emitter IC (Emerald) through RC & RE
      paths.push({ pts: [[0.184, -0.104], [0.018, -0.104], [0.018, -0.046]], color: COLOR_DC, speed: 1.35, scale: 1.15 });
      paths.push({ pts: [[0.046, -0.012], [0.042, 0.012], [0.046, 0.038]], color: COLOR_DC, speed: 1.35, scale: 1.15 });
      paths.push({ pts: [[0.076, 0.062], [0.076, 0.114], [0.184, 0.114]], color: COLOR_GND, speed: 1.2 });
      paths.push({ pts: [[0.076, 0.114], [-0.094, 0.114]], color: COLOR_GND, speed: 0.9 });
      // AC Signal path (Violet bidirectional)
      paths.push({ pts: [[-0.148, 0.012], [-0.094, 0.012]], color: COLOR_SIG, ac: true, speed: 1.25 });
      paths.push({ pts: [[0.108, -0.004], [0.184, -0.004]], color: COLOR_SIG, ac: true, speed: 1.35, scale: 1.15 });
      paths.push({ pts: [[0.184, 0.062], [0.184, 0.114]], color: COLOR_SIG, ac: true, speed: 1.2 });
    } else {
      // TP3 Statique EC: RV -> Base (IB), RC1_TOP -> RC1_OUT -> Collector -> Emitter -> GND
      paths.push({ pts: [[-0.148, -0.104], [-0.148, -0.040]], color: COLOR_FEED, speed: 0.65, scale: 0.88 });
      paths.push({ pts: [[-0.054, 0.012], [0.008, 0.012], [0.036, 0.012]], color: COLOR_FEED, speed: 0.65, scale: 0.88 });
      paths.push({ pts: [[0.018, -0.104], [0.018, -0.046]], color: COLOR_DC, speed: 1.35, scale: 1.15 });
      paths.push({ pts: [[0.046, -0.012], [0.042, 0.012], [0.046, 0.038]], color: COLOR_DC, speed: 1.35, scale: 1.15 });
      paths.push({ pts: [[0.076, 0.114], [0.184, 0.114]], color: COLOR_GND, speed: 1.1 });
      paths.push({ pts: [[0.076, 0.114], [-0.094, 0.114]], color: COLOR_GND, speed: 0.9 });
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

  const j = makeJumperChecker(jumpers, boardType, '');
  const prefix = powerOn ? '' : 'Aperçu (Alim OFF) · ';

  if (boardType === 'mcm3') {
    if (montageId === 'tp2_zener_xy') {
      if (!j('J7')) {
        return {
          status: 'blocked',
          text: `${prefix}Bloqué à J7 (ouvert) : fermez J7 pour relier la borne 1 (GBF) vers la borne 2 et la diode Zener.`,
        };
      }
      if (!j('J12')) {
        return {
          status: 'blocked',
          text: `${prefix}Bloqué à J12 (ouvert) : fermez J12 pour connecter la diode Zener Z1 (6.2V) au circuit.`,
        };
      }
      return {
        status: powerOn ? 'flowing' : 'preview',
        text: `${prefix}GBF 20Vpp → Borne 1 (A) → J7 → Borne 2 → J12 → Zener Z1 (6.2V) → retour Borne 4 (C)`,
      };
    }

    const loadNames = [];
    if (j('J29')) loadNames.push('R2 1k (J29)');
    if (j('J30')) loadNames.push('R3 4.7k (J30)');
    if (j('J31')) loadNames.push('R4 10k (J31)');
    const loadLabel = loadNames.length ? loadNames.join(' + ') : null;

    const filterCaps = [];
    if (j('C1')) filterCaps.push('C1 10µF');
    if (j('C2')) filterCaps.push('C2 47µF');
    if (j('C3')) filterCaps.push('C3 100µF');
    if (j('C4')) filterCaps.push('C4 220µF');
    if (j('C5')) filterCaps.push('C5 470µF');
    const filterNote = filterCaps.length ? ` · Filtrage ${filterCaps.join('+')}` : '';

    const bridgeNote = `${j('J24') ? 'J24 shunt L, ' : ''}${j('J28') ? 'J28 shunt 7–8' : 'ampèremètre 7–8'}`;

    if (montageId === 'tp2_pont_graetz' || (j('J14') && j('J15') && j('J16') && j('J17'))) {
      const missingBridge = [];
      if (!j('J14')) missingBridge.push('J14 (D3)');
      if (!j('J15')) missingBridge.push('J15 (D4)');
      if (!j('J16')) missingBridge.push('J16 (D5)');
      if (!j('J17')) missingBridge.push('J17 (D6)');
      if (missingBridge.length > 0) {
        return {
          status: 'blocked',
          text: `${prefix}Pont incomplet — fermez ${missingBridge.join(', ')} pour redresser les 2 alternances.`,
        };
      }
      if (!loadLabel) {
        return {
          status: 'blocked',
          text: `${prefix}Bloqué avant la charge : fermez J29 pour relier la résistance R2 (1k) au rail redressé.`,
        };
      }
      return {
        status: powerOn ? 'flowing' : 'preview',
        text: `${prefix}Alt + : 24V~ → D3(J14) → ${loadLabel} → D6(J17)  |  Alt − : 24V~ → D5(J16) → ${loadLabel} → D4(J15) (${bridgeNote}${filterNote})`,
      };
    }

    // Mono-alternance
    if (!j('J14') && !j('J16') && !j('J18')) {
      return {
        status: 'blocked',
        text: `${prefix}Bloqué à J14 (ouvert) : fermez J14 pour laisser passer l'alternance positive via D3.`,
      };
    }
    if (!loadLabel) {
      return {
        status: 'blocked',
        text: `${prefix}Bloqué avant la charge : fermez J29 pour connecter R2 (1k) au rail redressé.`,
      };
    }
    if (!j('J20') && !j('J15') && !j('J17')) {
      return {
        status: 'blocked',
        text: `${prefix}Retour bloqué à J20 : fermez J20 pour boucler le retour 0V vers la source 24V~.`,
      };
    }
    const topDiode = j('J14') ? 'D3 (J14)' : j('J16') ? 'D5 (J16)' : 'D7 (J18)';
    const retJmp = j('J20') ? 'J20' : j('J17') ? 'J17' : 'J15';
    return {
      status: powerOn ? 'flowing' : 'preview',
      text: `${prefix}24V~ → ${topDiode} → rail + (${bridgeNote}) → ${loadLabel} → retour ${retJmp} → 24V~${filterNote}`,
    };
  }

  if (boardType === 'mcm1') {
    const isCircuitsII = montageId === 'tp1_superposition';
    if (isCircuitsII) {
      if (!j('J30') && !j('J31')) {
        return {
          status: 'blocked',
          text: `${prefix}Bloqué en entrée : fermez J30 (via RV5 + J32) ou J31 pour amener le +12V vers la borne 45.`,
        };
      }
      if (j('J30') && !j('J32') && !j('J31')) {
        return {
          status: 'blocked',
          text: `${prefix}Bloqué à J32 (ouvert) : fermez J32 pour relier le curseur de RV5 vers la borne 45.`,
        };
      }
      if (!j('J34') && !j('J36')) {
        return {
          status: 'blocked',
          text: `${prefix}Bloqué avant charge : fermez J34 (R15/R17) ou J36 (R16) pour faire circuler le courant.`,
        };
      }
      const mid45 = j('J33') ? 'J33 (shunt A)' : '45–(A)–46';
      return {
        status: powerOn ? 'flowing' : 'preview',
        text: `${prefix}+12V → ${j('J31') ? 'J31' : 'J30→RV5→J32'} → ${mid45} → ${j('J34') ? 'J34(R15)' : ''}${j('J34') && j('J36') ? '+' : ''}${j('J36') ? 'J36(R16)' : ''} → Masse`,
      };
    }

    // Circuits III (Loi d'Ohm, Thévenin, Norton)
    if (!j('J38')) {
      return {
        status: 'blocked',
        text: `${prefix}Bloqué à J38 (ouvert) : fermez J38 pour alimenter le pont R19–R20–R21 depuis le +12V.`,
      };
    }
    if (!j('J40') && !j('J41')) {
      return {
        status: 'blocked',
        text: `${prefix}Bloqué à J40 (ouvert) : fermez J40 pour relier R21 vers la borne 52.`,
      };
    }
    const feedJmp = j('J40') ? 'J40' : 'J41';
    if (montageId === 'tp1_thevenin') {
      return {
        status: powerOn ? 'flowing' : 'preview',
        text: `${prefix}+12V → J38 → R19–R20–R21 → ${feedJmp} → Borne 52 (A) → Boîtes PSY R4+R3 → Masse 55 (B)`,
      };
    }
    if (montageId === 'tp1_norton') {
      return {
        status: powerOn ? 'flowing' : 'preview',
        text: `${prefix}+12V → J38 → R19–R20–R21 → ${feedJmp} → Borne 52 (A) → Ampèremètre IN → Masse 55 (B)`,
      };
    }
    const mid = j('J42') ? 'J42 (shunt A)' : '52–(A)–53';
    const end = j('J43') ? 'J43 (shunt R22)' : 'R22';
    return {
      status: powerOn ? 'flowing' : 'preview',
      text: `${prefix}+12V → J38 → R19–R20–R21 → ${feedJmp} → ${mid} → ${end} → Masse 55`,
    };
  }

  // Platine Transistor BJT
  if (montageId === 'tp3_amplificateur_ec') {
    return {
      status: powerOn ? 'flowing' : 'preview',
      text: `${prefix}Jaune IB (µA) : Base → E · Vert IC (mA ≈ 100×IB) : +VCC → RC → C–E → RE → GND · Violet AC : GBF → C1 → B → C2 → RL`,
    };
  }
  return {
    status: powerOn ? 'flowing' : 'preview',
    text: `${prefix}Jaune IB (µA) : RV → Base → Émetteur · Vert IC (mA ≈ 100×IB) : +EC → RC → Collecteur–Émetteur → GND`,
  };
}

/**
 * Lightweight, 2-draw-call WebGL Current Flow overlay for USTHB motherboards.
 * - Draw call 1: Glowing 3.8mm-wide 3D ribbon strips (visible at full-board zoom on Windows ANGLE).
 * - Draw call 2: Bold directional animated current cones.
 * - Uses fixed upper-bound InstancedMesh capacities + frustumCulled={false} + useLayoutEffect.
 * - Driven by a clean ~30 FPS setInterval when powerOn=true so frameloop="demand" never deadlocks.
 * - Mounted ONLY when showCurrentFlow is ON (0 cost when OFF).
 */
function BoardCurrentFlow({
  boardType,
  instrumentId = '',
  y = 0.0252,
  jumpers = {},
  powerOn = false,
  montageId = '',
}) {
  const { invalidate } = useThree();
  const ribbonRef = useRef(null);
  const instRef = useRef(null);
  const phaseRef = useRef(0);
  const [halfCycle, setHalfCycle] = useState(0);

  // Detect Pont de Graetz full bridge so we smoothly alternate Alternance + / Alternance - every 2.6s
  const isGraetzFlow = useMemo(() => {
    if (boardType !== 'mcm3' || montageId === 'tp2_zener_xy') return false;
    const j = makeJumperChecker(jumpers, boardType, instrumentId);
    return j('J14') && j('J15') && j('J16') && j('J17');
  }, [boardType, jumpers, instrumentId, montageId]);

  useEffect(() => {
    if (!powerOn || !isGraetzFlow) {
      setHalfCycle(0);
      return undefined;
    }
    const timer = setInterval(() => {
      setHalfCycle((c) => (c === 0 ? 1 : 0));
    }, 2600);
    return () => clearInterval(timer);
  }, [powerOn, isGraetzFlow]);

  const { paths, blocked } = useMemo(
    () => buildFlowPaths(boardType, jumpers, montageId, instrumentId, halfCycle),
    [boardType, jumpers, montageId, instrumentId, halfCycle]
  );

  // Precompute ribbon segment descriptors + directional bead descriptors
  const { ribbons, beads } = useMemo(() => {
    const ribbonList = [];
    const beadList = [];
    const spacing = 0.046;

    for (const path of paths) {
      const { pts, color, ac = false, speed = 1.0, scale = 1.0 } = path;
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
        });
      }
    }

    return { ribbons: ribbonList, beads: beadList };
  }, [paths]);

  // Reusable scratch object (0 GC churn per frame)
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Write bead matrices ONLY (colors uploaded once per topology change below)
  const updateBeadMatrices = (phase) => {
    const mesh = instRef.current;
    if (!mesh) return;
    mesh.count = beads.length;
    if (beads.length === 0) return;

    for (let i = 0; i < beads.length; i++) {
      const b = beads[i];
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
      dummy.scale.setScalar(b.scale * (powerOn ? 1.0 : 0.82));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  // Paint thick glowing 3D ribbon strips synchronously before first paint (no origin flash)
  useLayoutEffect(() => {
    const mesh = ribbonRef.current;
    if (!mesh) return;
    mesh.count = ribbons.length;
    for (let i = 0; i < ribbons.length; i++) {
      const r = ribbons[i];
      dummy.position.set(r.mx, y + 0.0009, r.mz);
      dummy.rotation.set(0, r.rotY, 0);
      dummy.scale.set(r.len, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, r.color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    invalidate();
  }, [ribbons, y, dummy, invalidate]);

  // Upload static bead colors + initial matrices synchronously before first paint
  useLayoutEffect(() => {
    const mesh = instRef.current;
    if (!mesh) return;
    mesh.count = beads.length;
    for (let i = 0; i < beads.length; i++) {
      mesh.setColorAt(i, beads[i].color);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    updateBeadMatrices(phaseRef.current);
    invalidate();
  }, [beads, powerOn, y, invalidate]);

  // True ~30 FPS demand-mode ticker (never deadlocks under frameloop="demand"!)
  useEffect(() => {
    if (!powerOn || beads.length === 0) return undefined;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      phaseRef.current = (phaseRef.current + dt * 0.42) % 1000;
      updateBeadMatrices(phaseRef.current);
      invalidate();
    }, 33);
    return () => clearInterval(id);
  }, [powerOn, beads, y, invalidate]);

  return (
    <group>
      {/* Draw call 1: Glowing 3.8mm-wide 3D ribbon strips along every active trace */}
      <instancedMesh
        ref={ribbonRef}
        args={[RIBBON_GEO, null, MAX_RIBBONS]}
        frustumCulled={false}
        raycast={NO_RAYCAST}
      >
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={powerOn ? 0.82 : 0.42}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Draw call 2: Bold directional current arrows */}
      <instancedMesh
        ref={instRef}
        args={[BEAD_GEO, null, MAX_BEADS]}
        frustumCulled={false}
        raycast={NO_RAYCAST}
      >
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={powerOn ? 0.98 : 0.62}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Blocked open-jumper rings (only when a required jumper is actually open) */}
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
