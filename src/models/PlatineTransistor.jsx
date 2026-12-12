import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import TerminalSocket from './TerminalSocket.jsx';
import BoardCurrentFlow from './BoardCurrentFlow.jsx';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

const NO_RAYCAST = () => null;

/**
 * Generates crisp 2048×1400 Platine Transistor top schematic matching platine_real.jpg 1-to-1:
 * - Rounded-corner top tab "Etude du transistor"
 * - Exact open-top RV rheostat zigzag with wiper arrow from RV_TOP (no extra vertical trace)
 * - Clean NPN 2N2222A circle (r=52px) with B, C, E collars cleanly outside the circle
 * - Enlarged 0.44 × 0.30 m footprint (all 20 sockets ≥ 37.6mm apart)
 */
function createPlatineTexture() {
  if (typeof document === 'undefined') return null;
  const W = 2048;
  const H = 1400;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Top face spans 0.430m × 0.290m centered at (0, 0)
  const px = (lx) => ((lx + 0.215) / 0.430) * W;
  const py = (lz) => ((lz + 0.145) / 0.290) * H;

  // Crisp matte-white printed card under glossy plexiglass
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);

  // Recessed header tab ("Etude du transistor") + outer border stopping at tab walls
  const tabL = W * 0.16;
  const tabR = W * 0.84;
  const tabB = 112;
  const r = 24;
  ctx.save();
  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.moveTo(tabL, 20);
  ctx.lineTo(tabL, tabB - r);
  ctx.quadraticCurveTo(tabL, tabB, tabL + r, tabB);
  ctx.lineTo(tabR - r, tabB);
  ctx.quadraticCurveTo(tabR, tabB, tabR, tabB - r);
  ctx.lineTo(tabR, 20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(tabL, 24);
  ctx.lineTo(24, 24);
  ctx.lineTo(24, H - 24);
  ctx.lineTo(W - 24, H - 24);
  ctx.lineTo(W - 24, 24);
  ctx.lineTo(tabR, 24);
  ctx.stroke();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(tabL, 24);
  ctx.lineTo(tabL, tabB - r);
  ctx.quadraticCurveTo(tabL, tabB, tabL + r, tabB);
  ctx.lineTo(tabR - r, tabB);
  ctx.quadraticCurveTo(tabR, tabB, tabR, tabB - r);
  ctx.lineTo(tabR, 24);
  ctx.stroke();

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Etude du transistor', W / 2, 68);
  ctx.restore();

  const line = (x1, z1, x2, z2, lw = 7) => {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px(x1), py(z1));
    ctx.lineTo(px(x2), py(z2));
    ctx.stroke();
  };

  const resistorBoxV = (lx, zTop, zBot, label, rotateLabel = false) => {
    const cx = px(lx);
    const y1 = py(zTop);
    const y2 = py(zBot);
    const bw = 54;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(cx - bw / 2, y1, bw, y2 - y1);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 7;
    ctx.strokeRect(cx - bw / 2, y1, bw, y2 - y1);
    ctx.save();
    ctx.translate(cx, (y1 + y2) / 2);
    if (rotateLabel) ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#0f172a';
    ctx.font = rotateLabel ? '900 36px Arial, Helvetica, sans-serif' : '900 40px Arial, Helvetica, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  };

  const resistorBoxH = (xL, xR, lz, label) => {
    const x1 = px(xL);
    const x2 = px(xR);
    const cy = py(lz);
    const bh = 50;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x1, cy - bh / 2, x2 - x1, bh);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 7;
    ctx.strokeRect(x1, cy - bh / 2, x2 - x1, bh);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 40px Arial, Helvetica, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, (x1 + x2) / 2, cy);
  };

  const capH = (xL, xR, lz, label) => {
    const mx = (xL + xR) / 2;
    line(xL, lz, mx - 0.005, lz);
    line(mx + 0.005, lz, xR, lz);
    const cy = py(lz);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(px(mx - 0.005), cy - 28);
    ctx.lineTo(px(mx - 0.005), cy + 28);
    ctx.moveTo(px(mx + 0.005), cy - 28);
    ctx.lineTo(px(mx + 0.005), cy + 28);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 40px Arial, Helvetica, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, px(mx), cy + 52);
  };

  const capV = (lx, zTop, zBot, label) => {
    const mz = (zTop + zBot) / 2;
    line(lx, zTop, lx, mz - 0.004);
    line(lx, mz + 0.004, lx, zBot);
    const cx = px(lx);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx - 30, py(mz - 0.004));
    ctx.lineTo(cx + 30, py(mz - 0.004));
    ctx.moveTo(cx - 30, py(mz + 0.004));
    ctx.lineTo(cx + 30, py(mz + 0.004));
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 40px Arial, Helvetica, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx + 36, py(mz));
  };

  // === 1. TOP-LEFT POTENTIOMETER RV (Exact platine_real.jpg: open top of zigzag, wiper from RV_TOP) ===
  const rvX = -0.148;
  // Wiper lead from RV_TOP (-0.148, -0.104) -> down -> right -> down -> arrow left into zigzag
  line(rvX, -0.104, rvX, -0.092);
  line(rvX, -0.092, rvX + 0.022, -0.092);
  line(rvX + 0.022, -0.092, rvX + 0.022, -0.070);
  line(rvX + 0.022, -0.070, rvX + 0.006, -0.070);
  // Wiper arrowhead pointing left
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(px(rvX + 0.004), py(-0.070));
  ctx.lineTo(px(rvX + 0.011), py(-0.074));
  ctx.lineTo(px(rvX + 0.011), py(-0.066));
  ctx.closePath();
  ctx.fill();

  // Open-top vertical zigzag connected at bottom to RV_OUT (-0.148, -0.040)
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 7;
  ctx.beginPath();
  const zStart = -0.084;
  const zEnd = -0.056;
  const steps = 6;
  ctx.moveTo(px(rvX), py(zStart));
  for (let i = 0; i < steps; i++) {
    const zMid = zStart + ((i + 0.5) / steps) * (zEnd - zStart);
    const zNext = zStart + ((i + 1) / steps) * (zEnd - zStart);
    const dx = i % 2 === 0 ? 0.007 : -0.007;
    ctx.lineTo(px(rvX + dx), py(zMid));
    ctx.lineTo(px(rvX), py(zNext));
  }
  ctx.lineTo(px(rvX), py(-0.040));
  ctx.stroke();

  // === 2. TOP +Vcc RAIL: R1_TOP (-0.094) -> RC1_TOP (0.018) -> RC1 branch (0.062) -> VCC (0.184) ===
  line(-0.094, -0.104, 0.184, -0.104);

  // R1 & R2 voltage divider column (x = -0.094)
  line(-0.094, -0.104, -0.094, 0.114);
  resistorBoxV(-0.094, -0.072, -0.032, 'R1');
  resistorBoxV(-0.094, 0.038, 0.078, 'R2');

  // Input capacitor C1 (between C1_IN -0.148 and C1_OUT -0.094 at z=0.012)
  capH(-0.148, -0.094, 0.012, 'C1');

  // Base resistor Rb (between RB_IN -0.054 and B 0.008 at z=0.012)
  line(-0.054, 0.012, 0.008, 0.012);
  resistorBoxH(-0.040, -0.006, 0.012, 'Rb');

  // Collector resistors RC (x=0.018) & RC1 (x=0.062) — vertical labels rotated -90° matching platine_real.jpg
  line(0.018, -0.104, 0.018, -0.046);
  resistorBoxV(0.018, -0.092, -0.060, 'RC', true);
  line(0.062, -0.104, 0.062, -0.046);
  resistorBoxV(0.062, -0.092, -0.060, 'RC1', true);

  // === 3. NPN 2N2222A TRANSISTOR SYMBOL (clean r=52px circle, B/C/E outside!) ===
  const tx = px(0.042);
  const tz = py(0.012);
  const tr = 52;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.arc(tx, tz, tr, 0, Math.PI * 2);
  ctx.stroke();

  // Base vertical bar inside circle + lead from B (0.008, 0.012)
  ctx.beginPath();
  ctx.moveTo(px(0.008), tz);
  ctx.lineTo(tx - 16, tz);
  ctx.moveTo(tx - 16, tz - 26);
  ctx.lineTo(tx - 16, tz + 26);
  ctx.stroke();

  // Collector diagonal extending straight to circle rim + lead to C (0.046, -0.012)
  ctx.beginPath();
  ctx.moveTo(tx - 16, tz - 12);
  ctx.lineTo(tx + 24, tz - 46);
  ctx.lineTo(px(0.046), py(-0.012));
  ctx.stroke();

  // Emitter diagonal extending straight to circle rim + NPN outward arrow + lead to E (0.046, 0.038)
  ctx.beginPath();
  ctx.moveTo(tx - 16, tz + 12);
  ctx.lineTo(tx + 24, tz + 46);
  ctx.lineTo(px(0.046), py(0.038));
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(tx + 22, tz + 44);
  ctx.lineTo(tx + 6, tz + 40);
  ctx.lineTo(tx + 14, tz + 29);
  ctx.closePath();
  ctx.fill();

  // === 4. OUTPUT COUPLING CAPACITOR C2 (between C2_IN 0.108 and VS_OUT 0.184 at z=-0.004) ===
  capH(0.108, 0.184, -0.004, 'C2');

  // === 5. LOWER ROW: RE (0.076), CE (0.130), RL (0.184) down to GND rail (z=0.114) ===
  line(0.076, 0.062, 0.076, 0.114);
  resistorBoxV(0.076, 0.074, 0.102, 'RE');

  capV(0.130, 0.062, 0.114, 'CE');

  line(0.184, 0.062, 0.184, 0.114);
  resistorBoxV(0.184, 0.074, 0.102, 'RL');

  // === 6. BOTTOM GROUND RAIL: GND_L (-0.094) -> GND (0.184) at z=0.114 ===
  line(-0.094, 0.114, 0.184, 0.114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function PlatineTransistor({
  instrumentId = 'platine_transistor',
  baseCurrentUa = 45,
  selectedTerminal,
  highlightedTerminals = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels = false,
  powerOn = false,
  simulationActive = false,
  wires = [],
  showCurrentFlow = false,
  montageId = '',
  onZoomInstrument,
}) {
  const spec = INSTRUMENT_CATALOG.platine_transistor;
  const { invalidate } = useThree();
  const topTex = useMemo(() => createPlatineTexture(), []);
  const shaftRef = useRef(null);
  const currentAngleRef = useRef(0);

  useEffect(() => {
    return () => {
      if (topTex) topTex.dispose();
    };
  }, [topTex]);

  useEffect(() => {
    const clamped = Math.max(0, Math.min(120, Number(baseCurrentUa) || 0));
    const targetAngle = -(clamped / 120) * (Math.PI * 1.5);
    if (shaftRef.current && shaftRef.current.userData.init == null) {
      currentAngleRef.current = targetAngle;
      shaftRef.current.rotation.y = targetAngle;
      shaftRef.current.userData.init = true;
    }
    invalidate();
  }, [baseCurrentUa, invalidate]);

  // Smoothly rotate RV potentiometer shaft as baseCurrentUa changes (0..120 µA -> 270° sweep)
  useFrame((state, delta) => {
    if (!shaftRef.current) return;
    const clamped = Math.max(0, Math.min(120, Number(baseCurrentUa) || 0));
    const targetAngle = -(clamped / 120) * (Math.PI * 1.5);
    const diff = targetAngle - currentAngleRef.current;
    if (Math.abs(diff) > 0.002) {
      const dt = Math.min(delta, 0.05);
      currentAngleRef.current += diff * Math.min(1, dt * 12);
      shaftRef.current.rotation.y = currentAngleRef.current;
      state.invalidate();
    } else if (currentAngleRef.current !== targetAngle) {
      currentAngleRef.current = targetAngle;
      shaftRef.current.rotation.y = targetAngle;
    }
  });

  return (
    <group>
      {/* Enlarged 0.44 × 0.30 m White Acrylic Enclosure */}
      <mesh
        position={[0, 0.02, 0]}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (onZoomInstrument) onZoomInstrument(instrumentId);
        }}
      >
        <boxGeometry args={[0.44, 0.04, 0.30]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.24} metalness={0.05} />
      </mesh>

      {/* Glossy Acrylic Schematic Faceplate (0.430 × 0.290 m) */}
      <mesh position={[0, 0.0404, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
        <planeGeometry args={[0.430, 0.290]} />
        <meshStandardMaterial map={topTex} roughness={0.14} metalness={0.04} />
      </mesh>

      {/* 4 Metallic Corner Bolts */}
      {[
        [-0.198, -0.130],
        [0.198, -0.130],
        [-0.198, 0.130],
        [0.198, 0.130],
      ].map(([x, z], idx) => (
        <mesh key={idx} position={[x, 0.043, z]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.006, 0.006, 0.006, 6]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
        </mesh>
      ))}

      {/* Live-Rotating RV Potentiometer with Flat Washer, Brass Hex Nut & Slotted Shaft */}
      <group position={[-0.184, 0.041, -0.072]}>
        {/* Flat steel washer */}
        <mesh position={[0, 0.0009, 0]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.014, 0.014, 0.0018, 20]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
        </mesh>
        {/* Brass hex nut */}
        <mesh position={[0, 0.0045, 0]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.011, 0.011, 0.006, 6]} />
          <meshStandardMaterial color="#b45309" metalness={0.75} roughness={0.3} />
        </mesh>
        {/* Live-rotating slotted shaft */}
        <group ref={shaftRef} position={[0, 0.013, 0]}>
          <mesh raycast={NO_RAYCAST}>
            <cylinderGeometry args={[0.0052, 0.0052, 0.016, 16]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0.0082, 0]} raycast={NO_RAYCAST}>
            <boxGeometry args={[0.0096, 0.0012, 0.0016]} />
            <meshBasicMaterial color="#1e293b" />
          </mesh>
        </group>
      </group>

      {showCurrentFlow && (
        <BoardCurrentFlow
          boardType="platine"
          instrumentId={instrumentId}
          y={0.0422}
          powerOn={powerOn}
          simulationActive={simulationActive}
          wires={wires}
          montageId={montageId}
        />
      )}

      {/* All 20 Interactive 4mm Banana Sockets (≥ 37.6mm spacing, 0 overlapping hitboxes) */}
      {spec.terminals.map((t) => (
        <TerminalSocket
          key={t.id}
          instrumentId={instrumentId}
          terminalId={t.id}
          label={t.label}
          shortLabel={t.shortLabel}
          position={t.localPos}
          labelOffset={t.labelOffset}
          socketColor={t.socketColor}
          variant="banana4mm"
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

export default React.memo(PlatineTransistor);
