import React, { useEffect, useMemo, useState } from 'react';
import { BadgeSprite } from './spriteBadge.jsx';
import * as THREE from 'three';
import TerminalSocket from './TerminalSocket.jsx';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

function createMCM3SilkscreenTexture() {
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
  ctx.fillText('EV  MCM3', 46, 72);
  ctx.font = 'bold 20px Inter, Arial, sans-serif';
  ctx.fillStyle = '#d1fae5';
  ctx.fillText('ELECTRONIC DEVICES AND CIRCUITS I', 250, 70);

  // Labo 1 sticker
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

  const line = (x1, z1, x2, z2, dashed = false) => {
    ctx.save();
    if (dashed) ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(px(x1), py(z1));
    ctx.lineTo(px(x2), py(z2));
    ctx.stroke();
    ctx.restore();
  };
  const label = (lx, lz, text, color = '#ffffff', size = 15, align = 'center') => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.font = `bold ${size}px monospace`;
    ctx.textAlign = align;
    ctx.fillText(text, px(lx), py(lz));
    ctx.restore();
  };
  // High-contrast dark-emerald pill badge so C1–C5, R1–R4, D1–D7, Z1, RV1–RV2 are 100% readable!
  const pillBadge = (lx, lz, text, accent = '#ffffff', size = 20) => {
    ctx.save();
    ctx.font = `900 ${size}px Inter, Arial, sans-serif`;
    const metrics = ctx.measureText(text);
    const padX = 9;
    const bw = metrics.width + padX * 2;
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
  const meterCircle = (lx, lz, letter) => {
    const cx = px(lx);
    const cy = py(lz);
    ctx.save();
    ctx.fillStyle = '#186a38';
    ctx.beginPath();
    ctx.arc(cx, cy, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, cx, cy + 1);
    ctx.restore();
  };

  // ==================== ACTIVE BLOCK 1: EXACT REAL CCI ORIENTATION (VERTICAL D1 / D2 / Z1) ====================
  ctx.save();
  ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
  ctx.fillRect(px(-0.234), py(-0.104), px(-0.072) - px(-0.234), py(0.062) - py(-0.104));
  ctx.setLineDash([12, 7]);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.strokeRect(px(-0.234), py(-0.104), px(-0.072) - px(-0.234), py(0.062) - py(-0.104));
  ctx.setLineDash([]);
  label(-0.228, -0.092, 'CCI — DIODES & ZENER 6V2 (J1–J13)', '#fef08a', 16, 'left');

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.8;
  // Top rail: J1–J3 -> R1 -> 1 (A) -> (A)[J7] -> 2 -> top of D1, D2, Z1 -> 5 -> (A)[J13] -> 6
  line(-0.226, -0.072, -0.194, -0.072);
  line(-0.194, -0.072, -0.166, -0.072, true); // 1 -> (A) -> 2
  line(-0.194, -0.056, -0.166, -0.056);       // J7 bypass
  line(-0.194, -0.072, -0.194, -0.056);
  line(-0.166, -0.072, -0.166, -0.056);
  meterCircle(-0.180, -0.072, 'A');

  // Horizontal distribution bus across top of vertical D1, D2, Z1 columns + 5-(A)-6
  line(-0.166, -0.072, -0.084, -0.072);
  line(-0.114, -0.072, -0.084, -0.072, true); // 5 -> (A) -> 6
  line(-0.114, -0.056, -0.084, -0.056);       // J13 bypass
  line(-0.114, -0.072, -0.114, -0.056);
  line(-0.084, -0.072, -0.084, -0.056);
  meterCircle(-0.099, -0.072, 'A');

  // Left vertical voltmeter branch: 3(B) -> (V) -> 4(C)
  line(-0.194, -0.072, -0.194, 0.036);
  line(-0.194, -0.022, -0.194, 0.036, true);
  meterCircle(-0.194, 0.007, 'V');

  // 3 VERTICAL diode columns matching real mcm3_real.jpg!
  // Col 1: J8 -> D1 -> J9; Col 2: J10 -> D2 -> J11; Col 3: J12 -> Z1; Col 4: RV1
  line(-0.162, -0.072, -0.162, 0.036);
  line(-0.138, -0.072, -0.138, 0.036);
  line(-0.114, -0.072, -0.114, 0.036);
  line(-0.088, -0.056, -0.088, 0.036);
  // Bottom return rail -> J4–J6
  line(-0.226, 0.036, -0.088, 0.036);

  // High-contrast component pill badges in CCI
  pillBadge(-0.210, -0.084, 'R1 2.2k', '#ffffff', 16);
  pillBadge(-0.162, -0.024, 'D1', '#ffffff', 16);
  pillBadge(-0.138, -0.024, 'D2', '#ffffff', 16);
  pillBadge(-0.114, -0.024, 'Z1 6V2', '#fde047', 16);
  pillBadge(-0.088, 0.020, 'RV1', '#ffffff', 15);

  label(-0.224, -0.054, 'J1-3', '#fef08a', 12);
  label(-0.224, 0.024, 'J4-6', '#fef08a', 12);
  label(-0.180, -0.044, 'J7', '#fef08a', 12);
  label(-0.099, -0.044, 'J13', '#fef08a', 12);
  ctx.restore();

  // ==================== ACTIVE BLOCK 2: EXACT REAL CCII (HORIZONTAL R2/R3/R4/RV2 ROWS) ====================
  ctx.save();
  ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
  ctx.fillRect(px(-0.064), py(-0.104), px(0.228) - px(-0.064), py(0.062) - py(-0.104));
  ctx.setLineDash([12, 7]);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.strokeRect(px(-0.064), py(-0.104), px(0.228) - px(-0.064), py(0.062) - py(-0.104));
  ctx.setLineDash([]);
  label(-0.058, -0.092, 'CCII — MONO / GRAETZ & FILTRAGE (D3–D7, C1–C5, R2–R4)', '#fef08a', 16, 'left');

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.8;
  // Top rectified + rail & bottom - rail
  line(-0.028, -0.066, 0.214, -0.066);
  line(-0.028, 0.036, 0.214, 0.036);

  // Dual 24V~ AC inputs feeding bridge midpoints
  line(-0.048, -0.018, -0.028, -0.018);
  line(-0.048, 0.010, -0.004, 0.010);
  line(-0.004, 0.010, 0.026, 0.010);
  line(0.026, 0.010, 0.026, 0.036);

  // 3 Diode vertical columns: D3/D4, D5/D6, D7
  line(-0.028, -0.066, -0.028, 0.036);
  line(-0.004, -0.066, -0.004, 0.036);
  line(0.016, -0.066, 0.016, 0.036);

  // Filter capacitor columns: C1/C2, C3/C4, C5
  line(0.048, -0.066, 0.048, 0.036);
  line(0.080, -0.066, 0.080, 0.036);
  line(0.120, -0.066, 0.120, 0.036);
  // Inductor L loop parallel to J24 on top rail
  line(0.092, -0.066, 0.092, -0.050);
  line(0.092, -0.050, 0.108, -0.050);
  line(0.108, -0.050, 0.108, -0.066);

  // Ammeter (A) between 7 and 8 (shunted by J28)
  line(0.138, -0.096, 0.172, -0.096, true);
  line(0.138, -0.096, 0.138, -0.066);
  line(0.172, -0.096, 0.172, -0.066);
  meterCircle(0.155, -0.096, 'A');

  // 4 CLEAN HORIZONTAL LOAD ROWS on the right (matching mcm3_real.jpg!)
  // Left vertical feed at x=0.160, Right vertical return to bottom rail at x=0.214
  line(0.160, -0.066, 0.160, 0.036);
  line(0.214, -0.066, 0.214, 0.036);
  line(0.160, -0.038, 0.214, -0.038); // Row 1: J29 -> R2 (1k)
  line(0.160, -0.014, 0.214, -0.014); // Row 2: J30 -> R3 (4.7k)
  line(0.160, 0.010, 0.214, 0.010);   // Row 3: J31 -> R4 (10k)

  // High-contrast component pill badges in CCII (zero squinting!)
  pillBadge(-0.041, -0.042, 'D3', '#ffffff', 14);
  pillBadge(-0.041, 0.002, 'D4', '#ffffff', 14);
  pillBadge(-0.016, -0.042, 'D5', '#ffffff', 14);
  pillBadge(-0.016, 0.002, 'D6', '#ffffff', 14);
  pillBadge(0.029, -0.020, 'D7', '#ffffff', 14);

  pillBadge(0.048, -0.044, 'C1 10µ', '#38bdf8', 15);
  pillBadge(0.048, 0.022, 'C2 47µ', '#93c5fd', 14);
  pillBadge(0.080, -0.044, 'C3 100µ', '#38bdf8', 15);
  pillBadge(0.080, 0.022, 'C4 220µ', '#93c5fd', 14);
  pillBadge(0.120, -0.044, 'C5 470µ', '#fde047', 16);
  pillBadge(0.100, -0.036, 'L', '#5eead4', 15);

  pillBadge(0.194, -0.051, 'R2 1kΩ', '#fde047', 16);
  pillBadge(0.194, -0.027, 'R3 4.7k', '#ffffff', 15);
  pillBadge(0.194, -0.003, 'R4 10k', '#ffffff', 15);
  pillBadge(0.194, 0.046, 'RV2', '#ffffff', 15);

  // Dual 24V~ AC labels
  pillBadge(-0.048, -0.032, '24V~', '#fde047', 15);
  pillBadge(-0.048, 0.026, '24V~', '#fde047', 15);
  ctx.restore();

  // Subtle dashed bottom blocks
  const drawSubtle = (lx1, lz1, lx2, lz2, title) => {
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(px(lx1), py(lz1), px(lx2) - px(lx1), py(lz2) - py(lz1));
    ctx.setLineDash([]);
    label(lx1 + 0.008, lz1 + 0.016, title, 'rgba(255,255,255,0.45)', 16, 'left');
    ctx.restore();
  };
  drawSubtle(-0.234, 0.072, -0.082, 0.136, 'UJT OSCILLATOR');
  drawSubtle(-0.072, 0.072, 0.072, 0.136, 'PUT / SCR');
  drawSubtle(0.082, 0.072, 0.234, 0.136, 'TRIAC & DIAC');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

function BandResistor3D({
  position,
  rotation = [0, 0, Math.PI / 2],
  bodyColor = '#e7d4b5',
  radius = 0.0034,
  length = 0.0165,
  bands = ['#78350f', '#111827', '#dc2626', '#d4af37'],
}) {
  const offsets = [-length * 0.31, -length * 0.13, length * 0.05, length * 0.31];
  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <cylinderGeometry args={[radius, radius, length, 10]} />
        <meshLambertMaterial color={bodyColor} />
      </mesh>
      {bands.map((col, idx) => (
        <mesh key={idx} position={[0, offsets[idx], 0]}>
          <cylinderGeometry args={[radius * 1.08, radius * 1.08, length * 0.1, 10]} />
          <meshLambertMaterial
            color={col}
          />
        </mesh>
      ))}
    </group>
  );
}

function MCM3Jumper({ instrumentId = 'module_mcm3', jumper, inserted, highlighted = false, onToggle, showLabels }) {
  const [hovered, setHovered] = useState(false);
  const badgeText = jumper.silkLabel || jumper.id;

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
      {[-0.0032, 0.0032].map((dx, i) => (
        <mesh key={i} position={[dx, 0.003, 0]}>
          <cylinderGeometry args={[0.00095, 0.00095, 0.008, 8]} />
          <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.22} />
        </mesh>
      ))}
      {inserted ? (
        <mesh position={[0, 0.006, 0]}>
          <boxGeometry args={[0.0115, 0.0072, 0.0062]} />
          <meshLambertMaterial
            color={highlighted ? '#22d3ee' : hovered ? '#38bdf8' : '#0ea5e9'}
            emissive={highlighted ? '#06b6d4' : '#0284c7'}
            emissiveIntensity={highlighted ? 1.1 : hovered ? 0.6 : 0.25}
          />
        </mesh>
      ) : (
        <mesh position={[0, 0.005, 0]}>
          <boxGeometry args={[0.011, 0.0055, 0.0058]} />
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
        <boxGeometry args={[0.018, 0.018, 0.014]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {(showLabels || hovered || highlighted) && (
        <BadgeSprite
          text={badgeText}
          position={[0, 0.020, 0]}
          height={highlighted ? 0.0135 : 0.010}
          bg={highlighted || inserted ? '#22d3ee' : 'rgba(15, 23, 42, 0.92)'}
          fg={highlighted || inserted ? '#020617' : '#e2e8f0'}
          border={highlighted ? '#ffffff' : inserted ? '#a5f3fc' : '#64748b'}
        />
      )}
    </group>
  );
}

export default function ModuleMCM3({
  instrumentId = 'module_mcm3',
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
  const spec = INSTRUMENT_CATALOG.module_mcm3;
  const silkscreenTex = useMemo(() => createMCM3SilkscreenTexture(), []);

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

      {/* Top-Edge Silver DB-25 Connector & Dual Red DIP Switch Banks */}
      <mesh position={[-0.032, 0.027, -0.132]}>
        <boxGeometry args={[0.072, 0.011, 0.015]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.65} roughness={0.3} />
      </mesh>
      <mesh position={[0.026, 0.025, -0.132]}>
        <boxGeometry args={[0.014, 0.008, 0.011]} />
        <meshLambertMaterial color="#dc2626" />
      </mesh>
      <mesh position={[0.052, 0.025, -0.132]}>
        <boxGeometry args={[0.028, 0.008, 0.011]} />
        <meshLambertMaterial color="#dc2626" />
      </mesh>

      {/* CCI R1 = 2.2 kΩ (horizontal top-left) + RV1 trimmer (right) */}
      <BandResistor3D
        position={[-0.210, 0.026, -0.072]}
        rotation={[0, 0, Math.PI / 2]}
        bodyColor="#e7d4b5"
        bands={['#dc2626', '#dc2626', '#dc2626', '#d4af37']}
      />
      <mesh position={[-0.088, 0.028, -0.002]}>
        <cylinderGeometry args={[0.007, 0.007, 0.011, 14]} />
        <meshLambertMaterial color="#334155" />
      </mesh>

      {/* CCI 3 VERTICAL Glass DO-35 Diodes D1, D2, Z1 with black cathode band (exact real orientation!) */}
      {[
        { dx: -0.162, bandY: 0.0044 },
        { dx: -0.138, bandY: 0.0044 },
        { dx: -0.114, bandY: -0.0044 },
      ].map(({ dx, bandY }, i) => (
        <group key={i} position={[dx, 0.025, -0.004]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.0026, 0.0026, 0.014, 10]} />
            <meshLambertMaterial color="#ea580c" />
          </mesh>
          <mesh position={[0, bandY, 0]}>
            <cylinderGeometry args={[0.0028, 0.0028, 0.0022, 10]} />
            <meshLambertMaterial color="#111827" />
          </mesh>
        </group>
      ))}

      {/* CCII 5x 1N4007 Rectifier Diodes (D3, D4, D5, D6, D7) */}
      {[
        [-0.028, -0.042, -0.004],
        [-0.028, 0.002, -0.004],
        [-0.004, -0.042, -0.004],
        [-0.004, 0.002, -0.004],
        [0.016, -0.020, 0.004],
      ].map(([dx, dz, bandY], i) => (
        <group key={i} position={[dx, 0.025, dz]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.0028, 0.0028, 0.014, 10]} />
            <meshLambertMaterial color="#27272a" />
          </mesh>
          <mesh position={[0, bandY, 0]}>
            <cylinderGeometry args={[0.003, 0.003, 0.002, 10]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.7} roughness={0.25} />
          </mesh>
        </group>
      ))}

      {/* CCII Green Axial Inductor L beside J24 */}
      <mesh position={[0.100, 0.026, -0.050]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.003, 0.003, 0.014, 10]} />
        <meshLambertMaterial color="#14b8a6" />
      </mesh>

      {/* CCII Electrolytic Filter Capacitors C1–C5 */}
      {[
        { pos: [0.048, 0.028, -0.024], r: 0.0052, h: 0.014, col: '#1e3a8a' },
        { pos: [0.048, 0.029, 0.004], r: 0.0064, h: 0.016, col: '#1e40af' },
        { pos: [0.080, 0.031, -0.024], r: 0.0080, h: 0.020, col: '#1d4ed8' },
        { pos: [0.080, 0.032, 0.004], r: 0.0092, h: 0.022, col: '#1e3a8a' },
        { pos: [0.112, 0.035, -0.012], r: 0.0120, h: 0.028, col: '#0f172a' },
      ].map((cap, idx) => (
        <group key={idx} position={cap.pos}>
          <mesh>
            <cylinderGeometry args={[cap.r, cap.r, cap.h, 16]} />
            <meshLambertMaterial color={cap.col} />
          </mesh>
          <mesh position={[0, cap.h / 2 + 0.0005, 0]}>
            <cylinderGeometry args={[cap.r * 0.85, cap.r * 0.85, 0.001, 14]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} />
          </mesh>
        </group>
      ))}

      {/* CCII 4 Clean Horizontal Load Rows: R2 (1kΩ 2W), R3 (4.7kΩ), R4 (10kΩ), RV2 */}
      <BandResistor3D
        position={[0.194, 0.026, -0.038]}
        rotation={[0, 0, Math.PI / 2]}
        bodyColor="#5b6ca8"
        radius={0.0046}
        length={0.022}
        bands={['#78350f', '#111827', '#dc2626', '#d4af37']}
      />
      <BandResistor3D
        position={[0.194, 0.026, -0.014]}
        rotation={[0, 0, Math.PI / 2]}
        bodyColor="#e7d4b5"
        radius={0.0032}
        length={0.018}
        bands={['#eab308', '#7e22ce', '#dc2626', '#d4af37']}
      />
      <BandResistor3D
        position={[0.194, 0.026, 0.010]}
        rotation={[0, 0, Math.PI / 2]}
        bodyColor="#5b6ca8"
        radius={0.0038}
        length={0.020}
        bands={['#78350f', '#111827', '#f97316', '#d4af37']}
      />
      <mesh position={[0.194, 0.028, 0.032]}>
        <cylinderGeometry args={[0.0068, 0.0068, 0.011, 14]} />
        <meshLambertMaterial color="#334155" />
      </mesh>

      {/* All 31 Real Interactive Jumpers */}
      {spec.jumpers.map((j) => (
        <MCM3Jumper
          key={j.id}
          instrumentId={instrumentId}
          jumper={j}
          inserted={Boolean(jumpers[`${instrumentId}:${j.id}`])}
          highlighted={highlightedJumper === `${instrumentId}:${j.id}`}
          onToggle={onToggleJumper}
          showLabels={showLabels}
        />
      ))}

      {/* Interactive Sockets */}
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
