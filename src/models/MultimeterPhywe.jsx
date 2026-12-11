import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const NO_RAYCAST = () => null;
import TerminalSocket from './TerminalSocket.jsx';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

const PHYWE_V_CALIBRES = [0.3, 1, 3, 10, 30, 100, 300];
const PHYWE_A_CALIBRES = [1, 3, 10, 30, 100, 300, 1000, 3000];
const ARC_SWEEP = 0.56 * Math.PI;

function createPhyweDialTexture(isVoltmeter) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 440;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 640, 440);

  const cx = 320;
  const cy = 420;
  const rOuter = 290;
  const rMirror = 248;
  const rInner = 212;
  const startA = -Math.PI * 0.78;
  const endA = -Math.PI * 0.22;

  // Anti-parallax mirror arc
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(cx, cy, rMirror, startA, endA);
  ctx.stroke();

  // Outer 0..100 arc
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, startA, endA);
  ctx.stroke();

  // Subtle red >100% overload zone extension
  const overEndA = endA + 0.036 * Math.PI;
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, endA, overEndA);
  ctx.stroke();
  for (let k = 1; k <= 3; k++) {
    const ang = endA + (k / 3) * (overEndA - endA);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
    ctx.lineTo(cx + Math.cos(ang) * (rOuter + 18), cy + Math.sin(ang) * (rOuter + 18));
    ctx.stroke();
  }

  // Inner 0..30 arc
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, rInner, startA, endA);
  ctx.stroke();

  // Outer ticks 0..100 (50 subdivisions)
  for (let i = 0; i <= 50; i++) {
    const frac = i / 50;
    const ang = startA + frac * (endA - startA);
    const major = i % 10 === 0;
    const mid = i % 5 === 0;
    const len = major ? 26 : mid ? 18 : 11;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
    ctx.lineTo(cx + Math.cos(ang) * (rOuter + len), cy + Math.sin(ang) * (rOuter + len));
    ctx.stroke();
    if (major) {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 28px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i * 2), cx + Math.cos(ang) * (rOuter + 50), cy + Math.sin(ang) * (rOuter + 50));
    }
  }

  // Inner ticks 0..30 (30 subdivisions)
  for (let i = 0; i <= 30; i++) {
    const frac = i / 30;
    const ang = startA + frac * (endA - startA);
    const major = i % 5 === 0;
    const len = major ? 20 : 10;
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = major ? 3.5 : 1.8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rInner, cy + Math.sin(ang) * rInner);
    ctx.lineTo(cx + Math.cos(ang) * (rInner - len), cy + Math.sin(ang) * (rInner - len));
    ctx.stroke();
    if (major) {
      ctx.fillStyle = '#1d4ed8';
      ctx.font = 'bold 23px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i), cx + Math.cos(ang) * (rInner - 40), cy + Math.sin(ang) * (rInner - 40));
    }
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 58px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isVoltmeter ? 'V' : 'mA / A', cx, 326);

  ctx.font = 'bold 24px Inter, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(isVoltmeter ? 'PHYWE 07035.00' : 'PHYWE 07036.00', 22, 412);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#475569';
  ctx.fillText(isVoltmeter ? '30 kΩ/V · CL 2.5' : '60 mV · CL 2.5', 618, 412);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPhyweSelectorTexture(isVoltmeter) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, 512, 420);

  const cx = 256;
  const cy = 224;
  const labels = isVoltmeter
    ? ['0.3', '1', '3', '10', '30', '100', '300']
    : ['1m', '3m', '10m', '30m', '100m', '300m', '1A', '3A'];
  const count = labels.length;

  // Outer subtle ring
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 134, 0, Math.PI * 2);
  ctx.stroke();

  // Header mode label
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 32px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isVoltmeter ? 'V ⎓' : 'A ⎓', cx, 38);

  // Calibre ticks & labels from -130° to +130°
  const startDeg = -130;
  const endDeg = 130;
  for (let i = 0; i < count; i++) {
    const frac = count > 1 ? i / (count - 1) : 0.5;
    const deg = startDeg + frac * (endDeg - startDeg);
    const rad = ((deg - 90) * Math.PI) / 180;
    const x1 = cx + Math.cos(rad) * 124;
    const y1 = cy + Math.sin(rad) * 124;
    const x2 = cx + Math.cos(rad) * 144;
    const y2 = cy + Math.sin(rad) * 144;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const tx = cx + Math.cos(rad) * 176;
    const ty = cy + Math.sin(rad) * 176;
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[i], tx, ty);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function getCalibreAngleRad(calibre, isVoltmeter) {
  const list = isVoltmeter ? PHYWE_V_CALIBRES : PHYWE_A_CALIBRES;
  let idx = list.indexOf(Number(calibre));
  if (idx < 0) {
    let best = 0;
    let bestDiff = Infinity;
    list.forEach((c, i) => {
      const d = Math.abs(c - Number(calibre || list[0]));
      if (d < bestDiff) {
        bestDiff = d;
        best = i;
      }
    });
    idx = best;
  }
  const frac = list.length > 1 ? idx / (list.length - 1) : 0.5;
  const deg = -130 + frac * 260;
  return (-deg * Math.PI) / 180;
}

export default function MultimeterPhywe({
  instrumentId = 'multimeter_phywe_a',
  isVoltmeter = false,
  needleValue = 0,
  calibre,
  overloaded = false,
  selectedTerminal,
  highlightedTerminals = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels = false,
  onZoomInstrument,
}) {
  const spec = isVoltmeter
    ? INSTRUMENT_CATALOG.multimeter_phywe_v
    : INSTRUMENT_CATALOG.multimeter_phywe_a;
  const needleRef = useRef();
  const knobRef = useRef();
  const { invalidate } = useThree();
  const dialTex = useMemo(() => createPhyweDialTexture(isVoltmeter), [isVoltmeter]);
  const selectorTex = useMemo(() => createPhyweSelectorTexture(isVoltmeter), [isVoltmeter]);

  const effectiveCalibre = calibre ?? (isVoltmeter ? 10 : 100);
  const targetKnobY = getCalibreAngleRad(effectiveCalibre, isVoltmeter);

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
  }, [needleValue, effectiveCalibre, overloaded, targetKnobY, invalidate]);

  useEffect(() => {
    return () => {
      if (dialTex) dialTex.dispose();
      if (selectorTex) selectorTex.dispose();
    };
  }, [dialTex, selectorTex]);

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
      name={`instrument-${instrumentId}`}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (onZoomInstrument) onZoomInstrument(instrumentId);
      }}
    >
      {/* Matte Off-White Upright ABS Housing */}
      <mesh position={[0, 0.0375, 0]}>
        <boxGeometry args={[0.14, 0.075, 0.20]} />
        <meshLambertMaterial color="#e5e7eb" />
      </mesh>

      {/* Raised Clear Acrylic Meter Bezel (upper half) */}
      <mesh position={[0, 0.078, -0.022]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.128, 0.008, 0.088]} />
        <meshLambertMaterial color="#f8fafc" />
      </mesh>

      {/* Dial Face */}
      {dialTex && (
        <mesh position={[0, 0.0825, -0.022]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
          <planeGeometry args={[0.118, 0.080]} />
          <meshLambertMaterial map={dialTex} />
        </mesh>
      )}

      {/* Animated Black Knife-Edge Needle */}
      <group ref={needleRef} position={[0, 0.0845, 0.0144]}>
        <mesh position={[0, 0, -0.026]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.0016, 0.001, 0.052]} />
          <meshLambertMaterial color={overloaded ? '#dc2626' : '#0f172a'} />
        </mesh>
      </group>

      {/* Protective Acrylic Window */}
      <mesh position={[0, 0.0865, -0.022]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
        <planeGeometry args={[0.12, 0.082]} />
        <meshLambertMaterial color="#ffffff" transparent opacity={0.14} />
      </mesh>

      {/* Subtle Red Overload Indicator LED on top-right bezel */}
      {overloaded && (
        <mesh position={[0.052, 0.083, -0.056]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.0036, 0.0036, 0.0025, 10]} />
          <meshLambertMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={1.1} />
        </mesh>
      )}

      {/* Zero-Adjust Screw */}
      <mesh position={[0, 0.076, 0.026]} raycast={NO_RAYCAST}>
        <cylinderGeometry args={[0.0045, 0.0045, 0.003, 12]} />
        <meshLambertMaterial color="#334155" />
      </mesh>

      {/* Rotary Calibre Silkscreen Plate */}
      {selectorTex && (
        <mesh position={[0, 0.0754, 0.062]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
          <planeGeometry args={[0.112, 0.092]} />
          <meshLambertMaterial map={selectorTex} />
        </mesh>
      )}

      {/* Large Recessed White Rotary Range Selector with Animated Raised Bar Pointer */}
      <group ref={knobRef} position={[0, 0.078, 0.064]}>
        <mesh raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.024, 0.025, 0.007, 20]} />
          <meshLambertMaterial color="#f1f5f9" />
        </mesh>
        <mesh position={[0, 0.005, 0]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.007, 0.006, 0.044]} />
          <meshLambertMaterial color="#e2e8f0" />
        </mesh>
        <mesh position={[0, 0.0085, -0.017]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.0045, 0.002, 0.009]} />
          <meshLambertMaterial color="#dc2626" />
        </mesh>
      </group>

      {/* Top-Edge 4mm Sockets (COM, +) */}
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
