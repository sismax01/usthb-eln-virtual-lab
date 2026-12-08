import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import TerminalSocket from './TerminalSocket.jsx';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

function createJinlingDialTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 340;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 340);

  const cx = 256;
  const cy = 325;
  const rOuter = 220;
  const rMirror = 185;
  const rInner = 152;
  const startA = -Math.PI * 0.78;
  const endA = -Math.PI * 0.22;

  // Anti-parallax silver mirror arc
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(cx, cy, rMirror, startA, endA);
  ctx.stroke();

  // Outer mA arc & Inner µA arc
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, startA, endA);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, rInner, startA, endA);
  ctx.stroke();

  // Center-zero ticks: -150, -100, -50, 0, +50, +100, +150 µA
  const labels = ['-150', '-100', '-50', '0', '+50', '+100', '+150'];
  for (let i = 0; i <= 30; i++) {
    const frac = i / 30;
    const ang = startA + frac * (endA - startA);
    const major = i % 5 === 0;
    const len = major ? 22 : 11;
    ctx.strokeStyle = i === 15 ? '#dc2626' : '#0f172a';
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
    ctx.lineTo(cx + Math.cos(ang) * (rOuter + len), cy + Math.sin(ang) * (rOuter + len));
    ctx.stroke();
    if (major) {
      ctx.fillStyle = i === 15 ? '#dc2626' : '#0f172a';
      ctx.font = 'bold 22px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[i / 5], cx + Math.cos(ang) * (rOuter + 42), cy + Math.sin(ang) * (rOuter + 42));
    }
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('µA / mA', cx, 232);

  // Black lower header band
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 290, 512, 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Inter, Arial, sans-serif';
  ctx.fillText('GALVANOMETRE A ZERO CENTRAL · LD0607.4', cx, 322);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

export default function GalvanometerJinling({
  instrumentId = 'galvano_jinling',
  needleValue = 0, // Signed -1..+1 (0 = straight up center-zero!)
  selectedTerminal,
  highlightedTerminals = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels = false,
  onZoomInstrument,
}) {
  const spec = INSTRUMENT_CATALOG.galvano_jinling;
  const needleRef = useRef();
  const { invalidate } = useThree();
  const dialTex = useMemo(() => createJinlingDialTexture(), []);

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
    // Signed center-zero deflection: 0 => 0 rad (center), +1 => -0.84 rad (right), -1 => +0.84 rad (left)
    const clamped = Math.max(-1.06, Math.min(1.06, needleValue));
    const targetRotY = -clamped * 0.86;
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
      {/* Cream/Off-White Sloped Plastic Housing */}
      <mesh position={[0, 0.0425, 0]}>
        <boxGeometry args={[0.16, 0.085, 0.20]} />
        <meshLambertMaterial color="#f5f0e1" />
      </mesh>

      {/* Proud Clear Acrylic Meter Bezel (upper 60%) */}
      <mesh position={[0, 0.089, -0.025]}>
        <boxGeometry args={[0.146, 0.008, 0.11]} />
        <meshLambertMaterial color="#ffffff" />
      </mesh>

      {dialTex && (
        <mesh position={[0, 0.0935, -0.025]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.136, 0.096]} />
          <meshLambertMaterial map={dialTex} />
        </mesh>
      )}

      {/* Center-Zero Animated Needle */}
      <group ref={needleRef} position={[0, 0.0955, 0.018]}>
        <mesh position={[0, 0, -0.03]}>
          <boxGeometry args={[0.0015, 0.001, 0.06]} />
          <meshLambertMaterial color="#dc2626" />
        </mesh>
      </group>

      {/* Acrylic Glass */}
      <mesh position={[0, 0.0975, -0.025]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.138, 0.098]} />
        <meshLambertMaterial color="#ffffff" transparent opacity={0.14} />
      </mesh>

      {/* Black Horizontal Header Bar Above Bottom Terminals */}
      <mesh position={[0, 0.086, 0.045]}>
        <boxGeometry args={[0.146, 0.002, 0.014]} />
        <meshLambertMaterial color="#18181b" />
      </mesh>

      {/* Bottom Row of 3 Safety Sockets (±25mA, ±150µA, COM) */}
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
