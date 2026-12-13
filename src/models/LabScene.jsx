import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

import LabBenchEnvironment from './LabBenchEnvironment.jsx';
import DraggableInstrument from './DraggableInstrument.jsx';
import InstrumentRenderer from './InstrumentRenderer.jsx';
import BananaCable, { GuideArc, PreviewCable } from './BananaCable.jsx';

import {
  formatTerminalName,
  getCatalogSpec,
  getTerminalWorldPosition,
} from '../montages/instrumentCatalog.js';

const FOCUS_X = {
  left: -0.42,
  center: 0.0,
  right: 0.42,
};

const _navFwd = new THREE.Vector3();
const _navRight = new THREE.Vector3();
const _navDelta = new THREE.Vector3();
const _navToCam = new THREE.Vector3();

function CameraRig({
  cameraMode,
  cameraFocus = 'center',
  cameraResetNonce = 0,
  focusedMeterId = null,
  focusedMeterPos = null,
  panTargetPoint = null,
  navVelocityRef = null,
  wakeNavRef = null,
  controlsRef,
  isTransitioningRef,
}) {
  const { camera, size, invalidate } = useThree();
  const desiredPos = useRef(new THREE.Vector3(0, 0.92, 1.08));
  const desiredTarget = useRef(new THREE.Vector3(0, 0.05, 0.02));

  useEffect(() => {
    if (!wakeNavRef) return undefined;
    wakeNavRef.current = () => {
      isTransitioningRef.current = false;
      invalidate();
    };
    return () => {
      if (wakeNavRef) wakeNavRef.current = null;
    };
  }, [wakeNavRef, isTransitioningRef, invalidate]);

  useEffect(() => {
    const aspect = size.height > 0 ? size.width / size.height : 1.6;
    const isNarrow = size.width < 640;
    if (focusedMeterPos) {
      const [mx, , mz] = focusedMeterPos;
      const baseFocused = focusedMeterId ? focusedMeterId.split('#')[0] : null;
      const isScope = baseFocused === 'oscillo_caltek';
      const isBoard =
        baseFocused === 'module_mcm1' ||
        baseFocused === 'module_mcm3' ||
        baseFocused === 'platine_transistor';
      if (isScope) {
        const dx = isNarrow ? 0 : -0.14;
        const tx = isNarrow ? 0 : -0.11;
        desiredPos.current.set(mx + dx, isNarrow ? 0.28 : 0.24, mz + (isNarrow ? 0.62 : 0.48));
        desiredTarget.current.set(mx + tx, 0.12, mz);
      } else if (isBoard) {
        const fovRad = ((camera.fov || 40) * Math.PI) / 180;
        const tanV = Math.tan(fovRad / 2);
        const tanH = tanV * Math.max(0.55, aspect);
        const [boardW, boardD] =
          baseFocused === 'module_mcm1'
            ? [0.60, 0.36]
            : baseFocused === 'module_mcm3'
            ? [0.62, 0.37]
            : [0.44, 0.30];
        const distW = (boardW * 0.5 * (isNarrow ? 1.14 : 1.08)) / tanH;
        const distH = (boardD * 0.5 * 1.26) / tanV;
        const dist = Math.max(distW, distH);
        desiredPos.current.set(mx, 0.02 + dist * 0.985, mz + dist * 0.17);
        desiredTarget.current.set(mx, 0.02, mz);
      } else {
        const dx = isNarrow ? 0 : -0.08;
        const tx = isNarrow ? 0 : -0.10;
        desiredPos.current.set(mx + dx, isNarrow ? 0.60 : 0.54, mz + (isNarrow ? 0.22 : 0.16));
        desiredTarget.current.set(mx + tx, 0.02, mz + 0.02);
      }
    } else {
      const fx = FOCUS_X[cameraFocus] ?? 0;
      const zoomScale = aspect < 1.55 ? Math.min(1.58, 1.55 / Math.max(0.65, aspect)) : 1.0;

      if (cameraMode === 'top') {
        desiredPos.current.set(fx, 1.44 * zoomScale, 0.06);
        desiredTarget.current.set(fx, 0.0, 0.02);
      } else {
        desiredPos.current.set(fx, 0.94 * zoomScale, 1.10 * zoomScale);
        desiredTarget.current.set(fx, 0.05, 0.02);
      }
    }
    isTransitioningRef.current = true;
    invalidate();
  }, [cameraMode, cameraFocus, cameraResetNonce, focusedMeterId, focusedMeterPos, size.width, size.height, isTransitioningRef, invalidate]);

  // Smoothly pan camera to a located wire, step midpoint, or jumper
  useEffect(() => {
    if (!panTargetPoint || focusedMeterPos) return;
    const px = Math.max(-0.82, Math.min(0.82, panTargetPoint.x || 0));
    const pz = Math.max(-0.32, Math.min(0.42, panTargetPoint.z || 0));
    const curTarget = controlsRef.current?.target || desiredTarget.current;
    let offX = camera.position.x - curTarget.x;
    let offY = Math.max(0.32, camera.position.y - curTarget.y);
    let offZ = camera.position.z - curTarget.z;
    if (panTargetPoint.dist) {
      const curDist = Math.hypot(offX, offY, offZ) || 1;
      if (curDist > panTargetPoint.dist) {
        const s = panTargetPoint.dist / curDist;
        offX *= s;
        offY = Math.max(0.30, offY * s);
        offZ *= s;
      }
    }
    desiredTarget.current.set(px, 0.04, pz);
    desiredPos.current.set(px + offX, 0.04 + offY, pz + offZ);
    isTransitioningRef.current = true;
    invalidate();
  }, [panTargetPoint, focusedMeterPos, camera, controlsRef, isTransitioningRef, invalidate]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);

    const vel = navVelocityRef?.current;
    if (vel && (vel.vx !== 0 || vel.vz !== 0 || vel.vZoom !== 0) && controlsRef.current) {
      isTransitioningRef.current = false;
      const target = controlsRef.current.target;

      if (vel.vx !== 0 || vel.vz !== 0) {
        _navRight.setFromMatrixColumn(camera.matrixWorld, 0);
        _navRight.y = 0;
        if (_navRight.lengthSq() < 1e-6) _navRight.set(1, 0, 0);
        else _navRight.normalize();
        _navFwd.set(_navRight.z, 0, -_navRight.x);

        const panSpeed = 0.85 * dt;
        _navDelta
          .set(0, 0, 0)
          .addScaledVector(_navRight, vel.vx * panSpeed)
          .addScaledVector(_navFwd, -vel.vz * panSpeed);

        const nextTx = Math.max(-0.85, Math.min(0.85, target.x + _navDelta.x));
        const nextTz = Math.max(-0.36, Math.min(0.44, target.z + _navDelta.z));
        const dx = nextTx - target.x;
        const dz = nextTz - target.z;
        target.x = nextTx;
        target.z = nextTz;
        camera.position.x += dx;
        camera.position.z += dz;
      }

      if (vel.vZoom !== 0) {
        _navToCam.subVectors(camera.position, target);
        const curDist = _navToCam.length();
        const nextDist = Math.max(0.24, Math.min(3.3, curDist * (1 + vel.vZoom * dt * 1.15)));
        if (curDist > 1e-4) {
          _navToCam.multiplyScalar(nextDist / curDist);
          camera.position.copy(target).add(_navToCam);
        }
      }

      controlsRef.current.update();
      invalidate();
      return;
    }

    if (!isTransitioningRef.current) return;
    const t = Math.min(1, dt * 10);
    camera.position.lerp(desiredPos.current, t);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(desiredTarget.current, t);
      controlsRef.current.update();
    }
    if (camera.position.distanceTo(desiredPos.current) < 0.004) {
      camera.position.copy(desiredPos.current);
      if (controlsRef.current) {
        controlsRef.current.target.copy(desiredTarget.current);
        controlsRef.current.update();
      }
      isTransitioningRef.current = false;
    } else {
      invalidate();
    }
  });

  return null;
}

const DIR_UP = [0, 1, 0];
const DIR_FRONT = [0, 0, 1];

function resolveExitDir(spec, termId) {
  const term = spec?.terminals?.find((t) => t.id === termId);
  if (term?.exitDir) return term.exitDir;
  if (term?.rotation) return DIR_FRONT;
  return DIR_UP;
}

export default function LabScene({
  cameraMode,
  cameraFocus = 'center',
  cameraResetNonce = 0,
  focusedMeterId = null,
  panTargetPoint = null,
  navVelocityRef = null,
  wakeNavRef = null,
  onZoomInstrument,
  interactionMode,
  activeWireColor,
  showLabels,
  showCurrentFlow = false,
  activeInstrumentIds,
  instrumentPositions,
  onMoveInstrument,
  wires,
  culpritWireIds = [],
  warningWireIds = [],
  culpritJumperIds = [],
  selectedTerminal,
  highlightedTerminals = [],
  highlightedJumper = null,
  onSelectTerminal,
  hoveredWireId,
  onHoverWire,
  onUnplugWire,
  jumpers = {},
  onToggleJumper,
  powerOn = false,
  sourceVoltage = 12,
  baseCurrentUa = 45,
  gbfAmplitudeMv = 20,
  montageId = null,
  scopeSettings,
  ch2Invert = false,
  decadeR4 = 2,
  decadeR3 = 8,
  onChangeDecadeR4,
  onChangeDecadeR3,
  simulation,
}) {
  const controlsRef = useRef();
  const isTransitioningRef = useRef(false);
  const [isDraggingInstrument, setIsDraggingInstrument] = useState(false);
  const [hoveredTerminal, setHoveredTerminal] = useState(null);
  const selectedTerminalRef = useRef(selectedTerminal);
  selectedTerminalRef.current = selectedTerminal;
  useEffect(() => {
    if (!selectedTerminal) setHoveredTerminal(null);
  }, [selectedTerminal]);
  const handleHoverTerminal = useCallback((val) => {
    if (!selectedTerminalRef.current) return;
    setHoveredTerminal(val);
  }, []);

  const obstacles = useMemo(() => {
    return activeInstrumentIds
      .map((id) => {
        const spec = getCatalogSpec(id);
        if (!spec) return null;
        const pos = instrumentPositions[id] || spec.defaultPosition;
        return {
          id,
          minX: pos[0] - spec.footprint.width / 2,
          maxX: pos[0] + spec.footprint.width / 2,
          minZ: pos[2] - spec.footprint.depth / 2,
          maxZ: pos[2] + spec.footprint.depth / 2,
          height: spec.footprint.height || 0.12,
        };
      })
      .filter(Boolean);
  }, [activeInstrumentIds, instrumentPositions]);

  const { wireStacks, terminalCounts } = useMemo(() => {
    const counts = new Map();
    const stacks = wires.map((w) => {
      const fromStack = counts.get(w.from) || 0;
      counts.set(w.from, fromStack + 1);
      const toStack = counts.get(w.to) || 0;
      counts.set(w.to, toStack + 1);
      return { fromStack, toStack };
    });
    return { wireStacks: stacks, terminalCounts: counts };
  }, [wires]);

  const selectedTerminalPos = useMemo(() => {
    if (!selectedTerminal) return null;
    const [instId, termId] = selectedTerminal.split(':');
    return getTerminalWorldPosition(instId, termId, instrumentPositions);
  }, [selectedTerminal, instrumentPositions]);

  const focusedMeterPos = useMemo(() => {
    if (!focusedMeterId) return null;
    const spec = getCatalogSpec(focusedMeterId);
    if (!spec) return null;
    return instrumentPositions[focusedMeterId] || spec.defaultPosition;
  }, [focusedMeterId, instrumentPositions]);

  const snapTargetPos = useMemo(() => {
    if (!selectedTerminal || !hoveredTerminal || hoveredTerminal === selectedTerminal) return null;
    const [instId, termId] = hoveredTerminal.split(':');
    return getTerminalWorldPosition(instId, termId, instrumentPositions);
  }, [selectedTerminal, hoveredTerminal, instrumentPositions]);

  return (
    <Canvas
      frameloop="demand"
      shadows={false}
      dpr={[1, 1.5]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ position: [0.0, 0.92, 1.08], fov: 40, near: 0.05, far: 18 }}
      className="w-full h-full bg-slate-900 touch-none"
      onContextMenu={(e) => e.preventDefault()}
      onPointerMissed={() => {
        if (selectedTerminal && onSelectTerminal) {
          onSelectTerminal(null);
        }
        if (onHoverWire) {
          onHoverWire(null);
        }
      }}
    >
      <color attach="background" args={['#cbd5e1']} />
      <ambientLight intensity={0.78} color="#f8fafc" />
      <hemisphereLight args={['#ffffff', '#b8b2a8', 0.55]} />
      <directionalLight position={[1.4, 2.8, 1.6]} intensity={0.95} color="#ffffff" />

      <CameraRig
        cameraMode={cameraMode}
        cameraFocus={cameraFocus}
        cameraResetNonce={cameraResetNonce}
        focusedMeterId={focusedMeterId}
        focusedMeterPos={focusedMeterPos}
        panTargetPoint={panTargetPoint}
        navVelocityRef={navVelocityRef}
        wakeNavRef={wakeNavRef}
        controlsRef={controlsRef}
        isTransitioningRef={isTransitioningRef}
      />

      <OrbitControls
        ref={controlsRef}
        enabled={!isDraggingInstrument && interactionMode !== 'move'}
        enableRotate={interactionMode !== 'move'}
        enablePan={true}
        screenSpacePanning={true}
        enableDamping={true}
        dampingFactor={0.12}
        minDistance={0.18}
        maxDistance={3.4}
        maxPolarAngle={Math.PI / 2 - 0.04}
        onStart={() => {
          isTransitioningRef.current = false;
        }}
      />

      <LabBenchEnvironment breakerTripped={Boolean(simulation?.breakerTripped)} />

      {activeInstrumentIds.map((instanceId) => {
        const spec = getCatalogSpec(instanceId);
        if (!spec) return null;
        const pos = instrumentPositions[instanceId] || spec.defaultPosition;
        return (
          <DraggableInstrument
            key={instanceId}
            id={instanceId}
            position={pos}
            footprint={spec.footprint}
            interactionMode={interactionMode}
            onMove={onMoveInstrument}
            onDragStateChange={setIsDraggingInstrument}
          >
            <InstrumentRenderer
              instanceId={instanceId}
              selectedTerminal={selectedTerminal}
              highlightedTerminals={highlightedTerminals}
              highlightedJumper={highlightedJumper}
              culpritJumperIds={culpritJumperIds}
              onSelectTerminal={onSelectTerminal}
              onHoverTerminal={handleHoverTerminal}
              showLabels={showLabels}
              showCurrentFlow={showCurrentFlow}
              jumpers={jumpers}
              onToggleJumper={onToggleJumper}
              powerOn={powerOn}
              sourceVoltage={sourceVoltage}
              baseCurrentUa={baseCurrentUa}
              gbfAmplitudeMv={gbfAmplitudeMv}
              montageId={montageId}
              scopeSettings={scopeSettings}
              ch2Invert={ch2Invert}
              decadeR4={decadeR4}
              decadeR3={decadeR3}
              onChangeDecadeR4={onChangeDecadeR4}
              onChangeDecadeR3={onChangeDecadeR3}
              simulation={simulation}
              wires={wires}
              onZoomInstrument={onZoomInstrument}
            />
          </DraggableInstrument>
        );
      })}

      {wires.map((wire, idx) => {
        const [fromInst, fromTerm] = wire.from.split(':');
        const [toInst, toTerm] = wire.to.split(':');
        const fromPos = getTerminalWorldPosition(fromInst, fromTerm, instrumentPositions);
        const toPos = getTerminalWorldPosition(toInst, toTerm, instrumentPositions);
        const fromSpec = getCatalogSpec(fromInst);
        const toSpec = getCatalogSpec(toInst);
        const fromExitDir = resolveExitDir(fromSpec, fromTerm);
        const toExitDir = resolveExitDir(toSpec, toTerm);
        const fromObsHeight = fromSpec?.footprint?.height || 0.04;
        const toObsHeight = toSpec?.footprint?.height || 0.04;
        const isDin =
          fromTerm === 'DIN_OUT' ||
          toTerm === 'DIN_OUT' ||
          fromTerm === 'PWR_DIN' ||
          toTerm === 'PWR_DIN';
        const { fromStack, toStack } = wireStacks[idx] || { fromStack: 0, toStack: 0 };
        const label = `${formatTerminalName(wire.from)} ⟷ ${formatTerminalName(wire.to)}`;
        const isCulprit = culpritWireIds.includes(wire.id);
        const isWarning = !isCulprit && warningWireIds.includes(wire.id);
        const hasAnyCulprit = culpritWireIds.length > 0;
        return (
          <BananaCable
            key={wire.id}
            id={wire.id}
            label={label}
            fromPos={fromPos}
            toPos={toPos}
            fromExitDir={fromExitDir}
            toExitDir={toExitDir}
            fromObsHeight={fromObsHeight}
            toObsHeight={toObsHeight}
            fromStack={fromStack}
            toStack={toStack}
            obstacles={obstacles}
            color={wire.color}
            isDin={isDin}
            fromInstId={fromInst}
            toInstId={toInst}
            index={idx}
            interactionMode={interactionMode}
            highlighted={hoveredWireId === wire.id}
            isCulprit={isCulprit}
            isWarning={isWarning}
            dimmed={Boolean((hoveredWireId && hoveredWireId !== wire.id && !isCulprit) || (hasAnyCulprit && !isCulprit && hoveredWireId !== wire.id))}
            onHoverWire={onHoverWire}
            onUnplug={onUnplugWire}
          />
        );
      })}

      {highlightedTerminals.length === 2 && (() => {
        const [fi, ft] = highlightedTerminals[0].split(':');
        const [ti, tt] = highlightedTerminals[1].split(':');
        if (!fi || !ft || !ti || !tt) return null;
        const fPos = getTerminalWorldPosition(fi, ft, instrumentPositions);
        const tPos = getTerminalWorldPosition(ti, tt, instrumentPositions);
        const fDir = resolveExitDir(getCatalogSpec(fi), ft);
        const tDir = resolveExitDir(getCatalogSpec(ti), tt);
        return <GuideArc fromPos={fPos} toPos={tPos} fromExitDir={fDir} toExitDir={tDir} color="#22d3ee" />;
      })()}

      {selectedTerminal && selectedTerminalPos && (
        <PreviewCable
          fromPos={selectedTerminalPos}
          fromExitDir={(() => { const [fi, ft] = selectedTerminal.split(':'); return resolveExitDir(getCatalogSpec(fi), ft); })()}
          fromStack={terminalCounts.get(selectedTerminal) || 0}
          snapToPos={snapTargetPos}
          color={activeWireColor}
        />
      )}
    </Canvas>
  );
}
