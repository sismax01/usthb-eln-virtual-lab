import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import TerminalSocket from './TerminalSocket.jsx';
import { BadgeSprite } from './spriteBadge.jsx';
import BoardCurrentFlow from './BoardCurrentFlow.jsx';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

const NO_RAYCAST = () => null;
const GEO_JMP_HIT = new THREE.BoxGeometry(0.016, 0.016, 0.012);
const GEO_JMP_PIN = new THREE.CylinderGeometry(0.0009, 0.0009, 0.008, 8);
const GEO_JMP_CAP = new THREE.BoxGeometry(0.0125, 0.0075, 0.0062);
const GEO_JMP_TOP = new THREE.BoxGeometry(0.010, 0.0009, 0.0022);
const GEO_JMP_RING = new THREE.RingGeometry(0.0052, 0.0072, 16);
const MAT_JMP_HIT = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
const MAT_JMP_GOLD = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.85, roughness: 0.25 });

/**
 * Generates crisp 2560×1536 Elettronica Veneta MCM1 PCB silkscreen matching mcm1_real_clean.jpg:
 * - Pure deep EV emerald solder-mask with thin crisp white orthogonal schematic lines (zero pillBadge clutter)
 * - Active Circuits II (41–50, J30–J37) & Circuits III (51–55, J38–J43, horizontal 52-(A)-53 & vertical R23/R24)
 */
function createMCM1Texture() {
  if (typeof document === 'undefined') return null;
  const W = 2560;
  const H = 1536;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // PCB spans 0.584m × 0.344m centered at (0, 0)
  const px = (lx) => ((lx + 0.292) / 0.584) * W;
  const py = (lz) => ((lz + 0.172) / 0.344) * H;

  // Authentic Elettronica Veneta emerald green solder mask
  ctx.fillStyle = '#1b7a3e';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#d1fae5';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, W - 44, H - 44);

  const trace = (pts, dashed = false, lw = 7.2, color = '#ffffff') => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (dashed) ctx.setLineDash([12, 8]);
    ctx.beginPath();
    pts.forEach(([lx, lz], i) => {
      if (i === 0) ctx.moveTo(px(lx), py(lz));
      else ctx.lineTo(px(lx), py(lz));
    });
    ctx.stroke();
    ctx.restore();
  };

  const dot = (lx, lz, r = 7.8) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px(lx), py(lz), r, 0, Math.PI * 2);
    ctx.fill();
  };

  const meterCircle = (lx, lz, sym) => {
    const cx = px(lx);
    const cy = py(lz);
    ctx.save();
    ctx.fillStyle = '#1b7a3e';
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4.4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sym, cx, cy + 1);
    ctx.restore();
  };

  const gndSymbol = (lx, lz) => {
    const cx = px(lx);
    const cy = py(lz);
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy + 16);
    ctx.moveTo(cx - 16, cy + 16);
    ctx.lineTo(cx + 16, cy + 16);
    ctx.moveTo(cx - 10, cy + 24);
    ctx.lineTo(cx + 10, cy + 24);
    ctx.moveTo(cx - 5, cy + 32);
    ctx.lineTo(cx + 5, cy + 32);
    ctx.stroke();
    ctx.restore();
  };

  // Crisp white silkscreen text with solder-mask halo (never obscures traces!)
  const silk = (text, lx, lz, size = 22, color = '#ffffff', align = 'center') => {
    const isDimmed = typeof color === 'string' && color.startsWith('rgba(');
    const crispColor = isDimmed ? 'rgba(255,255,255,0.84)' : '#ffffff';
    const mult = size >= 18 ? 1.50 : 1.38;
    const scaledSize = Math.max(isDimmed ? 21 : 27, Math.round(size * mult));
    ctx.save();
    ctx.font = `900 ${scaledSize}px Arial, Helvetica, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#073b1c';
    ctx.strokeText(text, px(lx), py(lz));
    ctx.fillStyle = crispColor;
    ctx.fillText(text, px(lx), py(lz));
    ctx.restore();
  };

  // === TOP HEADER (matching mcm1_real_clean.jpg) ===
  silk('EV', -0.258, -0.148, 34, '#ffffff', 'left');
  silk('MCM1   BASIC ELECTRICITY I — DC CIRCUITS', -0.215, -0.148, 25, '#ffffff', 'left');

  // Authentic handwritten Labo 1 red-ink sticker top-left margin
  ctx.save();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(px(-0.286), py(-0.168), 112, 42);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(px(-0.286), py(-0.168), 112, 42);
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'italic bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Labo 1', px(-0.286) + 56, py(-0.168) + 22);
  ctx.restore();

  // POWER DIN box top-right
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(px(0.226), py(-0.166), px(0.282) - px(0.226), py(-0.112) - py(-0.166));
  silk('POWER', 0.254, -0.160, 18, '#ffffff');
  silk('+12V  ⊥', 0.254, -0.117, 17, '#e2e8f0');

  // Thin white dashed block divider lines (exact EV layout)
  trace([[-0.282, -0.022], [0.282, -0.022]], true, 3.0, '#e2e8f0');
  trace([[-0.222, -0.022], [-0.222, 0.160]], true, 3.0, '#e2e8f0');
  trace([[0.036, -0.022], [0.036, 0.160]], true, 3.0, '#e2e8f0');
  trace([[-0.095, -0.118], [-0.095, -0.022]], true, 2.6, 'rgba(255,255,255,0.65)');
  trace([[0.055, -0.118], [0.055, -0.022]], true, 2.6, 'rgba(255,255,255,0.65)');
  trace([[0.178, -0.118], [0.178, -0.022]], true, 2.6, 'rgba(255,255,255,0.65)');

  // Top decorative block labels (clean subtle white silkscreen)
  silk('ELECTRICAL CURRENT — SWITCH, LAMPS & LEDS', -0.188, -0.104, 15, 'rgba(255,255,255,0.78)');
  silk('RELAY', -0.020, -0.104, 15, 'rgba(255,255,255,0.78)');
  silk('PARALLEL RESISTIVE CIRCUITS', 0.116, -0.104, 15, 'rgba(255,255,255,0.78)');
  silk('SERIES RESISTIVE', 0.230, -0.104, 15, 'rgba(255,255,255,0.78)');
  silk('CIRCUITS I', -0.252, -0.008, 15, 'rgba(255,255,255,0.75)');

  const dashedCircle = (lx, lz, r = 24) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(px(lx), py(lz), r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  // =========================================================================
  // ACTIVE BLOCK 1: PARALLEL AND SERIES RESISTIVE CIRCUITS II (TP1 Superposition)
  // =========================================================================
  silk('PARALLEL AND SERIES RESISTIVE CIRCUITS II', -0.093, -0.013, 19, '#fef08a');

  // Dual +12V labels (above 41 and above J31) matching mcm1_real_clean.jpg
  silk('+12V', -0.212, 0.004, 19, '#fef08a');
  silk('+12V', -0.156, 0.004, 19, '#fef08a');

  // Left vertical potentiometer RV5 divider: 41 -> inline J30 -> 42 -> RV5 box -> 43 -> GND
  trace([[-0.212, 0.018], [-0.212, 0.144]]);
  dashedCircle(-0.212, 0.044, 24);
  ctx.save();
  ctx.fillStyle = '#1b6d37';
  ctx.fillRect(px(-0.212) - 12, py(0.084), 24, py(0.108) - py(0.084));
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(px(-0.212) - 12, py(0.084), 24, py(0.108) - py(0.084));
  ctx.restore();
  trace([[-0.200, 0.096], [-0.172, 0.096]]);
  trace([[-0.156, 0.018], [-0.156, 0.048], [-0.118, 0.048], [-0.118, 0.018]]);
  trace([[-0.172, 0.096], [-0.172, 0.068], [-0.118, 0.068], [-0.118, 0.018]]);
  dot(-0.118, 0.018);

  // Ammeter 45 — (A) — 46 horizontal (z=0.018) + J33 shunt below (z=0.046)
  trace([[-0.118, 0.018], [-0.070, 0.018]], true);
  meterCircle(-0.094, 0.018, 'A');
  trace([[-0.118, 0.018], [-0.118, 0.046], [-0.070, 0.046], [-0.070, 0.018]]);
  dot(-0.070, 0.018);

  // Voltmeter 47 — (V) — 48 vertical tapped downstream from node 46!
  trace([[-0.070, 0.018], [-0.070, 0.076], [-0.088, 0.076], [-0.088, 0.106]]);
  trace([[-0.088, 0.106], [-0.088, 0.144]], true);
  meterCircle(-0.088, 0.125, 'V');

  // Top rail 46 -> J34 (x=-0.034) -> 49 (x=0.008)
  trace([[-0.070, 0.018], [0.008, 0.018]]);
  dot(-0.034, 0.018);

  // Branch R15 & R17 (x=-0.034) with J35 shunting R17 on left (x=-0.056)
  trace([[-0.034, 0.018], [-0.034, 0.112]]);
  trace([[-0.034, 0.090], [-0.056, 0.090], [-0.056, 0.112], [-0.034, 0.112]]);
  dot(-0.034, 0.090);
  dot(-0.034, 0.112);

  // Branch 49 -> J36 (dashed circle) -> 50 -> R16 -> common node (z=0.112)
  trace([[0.008, 0.018], [0.008, 0.112]]);
  dashedCircle(0.008, 0.046, 24);
  dot(0.008, 0.112);

  // Common node (z=0.112) -> vertical R18 (x=-0.014) + parallel J37 shunt (x=0.016) -> GND bus (z=0.144)
  trace([[-0.034, 0.112], [0.016, 0.112]]);
  trace([[-0.014, 0.112], [-0.014, 0.144]]);
  trace([[0.016, 0.112], [0.016, 0.144]]);
  dot(-0.014, 0.112);
  trace([[-0.212, 0.144], [0.016, 0.144]]);
  gndSymbol(-0.155, 0.144);

  // Crisp high-visibility silkscreen labels — Circuits II (clear of block divider & GND rail)
  silk('41', -0.236, 0.018, 22);
  silk('42', -0.236, 0.070, 22);
  silk('43', -0.236, 0.122, 22);
  silk('44', -0.172, 0.114, 22);
  silk('45', -0.118, 0.003, 22);
  silk('46', -0.070, 0.003, 22);
  silk('47', -0.106, 0.106, 22);
  silk('48', -0.106, 0.160, 22);
  silk('49', 0.023, 0.018, 22);
  silk('50', 0.023, 0.074, 22);

  silk('J30', -0.193, 0.044, 20, '#fef08a');
  silk('J31', -0.138, 0.034, 20, '#fef08a');
  silk('J32', -0.146, 0.082, 20, '#fef08a');
  silk('J33', -0.094, 0.060, 20, '#fef08a');
  silk('J34', -0.016, 0.034, 20, '#fef08a');
  silk('J35', -0.073, 0.104, 20, '#fef08a');
  silk('J36', 0.025, 0.046, 20, '#fef08a');
  silk('J37', 0.028, 0.130, 20, '#fef08a');

  silk('RV5', -0.132, 0.112, 20);
  silk('R15 1k', -0.058, 0.064, 19);
  silk('R17 1k', -0.015, 0.100, 19);
  silk('R16 1.5k', -0.015, 0.084, 19);
  silk('R18 2.2k', -0.042, 0.132, 19);

  // =========================================================================
  // ACTIVE BLOCK 2: PARALLEL AND SERIES RESISTIVE CIRCUITS III (Ohm / Thévenin / Norton)
  // Photo-faithful mcm1_real_clean.jpg: horizontal R23-51-R24 & vertical 52-(A)-53!
  // =========================================================================
  silk('PARALLEL AND SERIES RESISTIVE CIRCUITS III', 0.160, -0.013, 19, '#fef08a');

  silk('+12V', 0.068, 0.004, 19, '#fef08a');
  trace([[0.078, 0.018], [0.200, 0.018]]);
  gndSymbol(0.200, 0.018);
  dot(0.078, 0.018);

  trace([[0.078, 0.018], [0.078, 0.148]]);
  dot(0.078, 0.052);
  // R19–R21 horizontal path routes cleanly UP through J40 (0.174, 0.038) into node 52 (0.174, 0.064)
  trace([[0.078, 0.052], [0.156, 0.052], [0.156, 0.038], [0.174, 0.038], [0.174, 0.064]]);
  trace([[0.120, 0.052], [0.120, 0.148]]);
  dot(0.120, 0.052);

  // Socket 51 (0.148, 0.018) -> RV6 potentiometer (0.236, 0.036) -> J41 (0.200, 0.048) -> node 52 (0.174, 0.064)
  dot(0.148, 0.018);
  trace([[0.148, 0.018], [0.148, 0.026], [0.236, 0.026], [0.236, 0.046]]);
  // Potentiometer RV6 body + wiper arrow silkscreen
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(px(0.228), py(0.029), px(0.244) - px(0.228), py(0.045) - py(0.029));
  ctx.restore();
  trace([[0.228, 0.037], [0.200, 0.037], [0.200, 0.064], [0.174, 0.064]]);
  dot(0.174, 0.064);

  // Vertical Ammeter 52 — (A) — 53 (x=0.174) + vertical J42 shunt left (x=0.146)
  trace([[0.174, 0.064], [0.174, 0.104]], true);
  meterCircle(0.174, 0.084, 'A');
  trace([[0.174, 0.064], [0.146, 0.064], [0.146, 0.104], [0.174, 0.104]]);
  dot(0.174, 0.104);

  // Vertical Voltmeter 54 — (V) — 55 tapped downstream from node 53!
  trace([[0.174, 0.104], [0.140, 0.104], [0.140, 0.114]]);
  trace([[0.140, 0.114], [0.140, 0.148]], true);
  meterCircle(0.140, 0.131, 'V');

  // R22 (?) vertical below 53 (x=0.174) + vertical J43 shunt right (x=0.206)
  trace([[0.174, 0.104], [0.174, 0.148]]);
  trace([[0.174, 0.114], [0.206, 0.114], [0.206, 0.148]]);
  dot(0.174, 0.114);

  trace([[0.078, 0.148], [0.206, 0.148]]);
  gndSymbol(0.100, 0.148);

  // Crisp high-visibility silkscreen labels — Circuits III
  silk('51', 0.148, 0.003, 22);
  silk('52', 0.190, 0.064, 22);
  silk('53', 0.190, 0.104, 22);
  silk('54', 0.122, 0.114, 22);
  silk('55', 0.122, 0.162, 22);

  silk('J38', 0.058, 0.030, 20, '#fef08a');
  silk('J39', 0.058, 0.098, 20, '#fef08a');
  silk('J40', 0.174, 0.024, 20, '#ffffff');
  silk('J41', 0.214, 0.048, 20, '#fef08a');
  silk('J42', 0.129, 0.084, 20, '#fef08a');
  silk('J43', 0.236, 0.128, 20, '#fef08a');

  silk('R23 1k', 0.112, 0.003, 19);
  silk('R24 1k', 0.180, 0.003, 19);
  silk('R19 1k', 0.100, 0.068, 19);
  silk('R20 1.5k', 0.096, 0.124, 19);
  silk('R21 2.2k', 0.142, 0.036, 19);
  silk('R22 (?)', 0.174, 0.160, 20, '#fef08a');
  silk('RV6', 0.236, 0.056, 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Realistic 3D axial resistor with 4 color bands */
function Resistor3D({ position, rotation = [0, 0, Math.PI / 2], bands = ['#92400e', '#111827', '#dc2626', '#eab308'] }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh raycast={NO_RAYCAST}>
        <cylinderGeometry args={[0.001, 0.001, 0.022, 6]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh raycast={NO_RAYCAST}>
        <cylinderGeometry args={[0.0034, 0.0034, 0.0125, 10]} />
        <meshStandardMaterial color="#d6b478" roughness={0.55} />
      </mesh>
      {bands.map((b, i) => (
        <mesh key={i} position={[0, -0.0038 + i * 0.0025, 0]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.00355, 0.00355, 0.0013, 10]} />
          <meshBasicMaterial color={b} />
        </mesh>
      ))}
    </group>
  );
}

/** Realistic charcoal-black jumper with 0°/90° orientation and non-overlapping hitbox */
const JumperPin = React.memo(function JumperPin({ id, label, position, orientation = 'H', inserted, highlighted, onToggle, showLabels }) {
  const [hovered, setHovered] = useState(false);
  const hoveredRef = useRef(false);
  useEffect(() => () => {
    if (hoveredRef.current) {
      hoveredRef.current = false;
      document.body.style.cursor = 'auto';
    }
  }, []);
  const rotY = orientation === 'V' ? Math.PI / 2 : 0;

  return (
    <group position={position}>
      <group rotation={[0, rotY, 0]}>
        <mesh
          position={[0, 0.005, 0]}
          onClick={(e) => {
            e.stopPropagation();
            if (e.shiftKey || e.delta > 4) return;
            if (onToggle) onToggle();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            hoveredRef.current = true;
            setHovered(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            hoveredRef.current = false;
            setHovered(false);
            document.body.style.cursor = 'auto';
          }}
          geometry={GEO_JMP_HIT}
          material={MAT_JMP_HIT}
        />

        {/* Two gold header pins */}
        <mesh position={[-0.0032, 0.004, 0]} geometry={GEO_JMP_PIN} material={MAT_JMP_GOLD} raycast={NO_RAYCAST} />
        <mesh position={[0.0032, 0.004, 0]} geometry={GEO_JMP_PIN} material={MAT_JMP_GOLD} raycast={NO_RAYCAST} />

        {/* Charcoal-black shunt cap when inserted (authentic EV jumper) */}
        {inserted ? (
          <group position={[0, 0.0068, 0]}>
            <mesh geometry={GEO_JMP_CAP} raycast={NO_RAYCAST}>
              <meshStandardMaterial
                color={highlighted ? '#22d3ee' : hovered ? '#38bdf8' : '#1e293b'}
                emissive={highlighted ? '#22d3ee' : hovered ? '#0ea5e9' : '#000000'}
                emissiveIntensity={highlighted ? 0.85 : hovered ? 0.45 : 0}
                roughness={0.55}
                metalness={0.12}
              />
            </mesh>
            <mesh position={[0, 0.004, 0]} geometry={GEO_JMP_TOP} raycast={NO_RAYCAST}>
              <meshBasicMaterial color={highlighted ? '#f8fafc' : '#e2e8f0'} />
            </mesh>
          </group>
        ) : (
          <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} geometry={GEO_JMP_RING} raycast={NO_RAYCAST}>
            <meshBasicMaterial color={highlighted ? '#22d3ee' : hovered ? '#facc15' : '#94a3b8'} side={2} />
          </mesh>
        )}
      </group>

      {showLabels && !hovered && !highlighted && (
        <BadgeSprite
          text={`${id}${inserted ? '●' : '○'}`}
          position={[0, 0.016, 0]}
          height={0.0094}
          bg={inserted ? 'rgba(15, 23, 42, 0.94)' : 'rgba(15, 23, 42, 0.88)'}
          fg={inserted ? '#f8fafc' : '#e2e8f0'}
          border={inserted ? '#38bdf8' : '#64748b'}
          depthTest={true}
        />
      )}

      {(hovered || highlighted) && (
        <Html position={[0, 0.022, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <div
            className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold whitespace-nowrap border pointer-events-none select-none shadow-sm leading-none ${
              highlighted
                ? 'bg-cyan-400 text-slate-950 border-cyan-100 ring-2 ring-cyan-300/70'
                : inserted
                ? 'bg-slate-800 text-sky-300 border-sky-400'
                : 'bg-slate-900 text-slate-300 border-slate-500'
            }`}
          >
            {id} {inserted ? '● FERMÉ' : '○ OUVERT'}
          </div>
        </Html>
      )}
    </group>
  );
});

function ModuleMCM1({
  instrumentId = 'module_mcm1',
  jumpers = {},
  highlightedJumper = null,
  onToggleJumper,
  selectedTerminal,
  highlightedTerminals = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels = false,
  powerOn = false,
  showCurrentFlow = false,
  montageId = '',
  onZoomInstrument,
}) {
  const spec = INSTRUMENT_CATALOG.module_mcm1;
  const pcbTex = useMemo(() => createMCM1Texture(), []);

  useEffect(() => {
    return () => {
      if (pcbTex) pcbTex.dispose();
    };
  }, [pcbTex]);

  return (
    <group>
      {/* Enlarged 0.60 × 0.36 m dark-grey base tray */}
      <mesh
        position={[0, 0.01, 0]}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (onZoomInstrument) onZoomInstrument(instrumentId);
        }}
      >
        <boxGeometry args={[0.60, 0.02, 0.36]} />
        <meshLambertMaterial color="#1f2937" />
      </mesh>

      {/* High-DPI EV Emerald Green PCB top plane (0.584 × 0.344 m) */}
      <mesh position={[0, 0.0206, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
        <planeGeometry args={[0.584, 0.344]} />
        <meshLambertMaterial map={pcbTex} emissive="#ffffff" emissiveMap={pcbTex} emissiveIntensity={0.26} />
      </mesh>

      {/* 4 Symmetric Brushed Aluminum Mounting Thumbscrews */}
      {[
        [-0.274, -0.154],
        [0.274, -0.154],
        [-0.274, 0.154],
        [0.274, 0.154],
      ].map(([x, z], idx) => (
        <mesh key={idx} position={[x, 0.025, z]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.007, 0.007, 0.007, 14]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.78} roughness={0.26} />
        </mesh>
      ))}

      {/* DB-25 Edge Connector (right-of-center top edge, matching photo) */}
      <group position={[0.028, 0.028, -0.158]}>
        <mesh raycast={NO_RAYCAST}>
          <boxGeometry args={[0.092, 0.014, 0.018]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.005, 0]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.072, 0.006, 0.010]} />
          <meshLambertMaterial color="#0f172a" />
        </mesh>
      </group>

      {/* Black DIP Fault Switch S4/S9/S11/S13 */}
      <mesh position={[0.108, 0.025, -0.154]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.020, 0.007, 0.014]} />
        <meshLambertMaterial color="#18181b" />
      </mesh>

      {/* Top-right Black DIN POWER Socket Housing */}
      <mesh position={[0.254, 0.028, -0.140]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.032, 0.016, 0.028]} />
        <meshLambertMaterial color="#111827" />
      </mesh>

      {/* Live powerOn decorative LEDs in top-left block */}
      {[
        { pos: [-0.232, 0.025, -0.068], on: '#ef4444', off: '#7f1d1d' },
        { pos: [-0.194, 0.025, -0.068], on: '#ef4444', off: '#7f1d1d' },
        { pos: [-0.156, 0.025, -0.068], on: '#22c55e', off: '#14532d' },
      ].map((led, idx) => (
        <mesh key={idx} position={led.pos} raycast={NO_RAYCAST}>
          <sphereGeometry args={[0.0046, 12, 12]} />
          <meshStandardMaterial
            color={powerOn ? led.on : led.off}
            emissive={powerOn ? led.on : '#000000'}
            emissiveIntensity={powerOn ? 1.1 : 0}
            roughness={0.3}
          />
        </mesh>
      ))}

      {/* Relay RL1 block */}
      <mesh position={[-0.016, 0.028, -0.062]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.036, 0.014, 0.018]} />
        <meshLambertMaterial color="#334155" />
      </mesh>

      {/* Trimmer Potentiometer RV5 (tan square trimmer, clear of wiper trace) */}
      <group position={[-0.132, 0.028, 0.094]}>
        <mesh raycast={NO_RAYCAST}>
          <boxGeometry args={[0.019, 0.010, 0.019]} />
          <meshLambertMaterial color="#d4b483" />
        </mesh>
        <mesh position={[0, 0.0055, 0]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.0055, 0.0055, 0.002, 12]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.4} />
        </mesh>
      </group>

      {/* Trimmer Potentiometer RV6 (authentic black round pot with white slotted rotor) */}
      <group position={[0.236, 0.027, 0.036]}>
        <mesh raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.0095, 0.0095, 0.010, 14]} />
          <meshLambertMaterial color="#18181b" />
        </mesh>
        <mesh position={[0, 0.0052, 0]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.0055, 0.0055, 0.002, 12]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>
        <mesh position={[0, 0.0064, 0]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.008, 0.0008, 0.0018]} />
          <meshBasicMaterial color="#18181b" />
        </mesh>
      </group>

      {/* Circuits II 3D Resistors (R15, R16, R17, vertical R18) */}
      <Resistor3D position={[-0.034, 0.025, 0.064]} rotation={[Math.PI / 2, 0, 0]} bands={['#92400e', '#111827', '#dc2626', '#eab308']} />
      <Resistor3D position={[0.008, 0.025, 0.094]} rotation={[Math.PI / 2, 0, 0]} bands={['#92400e', '#16a34a', '#dc2626', '#eab308']} />
      <Resistor3D position={[-0.034, 0.025, 0.101]} rotation={[Math.PI / 2, 0, 0]} bands={['#92400e', '#111827', '#dc2626', '#eab308']} />
      <Resistor3D position={[-0.014, 0.025, 0.128]} rotation={[Math.PI / 2, 0, 0]} bands={['#dc2626', '#dc2626', '#dc2626', '#eab308']} />

      {/* Circuits III 3D Resistors (horizontal R19/R21/R23/R24, vertical R20/R22?) */}
      <Resistor3D position={[0.100, 0.025, 0.052]} rotation={[0, 0, Math.PI / 2]} bands={['#92400e', '#111827', '#dc2626', '#eab308']} />
      <Resistor3D position={[0.120, 0.025, 0.098]} rotation={[Math.PI / 2, 0, 0]} bands={['#92400e', '#16a34a', '#dc2626', '#eab308']} />
      <Resistor3D position={[0.144, 0.025, 0.052]} rotation={[0, 0, Math.PI / 2]} bands={['#dc2626', '#dc2626', '#dc2626', '#eab308']} />
      <Resistor3D position={[0.174, 0.025, 0.128]} rotation={[Math.PI / 2, 0, 0]} bands={['#92400e', '#111827', '#dc2626', '#eab308']} />
      <Resistor3D position={[0.114, 0.025, 0.018]} rotation={[0, 0, Math.PI / 2]} bands={['#92400e', '#111827', '#dc2626', '#eab308']} />
      <Resistor3D position={[0.178, 0.025, 0.018]} rotation={[0, 0, Math.PI / 2]} bands={['#92400e', '#111827', '#dc2626', '#eab308']} />

      {/* All 14 Interactive Jumpers (0°/90° oriented, charcoal-black) */}
      {spec.jumpers.map((j) => {
        const key = `${instrumentId}:${j.id}`;
        return (
          <JumperPin
            key={j.id}
            id={j.id}
            label={j.label}
            position={j.localPos}
            orientation={j.orientation || 'H'}
            inserted={Boolean(jumpers[key])}
            highlighted={highlightedJumper === key}
            onToggle={() => onToggleJumper && onToggleJumper(key)}
            showLabels={showLabels}
          />
        );
      })}

      {showCurrentFlow && (
        <BoardCurrentFlow
          boardType="mcm1"
          instrumentId={instrumentId}
          y={0.0252}
          jumpers={jumpers}
          powerOn={powerOn}
          montageId={montageId}
        />
      )}

      {/* All 16 Interactive Sockets */}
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
          variant={t.id === 'PWR_DIN' ? 'banana4mm' : 'pcb2mm'}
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

export default React.memo(ModuleMCM1);
