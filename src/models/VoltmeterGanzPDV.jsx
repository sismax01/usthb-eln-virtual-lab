import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const NO_RAYCAST = () => null;
import TerminalSocket from './TerminalSocket.jsx';
import { getVoltmeterDialTexture } from './dialTextures.js';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

const GANZ_CALIBRES = [3, 7.5, 30, 75, 150, 450];
const ARC_SWEEP = 0.56 * Math.PI;

function createGanzSelectorTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e6e8ea';
  ctx.fillRect(0, 0, 256, 512);

  // Header
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CALIBRE V', 128, 286);

  const cx = 128;
  const cy = 382;
  const labels = ['3', '7.5', '30', '75', '150', '450'];
  const startDeg = -115;
  const endDeg = 115;

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 66, 0, Math.PI * 2);
  ctx.stroke();

  labels.forEach((lbl, i) => {
    const frac = i / (labels.length - 1);
    const deg = startDeg + frac * (endDeg - startDeg);
    const rad = ((deg - 90) * Math.PI) / 180;
    const x1 = cx + Math.cos(rad) * 60;
    const y1 = cy + Math.sin(rad) * 60;
    const x2 = cx + Math.cos(rad) * 74;
    const y2 = cy + Math.sin(rad) * 74;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const tx = cx + Math.cos(rad) * 98;
    const ty = cy + Math.sin(rad) * 98;
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 24px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, tx, ty);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function getGanzAngleRad(calibre) {
  let idx = GANZ_CALIBRES.indexOf(Number(calibre));
  if (idx < 0) {
    let best = 2;
    let bestDiff = Infinity;
    GANZ_CALIBRES.forEach((c, i) => {
      const d = Math.abs(c - Number(calibre || 30));
      if (d < bestDiff) {
        bestDiff = d;
        best = i;
      }
    });
    idx = best;
  }
  const frac = idx / (GANZ_CALIBRES.length - 1);
  const deg = -115 + frac * 230;
  return (-deg * Math.PI) / 180;
}

export default function VoltmeterGanzPDV({
  needleValue = 0,
  calibre = 30,
  overloaded = false,
  instrumentId = 'voltmeter',
  selectedTerminal,
  highlightedTerminals = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels = false,
  onZoomInstrument,
}) {
  const needleRef = useRef();
  const knobRef = useRef();
  const { invalidate } = useThree();
  const dialTex = useMemo(() => getVoltmeterDialTexture(), []);
  const selectorTex = useMemo(() => createGanzSelectorTexture(), []);
  const targetKnobY = getGanzAngleRad(calibre);

  useEffect(() => {
    if (needleRef.current && needleRef.current.userData.init == null) {
      const clamped = Math.max(-0.06, Math.min(1.06, needleValue));
      needleRef.current.rotation.y = (0.5 - clamped) * ARC_SWEEP;
      needleRef.current.userData.init = true;
    }
    if (knobRef.current && knobRef.current.userData.init == null) {
      knobRef.current.rotation.y = targetKnobY;
      knobRef.current.userData.init = true;
    }
    invalidate();
  }, [needleValue, calibre, overloaded, targetKnobY, invalidate]);

  useEffect(() => {
    return () => {
      if (selectorTex) selectorTex.dispose();
    };
  }, [selectorTex]);

  const spec = INSTRUMENT_CATALOG.voltmeter;

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    let dirty = false;
    if (needleRef.current) {
      const clamped = Math.max(-0.06, Math.min(1.06, needleValue));
      const targetRotY = (0.5 - clamped) * ARC_SWEEP;
      const diff = targetRotY - needleRef.current.rotation.y;
      if (Math.abs(diff) > 0.001) {
        needleRef.current.rotation.y += diff * Math.min(1, dt * 9);
        dirty = true;
      }
    }
    if (knobRef.current) {
      const kDiff = targetKnobY - knobRef.current.rotation.y;
      if (Math.abs(kDiff) > 0.002) {
        knobRef.current.rotation.y += kDiff * Math.min(1, dt * 11);
        dirty = true;
      }
    }
    if (dirty) state.invalidate();
  });

  return (
    <group
      name="instrument-voltmeter-ganz-pdv"
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (onZoomInstrument) onZoomInstrument(instrumentId);
      }}
    >
      <mesh position={[0, 0.032, 0]}>
        <boxGeometry args={[0.246, 0.064, 0.198]} />
        <meshLambertMaterial color="#8e9398" />
      </mesh>

      <mesh position={[-0.032, 0.068, 0]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.178, 0.016, 0.196]} />
        <meshLambertMaterial color="#cfd3d6" />
      </mesh>

      {/* Right-side calibre silkscreen plate */}
      <mesh position={[0.088, 0.0645, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
        <planeGeometry args={[0.062, 0.184]} />
        {selectorTex ? (
          <meshLambertMaterial map={selectorTex} />
        ) : (
          <meshLambertMaterial color="#e6e8ea" />
        )}
      </mesh>

      <mesh position={[-0.032, 0.0765, -0.012]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
        <planeGeometry args={[0.15, 0.12]} />
        <meshLambertMaterial map={dialTex} />
      </mesh>

      {/* Needle pivot aligned to canvas cy = 0.96 * h -> z = -0.012 + 0.46 * 0.12 = 0.0432 */}
      <group ref={needleRef} position={[-0.032, 0.079, 0.0432]}>
        <mesh position={[0, 0, -0.042]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.0018, 0.0012, 0.084]} />
          <meshLambertMaterial color={overloaded ? '#dc2626' : '#111827'} />
        </mesh>
        <mesh position={[0, 0.0004, -0.078]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.0022, 0.0014, 0.012]} />
          <meshLambertMaterial color="#dc2626" />
        </mesh>
      </group>

      {/* Subtle Red Overload Indicator LED */}
      {overloaded && (
        <mesh position={[0.036, 0.078, -0.062]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.004, 0.004, 0.003, 10]} />
          <meshLambertMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={1.1} />
        </mesh>
      )}

      {/* Lightweight glass window */}
      <mesh position={[-0.032, 0.0815, -0.012]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
        <planeGeometry args={[0.152, 0.122]} />
        <meshLambertMaterial color="#ffffff" transparent opacity={0.14} />
      </mesh>

      <mesh position={[-0.032, 0.077, 0.072]} raycast={NO_RAYCAST}>
        <cylinderGeometry args={[0.007, 0.007, 0.004, 12]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.25} />
      </mesh>

      {/* Animated Rotary Calibre Selector Knob */}
      <group ref={knobRef} position={[0.088, 0.076, 0.0453]}>
        <mesh raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.016, 0.018, 0.022, 16]} />
          <meshLambertMaterial color="#18181b" />
        </mesh>
        <mesh position={[0, 0.0115, 0]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.012, 0.012, 0.003, 14]} />
          <meshLambertMaterial color="#9ca3af" />
        </mesh>
        <mesh position={[0, 0.002, -0.015]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.005, 0.016, 0.012]} />
          <meshLambertMaterial color="#18181b" />
        </mesh>
        <mesh position={[0, 0.0132, -0.01]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.0035, 0.002, 0.01]} />
          <meshLambertMaterial color="#ef4444" />
        </mesh>
      </group>

      {spec.terminals.map((term) => (
        <TerminalSocket
          key={term.id}
          instrumentId={instrumentId}
          terminalId={term.id}
          shortLabel={term.shortLabel}
          label={term.label}
          position={term.localPos}
          labelOffset={term.labelOffset}
          socketColor={term.socketColor}
          selectedTerminal={selectedTerminal}
          highlightedTerminals={highlightedTerminals}
          onSelectTerminal={onSelectTerminal}
          onHoverTerminal={onHoverTerminal}
          showLabels={showLabels}
        />
      ))}
    </group>
  );
}
