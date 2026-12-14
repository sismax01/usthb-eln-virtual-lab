import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const NO_RAYCAST = () => null;

// Fixed upper-bound capacities so InstancedMeshes never remount GPU buffers
const MAX_RIBBONS = 72;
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

const COLOR_FEED = new THREE.Color('#facc15');      // Gold: +12V / IB feed
const COLOR_DC = new THREE.Color('#34d399');        // Emerald: rectified DC / IC
const COLOR_AC = new THREE.Color('#fb923c');        // Orange: 24V~ AC input
const COLOR_SIG = new THREE.Color('#c084fc');       // Violet: AC amplifier signal
const COLOR_GND = new THREE.Color('#38bdf8');       // Cyan: GND / return path
const COLOR_POTENTIAL = new THREE.Color('#fde047'); // Static amber-gold: reachable voltage before break
const COLOR_SHORT = new THREE.Color('#ef4444');     // Bright red: short-circuit fault path

function segLength(a, b) {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function defaultPrefixForBoard(boardType, activeInstrumentIds = []) {
  const base =
    boardType === 'mcm1'
      ? 'module_mcm1'
      : boardType === 'mcm3'
        ? 'module_mcm3'
        : boardType === 'platine'
          ? 'platine_transistor'
          : '';
  if (!base) return '';
  if (Array.isArray(activeInstrumentIds) && activeInstrumentIds.length > 0) {
    const exact = activeInstrumentIds.find((id) => id === base);
    if (exact) return exact;
    const match = activeInstrumentIds.find((id) => typeof id === 'string' && id.startsWith(base));
    if (match) return match;
  }
  return base;
}

function makeJumperChecker(jumpers, boardType = '', instrumentId = '') {
  const safeJumpers = jumpers || {};
  const prefix = instrumentId || defaultPrefixForBoard(boardType);
  return (id) => {
    if (prefix && safeJumpers[`${prefix}:${id}`]) return true;
    if (safeJumpers[id]) return true;
    if (!instrumentId && prefix) {
      for (const k of Object.keys(safeJumpers)) {
        if (safeJumpers[k] && k.startsWith(prefix) && k.endsWith(`:${id}`)) {
          return true;
        }
      }
    }
    return false;
  };
}

function isHighZProbeTerminal(term = '') {
  return (
    term.startsWith('oscillo_') ||
    term.startsWith('voltmeter') ||
    term.startsWith('multimeter_phywe_v')
  );
}

function hasWireOn(wires, term) {
  if (!Array.isArray(wires)) return false;
  return wires.some((w) => w && (w.from === term || w.to === term));
}

function hasNonProbeWireOn(wires, term) {
  if (!Array.isArray(wires)) return false;
  return wires.some((w) => {
    if (!w) return false;
    if (w.from === term) return !isHighZProbeTerminal(w.to);
    if (w.to === term) return !isHighZProbeTerminal(w.from);
    return false;
  });
}

function hasWireToPrefix(wires, term, targetPrefix) {
  if (!Array.isArray(wires)) return false;
  return wires.some((w) => {
    if (!w) return false;
    if (w.from === term && typeof w.to === 'string' && w.to.startsWith(targetPrefix)) return true;
    if (w.to === term && typeof w.from === 'string' && w.from.startsWith(targetPrefix)) return true;
    return false;
  });
}

function hasDirectWire(wires, termA, termB) {
  if (!Array.isArray(wires)) return false;
  return wires.some(
    (w) => w && ((w.from === termA && w.to === termB) || (w.from === termB && w.to === termA))
  );
}

function hasBoardPower(boardType, wires, prefix = '', montageId = '') {
  const safeId = montageId || '';
  if (boardType === 'mcm1') {
    return hasNonProbeWireOn(wires, `${prefix}:PWR_DIN`);
  }
  if (boardType === 'mcm3') {
    if (safeId === 'tp2_zener_xy') {
      return hasNonProbeWireOn(wires, `${prefix}:Z_A`) || hasNonProbeWireOn(wires, `${prefix}:Z_C`);
    }
    return hasNonProbeWireOn(wires, `${prefix}:AC1`) || hasNonProbeWireOn(wires, `${prefix}:AC2`);
  }
  if (boardType === 'platine') {
    return (
      hasNonProbeWireOn(wires, `${prefix}:RV_TOP`) ||
      hasNonProbeWireOn(wires, `${prefix}:RC1_TOP`) ||
      hasNonProbeWireOn(wires, `${prefix}:VCC`) ||
      hasNonProbeWireOn(wires, `${prefix}:R1_TOP`) ||
      hasNonProbeWireOn(wires, `${prefix}:C1_IN`)
    );
  }
  return false;
}

/**
 * Detects an active short-circuit fault on the board so red fault animation & HUD
 * still display even after the PSU safety breaker trips powerOn to false!
 */
function detectBoardShort(boardType, jumpers, wires, prefix = '', montageId = '') {
  const safeId = montageId || '';
  const j = makeJumperChecker(jumpers, boardType, prefix);
  if (boardType === 'mcm1') {
    if (!hasNonProbeWireOn(wires, `${prefix}:PWR_DIN`)) return null;
    if (j('J38') && j('J39')) return 'J39';
    if (j('J38') && (j('J40') || j('J41')) && hasDirectWire(wires, `${prefix}:52`, `${prefix}:55`)) return '52_55';
    if (j('J38') && (j('J40') || j('J41')) && j('J43')) return 'J43';
    if ((j('J30') || j('J31')) && j('J37')) return 'J37';
  }
  if (boardType === 'mcm3') {
    const isGraetz = safeId === 'tp2_pont_graetz' || (j('J14') && j('J15') && j('J16') && j('J17'));
    if (isGraetz && j('J20') && hasNonProbeWireOn(wires, `${prefix}:AC1`) && hasNonProbeWireOn(wires, `${prefix}:AC2`)) {
      return 'J20_GRAETZ';
    }
  }
  return null;
}

/**
 * Filter capacitor branches: show AC ripple charge/discharge oscillation (ac: true)
 * rather than fake steady DC current flowing through a capacitor!
 * C1 & C3 require J27 closed (or series C2/C4) to complete their return to the bottom rail.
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
 * Builds LIVE progressive trace paths + blocked jumper rings + short-circuit paths.
 * Works even BEFORE the montage is complete so students see:
 *   1. Moving beads on any already-closed loop (honest physics!)
 *   2. Static golden potential glow (`staticOnly: true`) up to the exact open jumper/break
 *   3. Fast pulsing red beads (`COLOR_SHORT`) on short-circuits (even if breaker tripped!)
 */
function buildFlowPaths(boardType, jumpers = {}, montageId = '', instrumentId = '', wires = [], canTrace = false) {
  const safeId = montageId || '';
  const j = makeJumperChecker(jumpers, boardType, instrumentId);
  const paths = [];
  const blocked = [];
  const prefix = instrumentId || defaultPrefixForBoard(boardType);

  if (boardType === 'mcm1') {
    const isCircuitsII = safeId === 'tp1_superposition';
    const showC2 = isCircuitsII || j('J30') || j('J31') || j('J32') || j('J34') || j('J36');
    const showC3 = !isCircuitsII || j('J38') || j('J40') || j('J41');

    if (showC2) {
      if (!j('J30') && !j('J31') && isCircuitsII) {
        blocked.push([-0.212, 0.044], [-0.164, 0.032]);
      }
      if (j('J30') && !j('J31') && !j('J32')) {
        blocked.push([-0.164, 0.068]);
      }
      const feed45 = j('J31') || (j('J30') && j('J32'));
      const hasExt45_46 =
        (hasNonProbeWireOn(wires, `${prefix}:45`) || (j('J32') && hasNonProbeWireOn(wires, `${prefix}:44`))) &&
        (hasNonProbeWireOn(wires, `${prefix}:46`) || hasNonProbeWireOn(wires, `${prefix}:49`));
      if (feed45 && !j('J33') && !hasExt45_46) {
        // Place blocked ring on the (A) 45–46 ammeter gap, not on the forbidden J33 shunt
        blocked.push([-0.096, 0.018]);
      }
      if (feed45 && (j('J33') || hasExt45_46) && !j('J34') && !j('J36')) {
        blocked.push([-0.034, 0.034]);
      }

      if (canTrace) {
        const hasLoad = j('J34') || j('J36');
        const mainLoopClosed = feed45 && (j('J33') || hasExt45_46) && hasLoad;

        paths.push({
          pts: [[-0.212, 0.018], [-0.212, 0.044]],
          color: j('J30') ? COLOR_FEED : COLOR_POTENTIAL,
          staticOnly: !j('J30'),
        });

        if (j('J30')) {
          paths.push({ pts: [[-0.212, 0.044], [-0.212, 0.122]], color: COLOR_FEED });
          paths.push({ pts: [[-0.212, 0.122], [-0.212, 0.144], [-0.074, 0.144]], color: COLOR_GND });
          paths.push({
            pts: [[-0.200, 0.096], [-0.164, 0.096], [-0.164, 0.068]],
            color: mainLoopClosed ? COLOR_FEED : COLOR_POTENTIAL,
            staticOnly: !mainLoopClosed,
          });
          if (j('J32')) {
            paths.push({
              pts: [[-0.164, 0.068], [-0.164, 0.048], [-0.118, 0.048], [-0.118, 0.018]],
              color: mainLoopClosed ? COLOR_FEED : COLOR_POTENTIAL,
              staticOnly: !mainLoopClosed,
            });
          }
        }
        if (j('J31')) {
          paths.push({
            pts: [[-0.164, 0.018], [-0.164, 0.048], [-0.118, 0.048], [-0.118, 0.018]],
            color: mainLoopClosed ? COLOR_FEED : COLOR_POTENTIAL,
            staticOnly: !mainLoopClosed,
          });
        }

        if (feed45 && (j('J33') || hasExt45_46)) {
          if (j('J33')) {
            paths.push({
              pts: [[-0.118, 0.018], [-0.118, 0.048], [-0.074, 0.048], [-0.074, 0.018]],
              color: mainLoopClosed ? COLOR_FEED : COLOR_POTENTIAL,
              staticOnly: !mainLoopClosed,
            });
          }
          const topEndX = j('J36') ? 0.008 : -0.034;
          paths.push({
            pts: [[-0.074, 0.018], [topEndX, 0.018]],
            color: mainLoopClosed ? COLOR_FEED : COLOR_POTENTIAL,
            staticOnly: !mainLoopClosed,
          });

          if (j('J34')) {
            if (j('J35')) {
              paths.push({ pts: [[-0.034, 0.018], [-0.034, 0.086], [-0.052, 0.086], [-0.052, 0.112], [-0.014, 0.112]], color: COLOR_FEED });
            } else {
              paths.push({ pts: [[-0.034, 0.018], [-0.034, 0.112], [-0.014, 0.112]], color: COLOR_FEED });
            }
          }
          if (j('J36')) {
            paths.push({ pts: [[0.008, 0.018], [0.008, 0.112], [-0.014, 0.112]], color: COLOR_FEED });
          }
          if (hasLoad) {
            if (j('J37')) {
              paths.push({ pts: [[-0.014, 0.112], [0.016, 0.112], [0.016, 0.144], [-0.074, 0.144]], color: COLOR_SHORT, speed: 2.0 });
            } else {
              paths.push({ pts: [[-0.014, 0.112], [-0.014, 0.144], [-0.074, 0.144]], color: COLOR_GND });
            }
          }
        }
      }
    }

    if (showC3) {
      const isThevenin = safeId === 'tp1_thevenin';
      const isNorton = safeId === 'tp1_norton';
      const isExternalLoad = isThevenin || isNorton;
      const hasExt52_53 = hasNonProbeWireOn(wires, `${prefix}:52`) && hasNonProbeWireOn(wires, `${prefix}:53`);
      const hasDirect52_55 = hasDirectWire(wires, `${prefix}:52`, `${prefix}:55`);
      const hasTheveninLoad =
        hasWireToPrefix(wires, `${prefix}:52`, 'decade_psy_') &&
        hasWireToPrefix(wires, `${prefix}:55`, 'decade_psy_');
      const hasNortonLoad =
        !hasDirect52_55 &&
        hasNonProbeWireOn(wires, `${prefix}:52`) &&
        hasNonProbeWireOn(wires, `${prefix}:55`);

      if (!j('J38')) {
        blocked.push([0.078, 0.030]);
      } else if (j('J39')) {
        // Exact J39 jumper coordinate on MCM1: (0.078, 0.098)
        blocked.push([0.078, 0.098]);
      } else if (!j('J40') && !j('J41')) {
        blocked.push([0.158, 0.046]);
      } else if (!isExternalLoad && !j('J42') && !hasExt52_53 && !hasDirect52_55) {
        // Place blocked ring on the 52–53 ammeter gap (0.174, 0.086), not on forbidden J42
        blocked.push([0.174, 0.086]);
      }

      if (canTrace) {
        if (!j('J38')) {
          paths.push({ pts: [[0.078, 0.018], [0.078, 0.030]], color: COLOR_POTENTIAL, staticOnly: true });
        } else if (j('J39')) {
          // Exact J39 direct vertical short to GND at x = 0.078!
          paths.push({ pts: [[0.078, 0.018], [0.078, 0.148], [0.100, 0.148]], color: COLOR_SHORT, speed: 2.3 });
        } else {
          if (j('J41')) {
            paths.push({ pts: [[0.078, 0.018], [0.148, 0.018]], color: hasDirect52_55 ? COLOR_SHORT : COLOR_FEED, speed: hasDirect52_55 ? 2.2 : 1.0 });
            paths.push({ pts: [[0.148, 0.018], [0.200, 0.018]], color: COLOR_GND });
          }
          paths.push({ pts: [[0.078, 0.018], [0.078, 0.046], [0.120, 0.046]], color: COLOR_FEED });
          paths.push({ pts: [[0.120, 0.046], [0.120, 0.148], [0.100, 0.148]], color: COLOR_GND });

          const extLoopClosed =
            (j('J40') || j('J41')) &&
            (hasDirect52_55 ||
              (isThevenin && hasTheveninLoad) ||
              (isNorton && hasNortonLoad) ||
              (!isExternalLoad && (j('J42') || hasExt52_53)));

          paths.push({
            pts: [[0.120, 0.046], [0.158, 0.046]],
            color: hasDirect52_55 ? COLOR_SHORT : extLoopClosed ? COLOR_FEED : COLOR_POTENTIAL,
            staticOnly: !extLoopClosed,
            speed: hasDirect52_55 ? 2.2 : 1.0,
          });

          if (j('J40')) {
            paths.push({
              pts: [[0.158, 0.046], [0.174, 0.046], [0.174, 0.068]],
              color: hasDirect52_55 ? COLOR_SHORT : extLoopClosed ? COLOR_FEED : COLOR_POTENTIAL,
              staticOnly: !extLoopClosed,
              speed: hasDirect52_55 ? 2.2 : 1.0,
            });
          }
          if (j('J41')) {
            paths.push({
              pts: [
                [0.148, 0.018], [0.148, 0.005], [0.244, 0.005], [0.244, 0.046],
                [0.174, 0.046], [0.174, 0.068],
              ],
              color: hasDirect52_55 ? COLOR_SHORT : extLoopClosed ? COLOR_FEED : COLOR_POTENTIAL,
              staticOnly: !extLoopClosed,
              speed: hasDirect52_55 ? 2.2 : 1.0,
            });
          }
          if ((j('J40') || j('J41')) && (hasDirect52_55 || (isThevenin && hasTheveninLoad) || (isNorton && hasNortonLoad))) {
            paths.push({
              pts: [[0.146, 0.148], [0.100, 0.148]],
              color: hasDirect52_55 ? COLOR_SHORT : COLOR_GND,
              speed: hasDirect52_55 ? 2.2 : 1.0,
            });
          }

          if ((j('J40') || j('J41')) && !isExternalLoad && !hasDirect52_55 && (j('J42') || hasExt52_53)) {
            if (j('J42')) {
              paths.push({ pts: [[0.174, 0.068], [0.146, 0.068], [0.146, 0.104], [0.174, 0.104]], color: COLOR_FEED });
            }
            if (j('J43')) {
              paths.push({ pts: [[0.174, 0.104], [0.174, 0.114], [0.206, 0.114], [0.206, 0.148], [0.100, 0.148]], color: COLOR_SHORT, speed: 2.0 });
            } else {
              paths.push({ pts: [[0.174, 0.104], [0.174, 0.148], [0.100, 0.148]], color: COLOR_GND });
            }
          }
        }
      }
    }
  } else if (boardType === 'mcm3') {
    const isZener = safeId === 'tp2_zener_xy';
    if (isZener) {
      const hasZA = hasNonProbeWireOn(wires, `${prefix}:Z_A`);
      const hasZC = hasNonProbeWireOn(wires, `${prefix}:Z_C`);
      if (!j('J7')) blocked.push([-0.212, -0.046]);
      if (!j('J12')) blocked.push([-0.124, -0.038]);

      if (canTrace) {
        if (hasZA && hasZC && j('J7') && j('J12')) {
          paths.push({ pts: [[-0.236, -0.074], [-0.236, -0.046], [-0.188, -0.046], [-0.188, -0.074]], color: COLOR_AC, ac: true });
          paths.push({ pts: [[-0.188, -0.074], [-0.124, -0.074]], color: COLOR_AC, ac: true });
          paths.push({ pts: [[-0.124, -0.074], [-0.124, 0.058]], color: COLOR_DC, ac: true });
          paths.push({ pts: [[-0.124, 0.058], [-0.236, 0.058]], color: COLOR_GND, ac: true });
        } else if (hasZA) {
          paths.push({ pts: [[-0.236, -0.074], [-0.236, -0.046]], color: COLOR_POTENTIAL, staticOnly: true });
          if (j('J7')) {
            paths.push({ pts: [[-0.236, -0.046], [-0.188, -0.046], [-0.188, -0.074], [-0.124, -0.074]], color: COLOR_POTENTIAL, staticOnly: true });
          }
          if (j('J7') && j('J12') && !hasZC) {
            paths.push({ pts: [[-0.124, -0.074], [-0.124, 0.058], [-0.236, 0.058]], color: COLOR_POTENTIAL, staticOnly: true });
            blocked.push([-0.236, 0.058]);
          }
        }
      }
    } else {
      const hasAc1 = hasNonProbeWireOn(wires, `${prefix}:AC1`);
      const hasAc2 = hasNonProbeWireOn(wires, `${prefix}:AC2`);
      const isFullBridge = j('J14') && j('J15') && j('J16') && j('J17');
      const isGraetzMode = safeId === 'tp2_pont_graetz' || isFullBridge;
      const hasLoad = j('J29') || j('J30') || j('J31');
      const maxRx = j('J31') ? 0.266 : j('J30') ? 0.238 : 0.210;
      const hasExt7_8 = hasNonProbeWireOn(wires, `${prefix}:P7`) && hasNonProbeWireOn(wires, `${prefix}:P8`);
      const canCross7_8 = j('J28') || hasExt7_8;

      if (isGraetzMode && j('J20')) {
        blocked.push([0.066, 0.014]);
      }
      if (safeId === 'tp2_pont_graetz' && !isFullBridge) {
        if (!j('J14')) blocked.push([-0.014, -0.074]);
        if (!j('J15')) blocked.push([-0.014, 0.058]);
        if (!j('J16')) blocked.push([0.018, -0.074]);
        if (!j('J17')) blocked.push([0.018, 0.058]);
      } else if (!isFullBridge && !j('J14') && !j('J16') && !j('J18')) {
        blocked.push([-0.014, -0.074]);
      }
      if (!canCross7_8) blocked.push([0.186, -0.046]);
      if (!hasLoad) blocked.push([0.210, -0.026]);
      if (!isFullBridge && hasLoad && !j('J15') && !j('J17')) {
        if (!j('J20')) blocked.push([0.066, 0.014]);
        if (!j('J27')) blocked.push([0.130, 0.036]);
      }
      if ((j('C1') || j('C3')) && !j('J27') && !j('C2') && !j('C4')) {
        blocked.push([0.130, 0.036]);
      }

      if (canTrace && (hasAc1 || hasAc2)) {
        if (isGraetzMode && j('J20') && hasAc1 && hasAc2) {
          paths.push({
            pts: [[-0.044, 0.014], [0.066, 0.014], [0.130, 0.014], [0.130, 0.058], [0.018, 0.058], [0.018, 0.014]],
            color: COLOR_SHORT,
            speed: 2.3,
          });
        } else if (hasAc1 && hasAc2 && isFullBridge && hasLoad && canCross7_8) {
          paths.push({ pts: [[-0.044, -0.024], [-0.014, -0.024]], color: COLOR_AC, cycleMask: 1 });
          paths.push({ pts: [[-0.014, -0.024], [-0.014, -0.074], [0.018, -0.074]], color: COLOR_DC, cycleMask: 1 });
          paths.push({ pts: [[maxRx, 0.058], [0.018, 0.058], [0.018, 0.014], [-0.044, 0.014]], color: COLOR_GND, cycleMask: 1 });

          paths.push({ pts: [[-0.044, 0.014], [0.018, 0.014]], color: COLOR_AC, cycleMask: 2 });
          paths.push({ pts: [[0.018, 0.014], [0.018, -0.074]], color: COLOR_DC, cycleMask: 2 });
          paths.push({ pts: [[maxRx, 0.058], [-0.014, 0.058], [-0.014, -0.024], [-0.044, -0.024]], color: COLOR_GND, cycleMask: 2 });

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
        } else if (hasAc1 && hasAc2 && !isFullBridge && (j('J14') || j('J16') || j('J18')) && hasLoad && ((j('J20') && j('J27')) || j('J15') || j('J17')) && canCross7_8) {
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

          if (j('J20') && j('J27')) {
            paths.push({ pts: [[maxRx, 0.058], [0.130, 0.058], [0.130, 0.014], [0.066, 0.014]], color: COLOR_GND });
          }
          if (j('J15')) {
            paths.push({ pts: [[maxRx, 0.058], [-0.014, 0.058], [-0.014, -0.024]], color: COLOR_GND });
          }
          if (j('J17')) {
            paths.push({ pts: [[maxRx, 0.058], [0.018, 0.058], [0.018, 0.014]], color: COLOR_GND });
          }
        } else if (hasAc1) {
          paths.push({ pts: [[-0.044, -0.024], [-0.014, -0.024]], color: COLOR_POTENTIAL, staticOnly: true });
          const hasTopDiode = j('J14') || j('J16') || j('J18');
          if (hasTopDiode) {
            if (j('J14')) paths.push({ pts: [[-0.014, -0.024], [-0.014, -0.074]], color: COLOR_POTENTIAL, staticOnly: true });
            if (j('J16')) paths.push({ pts: [[0.018, 0.014], [0.018, -0.074]], color: COLOR_POTENTIAL, staticOnly: true });
            if (j('J18')) paths.push({ pts: [[0.050, -0.010], [0.050, -0.074]], color: COLOR_POTENTIAL, staticOnly: true });
            const startX = j('J14') ? -0.014 : j('J16') ? 0.018 : 0.050;
            paths.push({ pts: [[startX, -0.074], [0.114, -0.074]], color: COLOR_POTENTIAL, staticOnly: true });
            if (j('J24')) {
              paths.push({ pts: [[0.114, -0.074], [0.114, -0.046], [0.162, -0.046], [0.162, -0.074]], color: COLOR_POTENTIAL, staticOnly: true });
            } else {
              paths.push({ pts: [[0.114, -0.074], [0.162, -0.074]], color: COLOR_POTENTIAL, staticOnly: true });
            }
            if (canCross7_8) {
              if (j('J28')) {
                paths.push({ pts: [[0.162, -0.074], [0.162, -0.046], [0.210, -0.046], [0.210, -0.074]], color: COLOR_POTENTIAL, staticOnly: true });
              }
              if (hasLoad) {
                if (j('J29')) paths.push({ pts: [[0.210, -0.074], [0.210, 0.058]], color: COLOR_POTENTIAL, staticOnly: true });
                if (j('J30')) paths.push({ pts: [[0.210, -0.074], [0.238, -0.074], [0.238, 0.058]], color: COLOR_POTENTIAL, staticOnly: true });
                if (j('J31')) paths.push({ pts: [[0.210, -0.074], [0.266, -0.074], [0.266, 0.058]], color: COLOR_POTENTIAL, staticOnly: true });
                if (!hasAc2) blocked.push([-0.044, 0.014]);
              }
            }
          }
        }
      }
    }
  } else if (boardType === 'platine' && canTrace) {
    const isAmp = safeId === 'tp3_amplificateur_ec';
    const hasGnd = hasNonProbeWireOn(wires, `${prefix}:GND`) || hasNonProbeWireOn(wires, `${prefix}:GND_L`);
    if (isAmp) {
      const hasVcc = hasNonProbeWireOn(wires, `${prefix}:VCC`) || hasNonProbeWireOn(wires, `${prefix}:R1_TOP`);
      const hasBaseBridge = hasDirectWire(wires, `${prefix}:C1_OUT`, `${prefix}:B`);
      const hasCollBridge = hasDirectWire(wires, `${prefix}:RC_OUT`, `${prefix}:C`);
      const hasEmitBridge = hasDirectWire(wires, `${prefix}:E`, `${prefix}:RE_TOP`);
      const hasOutBridge = hasDirectWire(wires, `${prefix}:C`, `${prefix}:C2_IN`);
      const hasLoadBridge = hasDirectWire(wires, `${prefix}:VS_OUT`, `${prefix}:RL_TOP`);
      const hasGbf = hasNonProbeWireOn(wires, `${prefix}:C1_IN`);
      const hasCeBypass = hasNonProbeWireOn(wires, `${prefix}:CE_TOP`);

      if (hasVcc && hasGnd) {
        // R1/R2 divider always conducts as soon as +Vcc and GND are connected
        paths.push({ pts: [[0.184, -0.104], [-0.094, -0.104], [-0.094, 0.012]], color: COLOR_FEED, speed: 0.65, scale: 0.88 });
        paths.push({ pts: [[-0.094, 0.012], [-0.094, 0.114], [0.184, 0.114]], color: COLOR_GND, speed: 0.75, scale: 0.88 });

        const dcTransistorClosed = hasBaseBridge && hasCollBridge && hasEmitBridge;
        if (dcTransistorClosed) {
          paths.push({ pts: [[0.184, -0.104], [0.018, -0.104], [0.018, -0.046]], color: COLOR_DC, speed: 1.35, scale: 1.15 });
          paths.push({ pts: [[0.046, -0.012], [0.042, 0.012], [0.046, 0.038]], color: COLOR_DC, speed: 1.35, scale: 1.15 });
          paths.push({ pts: [[0.076, 0.062], [0.076, 0.114], [0.184, 0.114]], color: COLOR_GND, speed: 1.2 });
        } else {
          paths.push({ pts: [[0.184, -0.104], [0.018, -0.104], [0.018, -0.046]], color: COLOR_POTENTIAL, staticOnly: true });
          if (!hasBaseBridge) blocked.push([0.008, 0.012]);
          if (!hasCollBridge) blocked.push([0.018, -0.046]);
          if (!hasEmitBridge) blocked.push([0.046, 0.038]);
        }

        if (hasGbf && dcTransistorClosed) {
          paths.push({ pts: [[-0.148, 0.012], [-0.094, 0.012]], color: COLOR_SIG, ac: true, speed: 1.25 });
          if (hasOutBridge) {
            paths.push({ pts: [[0.108, -0.004], [0.184, -0.004]], color: COLOR_SIG, ac: true, speed: 1.35, scale: 1.15 });
            if (hasLoadBridge) {
              paths.push({ pts: [[0.184, 0.062], [0.184, 0.114]], color: COLOR_SIG, ac: true, speed: 1.2 });
            }
          }
          if (hasCeBypass) {
            paths.push({ pts: [[0.076, 0.062], [0.130, 0.062], [0.130, 0.114]], color: COLOR_SIG, ac: true, speed: 1.3, scale: 0.95 });
          }
        }
      } else if (hasVcc && !hasGnd) {
        paths.push({ pts: [[0.184, -0.104], [-0.094, -0.104]], color: COLOR_POTENTIAL, staticOnly: true });
        blocked.push([0.184, 0.114]);
      }
    } else {
      // Statique EC: Base loop (+EB -> RV -> µA -> RB -> B -> E -> GND) & Collector loop (+EC -> RC1 -> mA -> C -> E -> GND)
      const hasEb = hasNonProbeWireOn(wires, `${prefix}:RV_TOP`);
      const hasIbMeter = hasNonProbeWireOn(wires, `${prefix}:RV_OUT`) && hasNonProbeWireOn(wires, `${prefix}:RB_IN`);
      const hasEc =
        hasNonProbeWireOn(wires, `${prefix}:RC1_TOP`) ||
        hasNonProbeWireOn(wires, `${prefix}:VCC`) ||
        hasNonProbeWireOn(wires, `${prefix}:R1_TOP`);
      const hasIcMeter = hasNonProbeWireOn(wires, `${prefix}:RC1_OUT`) && hasNonProbeWireOn(wires, `${prefix}:C`);
      const hasEmitToGnd =
        hasDirectWire(wires, `${prefix}:E`, `${prefix}:GND`) ||
        hasDirectWire(wires, `${prefix}:E`, `${prefix}:GND_L`) ||
        hasNonProbeWireOn(wires, `${prefix}:E`);

      if (hasEb) {
        const baseClosed = hasIbMeter && hasEmitToGnd && hasGnd;
        paths.push({ pts: [[-0.148, -0.104], [-0.148, -0.040]], color: baseClosed ? COLOR_FEED : COLOR_POTENTIAL, speed: 0.65, scale: 0.88, staticOnly: !baseClosed });
        if (!hasIbMeter) blocked.push([-0.148, -0.040]);
        if (baseClosed) {
          paths.push({ pts: [[-0.054, 0.012], [0.008, 0.012], [0.036, 0.012]], color: COLOR_FEED, speed: 0.65, scale: 0.88 });
        }
      }
      if (hasEc) {
        const collClosed = hasIcMeter && hasEmitToGnd && hasGnd;
        paths.push({ pts: [[0.018, -0.104], [0.062, -0.104], [0.062, -0.046]], color: collClosed ? COLOR_DC : COLOR_POTENTIAL, speed: 1.35, scale: 1.15, staticOnly: !collClosed });
        if (!hasIcMeter) blocked.push([0.062, -0.046]);
        if (collClosed) {
          paths.push({ pts: [[0.046, -0.012], [0.042, 0.012], [0.046, 0.038]], color: COLOR_DC, speed: 1.35, scale: 1.15 });
        }
      }
      if ((hasEb || hasEc) && (!hasEmitToGnd || !hasGnd)) {
        blocked.push([0.046, 0.038]);
      } else if ((hasEb && hasIbMeter) || (hasEc && hasIcMeter)) {
        paths.push({ pts: [[0.046, 0.038], [0.046, 0.114], [0.184, 0.114]], color: COLOR_GND, speed: 1.1 });
      }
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
 * Plain-French LIVE explanation of the current path, exact blocking point, or short-circuit
 * — works even BEFORE the full montage is completed (and even when breaker trips on a short!).
 */
export function describeCurrentFlow({
  montageId = '',
  jumpers = {},
  powerOn = false,
  simulationActive = false,
  activeInstrumentIds = [],
  wires = [],
}) {
  const safeId = montageId || '';
  const safeIds = Array.isArray(activeInstrumentIds) ? activeInstrumentIds : [];
  const hasMcm3 = safeIds.some((id) => typeof id === 'string' && id.startsWith('module_mcm3'));
  const hasMcm1 = safeIds.some((id) => typeof id === 'string' && id.startsWith('module_mcm1'));
  const hasPlatine = safeIds.some((id) => typeof id === 'string' && id.startsWith('platine_transistor'));

  const boardType =
    safeId.startsWith('tp2_') || (!safeId && hasMcm3)
      ? 'mcm3'
      : safeId.startsWith('tp3_') || (!safeId && hasPlatine)
        ? 'platine'
        : hasMcm1 || safeId.startsWith('tp1_')
          ? 'mcm1'
          : '';

  if (!boardType) {
    return { status: 'preview', text: 'Ajoutez une carte (MCM1, MCM3 ou Platine BJT) pour visualiser le courant.' };
  }

  const prefix = defaultPrefixForBoard(boardType, safeIds);
  const activeShort = detectBoardShort(boardType, jumpers, wires, prefix, safeId);

  // Show short-circuit diagnosis EVEN if the PSU breaker tripped powerOn to false!
  if (activeShort) {
    if (activeShort === 'J39') return { status: 'short', text: 'Court-circuit sur J39 ! Ouvrez J39 immédiatement (disjoncteur déclenché).' };
    if (activeShort === '52_55') return { status: 'short', text: 'Court-circuit direct 52↔55 ! Retirez ce fil (passez par l’ampèremètre ou R4+R3).' };
    if (activeShort === 'J43') return { status: 'short', text: 'Court-circuit sur J43 (shunt R22) ! Ouvrez J43.' };
    if (activeShort === 'J37') return { status: 'short', text: 'Court-circuit sur J37 (shunt R18) ! Ouvrez J37.' };
    if (activeShort === 'J20_GRAETZ') return { status: 'short', text: 'Court-circuit sur J20 ! En Pont de Graetz, J20 DOIT rester OUVERT.' };
  }

  if (!powerOn) {
    return {
      status: 'preview',
      text: 'Alim OFF — allumez l’alimentation / GBF pour voir le courant en direct pendant le câblage.',
    };
  }

  const j = makeJumperChecker(jumpers, boardType, prefix);
  const pendingSuffix = simulationActive && safeId ? '' : ' (boucle active — terminez les appareils de mesure pour valider)';

  if (boardType === 'mcm3') {
    if (safeId === 'tp2_zener_xy') {
      const hasZA = hasNonProbeWireOn(wires, `${prefix}:Z_A`);
      const hasZC = hasNonProbeWireOn(wires, `${prefix}:Z_C`);
      if (!hasZA) {
        return { status: 'blocked', text: 'Entrée GBF manquante : reliez GBF OUT (rouge) → Borne 1 (A).' };
      }
      if (!j('J7')) return { status: 'blocked', text: 'Potentiel bloqué à J7 : fermez J7 pour relier la borne 1 (GBF) vers la Zener.' };
      if (!j('J12')) return { status: 'blocked', text: 'Potentiel bloqué à J12 : fermez J12 pour connecter la diode Zener Z1 (6.2V).' };
      if (!hasZC) {
        return { status: 'blocked', text: 'Retour GBF manquant : reliez GBF GND (noir) → Borne 4 (C).' };
      }
      return { status: 'flowing', text: `GBF 20Vpp → Borne 1 (A) → J7 → J12 → Zener Z1 (6.2V) → retour Borne 4 (C)${pendingSuffix}` };
    }

    const hasAc1 = hasNonProbeWireOn(wires, `${prefix}:AC1`);
    const hasAc2 = hasNonProbeWireOn(wires, `${prefix}:AC2`);
    if (!hasAc1) return { status: 'blocked', text: 'Entrée GBF manquante : reliez GBF OUT (rouge) → MCM3 (AC1).' };

    const loadNames = [];
    if (j('J29')) loadNames.push('R2 1k (J29)');
    if (j('J30')) loadNames.push('R3 10k (J30)');
    if (j('J31')) loadNames.push('R4 2.2k (J31)');
    const loadLabel = loadNames.length ? loadNames.join(' + ') : null;
    const canCross7_8 = j('J28') || (hasNonProbeWireOn(wires, `${prefix}:P7`) && hasNonProbeWireOn(wires, `${prefix}:P8`));

    const hasTopCap = j('C1') || j('C3');
    const filterCaps = [];
    if (j('C1') && (j('J27') || j('C2') || j('C4'))) filterCaps.push('C1 10µF');
    if (j('C2') && hasTopCap && !j('J27')) filterCaps.push('C2 10µF');
    if (j('C3') && (j('J27') || j('C2') || j('C4'))) filterCaps.push('C3 100µF');
    if (j('C4') && hasTopCap && !j('J27')) filterCaps.push('C4 100µF');
    if (j('C5')) filterCaps.push('C5 470µF');
    const filterNote = filterCaps.length ? ` · Filtrage ${filterCaps.join('+')}` : '';
    const bridgeNote = `${j('J24') ? 'J24 shunt L, ' : ''}${j('J28') ? 'J28 shunt 7–8' : 'liaison 7–8'}`;

    if (safeId === 'tp2_pont_graetz' || (j('J14') && j('J15') && j('J16') && j('J17'))) {
      if (!(j('J14') && j('J15') && j('J16') && j('J17'))) {
        return { status: 'blocked', text: 'Pont incomplet : fermez les 4 diodes J14, J15, J16 et J17.' };
      }
      if (!canCross7_8) return { status: 'blocked', text: 'Potentiel bloqué à J28 : fermez J28 (shunt 7–8) pour alimenter R2.' };
      if (!loadLabel) return { status: 'blocked', text: 'Potentiel bloqué avant la charge : fermez J29 pour relier R2 (1k).' };
      if (!hasAc2) return { status: 'blocked', text: 'Retour GBF manquant : reliez GBF GND (noir) → MCM3 (AC2).' };
      return {
        status: 'flowing',
        text: `Alt + : AC1→D3→${loadLabel}→D6  |  Alt − : AC2→D5→${loadLabel}→D4 (${bridgeNote}${filterNote})${pendingSuffix}`,
      };
    }

    const topDiode = j('J14') ? 'D3 (J14)' : j('J16') ? 'D5 (J16)' : j('J18') ? 'D7 (J18)' : null;
    const retJmp = j('J20') ? 'J20' : j('J17') ? 'J17' : j('J15') ? 'J15' : null;
    if (!topDiode) return { status: 'blocked', text: 'Potentiel bloqué à AC1 : fermez J14 (Diode D3) pour redresser le signal.' };
    if (!canCross7_8) return { status: 'blocked', text: 'Potentiel bloqué à J28 : fermez J28 (shunt 7–8) pour atteindre R2.' };
    if (!loadLabel) return { status: 'blocked', text: 'Potentiel bloqué avant R2 : fermez J29 pour relier la charge R2 (1k).' };
    if (!retJmp) return { status: 'blocked', text: 'Retour masse ouvert : fermez J20 pour boucler R2− vers AC2.' };
    if (!hasAc2) return { status: 'blocked', text: 'Retour GBF manquant : reliez GBF GND (noir) → MCM3 (AC2).' };
    return {
      status: 'flowing',
      text: `GBF(AC1) → ${topDiode} → rail + (${bridgeNote}) → ${loadLabel} → retour ${retJmp} → AC2${filterNote}${pendingSuffix}`,
    };
  }

  if (boardType === 'mcm1') {
    if (!hasNonProbeWireOn(wires, `${prefix}:PWR_DIN`)) {
      return { status: 'blocked', text: 'Câble DIN manquant : reliez Alim PS1 (DIN) → MCM1 (POWER).' };
    }
    if (safeId === 'tp1_superposition') {
      if (!j('J30') && !j('J31')) return { status: 'blocked', text: 'Potentiel bloqué à J30 : fermez J30 pour alimenter RV5.' };
      if (j('J30') && !j('J31') && !j('J32')) return { status: 'blocked', text: 'Potentiel bloqué à J32 : fermez J32 (curseur RV5 → borne 45).' };
      const hasExt45_46 =
        (hasNonProbeWireOn(wires, `${prefix}:45`) || (j('J32') && hasNonProbeWireOn(wires, `${prefix}:44`))) &&
        (hasNonProbeWireOn(wires, `${prefix}:46`) || hasNonProbeWireOn(wires, `${prefix}:49`));
      if (!j('J33') && !hasExt45_46) return { status: 'blocked', text: 'Circuit ouvert entre 45 et 46 : câblez l’ampèremètre PHYWE mA entre 45 et 46.' };
      if (!j('J34') && !j('J36')) return { status: 'blocked', text: 'Potentiel bloqué avant R15/R16 : fermez J34 (R15) et J36 (R16).' };
      const mid45 = j('J33') ? 'J33 (shunt A)' : '45–(A)–46';
      return {
        status: 'flowing',
        text: `+12V → ${j('J31') ? 'J31' : 'J30→RV5→J32'} → ${mid45} → ${j('J34') ? 'J34(R15)' : ''}${j('J34') && j('J36') ? '+' : ''}${j('J36') ? 'J36(R16)' : ''} → Masse${pendingSuffix}`,
      };
    }

    if (!j('J38')) return { status: 'blocked', text: 'Potentiel bloqué à J38 : fermez J38 (+12V → R19).' };
    if (!j('J40') && !j('J41')) return { status: 'blocked', text: 'R19→R20 actif, mais sortie bloquée à J40 : fermez J40 vers la borne 52.' };
    const feedJmp = j('J40') ? 'J40' : 'J41';
    if (safeId === 'tp1_thevenin') {
      const hasDecade =
        hasWireToPrefix(wires, `${prefix}:52`, 'decade_psy_') &&
        hasWireToPrefix(wires, `${prefix}:55`, 'decade_psy_');
      if (!hasDecade) {
        return { status: 'blocked', text: 'Potentiel arrivé en 52 (A) : reliez les boîtes PSY R4+R3 (et le voltmètre) entre 52 et 55.' };
      }
      return { status: 'flowing', text: `+12V → J38 → R19–R20–R21 → ${feedJmp} → 52 (A) → Boîtes PSY R4+R3 → 55 (B)${pendingSuffix}` };
    }
    if (safeId === 'tp1_norton') {
      if (!hasNonProbeWireOn(wires, `${prefix}:52`) || !hasNonProbeWireOn(wires, `${prefix}:55`)) {
        return { status: 'blocked', text: 'Potentiel arrivé en 52 (A) : reliez l’ampèremètre IN entre 52 et 55.' };
      }
      return { status: 'flowing', text: `+12V → J38 → R19–R20–R21 → ${feedJmp} → 52 (A) → Ampèremètre IN → 55 (B)${pendingSuffix}` };
    }
    const hasExt52_53 = hasNonProbeWireOn(wires, `${prefix}:52`) && hasNonProbeWireOn(wires, `${prefix}:53`);
    if (!j('J42') && !hasExt52_53) {
      return { status: 'blocked', text: 'Potentiel bloqué en 52 : câblez l’ampèremètre PHYWE mA entre 52 et 53 pour alimenter R22.' };
    }
    const mid = j('J42') ? 'J42 (shunt A)' : '52–(A)–53';
    return { status: 'flowing', text: `+12V → J38 → R19–R20–R21 → ${feedJmp} → ${mid} → R22 → Masse 55${pendingSuffix}` };
  }

  // Platine BJT (TP3)
  const hasGnd = hasNonProbeWireOn(wires, `${prefix}:GND`) || hasNonProbeWireOn(wires, `${prefix}:GND_L`);
  if (safeId === 'tp3_amplificateur_ec') {
    const hasVcc = hasNonProbeWireOn(wires, `${prefix}:VCC`) || hasNonProbeWireOn(wires, `${prefix}:R1_TOP`);
    if (!hasVcc) return { status: 'blocked', text: 'Alimentation manquante : reliez +12V → Platine (+Vcc).' };
    if (!hasGnd) return { status: 'blocked', text: 'Retour masse manquant : reliez Alim (−) → Platine (GND).' };
    if (!hasDirectWire(wires, `${prefix}:C1_OUT`, `${prefix}:B`)) {
      return { status: 'blocked', text: 'Pont R1/R2 actif, mais Base ouverte : reliez C1 → B.' };
    }
    if (!hasDirectWire(wires, `${prefix}:RC_OUT`, `${prefix}:C`)) {
      return { status: 'blocked', text: 'Collecteur ouvert : reliez RC → C.' };
    }
    if (!hasDirectWire(wires, `${prefix}:E`, `${prefix}:RE_TOP`)) {
      return { status: 'blocked', text: 'Émetteur ouvert : reliez E → RE.' };
    }
    const hasGbf = hasNonProbeWireOn(wires, `${prefix}:C1_IN`);
    const acNote = hasGbf ? ' · Violet AC : GBF → C1 → B → C2 → RL' : ' (polarisation DC active — ajoutez GBF → Ve pour le signal AC)';
    return {
      status: 'flowing',
      text: `Jaune : Pont R1/R2 · Vert IC : +VCC → RC → C–E → RE → GND${acNote}${pendingSuffix}`,
    };
  }
  const hasEb = hasNonProbeWireOn(wires, `${prefix}:RV_TOP`);
  const hasEc =
    hasNonProbeWireOn(wires, `${prefix}:RC1_TOP`) ||
    hasNonProbeWireOn(wires, `${prefix}:VCC`) ||
    hasNonProbeWireOn(wires, `${prefix}:R1_TOP`);
  const hasIbMeter = hasNonProbeWireOn(wires, `${prefix}:RV_OUT`) && hasNonProbeWireOn(wires, `${prefix}:RB_IN`);
  const hasIcMeter = hasNonProbeWireOn(wires, `${prefix}:RC1_OUT`) && hasNonProbeWireOn(wires, `${prefix}:C`);
  const hasEmitToGnd = hasNonProbeWireOn(wires, `${prefix}:E`);

  if (!hasEb && !hasEc) return { status: 'blocked', text: 'Alimentations manquantes : câblez +EB → RV+ et +EC → +EC (Platine).' };
  if (!hasGnd || !hasEmitToGnd) {
    return { status: 'blocked', text: 'Retour masse émetteur manquant : reliez E → GND et les masses des alimentations.' };
  }
  if (hasEb && !hasIbMeter) {
    return { status: 'blocked', text: 'Potentiel bloqué après RV : câblez le microampèremètre µA entre RV et RB.' };
  }
  if (hasEc && !hasIcMeter) {
    return { status: 'blocked', text: 'Potentiel bloqué après RC1 : câblez le milliampèremètre mA entre RC1 et C.' };
  }
  return {
    status: 'flowing',
    text: `Jaune IB (µA) : +EB → RV → RB → B–E · Vert IC (mA) : +EC → RC1 → C–E → GND${pendingSuffix}`,
  };
}

/**
 * High-performance, physics-accurate 2-draw-call WebGL Current Flow overlay.
 * - Traces LIVE whenever `powerOn` is ON and board has power (OR when a short-circuit tripped the breaker!).
 * - Static ribbons (`staticOnly`) show reachable voltage up to breaks; moving beads only on closed loops!
 * - Zero React re-renders during Graetz half-cycle switching (toggles instance scales in-place).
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

  const prefix = instrumentId || defaultPrefixForBoard(boardType);
  const canTrace = useMemo(() => {
    const activeShort = detectBoardShort(boardType, jumpers, wires, prefix, montageId);
    if (activeShort) return true;
    return Boolean(powerOn && hasBoardPower(boardType, wires, prefix, montageId));
  }, [powerOn, boardType, jumpers, wires, prefix, montageId]);

  const { paths, blocked } = useMemo(
    () => buildFlowPaths(boardType, jumpers, montageId, instrumentId, wires, canTrace),
    [boardType, jumpers, montageId, instrumentId, wires, canTrace]
  );

  const { ribbons, beads, hasCycleSplit } = useMemo(() => {
    const ribbonList = [];
    const beadList = [];
    const spacing = 0.048;
    let cycleSplit = false;

    for (const path of paths) {
      const { pts, color, ac = false, speed = 1.0, scale = 1.0, cycleMask = 0, staticOnly = false } = path;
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
      if (staticOnly || totalLen < 0.005) continue;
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

  useFrame((state, delta) => {
    if (!canTrace || beads.length === 0 || document.hidden) return;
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

  useEffect(() => {
    if (!canTrace || beads.length === 0) return undefined;
    lastSwitchRef.current = performance.now();
    invalidate();
    const onVis = () => {
      if (!document.hidden) invalidate();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [canTrace, beads.length, invalidate]);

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
