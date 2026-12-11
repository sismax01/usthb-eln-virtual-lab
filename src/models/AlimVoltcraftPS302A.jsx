import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const NO_RAYCAST = () => null;
import TerminalSocket from './TerminalSocket.jsx';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

const ARC_SWEEP = 0.56 * Math.PI;

function createVoltcraftPanelTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#c5c7c4';
  ctx.fillRect(0, 0, 768, 480);

  // Header: VOLTCRAFT red box + blue title
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 18, 210, 42);
  ctx.fillStyle = '#dc2626';
  ctx.font = 'italic 900 28px Inter, Arial, sans-serif';
  ctx.fillText('VOLTCRAFT.', 38, 48);

  ctx.fillStyle = '#3b7ea1';
  ctx.font = 'bold 20px Inter, Arial, sans-serif';
  ctx.fillText('LABORATORY POWER SUPPLY', 260, 46);
  ctx.textAlign = 'right';
  ctx.fillText('PS - 302A', 744, 46);
  ctx.textAlign = 'left';

  // Thick sky-blue horizontal stripe
  ctx.fillStyle = '#5a92b8';
  ctx.fillRect(20, 70, 728, 10);

  // Upper & Lower blue frames
  ctx.strokeStyle = '#5a92b8';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 92, 720, 172);
  ctx.strokeRect(24, 280, 720, 180);

  // Analog PM-60 Meter Face (left upper) with radial 0-30V & 0-2A scales
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(42, 106, 300, 144);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(42, 106, 300, 144);

  const mcx = 192;
  const mcy = 242;
  const rV = 104;
  const rA = 80;
  const startA = -Math.PI * 0.78;
  const endA = -Math.PI * 0.22;

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(mcx, mcy, rV, startA, endA);
  ctx.stroke();

  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mcx, mcy, rA, startA, endA);
  ctx.stroke();

  // Radial 0..30V ticks & labels
  for (let v = 0; v <= 30; v += 2) {
    const frac = v / 30;
    const ang = startA + frac * (endA - startA);
    const major = v % 10 === 0;
    const mid = v % 5 === 0;
    const len = major ? 12 : mid ? 8 : 5;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = major ? 2.5 : 1.4;
    ctx.beginPath();
    ctx.moveTo(mcx + Math.cos(ang) * rV, mcy + Math.sin(ang) * rV);
    ctx.lineTo(mcx + Math.cos(ang) * (rV + len), mcy + Math.sin(ang) * (rV + len));
    ctx.stroke();

    if (major) {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 14px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        v === 30 ? '30V' : String(v),
        mcx + Math.cos(ang) * (rV + 22),
        mcy + Math.sin(ang) * (rV + 22)
      );
    }
  }

  // Radial 0..2A ticks & labels
  for (let i = 0; i <= 20; i++) {
    const frac = i / 20;
    const ang = startA + frac * (endA - startA);
    const major = i % 5 === 0;
    const len = major ? 9 : 5;
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = major ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(mcx + Math.cos(ang) * rA, mcy + Math.sin(ang) * rA);
    ctx.lineTo(mcx + Math.cos(ang) * (rA - len), mcy + Math.sin(ang) * (rA - len));
    ctx.stroke();

    if (i % 10 === 0) {
      ctx.fillStyle = '#b91c1c';
      ctx.font = 'bold 12px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        i === 20 ? '2A' : String(i / 10),
        mcx + Math.cos(ang) * (rA - 19),
        mcy + Math.sin(ang) * (rA - 19)
      );
    }
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 13px Inter, Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('PM-60                 CLASS 2.5', 56, 240);

  // Toggle & LED labels (LEDs placed to the right of CONST V / TEMP / CONST A)
  ctx.fillStyle = '#3b7ea1';
  ctx.font = 'bold 18px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VOLT', 432, 134);
  ctx.fillText('AMP', 432, 234);

  ctx.textAlign = 'right';
  ctx.fillText('CONST V', 666, 138);
  ctx.fillText('TEMP', 666, 184);
  ctx.fillText('CONST A', 666, 230);
  ctx.textAlign = 'left';

  // Lower header bars: VOLT | AMPERE | OUTPUT
  ctx.fillStyle = '#5a92b8';
  ctx.fillRect(24, 280, 280, 32);
  ctx.fillRect(314, 280, 105, 32);
  ctx.fillRect(429, 280, 315, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Inter, Arial, sans-serif';
  ctx.fillText('VOLT', 135, 303);
  ctx.fillText('AMPERE', 328, 303);
  ctx.fillText('OUTPUT', 556, 303);

  // COARSE / FINE labels above knobs & polarity markings above sockets
  ctx.fillStyle = '#3b7ea1';
  ctx.font = 'bold 16px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('COARSE', 102, 336);
  ctx.fillText('FINE', 226, 336);
  ctx.fillText('LIMIT', 366, 336);
  ctx.fillText('0-30V / 2A', 586, 334);

  // Socket polarity markings (- , ⏚ , +) aligned over x = 0.026, 0.056, 0.086
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px Inter, Arial, sans-serif';
  ctx.fillText('−', 478, 362);
  ctx.fillText('⏚', 587, 362);
  ctx.fillStyle = '#dc2626';
  ctx.fillText('+', 696, 362);
  ctx.textAlign = 'left';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export default function AlimVoltcraftPS302A({
  instrumentId = 'alim_voltcraft',
  voltage = 12,
  powerOn = false,
  selectedTerminal,
  highlightedTerminals = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels = false,
  onZoomInstrument,
}) {
  const spec = INSTRUMENT_CATALOG.alim_voltcraft;
  const needleRef = useRef();
  const coarseRef = useRef();
  const fineRef = useRef();
  const { invalidate } = useThree();
  const panelTex = useMemo(() => createVoltcraftPanelTexture(), []);

  const vClamped = Math.max(0, Math.min(30, Number(voltage) || 0));
  const targetCoarse = (1 - 2 * (vClamped / 30)) * 2.35;
  const targetFine = (1 - 2 * (vClamped % 1)) * 2.1;

  useEffect(() => {
    if (needleRef.current && needleRef.current.userData.init == null) {
      const frac = powerOn ? Math.max(0, Math.min(1, vClamped / 30)) : 0;
      needleRef.current.rotation.z = (0.5 - frac) * ARC_SWEEP;
      needleRef.current.userData.init = true;
    }
    if (coarseRef.current && coarseRef.current.userData.init == null) {
      coarseRef.current.rotation.y = targetCoarse;
      coarseRef.current.userData.init = true;
    }
    if (fineRef.current && fineRef.current.userData.init == null) {
      fineRef.current.rotation.y = targetFine;
      fineRef.current.userData.init = true;
    }
    invalidate();
  }, [voltage, powerOn, vClamped, targetCoarse, targetFine, invalidate]);

  useEffect(() => {
    return () => {
      if (panelTex) panelTex.dispose();
    };
  }, [panelTex]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    let dirty = false;
    if (needleRef.current) {
      const frac = powerOn ? Math.max(0, Math.min(1, vClamped / 30)) : 0;
      const targetZ = (0.5 - frac) * ARC_SWEEP;
      const diff = targetZ - needleRef.current.rotation.z;
      if (Math.abs(diff) > 0.002) {
        needleRef.current.rotation.z += diff * Math.min(1, dt * 9);
        dirty = true;
      }
    }
    if (coarseRef.current) {
      const cDiff = targetCoarse - coarseRef.current.rotation.y;
      if (Math.abs(cDiff) > 0.002) {
        coarseRef.current.rotation.y += cDiff * Math.min(1, dt * 10);
        dirty = true;
      }
    }
    if (fineRef.current) {
      const fDiff = targetFine - fineRef.current.rotation.y;
      if (Math.abs(fDiff) > 0.002) {
        fineRef.current.rotation.y += fDiff * Math.min(1, dt * 10);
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
      {/* Light-Grey Painted Steel U-Shell */}
      <mesh position={[0, 0.07, 0]}>
        <boxGeometry args={[0.22, 0.14, 0.24]} />
        <meshLambertMaterial color="#b5b6b2" />
      </mesh>

      {/* Recessed Front Faceplate */}
      {panelTex && (
        <mesh position={[0, 0.07, 0.1206]} raycast={NO_RAYCAST}>
          <planeGeometry args={[0.212, 0.132]} />
          <meshLambertMaterial map={panelTex} />
        </mesh>
      )}

      {/* Animated Thin Red Needle on PM-60 Meter with black pivot cap */}
      <group ref={needleRef} position={[-0.053, 0.0695, 0.122]}>
        <mesh position={[0, 0.0155, 0]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.0014, 0.031, 0.001]} />
          <meshLambertMaterial color="#dc2626" />
        </mesh>
      </group>
      <mesh position={[-0.053, 0.0695, 0.1225]} rotation={[Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
        <cylinderGeometry args={[0.0036, 0.0036, 0.002, 12]} />
        <meshLambertMaterial color="#18181b" />
      </mesh>

      {/* VOLT / AMP Toggle Switch */}
      <group position={[0.013, 0.088, 0.123]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.0045, 0.005, 0.005, 12]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.003, 0.005]} rotation={[0.45, 0, 0]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.0018, 0.0022, 0.011, 10]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.25} />
        </mesh>
      </group>

      {/* 3 Vertical Status LEDs to the RIGHT of CONST V / TEMP / CONST A */}
      {[
        { y: 0.101, col: '#22c55e', lit: powerOn },
        { y: 0.088, col: '#f59e0b', lit: false },
        { y: 0.075, col: '#ef4444', lit: false },
      ].map((led, idx) => (
        <mesh key={idx} position={[0.09, led.y, 0.122]} rotation={[Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.0032, 0.0032, 0.003, 10]} />
          <meshLambertMaterial
            color={led.lit ? led.col : '#334155'}
            emissive={led.lit ? led.col : '#000000'}
            emissiveIntensity={led.lit ? 0.9 : 0}
          />
        </mesh>
      ))}

      {/* COARSE Knob (animated with voltage) */}
      <group position={[-0.078, 0.036, 0.128]} rotation={[Math.PI / 2, 0, 0]}>
        <group ref={coarseRef}>
          <mesh raycast={NO_RAYCAST}>
            <cylinderGeometry args={[0.011, 0.012, 0.014, 14]} />
            <meshLambertMaterial color="#9ca3af" />
          </mesh>
          <mesh position={[0, 0.0074, -0.005]} raycast={NO_RAYCAST}>
            <boxGeometry args={[0.0022, 0.0012, 0.008]} />
            <meshLambertMaterial color="#0f172a" />
          </mesh>
        </group>
      </group>

      {/* FINE Knob (animated with fractional voltage) */}
      <group position={[-0.044, 0.036, 0.128]} rotation={[Math.PI / 2, 0, 0]}>
        <group ref={fineRef}>
          <mesh raycast={NO_RAYCAST}>
            <cylinderGeometry args={[0.011, 0.012, 0.014, 14]} />
            <meshLambertMaterial color="#9ca3af" />
          </mesh>
          <mesh position={[0, 0.0074, -0.005]} raycast={NO_RAYCAST}>
            <boxGeometry args={[0.0022, 0.0012, 0.008]} />
            <meshLambertMaterial color="#0f172a" />
          </mesh>
        </group>
      </group>

      {/* AMPERE Limit Knob */}
      <group position={[-0.006, 0.036, 0.128]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.011, 0.012, 0.014, 14]} />
          <meshLambertMaterial color="#9ca3af" />
        </mesh>
        <mesh position={[0, 0.0074, -0.005]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.0022, 0.0012, 0.008]} />
          <meshLambertMaterial color="#0f172a" />
        </mesh>
      </group>

      {/* Interactive Front-Facing Blue / Yellow / Red 4mm Sockets */}
      {spec.terminals.map((term) => (
        <TerminalSocket
          key={term.id}
          instrumentId={instrumentId}
          terminalId={term.id}
          shortLabel={term.shortLabel}
          label={term.label}
          position={term.localPos}
          rotation={term.rotation}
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
