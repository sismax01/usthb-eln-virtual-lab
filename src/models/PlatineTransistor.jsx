import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import TerminalSocket from './TerminalSocket.jsx';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

function createPlatineTexture() {
  if (typeof document === 'undefined') return null;
  const W = 1440;
  const H = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const px = (lx) => ((lx + 0.176) / 0.352) * W;
  const py = (lz) => ((lz + 0.121) / 0.242) * H;

  // Glossy white acrylic plexiglass
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, W, H);

  // Outer black border + top header box ("Étude du transistor")
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, W - 48, H - 48);
  ctx.strokeRect(320, 24, W - 640, 68);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 42px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Étude du transistor', W / 2, 72);

  const line = (x1, z1, x2, z2) => {
    ctx.beginPath();
    ctx.moveTo(px(x1), py(z1));
    ctx.lineTo(px(x2), py(z2));
    ctx.stroke();
  };
  const drawResistorBox = (lx, lz, w, h, label, verticalText = false) => {
    const cx = px(lx);
    const cy = py(lz);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 24px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (verticalText) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(label, 0, 0);
      ctx.restore();
    } else {
      ctx.fillText(label, cx, cy);
    }
  };
  const drawCap = (lx, lz, horiz, label) => {
    const cx = px(lx);
    const cy = py(lz);
    // Clear white gap between plates so printed trace never cuts through the capacitor!
    ctx.fillStyle = '#f8fafc';
    if (horiz) ctx.fillRect(cx - 8, cy - 18, 16, 36);
    else ctx.fillRect(cx - 18, cy - 8, 36, 16);

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    if (horiz) {
      ctx.moveTo(cx - 8, cy - 22);
      ctx.lineTo(cx - 8, cy + 22);
      ctx.moveTo(cx + 8, cy - 22);
      ctx.lineTo(cx + 8, cy + 22);
    } else {
      ctx.moveTo(cx - 22, cy - 8);
      ctx.lineTo(cx + 22, cy - 8);
      ctx.moveTo(cx - 22, cy + 8);
      ctx.lineTo(cx + 22, cy + 8);
    }
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 24px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, horiz ? cx : cx + 44, horiz ? cy + 42 : cy + 6);
  };

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4.5;

  // Top +Vcc rail & Bottom GND rail
  line(-0.074, -0.084, 0.148, -0.084);
  line(-0.074, 0.094, 0.148, 0.094);

  // Rheostat RV symbol (zigzag + wiper arrow, matches platine_real.jpg)
  line(-0.118, -0.084, -0.118, -0.068);
  line(-0.118, -0.044, -0.118, -0.030);
  ctx.beginPath();
  const rx = px(-0.118);
  const ry0 = py(-0.068);
  const ry1 = py(-0.044);
  const step = (ry1 - ry0) / 5;
  ctx.moveTo(rx, ry0);
  for (let k = 1; k <= 4; k++) {
    ctx.lineTo(rx + (k % 2 === 1 ? 14 : -14), ry0 + step * k);
  }
  ctx.lineTo(rx, ry1);
  // Wiper arrow from top red socket
  ctx.moveTo(rx, py(-0.084));
  ctx.lineTo(rx + 26, py(-0.084));
  ctx.lineTo(rx + 26, (ry0 + ry1) / 2);
  ctx.lineTo(rx + 12, (ry0 + ry1) / 2);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(rx + 10, (ry0 + ry1) / 2);
  ctx.lineTo(rx + 20, (ry0 + ry1) / 2 - 6);
  ctx.lineTo(rx + 20, (ry0 + ry1) / 2 + 6);
  ctx.closePath();
  ctx.fill();

  // R1 (top) & R2 (bottom) voltage divider
  line(-0.074, -0.084, -0.074, 0.094);
  drawResistorBox(-0.074, -0.038, 42, 86, 'R1');
  drawResistorBox(-0.074, 0.050, 42, 86, 'R2');

  // C1 coupling capacitor (C1_IN -> C1_OUT)
  line(-0.118, 0.008, -0.074, 0.008);
  drawCap(-0.096, 0.008, true, 'C1');

  // Rb base resistor (RB_IN -> B)
  line(-0.046, 0.008, 0.012, 0.008);
  drawResistorBox(-0.017, 0.008, 90, 38, 'Rb');

  // RC & RC1 collector resistors hanging from top rail (vertical text so 'RC1' fits crisply!)
  line(0.020, -0.084, 0.020, -0.032);
  drawResistorBox(0.020, -0.058, 36, 72, 'RC', true);
  line(0.056, -0.084, 0.056, -0.032);
  drawResistorBox(0.056, -0.058, 36, 72, 'RC1', true);

  // NPN Transistor 2N2222A symbol aligned to B (0.012, 0.008), C (0.042, -0.012), E (0.042, 0.030)
  const tx = px(0.036);
  const ty = py(0.008);
  ctx.save();
  ctx.beginPath();
  ctx.arc(tx, ty, 58, 0, Math.PI * 2);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4.5;
  ctx.stroke();
  // Base bar
  ctx.beginPath();
  ctx.moveTo(px(0.012), ty);
  ctx.lineTo(tx - 16, ty);
  ctx.moveTo(tx - 16, ty - 28);
  ctx.lineTo(tx - 16, ty + 28);
  // Collector & Emitter diagonals to exact C/E socket centers
  ctx.moveTo(tx - 16, ty - 14);
  ctx.lineTo(px(0.042), py(-0.012));
  ctx.moveTo(tx - 16, ty + 14);
  ctx.lineTo(px(0.042), py(0.030));
  ctx.stroke();
  // Emitter arrow right on the emitter diagonal
  const ex0 = tx - 16;
  const ey0 = ty + 14;
  const ex1 = px(0.042);
  const ey1 = py(0.030);
  const mx = ex0 + (ex1 - ex0) * 0.62;
  const my = ey0 + (ey1 - ey0) * 0.62;
  const ang = Math.atan2(ey1 - ey0, ex1 - ex0);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(mx + Math.cos(ang) * 14, my + Math.sin(ang) * 14);
  ctx.lineTo(mx + Math.cos(ang + 2.4) * 14, my + Math.sin(ang + 2.4) * 14);
  ctx.lineTo(mx + Math.cos(ang - 2.4) * 14, my + Math.sin(ang - 2.4) * 14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // C2 output coupling capacitor (C2_IN -> VS_OUT)
  line(0.088, -0.004, 0.148, -0.004);
  drawCap(0.118, -0.004, true, 'C2');

  // RE, CE, RL vertical branches to bottom GND rail
  line(0.062, 0.046, 0.062, 0.094);
  drawResistorBox(0.062, 0.070, 42, 66, 'RE');

  line(0.104, 0.046, 0.104, 0.094);
  drawCap(0.104, 0.070, false, 'CE');

  line(0.148, 0.046, 0.148, 0.094);
  drawResistorBox(0.148, 0.070, 42, 66, 'RL');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

export default function PlatineTransistor({
  instrumentId = 'platine_transistor',
  selectedTerminal,
  highlightedTerminals = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels = false,
  onZoomInstrument,
}) {
  const spec = INSTRUMENT_CATALOG.platine_transistor;
  const topTex = useMemo(() => createPlatineTexture(), []);

  useEffect(() => {
    return () => {
      if (topTex) topTex.dispose();
    };
  }, [topTex]);

  return (
    <group
      name={`instrument-${instrumentId}`}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (onZoomInstrument) onZoomInstrument(instrumentId);
      }}
    >
      {/* White Plexiglass / Acrylic Enclosure (0.36 x 0.25 m) */}
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.36, 0.04, 0.25]} />
        <meshLambertMaterial color="#e2e8f0" />
      </mesh>

      {/* Crisp Printed Schematic Top Face */}
      {topTex && (
        <mesh position={[0, 0.0405, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.352, 0.242]} />
          <meshLambertMaterial map={topTex} />
        </mesh>
      )}

      {/* 4 Metallic Corner Hex Mounting Bolts */}
      {[
        [-0.162, -0.108],
        [0.162, -0.108],
        [-0.162, 0.108],
        [0.162, 0.108],
      ].map(([bx, bz], i) => (
        <mesh key={i} position={[bx, 0.044, bz]}>
          <cylinderGeometry args={[0.007, 0.007, 0.007, 6]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.82} roughness={0.28} />
        </mesh>
      ))}

      {/* Real Metal Rotary Potentiometer Shaft & Hex Nut */}
      <group position={[-0.148, 0.046, -0.062]}>
        <mesh>
          <cylinderGeometry args={[0.011, 0.011, 0.006, 6]} />
          <meshStandardMaterial color="#b45309" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.009, 0]}>
          <cylinderGeometry args={[0.005, 0.005, 0.016, 12]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
        </mesh>
      </group>

      {/* All 20 Real Color-Coded 4mm Banana Sockets */}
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
          variant="standard"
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
