import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

const STACK_OFFSET_Y = 0.015;
const NO_RAYCAST = () => null;
const PREVIEW_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.10);
const PREVIEW_SEGMENTS = 20;

// 2D Tabletop Grid for orthogonal A* routing (2cm cells across expanded bench footprint)
const GRID_MIN_X = -0.88;
const GRID_MAX_X = 0.88;
const GRID_MIN_Z = -0.40;
const GRID_MAX_Z = 0.50;
const CELL = 0.02;
const COLS = Math.round((GRID_MAX_X - GRID_MIN_X) / CELL) + 1;
const ROWS = Math.round((GRID_MAX_Z - GRID_MIN_Z) / CELL) + 1;

const toCol = (x) => Math.max(0, Math.min(COLS - 1, Math.round((x - GRID_MIN_X) / CELL)));
const toRow = (z) => Math.max(0, Math.min(ROWS - 1, Math.round((z - GRID_MIN_Z) / CELL)));
const toX = (c) => GRID_MIN_X + c * CELL;
const toZ = (r) => GRID_MIN_Z + r * CELL;

/**
 * Finds the nearest unblocked tabletop grid cell to (startCol, startRow).
 */
function nearestFreeCell(c0, r0, tc, tr, blocked) {
  if (!blocked[r0 * COLS + c0]) return [c0, r0];
  let best = null;
  let bestScore = Infinity;
  for (let rad = 1; rad <= 16; rad++) {
    for (let dr = -rad; dr <= rad; dr++) {
      for (let dc = -rad; dc <= rad; dc++) {
        if (Math.abs(dr) !== rad && Math.abs(dc) !== rad) continue;
        const c = c0 + dc;
        const r = r0 + dr;
        if (c < 0 || c >= COLS || r < 0 || r >= ROWS) continue;
        if (!blocked[r * COLS + c]) {
          const dStart = Math.hypot(dc, dr);
          const dTarget = Math.hypot(tc - c, tr - r);
          const score = dStart * 1.15 + dTarget * 0.55;
          if (score < bestScore) {
            bestScore = score;
            best = [c, r];
          }
        }
      }
    }
    if (best && rad >= 6) break;
  }
  return best || [c0, r0];
}

/**
 * Fast orthogonal 2D A* router on the white lab tabletop.
 * Uses 2.4cm obstacle padding so narrow alleys remain open while parallel lane shifts stay clear.
 */
function routeFlatTabletopAStar(startX, startZ, endX, endZ, obstacles) {
  const blocked = new Uint8Array(COLS * ROWS);
  const pad = 0.024;

  for (const obs of obstacles) {
    const c1 = toCol(obs.minX - pad);
    const c2 = toCol(obs.maxX + pad);
    const r1 = toRow(obs.minZ - pad);
    const r2 = toRow(obs.maxZ + pad);
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        blocked[r * COLS + c] = 1;
      }
    }
  }

  const sCol0 = toCol(startX), sRow0 = toRow(startZ);
  const eCol0 = toCol(endX), eRow0 = toRow(endZ);
  const [sc, sr] = nearestFreeCell(sCol0, sRow0, eCol0, eRow0, blocked);
  const [ec, er] = nearestFreeCell(eCol0, eRow0, sCol0, sRow0, blocked);

  const total = COLS * ROWS;
  const gScore = new Float32Array(total).fill(1e9);
  const cameFrom = new Int32Array(total).fill(-1);
  const cameDir = new Int8Array(total).fill(-1);
  const closed = new Uint8Array(total);

  const startIdx = sr * COLS + sc;
  const endIdx = er * COLS + ec;
  gScore[startIdx] = 0;

  const heapIdx = [startIdx];
  const heapF = [Math.abs(ec - sc) + Math.abs(er - sr)];

  const push = (idx, f) => {
    let i = heapIdx.length;
    heapIdx.push(idx);
    heapF.push(f);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= heapF[i]) break;
      [heapIdx[p], heapIdx[i]] = [heapIdx[i], heapIdx[p]];
      [heapF[p], heapF[i]] = [heapF[i], heapF[p]];
      i = p;
    }
  };

  const pop = () => {
    const top = heapIdx[0];
    const lastI = heapIdx.pop();
    const lastF = heapF.pop();
    if (heapIdx.length > 0) {
      heapIdx[0] = lastI;
      heapF[0] = lastF;
      let i = 0;
      const n = heapIdx.length;
      while (true) {
        let l = i * 2 + 1;
        let r = l + 1;
        let s = i;
        if (l < n && heapF[l] < heapF[s]) s = l;
        if (r < n && heapF[r] < heapF[s]) s = r;
        if (s === i) break;
        [heapIdx[i], heapIdx[s]] = [heapIdx[s], heapIdx[i]];
        [heapF[i], heapF[s]] = [heapF[s], heapF[i]];
        i = s;
      }
    }
    return top;
  };

  const DIRS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let found = false;
  while (heapIdx.length > 0) {
    const cur = pop();
    if (cur === endIdx) {
      found = true;
      break;
    }
    if (closed[cur]) continue;
    closed[cur] = 1;

    const cc = cur % COLS;
    const cr = (cur / COLS) | 0;
    const prevD = cameDir[cur];

    for (let d = 0; d < 4; d++) {
      const nc = cc + DIRS[d][0];
      const nr = cr + DIRS[d][1];
      if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
      const nIdx = nr * COLS + nc;
      if (closed[nIdx] || blocked[nIdx]) continue;

      const turnCost = prevD !== -1 && prevD !== d ? 0.65 : 0;
      const tentativeG = gScore[cur] + 1 + turnCost;
      if (tentativeG < gScore[nIdx]) {
        gScore[nIdx] = tentativeG;
        cameFrom[nIdx] = cur;
        cameDir[nIdx] = d;
        push(nIdx, tentativeG + Math.abs(ec - nc) + Math.abs(er - nr));
      }
    }
  }

  if (!found) {
    return {
      found: false,
      corners: [
        [toX(sc), toZ(sr)],
        [toX(ec), toZ(er)],
      ],
    };
  }

  const raw = [];
  let cur = endIdx;
  while (cur !== -1) {
    raw.push([toX(cur % COLS), toZ((cur / COLS) | 0)]);
    cur = cameFrom[cur];
  }
  raw.reverse();

  if (raw.length <= 2) return { found: true, corners: raw };
  const corners = [raw[0]];
  for (let i = 1; i < raw.length - 1; i++) {
    const prev = corners[corners.length - 1];
    const curr = raw[i];
    const next = raw[i + 1];
    const dx1 = Math.sign(curr[0] - prev[0]);
    const dz1 = Math.sign(curr[1] - prev[1]);
    const dx2 = Math.sign(next[0] - curr[0]);
    const dz2 = Math.sign(next[1] - curr[1]);
    if (dx1 !== dx2 || dz1 !== dz2) {
      corners.push(curr);
    }
  }
  corners.push(raw[raw.length - 1]);
  return { found: true, corners };
}

/**
 * Builds a zero-clipping 3D cable curve:
 * - Horizontal sockets (front-panel / side DIN) exit straight outward (+3.6cm) BEFORE dropping.
 * - Top/PCB sockets lift straight UP above their instrument height, glide horizontally to the
 *   nearest free tabletop edge ABOVE the device, and ONLY THEN drop to benchY outside the hitbox.
 * - If A* finds no tabletop alley (e.g., tightly packed sandbox), routes cleanly overhead.
 */
function buildCleanTabletopCurve({
  fromPos,
  toPos,
  fromExitDir = [0, 1, 0],
  toExitDir = [0, 1, 0],
  fromObsHeight = 0.04,
  toObsHeight = 0.04,
  cableIndex = 0,
  fromStack = 0,
  toStack = 0,
  obstacles = [],
  isDin = false,
  fromInstId = null,
  toInstId = null,
}) {
  const fDir = new THREE.Vector3(...fromExitDir).normalize();
  const tDir = new THREE.Vector3(...toExitDir).normalize();

  const start = new THREE.Vector3(fromPos[0], fromPos[1], fromPos[2]).addScaledVector(
    fDir,
    fromStack * STACK_OFFSET_Y
  );
  const end = new THREE.Vector3(toPos[0], toPos[1], toPos[2]).addScaledVector(
    tDir,
    toStack * STACK_OFFSET_Y
  );

  const isFromHoriz = Math.abs(fDir.y) < 0.5;
  const isToHoriz = Math.abs(tDir.y) < 0.5;

  // Special clean overhead umbilical arc for the real PS1 Side-DIN -> Board POWER DIN cord!
  if (isDin) {
    const outA = start.clone().addScaledVector(fDir, 0.055);
    const outB = end.clone().add(new THREE.Vector3(0.032, 0.048, -0.012));
    const mid = new THREE.Vector3(
      Math.max(outA.x, outB.x) + 0.035,
      Math.max(outA.y, outB.y) + 0.02,
      (outA.z + outB.z) * 0.5
    );
    const curve = new THREE.CatmullRomCurve3(
      [start, outA, mid, outB, end],
      false,
      'centripetal',
      0.45
    );
    return { curve, midPoint: mid };
  }

  // Same-board jumper cables use a crisp low overhead bridge
  const isSameBoard = Boolean(fromInstId && toInstId && fromInstId === toInstId);
  if (isSameBoard && !isFromHoriz && !isToHoriz) {
    const exitA = start.clone().add(new THREE.Vector3(0, 0.026, 0));
    const exitB = end.clone().add(new THREE.Vector3(0, 0.026, 0));
    const mid = start.clone().lerp(end, 0.5);
    mid.y = Math.max(start.y, end.y) + 0.044;
    const curve = new THREE.CatmullRomCurve3([start, exitA, mid, exitB, end], false, 'centripetal', 0.4);
    return { curve, midPoint: mid };
  }

  // Compute safe exit anchor for A* start/end
  const liftStagger = (cableIndex % 6) * 0.0055;
  const exitA = isFromHoriz
    ? start.clone().addScaledVector(fDir, 0.036)
    : new THREE.Vector3(start.x, Math.max(start.y + 0.018, fromObsHeight + 0.016) + liftStagger, start.z);
  const exitB = isToHoriz
    ? end.clone().addScaledVector(tDir, 0.036)
    : new THREE.Vector3(end.x, Math.max(end.y + 0.018, toObsHeight + 0.016) + liftStagger, end.z);

  const { found, corners } = routeFlatTabletopAStar(exitA.x, exitA.z, exitB.x, exitB.z, obstacles);

  // If no flat alley exists, route cleanly overhead above all instruments instead of clipping through them
  if (!found) {
    const maxObsH = obstacles.reduce((m, o) => Math.max(m, o.height || 0.12), Math.max(fromObsHeight, toObsHeight));
    const archY = Math.max(exitA.y, exitB.y, maxObsH + 0.04) + (cableIndex % 5) * 0.007;
    const midA = new THREE.Vector3(exitA.x, archY, exitA.z);
    const mid = new THREE.Vector3((exitA.x + exitB.x) * 0.5, archY + 0.02, (exitA.z + exitB.z) * 0.5);
    const midB = new THREE.Vector3(exitB.x, archY, exitB.z);
    const curve = new THREE.CatmullRomCurve3([start, exitA, midA, mid, midB, exitB, end], false, 'centripetal', 0.4);
    return { curve, midPoint: mid };
  }

  // Clean parallel lane separation
  const benchY = 0.013 + (cableIndex % 5) * 0.0052;
  const laneShift = ((cableIndex % 5) - 2) * 0.009;

  const firstCorner = corners[0];
  const lastCorner = corners[corners.length - 1];
  const firstX = firstCorner[0] + laneShift * 0.6;
  const firstZ = firstCorner[1] + laneShift * 0.6;
  const lastX = lastCorner[0] + laneShift * 0.6;
  const lastZ = lastCorner[1] + laneShift * 0.6;

  const rawPts = [start, exitA];

  // For top/PCB sockets: stay ABOVE the board until reaching the clear edge, THEN drop down to benchY
  if (!isFromHoriz) {
    rawPts.push(new THREE.Vector3(firstX, exitA.y, firstZ));
  } else {
    rawPts.push(new THREE.Vector3(exitA.x, benchY, exitA.z));
  }

  corners.forEach(([cx, cz], i) => {
    const isEnd = i === 0 || i === corners.length - 1;
    const factor = isEnd ? 0.6 : 1.0;
    rawPts.push(new THREE.Vector3(cx + laneShift * factor, benchY, cz + laneShift * factor));
  });

  if (!isToHoriz) {
    rawPts.push(new THREE.Vector3(lastX, exitB.y, lastZ));
  } else {
    rawPts.push(new THREE.Vector3(exitB.x, benchY, exitB.z));
  }

  rawPts.push(exitB, end);

  // Deduplicate any consecutive coincident points
  const pts = [rawPts[0]];
  for (let i = 1; i < rawPts.length; i++) {
    if (rawPts[i].distanceTo(pts[pts.length - 1]) > 0.004) {
      pts.push(rawPts[i]);
    }
  }

  // Exact LineCurve3 + QuadraticBezierCurve3 rounded corners
  const path = new THREE.CurvePath();
  if (pts.length === 2) {
    path.add(new THREE.LineCurve3(pts[0], pts[1]));
  } else {
    let prevEnd = pts[0];
    for (let i = 1; i < pts.length - 1; i++) {
      const pPrev = pts[i - 1];
      const pCurr = pts[i];
      const pNext = pts[i + 1];
      const lenIn = pCurr.distanceTo(pPrev);
      const lenOut = pNext.distanceTo(pCurr);
      const r = Math.min(0.018, lenIn * 0.36, lenOut * 0.36);

      const cornerStart = pCurr.clone().lerp(pPrev, r / Math.max(lenIn, 1e-5));
      const cornerEnd = pCurr.clone().lerp(pNext, r / Math.max(lenOut, 1e-5));

      if (prevEnd.distanceTo(cornerStart) > 1e-4) {
        path.add(new THREE.LineCurve3(prevEnd, cornerStart));
      }
      path.add(new THREE.QuadraticBezierCurve3(cornerStart, pCurr, cornerEnd));
      prevEnd = cornerEnd;
    }
    if (prevEnd.distanceTo(pts[pts.length - 1]) > 1e-4) {
      path.add(new THREE.LineCurve3(prevEnd, pts[pts.length - 1]));
    }
  }

  const midPoint = path.getPoint(0.5);
  return { curve: path, midPoint };
}

/**
 * 3D Color-Coded Zero-Clipping A*-Routed Banana / DIN Cable.
 */
function BananaCable({
  id,
  label = '',
  fromPos,
  toPos,
  fromExitDir = [0, 1, 0],
  toExitDir = [0, 1, 0],
  fromObsHeight = 0.04,
  toObsHeight = 0.04,
  fromStack = 0,
  toStack = 0,
  obstacles = [],
  color = '#dc2626',
  isDin = false,
  fromInstId = null,
  toInstId = null,
  index = 0,
  interactionMode = 'wire',
  highlighted = false,
  isCulprit = false,
  isWarning = false,
  dimmed = false,
  onHoverWire,
  onUnplug,
}) {
  const [hovered, setHovered] = useState(false);
  const hoveredRef = useRef(false);
  useEffect(
    () => () => {
      if (hoveredRef.current) document.body.style.cursor = 'auto';
    },
    []
  );
  const isLit = hovered || highlighted || isCulprit || isWarning;
  const showTooltip = hovered || highlighted || isCulprit;

  const fx = fromPos[0], fy = fromPos[1], fz = fromPos[2];
  const tx = toPos[0], ty = toPos[1], tz = toPos[2];
  const fdx = fromExitDir[0] || 0, fdy = fromExitDir[1] || 0, fdz = fromExitDir[2] || 0;
  const tdx = toExitDir[0] || 0, tdy = toExitDir[1] || 0, tdz = toExitDir[2] || 0;

  const { geometry, midPoint } = useMemo(() => {
    const { curve, midPoint: mp } = buildCleanTabletopCurve({
      fromPos: [fx, fy, fz],
      toPos: [tx, ty, tz],
      fromExitDir: [fdx, fdy, fdz],
      toExitDir: [tdx, tdy, tdz],
      fromObsHeight,
      toObsHeight,
      cableIndex: index,
      fromStack,
      toStack,
      obstacles,
      isDin,
      fromInstId,
      toInstId,
    });
    const baseRadius = isDin ? 0.0054 : 0.0040;
    const radius = isCulprit ? 0.0054 : isWarning ? 0.0048 : isLit ? Math.max(baseRadius, 0.0046) : baseRadius;
    const geo = new THREE.TubeGeometry(curve, 36, radius, 8, false);
    return { geometry: geo, midPoint: mp };
  }, [
    fx, fy, fz,
    tx, ty, tz,
    fdx, fdy, fdz,
    tdx, tdy, tdz,
    fromObsHeight,
    toObsHeight,
    index,
    fromStack,
    toStack,
    obstacles,
    isDin,
    fromInstId,
    toInstId,
    isCulprit,
    isWarning,
    isLit,
  ]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  const handleContextMenu = (e) => {
    e.stopPropagation();
    if (e.nativeEvent && typeof e.nativeEvent.preventDefault === 'function') {
      e.nativeEvent.preventDefault();
    }
    if (onUnplug) onUnplug(id);
  };

  const handleLeftClick = (e) => {
    if (interactionMode !== 'unplug') return;
    e.stopPropagation();
    if (onUnplug) onUnplug(id);
  };

  const fDir = new THREE.Vector3(...fromExitDir).normalize();
  const tDir = new THREE.Vector3(...toExitDir).normalize();
  const fromBootPos = [
    fromPos[0] + fDir.x * (0.012 + fromStack * STACK_OFFSET_Y),
    fromPos[1] + fDir.y * (0.012 + fromStack * STACK_OFFSET_Y),
    fromPos[2] + fDir.z * (0.012 + fromStack * STACK_OFFSET_Y),
  ];
  const toBootPos = [
    toPos[0] + tDir.x * (0.012 + toStack * STACK_OFFSET_Y),
    toPos[1] + tDir.y * (0.012 + toStack * STACK_OFFSET_Y),
    toPos[2] + tDir.z * (0.012 + toStack * STACK_OFFSET_Y),
  ];
  const getBootRot = (dir) => {
    if (Math.abs(dir[0]) > 0.5) return [0, 0, -Math.PI / 2];
    if (Math.abs(dir[2]) > 0.5) return [Math.PI / 2, 0, 0];
    return [0, 0, 0];
  };

  const isDarkCable = color.toLowerCase() === '#18181b' || isDin;
  const hoverAccent = interactionMode === 'unplug' ? '#ef4444' : isDarkCable ? '#38bdf8' : color;
  const wireColor = isCulprit
    ? '#ef4444'
    : isWarning
    ? '#f59e0b'
    : isLit && isDarkCable
    ? (interactionMode === 'unplug' ? '#ef4444' : '#334155')
    : isDin
    ? '#94a3b8'
    : color;
  const bootColor = isCulprit
    ? '#ef4444'
    : isWarning
    ? '#f59e0b'
    : isLit && isDarkCable
    ? (interactionMode === 'unplug' ? '#ef4444' : '#334155')
    : isDin
    ? '#1e293b'
    : color;
  const wireEmissive = isCulprit ? '#ef4444' : isWarning ? '#f59e0b' : isLit ? hoverAccent : '#000000';
  const wireEmissiveIntensity = isCulprit ? 1.0 : isWarning ? 0.8 : isLit ? (isDarkCable ? 0.9 : 0.65) : 0;

  return (
    <group>
      <mesh
        geometry={geometry}
        onClick={handleLeftClick}
        onContextMenu={handleContextMenu}
        onPointerOver={(e) => {
          if (e?.pointerType === 'touch') return;
          e.stopPropagation();
          hoveredRef.current = true;
          setHovered(true);
          if (onHoverWire) onHoverWire(id);
          document.body.style.cursor = interactionMode === 'unplug' ? 'pointer' : 'context-menu';
        }}
        onPointerOut={(e) => {
          if (e?.pointerType === 'touch') return;
          e.stopPropagation();
          hoveredRef.current = false;
          setHovered(false);
          if (onHoverWire) onHoverWire((prev) => (prev === id ? null : prev));
          document.body.style.cursor = 'auto';
        }}
      >
        <meshLambertMaterial
          color={wireColor}
          emissive={wireEmissive}
          emissiveIntensity={wireEmissiveIntensity}
          transparent={dimmed && !isLit}
          opacity={dimmed && !isLit ? 0.28 : 1}
        />
      </mesh>

      {showTooltip && (
        <Html position={[midPoint.x, midPoint.y + 0.030, midPoint.z]} center zIndexRange={[10, 0]}>
          <div
            className={`pointer-events-none whitespace-nowrap rounded px-2 py-0.5 text-[10px] font-semibold bg-slate-950/95 text-slate-100 border shadow-lg ${
              isCulprit ? 'border-red-500' : 'border-amber-400/70'
            }`}
          >
            {label && (
              <span className={`${isCulprit ? 'text-red-400 font-bold' : 'text-amber-300'} mr-1.5`}>
                {isCulprit ? '⚠ À RETIRER · ' : isWarning ? '⚠ ' : ''}
                {label}
              </span>
            )}
            <span className="text-slate-300">
              {interactionMode === 'unplug' ? '• Clic pour débrancher' : '• Clic droit pour débrancher'}
            </span>
          </div>
        </Html>
      )}

      {[
        { pos: fromBootPos, rot: getBootRot(fromExitDir) },
        { pos: toBootPos, rot: getBootRot(toExitDir) },
      ].map((b, idx) => (
        <mesh key={idx} position={b.pos} rotation={b.rot} raycast={NO_RAYCAST}>
          <cylinderGeometry args={isDin ? [0.0095, 0.0105, 0.028, 14] : [0.0055, 0.0068, 0.020, 12]} />
          <meshStandardMaterial
            color={bootColor}
            emissive={isCulprit ? '#ef4444' : isWarning ? '#f59e0b' : isLit ? hoverAccent : '#000000'}
            emissiveIntensity={isCulprit ? 0.9 : isWarning ? 0.7 : isLit ? (isDarkCable ? 0.85 : 0.55) : 0}
            transparent={dimmed && !isLit}
            opacity={dimmed && !isLit ? 0.35 : 1}
            roughness={0.35}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Demand-driven, zero-allocation live 3D preview wire.
 */
export function PreviewCable({
  fromPos,
  fromExitDir = [0, 1, 0],
  fromStack = 0,
  snapToPos = null,
  color = '#facc15',
}) {
  const { camera, gl, invalidate } = useThree();
  const tipRef = useRef();
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const cursorTarget = useMemo(() => new THREE.Vector3(), []);

  const { lineObject, positionsArray } = useMemo(() => {
    const arr = new Float32Array((PREVIEW_SEGMENTS + 1) * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.LineBasicMaterial({ color, linewidth: 2 });
    const obj = new THREE.Line(geo, mat);
    obj.raycast = NO_RAYCAST;
    obj.frustumCulled = false;
    return { lineObject: obj, positionsArray: arr };
  }, [color]);

  useEffect(() => {
    return () => {
      lineObject.geometry.dispose();
      lineObject.material.dispose();
    };
  }, [lineObject]);

  const pfx = fromPos[0], pfy = fromPos[1], pfz = fromPos[2];
  const pfdx = fromExitDir[0] || 0, pfdy = fromExitDir[1] || 0, pfdz = fromExitDir[2] || 0;
  const hasSnap = Boolean(snapToPos);
  const sx = snapToPos ? snapToPos[0] : 0;
  const sy = snapToPos ? snapToPos[1] : 0;
  const sz = snapToPos ? snapToPos[2] : 0;

  const updateCurveTo = useMemo(() => {
    return (endX, endY, endZ) => {
      const isHoriz = Math.abs(pfdy) < 0.5;
      const startX = pfx + (isHoriz ? pfdx * 0.022 : 0);
      const startY = pfy + (isHoriz ? 0 : 0.015 + fromStack * STACK_OFFSET_Y);
      const startZ = pfz + (isHoriz ? pfdz * 0.022 : 0);

      if (tipRef.current) {
        tipRef.current.position.set(endX, endY, endZ);
      }

      const ctrlX = (startX + endX) * 0.5;
      const ctrlY = Math.max(startY, endY) + 0.085;
      const ctrlZ = (startZ + endZ) * 0.5;

      for (let i = 0; i <= PREVIEW_SEGMENTS; i++) {
        const t = i / PREVIEW_SEGMENTS;
        const omt = 1 - t;
        positionsArray[i * 3] = omt * omt * startX + 2 * omt * t * ctrlX + t * t * endX;
        positionsArray[i * 3 + 1] = omt * omt * startY + 2 * omt * t * ctrlY + t * t * endY;
        positionsArray[i * 3 + 2] = omt * omt * startZ + 2 * omt * t * ctrlZ + t * t * endZ;
      }
      lineObject.geometry.attributes.position.needsUpdate = true;
      invalidate();
    };
  }, [pfx, pfy, pfz, pfdx, pfdy, pfdz, fromStack, positionsArray, lineObject, invalidate]);

  useEffect(() => {
    if (hasSnap) {
      updateCurveTo(sx, sy + 0.018, sz);
    } else {
      updateCurveTo(pfx, pfy + 0.06, pfz);
    }
  }, [hasSnap, sx, sy, sz, pfx, pfy, pfz, updateCurveTo]);

  useEffect(() => {
    const handleMove = (e) => {
      if (snapToPos) return;
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.ray.intersectPlane(PREVIEW_PLANE, cursorTarget)) {
        const endX = Math.max(-0.92, Math.min(0.92, cursorTarget.x));
        const endZ = Math.max(-0.44, Math.min(0.50, cursorTarget.z));
        updateCurveTo(endX, 0.10, endZ);
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    return () => window.removeEventListener('pointermove', handleMove);
  }, [gl, camera, ndc, raycaster, cursorTarget, snapToPos, updateCurveTo]);

  return (
    <group>
      <primitive object={lineObject} />
      <mesh ref={tipRef} raycast={NO_RAYCAST}>
        <sphereGeometry args={[snapToPos ? 0.012 : 0.008, 10, 10]} />
        <meshBasicMaterial color={snapToPos ? '#4ade80' : '#fde047'} />
      </mesh>
    </group>
  );
}

/**
 * Elevated glowing 3D guidance arc shown when hovering or locating a wiring checklist step.
 */
export function GuideArc({ fromPos, toPos, fromExitDir = [0, 1, 0], toExitDir = [0, 1, 0], color = '#22d3ee' }) {
  const fx = fromPos[0], fy = fromPos[1], fz = fromPos[2];
  const tx = toPos[0], ty = toPos[1], tz = toPos[2];
  const fdx = fromExitDir[0] || 0, fdy = fromExitDir[1] || 0, fdz = fromExitDir[2] || 0;
  const tdx = toExitDir[0] || 0, tdy = toExitDir[1] || 0, tdz = toExitDir[2] || 0;
  const geometry = useMemo(() => {
    const fDir = new THREE.Vector3(fdx, fdy, fdz).normalize();
    const tDir = new THREE.Vector3(tdx, tdy, tdz).normalize();
    const start = new THREE.Vector3(fx, fy, fz).addScaledVector(fDir, 0.012);
    const end = new THREE.Vector3(tx, ty, tz).addScaledVector(tDir, 0.012);
    const mid = start.clone().lerp(end, 0.5);
    const dist = start.distanceTo(end);
    mid.y = Math.max(start.y, end.y) + Math.min(0.16, 0.032 + dist * 0.16);
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    return new THREE.TubeGeometry(curve, 36, 0.0026, 10, false);
  }, [fx, fy, fz, tx, ty, tz, fdx, fdy, fdz, tdx, tdy, tdz]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  return (
    <mesh geometry={geometry} raycast={NO_RAYCAST}>
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={1.1}
        transparent
        opacity={0.78}
        roughness={0.25}
      />
    </mesh>
  );
}

export default React.memo(BananaCable);
