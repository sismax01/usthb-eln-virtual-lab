import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const NO_RAYCAST = () => null;
import TerminalSocket from './TerminalSocket.jsx';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

const HALF_ARC_SWEEP = 0.28 * Math.PI;

function createJinlingDialTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 452; // matches 0.136 x 0.096 plane aspect (1.416)
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 640, 452);

  const cx = 320;
  const cy = 418;
  const rOuter = 290;
  const rMirror = 248;
  const rInner = 210;
  const startA = -Math.PI * 0.78;
  const endA = -Math.PI * 0.22;

  // Anti-parallax silver mirror arc
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.arc(cx, cy, rMirror, startA, endA);
  ctx.stroke();

  // Outer ±25 mA arc (black) & Inner ±150 µA arc (blue)
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, startA, endA);
  ctx.stroke();

  // Subtle red >100% overload zones at both ends (-25.. and +25..)
  const overDelta = 0.032 * Math.PI;
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, startA - overDelta, startA);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, endA, endA + overDelta);
  ctx.stroke();
  for (const ang of [startA - overDelta * 0.5, startA - overDelta, endA + overDelta * 0.5, endA + overDelta]) {
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
    ctx.lineTo(cx + Math.cos(ang) * (rOuter + 18), cy + Math.sin(ang) * (rOuter + 18));
    ctx.stroke();
  }

  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, rInner, startA, endA);
  ctx.stroke();

  // Outer center-zero ticks: -25..0..+25 mA
  for (let i = 0; i <= 50; i++) {
    const frac = i / 50;
    const ang = startA + frac * (endA - startA);
    const val = i - 25;
    const major = val % 5 === 0;
    const len = major ? 24 : 11;
    ctx.strokeStyle = val === 0 ? '#dc2626' : '#0f172a';
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
    ctx.lineTo(cx + Math.cos(ang) * (rOuter + len), cy + Math.sin(ang) * (rOuter + len));
    ctx.stroke();

    if (val % 10 === 0 || val === -25 || val === 25) {
      ctx.fillStyle = val === 0 ? '#dc2626' : '#0f172a';
      ctx.font = 'bold 23px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lbl = val > 0 ? `+${val}` : String(val);
      ctx.fillText(lbl, cx + Math.cos(ang) * (rOuter + 46), cy + Math.sin(ang) * (rOuter + 46));
    }
  }

  // Inner center-zero ticks: -150..0..+150 µA
  const uaLabels = ['-150', '-100', '-50', '0', '+50', '+100', '+150'];
  for (let i = 0; i <= 30; i++) {
    const frac = i / 30;
    const ang = startA + frac * (endA - startA);
    const major = i % 5 === 0;
    const len = major ? 18 : 9;
    ctx.strokeStyle = i === 15 ? '#dc2626' : '#1d4ed8';
    ctx.lineWidth = major ? 3.5 : 1.8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rInner, cy + Math.sin(ang) * rInner);
    ctx.lineTo(cx + Math.cos(ang) * (rInner - len), cy + Math.sin(ang) * (rInner - len));
    ctx.stroke();

    if (major) {
      ctx.fillStyle = i === 15 ? '#dc2626' : '#1d4ed8';
      ctx.font = 'bold 20px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(uaLabels[i / 5], cx + Math.cos(ang) * (rInner - 36), cy + Math.sin(ang) * (rInner - 36));
    }
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 28px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('mA (ext) · µA (int)', cx, 344);

  // Black lower header band
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 388, 640, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 23px Inter, Arial, sans-serif';
  ctx.fillText('GALVANOMETRE A ZERO CENTRAL · LD0607.4', cx, 426);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createJinlingHeaderTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, 512, 64);
  ctx.font = 'bold 26px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f87171';
  ctx.fillText('±25 mA', 88, 34);
  ctx.fillStyle = '#34d399';
  ctx.fillText('±150 µA', 256, 34);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('COM', 424, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export default function GalvanometerJinling({
  instrumentId = 'galvano_jinling',
  needleValue = 0, // Signed -1..+1 (0 = straight up center-zero!)
  calibre = 150,
  overloaded = false,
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
  const headerTex = useMemo(() => createJinlingHeaderTexture(), []);
  useEffect(() => () => headerTex.dispose(), [headerTex]);
  const dialTex = useMemo(() => createJinlingDialTexture(), []);

  // Determine active red jack (±25 mA at x = -0.048 vs ±150 µA at x = 0)
  const isMaRange = Number(calibre) >= 1000;
  const activeJackX = isMaRange ? -0.048 : 0.0;

  useEffect(() => {
    if (needleRef.current && needleRef.current.userData.init == null) {
      const clamped = Math.max(-1.06, Math.min(1.06, needleValue));
      needleRef.current.rotation.y = -clamped * HALF_ARC_SWEEP;
      needleRef.current.userData.init = true;
    }
    invalidate();
  }, [needleValue, calibre, overloaded, invalidate]);

  useEffect(() => {
    return () => {
      if (dialTex) dialTex.dispose();
    };
  }, [dialTex]);

  useFrame((state, delta) => {
    if (!needleRef.current) return;
    const clamped = Math.max(-1.06, Math.min(1.06, needleValue));
    const targetRotY = -clamped * HALF_ARC_SWEEP;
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
      <mesh position={[0, 0.089, -0.025]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.146, 0.008, 0.11]} />
        <meshLambertMaterial color="#ffffff" />
      </mesh>

      {dialTex && (
        <mesh position={[0, 0.0935, -0.025]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
          <planeGeometry args={[0.136, 0.096]} />
          <meshLambertMaterial map={dialTex} />
        </mesh>
      )}

      {/* Center-Zero Animated Needle (black normally, red on overload) */}
      <group ref={needleRef} position={[0, 0.0955, 0.0158]}>
        <mesh position={[0, 0, -0.031]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.0015, 0.001, 0.062]} />
          <meshLambertMaterial color={overloaded ? '#dc2626' : '#0f172a'} />
        </mesh>
      </group>

      {/* Overload Red LED on bezel */}
      {overloaded && (
        <mesh position={[0.058, 0.094, -0.068]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.0038, 0.0038, 0.0025, 10]} />
          <meshLambertMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={1.1} />
        </mesh>
      )}

      {/* Acrylic Glass */}
      <mesh position={[0, 0.0975, -0.025]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
        <planeGeometry args={[0.138, 0.098]} />
        <meshLambertMaterial color="#ffffff" transparent opacity={0.14} />
      </mesh>

      {/* Black Horizontal Header Bar Above Bottom Terminals with ±25mA / ±150µA / COM Silkscreen */}
      <mesh position={[0, 0.086, 0.045]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.146, 0.002, 0.014]} />
        <meshLambertMaterial color="#18181b" />
      </mesh>
      <mesh position={[0, 0.0872, 0.045]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
        <planeGeometry args={[0.144, 0.013]} />
        <meshBasicMaterial map={headerTex} />
      </mesh>

      {/* Active Red Jack Indicator Ring (±150 µA vs ±25 mA) */}
      <mesh position={[activeJackX, 0.0862, 0.072]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
        <ringGeometry args={[0.0095, 0.013, 20]} />
        <meshBasicMaterial color={overloaded ? '#ef4444' : '#10b981'} />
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
