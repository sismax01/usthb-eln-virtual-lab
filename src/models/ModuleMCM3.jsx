import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import TerminalSocket from './TerminalSocket.jsx';
import { BadgeSprite } from './spriteBadge.jsx';
import BoardCurrentFlow from './BoardCurrentFlow.jsx';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

const NO_RAYCAST = () => null;
const GEO_JMP_HIT = new THREE.BoxGeometry(0.016, 0.016, 0.012);
const GEO_JMP_PIN = new THREE.CylinderGeometry(0.00085, 0.00085, 0.008, 8);
const GEO_JMP_CAP = new THREE.BoxGeometry(0.012, 0.0075, 0.006);
const GEO_JMP_TOP = new THREE.BoxGeometry(0.0095, 0.0009, 0.002);
const GEO_JMP_RING = new THREE.RingGeometry(0.005, 0.007, 16);
const MAT_JMP_HIT = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
const MAT_JMP_GOLD = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.85, roughness: 0.25 });

/**
 * Generates crisp 2560×1536 Elettronica Veneta MCM3 PCB silkscreen matching mcm3_real.jpg:
 * - Zero pillBadge clutter over traces; every socket (1–8, 24V~, R2+/R2−) & jumper (J1–J31) printed in crisp white silkscreen
 * - Inline P7–(A)–P8 on CCII top rail, 22mm J1–J6 pitch, 32–33mm diode/cap columns, 32mm load rows
 */
function createMCM3Texture() {
  if (typeof document === 'undefined') return null;
  const W = 2560;
  const H = 1536;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // PCB spans 0.608m × 0.358m centered at (0, 0)
  const px = (lx) => ((lx + 0.304) / 0.608) * W;
  const py = (lz) => ((lz + 0.179) / 0.358) * H;

  ctx.fillStyle = '#1b7a3e';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#d1fae5';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, W - 44, H - 44);

  const trace = (pts, dashed = false, lw = 6.8, color = '#ffffff') => {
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

  const dot = (lx, lz, r = 7.5) => {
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
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4.4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sym, cx, cy + 1);
    ctx.restore();
  };

  const silk = (text, lx, lz, size = 19, color = '#ffffff', align = 'center') => {
    const isDimmed = typeof color === 'string' && color.startsWith('rgba(');
    const crispColor = isDimmed ? 'rgba(255,255,255,0.84)' : '#ffffff';
    // Keep tight clusters (J1-J6 / +Vcc / J21/C1..J25/C5) crisp at 24-26px, boost all other labels to 28-36px
    const isTightCluster =
      typeof text === 'string' &&
      (text.includes('/C') || text === '+Vcc' || text === '-Vcc' || text === '24V~' || /^J[1-6]$/.test(text));
    const mult = isTightCluster ? 1.44 : size >= 18 ? 1.54 : 1.62;
    const rawSize = Math.round(size * mult);
    const scaledSize = isDimmed
      ? Math.max(22, rawSize)
      : isTightCluster
        ? Math.min(26, Math.max(23, rawSize))
        : Math.max(28, rawSize);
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

  // === TOP HEADER (matching mcm3_real.jpg — Labo 1 sticker above EV logo) ===
  ctx.save();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(px(-0.292), py(-0.174), 104, 34);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(px(-0.292), py(-0.174), 104, 34);
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'italic bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Labo 1', px(-0.292) + 52, py(-0.174) + 18);
  ctx.restore();

  silk('EV', -0.278, -0.144, 30, '#ffffff', 'left');
  silk('MCM3   ELECTRONIC DEVICES AND CIRCUITS I', -0.236, -0.144, 23, '#ffffff', 'left');

  // POWER DIN box top-right
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(px(0.238), py(-0.168), px(0.292) - px(0.238), py(-0.120) - py(-0.168));
  silk('POWER', 0.265, -0.162, 16, '#ffffff');

  // Thin white dashed block dividers
  trace([[-0.294, 0.088], [0.294, 0.088]], true, 3.0, '#e2e8f0');
  trace([[-0.062, -0.104], [-0.062, 0.088]], true, 3.0, '#e2e8f0');
  trace([[-0.148, 0.088], [-0.148, 0.166]], true, 2.4, 'rgba(255,255,255,0.65)');
  trace([[0.002, 0.088], [0.002, 0.166]], true, 2.4, 'rgba(255,255,255,0.65)');
  trace([[0.152, 0.088], [0.152, 0.166]], true, 2.4, 'rgba(255,255,255,0.65)');

  // Bottom decorative block titles (UJT, PUT, SCR, TRIAC/DIAC)
  silk('UJT', -0.222, 0.128, 17, 'rgba(255,255,255,0.72)');
  silk('PUT', -0.074, 0.128, 17, 'rgba(255,255,255,0.72)');
  silk('SCR', 0.076, 0.128, 17, 'rgba(255,255,255,0.72)');
  silk('TRIAC / DIAC', 0.224, 0.128, 17, 'rgba(255,255,255,0.72)');

  // =========================================================================
  // BLOCK 1 (CCI): DIODE & ZENER CHARACTERISTICS (Z_A/1..6, D1, D2, Z1, RV1)
  // =========================================================================
  silk('CCI — DIODE & ZENER CHARACTERISTICS', -0.182, -0.108, 19, '#fef08a');

  trace([[-0.268, -0.074], [-0.236, -0.074]]);
  trace([[-0.268, -0.052], [-0.256, -0.052], [-0.256, -0.074]]);
  trace([[-0.268, -0.030], [-0.256, -0.030], [-0.256, -0.074]]);
  trace([[-0.278, -0.030], [-0.278, 0.014]]);
  trace([[-0.268, 0.014], [-0.256, 0.014], [-0.256, 0.058], [-0.236, 0.058]]);
  trace([[-0.268, 0.036], [-0.256, 0.036], [-0.256, 0.058]]);
  trace([[-0.268, 0.058], [-0.236, 0.058]]);

  trace([[-0.236, -0.074], [-0.194, -0.074]], true);
  meterCircle(-0.215, -0.074, 'A');
  trace([[-0.236, -0.074], [-0.236, -0.046], [-0.194, -0.046], [-0.194, -0.074]]);
  trace([[-0.194, -0.074], [-0.088, -0.074]]);

  // Vertical Ammeter 5 — (A) — 6 on right CCI column (x=-0.088) + vertical J13 shunt (x=-0.068)
  trace([[-0.088, -0.074], [-0.088, -0.018]], true);
  meterCircle(-0.088, -0.046, 'A');
  trace([[-0.088, -0.074], [-0.068, -0.074], [-0.068, -0.018], [-0.088, -0.018]]);
  trace([[-0.088, -0.018], [-0.088, 0.058]]);

  trace([[-0.236, -0.074], [-0.236, -0.008]]);
  trace([[-0.236, -0.008], [-0.236, 0.058]], true);
  meterCircle(-0.236, 0.025, 'V');

  [-0.184, -0.154, -0.124].forEach((dx) => {
    trace([[dx, -0.074], [dx, 0.058]]);
    dot(dx, -0.074);
    dot(dx, 0.058);
  });
  trace([[-0.236, 0.058], [-0.088, 0.058]]);

  silk('+Vcc', -0.289, -0.074, 15, '#fde047', 'center');
  silk('-Vcc', -0.289, -0.052, 15, '#fde047', 'center');
  silk('24V~', -0.289, -0.008, 16, '#fde047', 'center');
  silk('+Vcc', -0.289, 0.036, 15, '#fde047', 'center');
  silk('-Vcc', -0.289, 0.058, 15, '#fde047', 'center');

  silk('J1', -0.268, -0.086, 16, '#fef08a');
  silk('J2', -0.268, -0.063, 16, '#fef08a');
  silk('J3', -0.268, -0.041, 16, '#fef08a');
  silk('J4', -0.268, 0.003, 16, '#fef08a');
  silk('J5', -0.268, 0.025, 16, '#fef08a');
  silk('J6', -0.268, 0.071, 16, '#fef08a');

  silk('1', -0.236, -0.090, 22);
  silk('2', -0.194, -0.090, 22);
  silk('3', -0.220, -0.008, 22);
  silk('4', -0.220, 0.058, 22);
  silk('5', -0.088, -0.090, 22);
  silk('6', -0.104, -0.018, 22);

  silk('J7', -0.214, -0.030, 18, '#fef08a');
  silk('J8', -0.170, -0.044, 18, '#fef08a');
  silk('J9', -0.170, 0.034, 18, '#fef08a');
  silk('J10', -0.140, -0.044, 18, '#fef08a');
  silk('J11', -0.140, 0.034, 18, '#fef08a');
  silk('J12', -0.109, -0.038, 18, '#fef08a');
  silk('J13', -0.060, -0.062, 18, '#fef08a');

  silk('R1 2.2k', -0.246, -0.061, 17);
  silk('D1', -0.170, -0.004, 18);
  silk('D2', -0.140, -0.004, 18);
  silk('Z1 6V2', -0.112, 0.014, 18, '#fef08a');
  silk('RV1', -0.088, 0.074, 18);

  // =========================================================================
  // BLOCK 2 (CCII): RECTIFIERS, FILTER CAPACITORS & LOADS (AC1/2, D3–D7, C1–C5, 7–8, R2–R4)
  // =========================================================================
  silk('CCII — RECTIFIERS, FILTERING & LOADS', 0.116, -0.108, 19, '#fef08a');

  trace([[-0.014, -0.074], [0.168, -0.074]]);
  trace([[0.208, -0.074], [0.288, -0.074]]);
  trace([[-0.014, 0.058], [0.288, 0.058]]);

  trace([[0.168, -0.074], [0.208, -0.074]], true);
  meterCircle(0.188, -0.074, 'A');
  trace([[0.168, -0.074], [0.168, -0.046], [0.208, -0.046], [0.208, -0.074]]);

  trace([[0.114, -0.074], [0.114, -0.046], [0.146, -0.046], [0.146, -0.074]]);

  // Photo-faithful CCII AC1/AC2, D3–D7, J19/J20, and C1–C4 center-tap mid-bus through J27
  trace([[-0.044, -0.024], [-0.014, -0.024]]);
  // Center 24V~ (AC2) runs through J20 (0.050, 0.014) across midpoint between C1/C2 & C3/C4 down through J27 (0.130, 0.036) to bottom rail
  trace([[-0.044, 0.014], [0.130, 0.014], [0.130, 0.058]]);
  dot(-0.014, -0.024);
  dot(0.018, 0.014);
  dot(0.050, 0.014);
  dot(0.082, 0.014);
  dot(0.114, 0.014);
  dot(0.130, 0.058);

  // D3–D4 (-0.014) and D5–D6 (0.018) full bridge columns
  [-0.014, 0.018].forEach((dx) => {
    trace([[dx, -0.074], [dx, 0.058]]);
    dot(dx, -0.074);
    dot(dx, 0.058);
  });
  // D7 column (0.050) terminates cleanly at the AC2 line (z=0.014); J19 branches from D5–D6 bottom to bottom rail
  trace([[0.050, -0.074], [0.050, 0.014]]);
  dot(0.050, -0.074);
  trace([[0.018, 0.044], [0.050, 0.044], [0.050, 0.058]]);
  dot(0.018, 0.044);
  dot(0.050, 0.058);

  // Capacitor columns C1/C2 (0.082), C3/C4 (0.114), C5 (0.146)
  [0.082, 0.114, 0.146].forEach((cx) => {
    trace([[cx, -0.074], [cx, 0.058]]);
    dot(cx, -0.074);
    dot(cx, 0.058);
  });

  // Photo-faithful 3 vertical parallel load columns R2 (0.214), R3 (0.240), R4 (0.266)
  [0.214, 0.240, 0.266].forEach((rx) => {
    trace([[rx, -0.074], [rx, 0.058]]);
    dot(rx, -0.074);
    dot(rx, 0.058);
  });

  silk('24V~', -0.044, -0.042, 18, '#fde047');
  silk('24V~', -0.044, 0.032, 18, '#fde047');
  silk('7', 0.168, -0.090, 22);
  silk('8', 0.208, -0.090, 22);
  silk('R2+', 0.288, -0.090, 19, '#fca5a5');
  silk('R2−', 0.288, 0.074, 19, '#cbd5e1');

  silk('J14', -0.014, -0.090, 18, '#fef08a');
  silk('J15', -0.014, 0.074, 18, '#fef08a');
  silk('J16', 0.018, -0.090, 18, '#fef08a');
  silk('J17', 0.018, 0.074, 18, '#fef08a');
  silk('J18', 0.050, -0.090, 18, '#fef08a');
  silk('J19', 0.050, 0.074, 18, '#fef08a');
  silk('J20', 0.065, 0.028, 18, '#fef08a');

  silk('D3', -0.029, -0.046, 18);
  silk('D4', -0.029, 0.024, 18);
  silk('D5', 0.003, -0.046, 18);
  silk('D6', 0.003, 0.024, 18);
  silk('D7', 0.035, -0.046, 18);

  silk('J21/C1', 0.082, -0.090, 17, '#fef08a');
  silk('J22/C2', 0.082, 0.074, 17, '#fef08a');
  silk('J23/C3', 0.114, -0.090, 17, '#fef08a');
  silk('J26/C4', 0.114, 0.074, 17, '#fef08a');
  silk('J25/C5', 0.146, -0.090, 17, '#fef08a');
  silk('J27', 0.146, 0.074, 18, '#ffffff');
  silk('J24', 0.130, -0.030, 18, '#fef08a');
  silk('L', 0.130, -0.062, 18);
  silk('J28', 0.188, -0.030, 18, '#fef08a');

  silk('C1', 0.066, -0.036, 17);
  silk('C2', 0.066, 0.010, 17);
  silk('C3', 0.098, -0.036, 17);
  silk('C4', 0.098, 0.010, 17);
  silk('C5 470µ', 0.176, -0.006, 17);

  // Offset J29–J31 & R2–R4 slightly beside their vertical traces so text halos never cut the white lines
  silk('J29', 0.200, -0.040, 17, '#fef08a');
  silk('J30', 0.226, -0.040, 17, '#fef08a');
  silk('J31', 0.252, -0.040, 17, '#fef08a');
  silk('R2 1k', 0.197, 0.034, 16);
  silk('R3 4.7k', 0.227, 0.046, 16);
  silk('R4 10k', 0.278, 0.010, 16);
  silk('RV2', 0.266, 0.074, 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function Diode3D({ position, zener = false }) {
  return (
    <group position={position} rotation={[Math.PI / 2, 0, 0]}>
      <mesh raycast={NO_RAYCAST}>
        <cylinderGeometry args={[0.0009, 0.0009, 0.020, 6]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh raycast={NO_RAYCAST}>
        <cylinderGeometry args={[0.0028, 0.0028, 0.011, 10]} />
        <meshStandardMaterial color={zener ? '#f97316' : '#18181b'} roughness={0.35} />
      </mesh>
      <mesh position={[0, -0.0036, 0]} raycast={NO_RAYCAST}>
        <cylinderGeometry args={[0.00295, 0.00295, 0.0018, 10]} />
        <meshBasicMaterial color={zener ? '#111827' : '#e2e8f0'} />
      </mesh>
    </group>
  );
}

function PowerResistor3D({ position, bodyColor = '#475569', bands = ['#92400e', '#111827', '#dc2626', '#eab308'] }) {
  return (
    <group position={position} rotation={[0, 0, Math.PI / 2]}>
      <mesh raycast={NO_RAYCAST}>
        <cylinderGeometry args={[0.001, 0.001, 0.026, 6]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
      </mesh>
      <mesh raycast={NO_RAYCAST}>
        <cylinderGeometry args={[0.0040, 0.0040, 0.015, 10]} />
        <meshStandardMaterial color={bodyColor} roughness={0.5} />
      </mesh>
      {bands.map((b, i) => (
        <mesh key={i} position={[0, -0.0045 + i * 0.003, 0]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.00415, 0.00415, 0.0015, 10]} />
          <meshBasicMaterial color={b} />
        </mesh>
      ))}
    </group>
  );
}

function CapElectrolytic3D({ position, radius = 0.0065, height = 0.014 }) {
  return (
    <group position={[position[0], 0.021 + height / 2, position[2]]}>
      <mesh raycast={NO_RAYCAST}>
        <cylinderGeometry args={[radius, radius, height, 14]} />
        <meshStandardMaterial color="#1e3a8a" roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh position={[0, height / 2 + 0.0003, 0]} raycast={NO_RAYCAST}>
        <cylinderGeometry args={[radius * 0.82, radius * 0.82, 0.0006, 14]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.25} />
      </mesh>
    </group>
  );
}

const MCM3Jumper = React.memo(function MCM3Jumper({ id, silkLabel, label, position, orientation = 'H', inserted, highlighted, onToggle, showLabels }) {
  const [hovered, setHovered] = useState(false);
  const hoveredRef = useRef(false);
  useEffect(() => () => {
    if (hoveredRef.current) {
      hoveredRef.current = false;
      document.body.style.cursor = 'auto';
    }
  }, []);
  const rotY = orientation === 'V' ? Math.PI / 2 : 0;
  const displayId = silkLabel ? `${silkLabel}/${id}` : id;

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

        <mesh position={[-0.003, 0.004, 0]} geometry={GEO_JMP_PIN} material={MAT_JMP_GOLD} raycast={NO_RAYCAST} />
        <mesh position={[0.003, 0.004, 0]} geometry={GEO_JMP_PIN} material={MAT_JMP_GOLD} raycast={NO_RAYCAST} />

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
          text={`${displayId}${inserted ? '●' : '○'}`}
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
            {displayId} {inserted ? '● FERMÉ' : '○ OUVERT'}
          </div>
        </Html>
      )}
    </group>
  );
});

function ModuleMCM3({
  instrumentId = 'module_mcm3',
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
  const spec = INSTRUMENT_CATALOG.module_mcm3;
  const pcbTex = useMemo(() => createMCM3Texture(), []);

  useEffect(() => {
    return () => {
      if (pcbTex) pcbTex.dispose();
    };
  }, [pcbTex]);

  return (
    <group>
      {/* Enlarged 0.625 × 0.375 m dark-grey base tray */}
      <mesh
        position={[0, 0.01, 0]}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (onZoomInstrument) onZoomInstrument(instrumentId);
        }}
      >
        <boxGeometry args={[0.625, 0.02, 0.375]} />
        <meshLambertMaterial color="#1f2937" />
      </mesh>

      {/* High-DPI EV Emerald Green PCB top plane (0.608 × 0.358 m) */}
      <mesh position={[0, 0.0206, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
        <planeGeometry args={[0.608, 0.358]} />
        <meshLambertMaterial map={pcbTex} emissive="#ffffff" emissiveMap={pcbTex} emissiveIntensity={0.26} />
      </mesh>

      {/* 4 Brushed Aluminum Mounting Thumbscrews */}
      {[
        [-0.286, -0.162],
        [0.286, -0.162],
        [-0.286, 0.162],
        [0.286, 0.162],
      ].map(([x, z], idx) => (
        <mesh key={idx} position={[x, 0.025, z]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.007, 0.007, 0.007, 14]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.78} roughness={0.26} />
        </mesh>
      ))}

      {/* DB-25 Edge Connector & Dual Red DIP Switches (shifted right as in mcm3_real.jpg) */}
      <group position={[0.072, 0.028, -0.164]}>
        <mesh raycast={NO_RAYCAST}>
          <boxGeometry args={[0.094, 0.014, 0.018]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.005, 0]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.074, 0.006, 0.010]} />
          <meshLambertMaterial color="#0f172a" />
        </mesh>
      </group>
      <mesh position={[0.144, 0.025, -0.160]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.018, 0.007, 0.013]} />
        <meshLambertMaterial color="#dc2626" />
      </mesh>
      <mesh position={[0.174, 0.025, -0.160]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.030, 0.007, 0.013]} />
        <meshLambertMaterial color="#dc2626" />
      </mesh>

      {/* Top-right Black DIN POWER Socket Housing */}
      <mesh position={[0.264, 0.028, -0.146]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.032, 0.016, 0.028]} />
        <meshLambertMaterial color="#111827" />
      </mesh>

      {/* CCI 3D Components: horizontal 4-band R1 (2.2k) scaled to clear J1 & socket 1 */}
      <group position={[-0.251, 0.025, -0.074]} scale={[0.70, 0.88, 0.88]}>
        <PowerResistor3D position={[0, 0, 0]} bodyColor="#d6b478" bands={['#dc2626', '#dc2626', '#dc2626', '#eab308']} />
      </group>
      <Diode3D position={[-0.184, 0.025, -0.005]} />
      <Diode3D position={[-0.154, 0.025, -0.005]} />
      <Diode3D position={[-0.124, 0.025, -0.005]} zener />
      <group position={[-0.088, 0.027, 0.052]}>
        <mesh raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.009, 0.009, 0.009, 14]} />
          <meshLambertMaterial color="#18181b" />
        </mesh>
        <mesh position={[0, 0.0048, 0]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.0052, 0.0052, 0.002, 12]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>
        <mesh position={[0, 0.006, 0]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.0075, 0.0008, 0.0018]} />
          <meshBasicMaterial color="#18181b" />
        </mesh>
      </group>

      {/* CCII 3D Diodes: D3, D4, D5, D6, D7 */}
      <Diode3D position={[-0.014, 0.025, -0.046]} />
      <Diode3D position={[-0.014, 0.025, 0.022]} />
      <Diode3D position={[0.018, 0.025, -0.046]} />
      <Diode3D position={[0.018, 0.025, 0.022]} />
      <Diode3D position={[0.050, 0.025, -0.046]} />

      {/* CCII Filter Capacitors C1–C5 aligned cleanly on their columns + Inductor L */}
      <CapElectrolytic3D position={[0.082, 0, -0.036]} radius={0.0055} height={0.012} />
      <CapElectrolytic3D position={[0.082, 0, 0.010]} radius={0.0068} height={0.014} />
      <CapElectrolytic3D position={[0.114, 0, -0.036]} radius={0.0076} height={0.016} />
      <CapElectrolytic3D position={[0.114, 0, 0.010]} radius={0.0082} height={0.017} />
      <CapElectrolytic3D position={[0.146, 0, -0.006]} radius={0.0084} height={0.020} />

      {/* Inductor L on top rail between C3 and C5 */}
      <mesh position={[0.130, 0.026, -0.074]} rotation={[0, 0, Math.PI / 2]} raycast={NO_RAYCAST}>
        <cylinderGeometry args={[0.0046, 0.0046, 0.015, 10]} />
        <meshStandardMaterial color="#15803d" roughness={0.45} />
      </mesh>

      {/* CCII Vertical Load Power Resistors R2 (1k), R3 (4.7k), R4 (10k) & slotted RV2 */}
      <group position={[0.214, 0.026, 0.004]} rotation={[0, Math.PI / 2, 0]}>
        <PowerResistor3D position={[0, 0, 0]} bodyColor="#475569" bands={['#92400e', '#111827', '#dc2626', '#eab308']} />
      </group>
      <group position={[0.240, 0.026, 0.004]} rotation={[0, Math.PI / 2, 0]}>
        <PowerResistor3D position={[0, 0, 0]} bodyColor="#d6b478" bands={['#eab308', '#7e22ce', '#dc2626', '#eab308']} />
      </group>
      <group position={[0.266, 0.026, -0.006]} rotation={[0, Math.PI / 2, 0]}>
        <PowerResistor3D position={[0, 0, 0]} bodyColor="#475569" bands={['#92400e', '#111827', '#f97316', '#eab308']} />
      </group>
      <group position={[0.266, 0.027, 0.038]}>
        <mesh raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.009, 0.009, 0.009, 14]} />
          <meshLambertMaterial color="#18181b" />
        </mesh>
        <mesh position={[0, 0.0048, 0]} raycast={NO_RAYCAST}>
          <cylinderGeometry args={[0.0052, 0.0052, 0.002, 12]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>
        <mesh position={[0, 0.006, 0]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.0075, 0.0008, 0.0018]} />
          <meshBasicMaterial color="#18181b" />
        </mesh>
      </group>

      {/* All 31 Interactive Jumpers (0°/90° oriented, charcoal-black) */}
      {spec.jumpers.map((j) => {
        const key = `${instrumentId}:${j.id}`;
        return (
          <MCM3Jumper
            key={j.id}
            id={j.id}
            silkLabel={j.silkLabel}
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
          boardType="mcm3"
          instrumentId={instrumentId}
          y={0.0252}
          jumpers={jumpers}
          powerOn={powerOn}
          montageId={montageId}
        />
      )}

      {/* All 13 Interactive Sockets */}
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

export default React.memo(ModuleMCM3);
