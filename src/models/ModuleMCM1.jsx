import React, { useEffect, useMemo, useState } from 'react';
import { BadgeSprite } from './spriteBadge.jsx';
import * as THREE from 'three';
import TerminalSocket from './TerminalSocket.jsx';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

function createMCM1SilkscreenTexture() {
  if (typeof document === 'undefined') return null;
  const W = 2048;
  const H = 1228;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const px = (lx) => ((lx + 0.244) / 0.488) * W;
  const py = (lz) => ((lz + 0.144) / 0.288) * H;

  // Classic Elettronica Veneta emerald PCB solder mask
  ctx.fillStyle = '#186a38';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 5;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  // Header
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 36px Inter, Arial, sans-serif';
  ctx.fillText('EV  MCM1', 46, 72);
  ctx.font = 'bold 20px Inter, Arial, sans-serif';
  ctx.fillStyle = '#d1fae5';
  ctx.fillText('BASIC ELECTRICITY I — DC CIRCUITS', 250, 70);

  // Labo 1 red-bordered sticker
  ctx.fillStyle = '#fef2f2';
  ctx.fillRect(46, 86, 134, 34);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 3;
  ctx.strokeRect(46, 86, 134, 34);
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 21px Inter, Arial, sans-serif';
  ctx.fillText('Labo 1', 76, 111);

  // POWER DIN box top-right
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(px(0.175), py(-0.136), px(0.238) - px(0.175), py(-0.098) - py(-0.136));
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px Inter, Arial, sans-serif';
  ctx.fillText('POWER', px(0.180), py(-0.123));

  const drawSubtleBlock = (x, y, w, h, title, sub) => {
    ctx.save();
    ctx.setLineDash([12, 8]);
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.font = 'bold 16px Inter, Arial, sans-serif';
    ctx.fillText(title, x + 14, y + 26);
    ctx.font = '14px monospace';
    ctx.fillStyle = 'rgba(209,250,229,0.42)';
    ctx.fillText(sub, x + 14, y + 48);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 24, y + 86);
    ctx.lineTo(x + w - 24, y + 86);
    ctx.moveTo(x + 24, y + h - 32);
    ctx.lineTo(x + w - 24, y + h - 32);
    ctx.stroke();
    ctx.restore();
  };

  drawSubtleBlock(44, 140, 440, 290, 'LAMPS & LEDS', 'RV1 · PS1/2 · LD1–3');
  drawSubtleBlock(506, 140, 440, 290, 'RELAY', 'RV2 · RL1 · LD4/5');
  drawSubtleBlock(968, 140, 440, 290, 'PARALLEL RESISTIVE CIRCUITS', 'R6 · R7 · R8');
  drawSubtleBlock(1430, 140, 574, 290, 'SERIES RESISTIVE CIRCUITS', 'RV3 · R9 · R10 · R11');
  drawSubtleBlock(44, 460, 240, 724, 'CIRCUITS I', 'R12–R14 · RV4');
  drawSubtleBlock(1796, 460, 208, 724, 'STAR & DELTA', 'R25–R30');

  const line = (x1, z1, x2, z2, dashed = false) => {
    ctx.save();
    if (dashed) ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(px(x1), py(z1));
    ctx.lineTo(px(x2), py(z2));
    ctx.stroke();
    ctx.restore();
  };
  const meterCircle = (lx, lz, letter) => {
    const cx = px(lx);
    const cy = py(lz);
    ctx.save();
    ctx.fillStyle = '#186a38';
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, cx, cy + 1);
    ctx.restore();
  };
  const label = (lx, lz, text, color = '#ffffff', size = 19, align = 'center') => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.font = `bold ${size}px monospace`;
    ctx.textAlign = align;
    ctx.fillText(text, px(lx), py(lz));
    ctx.restore();
  };

  const pillBadge = (lx, lz, text, accent = '#ffffff', size = 18) => {
    ctx.save();
    ctx.font = `900 ${size}px Inter, Arial, sans-serif`;
    const bw = ctx.measureText(text).width + 16;
    const bh = size + 10;
    const cx = px(lx);
    const cy = py(lz);
    ctx.fillStyle = 'rgba(6, 42, 28, 0.92)';
    ctx.beginPath();
    ctx.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, 7);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy + 1);
    ctx.restore();
  };

  // ==================== ACTIVE BLOCK 1: CIRCUITS II (SUPERPOSITION) ====================
  ctx.save();
  ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
  ctx.fillRect(px(-0.175), py(-0.022), px(0.024) - px(-0.175), py(0.138) - py(-0.022));
  ctx.setLineDash([12, 7]);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.strokeRect(px(-0.175), py(-0.022), px(0.024) - px(-0.175), py(0.138) - py(-0.022));
  ctx.setLineDash([]);
  label(-0.170, -0.008, 'PARALLEL & SERIES CIRCUITS II (TP1 SUPERPOSITION)', '#fef08a', 18, 'left');

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.5;
  label(-0.162, 0.004, '+12V', '#fca5a5', 16);
  label(-0.118, 0.004, '+12V', '#fca5a5', 16);
  // RV5 vertical divider: 41 -> J30 -> 42 -> RV5 -> 43 -> GND
  line(-0.162, 0.008, -0.162, 0.120);
  line(-0.162, 0.020, -0.138, 0.020);
  line(-0.138, 0.020, -0.138, 0.044);
  line(-0.138, 0.044, -0.162, 0.044);
  // Wiper 44 -> J32 -> 45
  line(-0.162, 0.056, -0.130, 0.056);
  line(-0.130, 0.056, -0.130, 0.034);
  line(-0.130, 0.034, -0.094, 0.034);
  line(-0.118, 0.008, -0.118, 0.034);
  line(-0.094, 0.014, -0.094, 0.034);
  // Ammeter (A) between 45 and 46 (dashed), bridged by J33
  line(-0.094, 0.014, -0.056, 0.014, true);
  line(-0.094, 0.036, -0.056, 0.036);
  line(-0.056, 0.014, -0.056, 0.036);
  meterCircle(-0.075, 0.014, 'A');
  // Voltmeter (V) between 47 and 48 (dashed)
  line(-0.056, 0.014, -0.056, 0.092);
  line(-0.056, 0.092, -0.088, 0.092);
  line(-0.088, 0.092, -0.088, 0.120, true);
  meterCircle(-0.088, 0.106, 'V');
  // Branch 1: J34 -> R15 -> R17 (with parallel J35 bypass to left of R17!)
  line(-0.056, 0.022, -0.032, 0.022);
  line(-0.032, 0.022, -0.032, 0.104);
  line(-0.032, 0.072, -0.048, 0.072);
  line(-0.048, 0.072, -0.048, 0.104);
  line(-0.048, 0.104, -0.032, 0.104);
  // Branch 2: 49 -> J36 -> 50 -> R16
  line(-0.056, 0.016, -0.004, 0.016);
  line(-0.004, 0.016, -0.004, 0.104);
  // Common node before R18 (with J37 across R18) -> GND bus (z=0.120)
  line(-0.032, 0.104, -0.004, 0.104);
  line(-0.018, 0.104, -0.018, 0.120);
  line(-0.002, 0.104, -0.002, 0.120);
  // Bottom GND bus
  line(-0.168, 0.120, 0.012, 0.120);
  label(-0.168, 0.134, '⊥ GND', '#cbd5e1', 15, 'left');

  // Crisp, non-overlapping white component & jumper silkscreen labels
  pillBadge(-0.145, 0.048, 'RV5', '#fde047', 16);
  pillBadge(-0.019, 0.052, 'R15 1k', '#ffffff', 15);
  pillBadge(-0.019, 0.088, 'R17 1k', '#ffffff', 15);
  pillBadge(0.007, 0.082, 'R16 1.5k', '#ffffff', 15);
  pillBadge(-0.018, 0.132, 'R18 2.2k', '#fde047', 15);
  label(-0.138, 0.012, 'J30', '#fef08a', 14);
  label(-0.106, 0.012, 'J31', '#fef08a', 14);
  label(-0.098, 0.047, 'J32', '#fef08a', 14);
  label(-0.072, 0.049, 'J33', '#fef08a', 14);
  label(-0.032, 0.013, 'J34', '#fef08a', 14);
  label(-0.062, 0.088, 'J35', '#fef08a', 14);
  label(0.011, 0.040, 'J36', '#fef08a', 14);
  label(0.013, 0.118, 'J37', '#fef08a', 14);

  // Socket numbers
  label(-0.171, 0.016, '41', '#fef08a', 15);
  label(-0.171, 0.046, '42', '#fef08a', 15);
  label(-0.171, 0.078, '43', '#fef08a', 15);
  label(-0.130, 0.070, '44', '#fef08a', 15);
  label(-0.094, 0.004, '45', '#fca5a5', 16);
  label(-0.056, 0.004, '46', '#93c5fd', 16);
  label(-0.102, 0.094, '47', '#fca5a5', 16);
  label(-0.102, 0.124, '48', '#e2e8f0', 16);
  label(0.010, 0.018, '49', '#fef08a', 15);
  label(0.010, 0.060, '50', '#fef08a', 15);
  ctx.restore();

  // ==================== ACTIVE BLOCK 2: CIRCUITS III (OHM / THÉVENIN / NORTON) ====================
  ctx.save();
  ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
  ctx.fillRect(px(0.036), py(-0.022), px(0.184) - px(0.036), py(0.138) - py(-0.022));
  ctx.setLineDash([12, 7]);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.strokeRect(px(0.036), py(-0.022), px(0.184) - px(0.036), py(0.138) - py(-0.022));
  ctx.setLineDash([]);
  label(0.042, -0.008, 'CIRCUITS III (TP1 OHM / THÉVENIN)', '#fef08a', 18, 'left');

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.5;
  label(0.068, 0.004, '+12V', '#fca5a5', 16);
  // +12V -> J38 -> node (0.068, 0.044)
  line(0.068, 0.008, 0.068, 0.044);
  // REAL MCM1 J39: left vertical source-neutralization rail from (0.068, 0.044) -> J39 -> GND!
  line(0.068, 0.044, 0.056, 0.044);
  line(0.056, 0.044, 0.056, 0.122);
  // R19 horizontal: (0.068, 0.044) -> central node (0.098, 0.044)
  line(0.068, 0.044, 0.098, 0.044);
  // R20 straight from central node (0.098, 0.044) to GND (NO jumper in series!)
  line(0.098, 0.044, 0.098, 0.122);
  // Top branch: +12V -> R23 (left of 51!) -> 51 -> R24 -> GND
  line(0.068, 0.020, 0.136, 0.020);
  line(0.136, 0.020, 0.172, 0.020);
  line(0.172, 0.020, 0.172, 0.122);
  // Central node -> R21 -> J40 -> 52 (plus RV6 -> J41)
  line(0.098, 0.044, 0.128, 0.044);
  line(0.128, 0.044, 0.156, 0.044);
  line(0.128, 0.044, 0.128, 0.074);
  // Ammeter (A) between 52 and 53 (dashed), bridged by J42
  line(0.128, 0.074, 0.128, 0.106, true);
  line(0.128, 0.074, 0.111, 0.074);
  line(0.111, 0.074, 0.111, 0.106);
  line(0.111, 0.106, 0.128, 0.106);
  meterCircle(0.128, 0.090, 'A');
  // Node 53 -> 54 -> Voltmeter (V) -> 55 (GND)
  line(0.128, 0.106, 0.088, 0.106);
  line(0.088, 0.102, 0.088, 0.128, true);
  meterCircle(0.088, 0.115, 'V');
  // Node 53 -> R22 (?) -> GND (with J43 parallel trap across R22)
  line(0.128, 0.106, 0.156, 0.106);
  line(0.140, 0.106, 0.140, 0.122);
  line(0.156, 0.106, 0.156, 0.122);
  // Bottom GND bus
  line(0.048, 0.122, 0.176, 0.122);
  label(0.044, 0.134, '⊥ GND', '#cbd5e1', 15, 'left');

  // Crisp white resistor & jumper silkscreen labels (zero overlaps!)
  pillBadge(0.083, 0.057, 'R19 1k', '#ffffff', 15);
  pillBadge(0.078, 0.088, 'R20 1.5k', '#ffffff', 15);
  pillBadge(0.114, 0.057, 'R21 2.2k', '#ffffff', 15);
  pillBadge(0.142, 0.133, 'R22 (?)', '#fde047', 16);
  pillBadge(0.106, 0.008, 'R23', '#ffffff', 14);
  pillBadge(0.162, 0.008, 'R24', '#ffffff', 14);
  pillBadge(0.170, 0.072, 'RV6', '#fde047', 15);

  label(0.080, 0.014, 'J38', '#fef08a', 14);
  label(0.042, 0.070, 'J39', '#fef08a', 14);
  label(0.136, 0.036, 'J40', '#fef08a', 14);
  label(0.165, 0.036, 'J41', '#fef08a', 14);
  label(0.118, 0.096, 'J42', '#fef08a', 14);
  label(0.168, 0.114, 'J43', '#fef08a', 14);

  // Socket numbers
  label(0.142, 0.012, '51', '#fef08a', 15);
  label(0.141, 0.076, '52', '#fca5a5', 16);
  label(0.141, 0.104, '53', '#93c5fd', 16);
  label(0.074, 0.106, '54', '#fca5a5', 16);
  label(0.074, 0.134, '55', '#e2e8f0', 16);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

/**
 * Realistic EIA 4-band resistor with metallic gold tolerance band & standard wider gap before band 4.
 */
function Resistor3D({
  position,
  rotation = [0, 0, Math.PI / 2],
  bands = ['#78350f', '#111827', '#dc2626', '#d4af37'],
  scale = 1.0,
}) {
  const offsets = [-0.0052, -0.0022, 0.0008, 0.0052];
  return (
    <group position={position} rotation={rotation} scale={[scale, scale, scale]}>
      <mesh>
        <cylinderGeometry args={[0.0034, 0.0034, 0.0165, 10]} />
        <meshLambertMaterial color="#e7d4b5" />
      </mesh>
      {bands.map((col, idx) => (
        <mesh key={idx} position={[0, offsets[idx], 0]}>
          <cylinderGeometry args={[0.00368, 0.00368, 0.0016, 10]} />
          <meshLambertMaterial
            color={col}
          />
        </mesh>
      ))}
    </group>
  );
}

function JumperPin({ instrumentId = 'module_mcm1', jumper, inserted, highlighted = false, onToggle, showLabels }) {
  const [hovered, setHovered] = useState(false);

  return (
    <group
      position={jumper.localPos}
      onClick={(e) => {
        e.stopPropagation();
        if (onToggle) onToggle(`${instrumentId}:${jumper.id}`);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      <mesh position={[0, -0.001, 0]}>
        <boxGeometry args={[0.014, 0.002, 0.0065]} />
        <meshLambertMaterial color="#0f172a" />
      </mesh>
      {[-0.0038, 0.0038].map((dx, i) => (
        <mesh key={i} position={[dx, 0.003, 0]}>
          <cylinderGeometry args={[0.0011, 0.0011, 0.008, 8]} />
          <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.22} />
        </mesh>
      ))}
      {inserted ? (
        <mesh position={[0, 0.006, 0]}>
          <boxGeometry args={[0.014, 0.008, 0.007]} />
          <meshLambertMaterial
            color={highlighted ? '#22d3ee' : hovered ? '#fb923c' : '#f97316'}
            emissive={highlighted ? '#06b6d4' : '#ea580c'}
            emissiveIntensity={highlighted ? 1.1 : hovered ? 0.55 : 0.22}
          />
        </mesh>
      ) : (
        <mesh position={[0, 0.005, 0]}>
          <boxGeometry args={[0.013, 0.006, 0.0065]} />
          <meshLambertMaterial
            color={highlighted ? '#22d3ee' : hovered ? '#38bdf8' : '#94a3b8'}
            emissive={highlighted ? '#06b6d4' : '#000000'}
            emissiveIntensity={highlighted ? 1.1 : 0}
            transparent
            opacity={highlighted ? 0.85 : hovered ? 0.5 : 0.18}
          />
        </mesh>
      )}
      <mesh position={[0, 0.006, 0]}>
        <boxGeometry args={[0.020, 0.020, 0.016]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {(showLabels || hovered || highlighted) && (
        <BadgeSprite
          text={jumper.id}
          position={[0, 0.022, 0]}
          height={highlighted ? 0.0135 : 0.010}
          bg={highlighted ? '#22d3ee' : inserted ? '#f97316' : 'rgba(15, 23, 42, 0.92)'}
          fg={highlighted || inserted ? '#020617' : '#e2e8f0'}
          border={highlighted ? '#ffffff' : inserted ? '#fdba74' : '#64748b'}
        />
      )}
    </group>
  );
}

export default function ModuleMCM1({
  instrumentId = 'module_mcm1',
  jumpers = {},
  highlightedJumper = null,
  onToggleJumper,
  selectedTerminal,
  highlightedTerminals = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels = false,
  onZoomInstrument,
}) {
  const spec = INSTRUMENT_CATALOG.module_mcm1;
  const silkscreenTex = useMemo(() => createMCM1SilkscreenTexture(), []);

  useEffect(() => {
    return () => {
      if (silkscreenTex) silkscreenTex.dispose();
    };
  }, [silkscreenTex]);

  return (
    <group
      name={`instrument-${instrumentId}`}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (onZoomInstrument) onZoomInstrument(instrumentId);
      }}
    >
      {/* Heavy Grey Molded Base Tray (0.50 x 0.30 m) */}
      <mesh position={[0, 0.01, 0]}>
        <boxGeometry args={[0.50, 0.02, 0.30]} />
        <meshLambertMaterial color="#8b8e8c" />
      </mesh>

      {/* Emerald Green PCB Surface */}
      {silkscreenTex && (
        <mesh position={[0, 0.0212, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.488, 0.288]} />
          <meshLambertMaterial map={silkscreenTex} />
        </mesh>
      )}

      {/* Top-Edge Silver DB-25 Connector & Red DIP Switches */}
      <mesh position={[-0.032, 0.027, -0.132]}>
        <boxGeometry args={[0.072, 0.011, 0.015]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.65} roughness={0.3} />
      </mesh>
      <mesh position={[0.036, 0.025, -0.132]}>
        <boxGeometry args={[0.022, 0.008, 0.011]} />
        <meshLambertMaterial color="#dc2626" />
      </mesh>

      {/* 4 Brushed Aluminum Mounting Thumbscrews */}
      {[
        [-0.145, -0.138],
        [0.095, -0.138],
        [-0.145, 0.138],
        [0.120, 0.138],
      ].map(([sx, sz], i) => (
        <mesh key={i} position={[sx, 0.025, sz]}>
          <cylinderGeometry args={[0.0065, 0.0065, 0.007, 12]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.28} />
        </mesh>
      ))}

      {/* Subtle top decorative elements (LEDs + Relay) */}
      {[-0.205, -0.180, -0.155].map((lx, i) => (
        <mesh key={i} position={[lx, 0.026, -0.068]}>
          <sphereGeometry args={[0.0045, 10, 10]} />
          <meshLambertMaterial color={i === 2 ? '#22c55e' : '#ef4444'} />
        </mesh>
      ))}
      <mesh position={[-0.088, 0.031, -0.068]}>
        <boxGeometry args={[0.022, 0.018, 0.016]} />
        <meshLambertMaterial color="#334155" />
      </mesh>

      {/* CIRCUITS II 3D Components: RV5 yellow square trimmer + R15 (1k), R16 (1.5k), R17 (1k), R18 (2.2k) */}
      <group position={[-0.146, 0.028, 0.066]}>
        <mesh>
          <boxGeometry args={[0.016, 0.012, 0.016]} />
          <meshLambertMaterial color="#eab308" />
        </mesh>
        <mesh position={[0, 0.007, 0]}>
          <cylinderGeometry args={[0.005, 0.005, 0.003, 12]} />
          <meshLambertMaterial color="#fef08a" />
        </mesh>
      </group>
      {/* R15 = 1kΩ (Marron-Noir-Rouge-Or) */}
      <Resistor3D position={[-0.032, 0.026, 0.050]} rotation={[Math.PI / 2, 0, 0]} bands={['#78350f', '#111827', '#dc2626', '#d4af37']} />
      {/* R17 = 1kΩ (Marron-Noir-Rouge-Or) */}
      <Resistor3D position={[-0.032, 0.026, 0.088]} rotation={[Math.PI / 2, 0, 0]} bands={['#78350f', '#111827', '#dc2626', '#d4af37']} />
      {/* R16 = 1.5kΩ (Marron-Vert-Rouge-Or) */}
      <Resistor3D position={[-0.004, 0.026, 0.080]} rotation={[Math.PI / 2, 0, 0]} bands={['#78350f', '#16a34a', '#dc2626', '#d4af37']} />
      {/* R18 = 2.2kΩ (Rouge-Rouge-Rouge-Or) */}
      <Resistor3D position={[-0.018, 0.026, 0.112]} rotation={[Math.PI / 2, 0, 0]} scale={0.85} bands={['#dc2626', '#dc2626', '#dc2626', '#d4af37']} />

      {/* CIRCUITS III 3D Components: R19 (1k), R20 (1.5k), R21 (2.2k), R22 (1k), R23 (1k, left of 51), R24 (1k) + RV6 */}
      <Resistor3D position={[0.083, 0.026, 0.044]} rotation={[0, 0, Math.PI / 2]} bands={['#78350f', '#111827', '#dc2626', '#d4af37']} />
      <Resistor3D position={[0.098, 0.026, 0.088]} rotation={[Math.PI / 2, 0, 0]} bands={['#78350f', '#16a34a', '#dc2626', '#d4af37']} />
      <Resistor3D position={[0.109, 0.026, 0.044]} rotation={[0, 0, Math.PI / 2]} scale={0.85} bands={['#dc2626', '#dc2626', '#dc2626', '#d4af37']} />
      <Resistor3D position={[0.140, 0.026, 0.114]} rotation={[Math.PI / 2, 0, 0]} scale={0.85} bands={['#78350f', '#111827', '#dc2626', '#d4af37']} />
      <Resistor3D position={[0.106, 0.026, 0.020]} rotation={[0, 0, Math.PI / 2]} bands={['#78350f', '#111827', '#dc2626', '#d4af37']} />
      <Resistor3D position={[0.158, 0.026, 0.020]} rotation={[0, 0, Math.PI / 2]} scale={0.85} bands={['#78350f', '#111827', '#dc2626', '#d4af37']} />
      <mesh position={[0.168, 0.028, 0.056]}>
        <cylinderGeometry args={[0.007, 0.007, 0.011, 14]} />
        <meshLambertMaterial color="#334155" />
      </mesh>

      {/* All 14 Interactive Jumpers (J30–J37 + J38–J43) */}
      {spec.jumpers.map((j) => (
        <JumperPin
          key={j.id}
          instrumentId={instrumentId}
          jumper={j}
          inserted={Boolean(jumpers[`${instrumentId}:${j.id}`])}
          highlighted={highlightedJumper === `${instrumentId}:${j.id}`}
          onToggle={onToggleJumper}
          showLabels={showLabels}
        />
      ))}

      {/* All 16 Real Interactive Sockets (POWER DIN + 41–50 + 51–55) */}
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
          variant={term.id === 'PWR_DIN' ? 'standard' : 'pcb2mm'}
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
