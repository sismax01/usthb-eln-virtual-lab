import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import TerminalSocket from './TerminalSocket.jsx';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

function createPhyweDialTexture(isVoltmeter) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 360);

  const cx = 256;
  const cy = 345;
  const rOuter = 230;
  const rInner = 175;
  const startA = -Math.PI * 0.78;
  const endA = -Math.PI * 0.22;

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, startA, endA);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, rInner, startA, endA);
  ctx.stroke();

  for (let i = 0; i <= 50; i++) {
    const frac = i / 50;
    const ang = startA + frac * (endA - startA);
    const major = i % 10 === 0;
    const len = major ? 24 : 12;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
    ctx.lineTo(cx + Math.cos(ang) * (rOuter + len), cy + Math.sin(ang) * (rOuter + len));
    ctx.stroke();
    if (major) {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 26px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i * 2), cx + Math.cos(ang) * (rOuter + 44), cy + Math.sin(ang) * (rOuter + 44));
    }
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 54px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isVoltmeter ? 'V' : 'mA / A', cx, 232);

  ctx.font = 'bold 24px Inter, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(isVoltmeter ? 'PHYWE 07035.00' : 'PHYWE 07036.00', 22, 336);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#475569';
  ctx.fillText('CL 2.5', 490, 336);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

export default function MultimeterPhywe({
  instrumentId = 'multimeter_phywe_a',
  isVoltmeter = false,
  needleValue = 0,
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
  const { invalidate } = useThree();
  const dialTex = useMemo(() => createPhyweDialTexture(isVoltmeter), [isVoltmeter]);

  useEffect(() => {
    invalidate();
  }, [needleValue, invalidate]);

  useEffect(() => {
    return () => {
      if (dialTex) dialTex.dispose();
    };
  }, [dialTex]);

  useFrame((state, delta) => {
    if (!needleRef.current) return;
    const clamped = Math.max(-0.06, Math.min(1.06, needleValue));
    const targetRotY = (0.5 - clamped) * 1.72;
    const diff = targetRotY - needleRef.current.rotation.y;
    if (Math.abs(diff) > 0.001) {
      state.invalidate();
      needleRef.current.rotation.y += diff * Math.min(1, Math.min(delta, 0.05) * 9);
    }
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
      <mesh position={[0, 0.078, -0.018]}>
        <boxGeometry args={[0.128, 0.008, 0.088]} />
        <meshLambertMaterial color="#f8fafc" />
      </mesh>

      {/* Dial Face */}
      {dialTex && (
        <mesh position={[0, 0.0825, -0.018]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.118, 0.080]} />
          <meshLambertMaterial map={dialTex} />
        </mesh>
      )}

      {/* Animated Black Knife-Edge Needle */}
      <group ref={needleRef} position={[0, 0.0845, 0.018]} rotation={[0, 0.86, 0]}>
        <mesh position={[0, 0, -0.026]}>
          <boxGeometry args={[0.0016, 0.001, 0.052]} />
          <meshLambertMaterial color="#0f172a" />
        </mesh>
      </group>

      {/* Protective Acrylic Window */}
      <mesh position={[0, 0.0865, -0.018]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.12, 0.082]} />
        <meshLambertMaterial color="#ffffff" transparent opacity={0.14} />
      </mesh>

      {/* Zero-Adjust Screw */}
      <mesh position={[0, 0.076, 0.028]}>
        <cylinderGeometry args={[0.005, 0.005, 0.003, 12]} />
        <meshLambertMaterial color="#334155" />
      </mesh>

      {/* Large Recessed White Rotary Range Selector with Raised Bar Pointer */}
      <group position={[0, 0.078, 0.062]} rotation={[0, isVoltmeter ? -0.45 : 0.35, 0]}>
        <mesh>
          <cylinderGeometry args={[0.028, 0.029, 0.007, 20]} />
          <meshLambertMaterial color="#f1f5f9" />
        </mesh>
        <mesh position={[0, 0.005, 0]}>
          <boxGeometry args={[0.008, 0.006, 0.052]} />
          <meshLambertMaterial color="#e2e8f0" />
        </mesh>
        <mesh position={[0, 0.0085, -0.021]}>
          <boxGeometry args={[0.005, 0.002, 0.008]} />
          <meshLambertMaterial color="#0f172a" />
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
