import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import TerminalSocket from './TerminalSocket.jsx';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

function createPS1FaceplateTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#d5d6d2';
  ctx.fillRect(0, 0, 1024, 420);

  // Header
  ctx.fillStyle = '#1f2937';
  ctx.font = '900 30px Inter, Arial, sans-serif';
  ctx.fillText('EV  ElettronicaVeneta', 28, 44);
  ctx.textAlign = 'right';
  ctx.font = 'bold 24px Inter, Arial, sans-serif';
  ctx.fillText('POWER SUPPLY UNIT  mod. PS1-PSU/EV', 996, 44);
  ctx.textAlign = 'left';

  const boxes = [
    { id: 'S5', x: 24, w: 184, title: '1.3 ÷ 24V ⎓', sub: '1A', left: '−', right: '+' },
    { id: 'S1', x: 218, w: 174, title: '30V ⎓', sub: '4A', left: '−', right: '+' },
    { id: 'S2', x: 402, w: 184, title: '24V ~', sub: '4A', left: '~', right: '~' },
    { id: 'S3', x: 596, w: 170, title: '5V ⎓', sub: '2A', left: '−', right: '+' },
    { id: 'S4', x: 776, w: 224, title: '±12V ⎓ / 0V', sub: '1A / 2A', left: '−12V   0V', right: '+12V' },
  ];

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  for (const b of boxes) {
    ctx.strokeRect(b.x, 66, b.w, 330);
    ctx.beginPath();
    ctx.arc(b.x + 24, 92, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 17px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.id, b.x + 24, 98);

    ctx.font = 'bold 21px Inter, Arial, sans-serif';
    ctx.fillText(b.title, b.x + b.w / 2, 196);
    ctx.font = '600 18px Inter, Arial, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText(b.sub, b.x + b.w / 2, 222);

    // Polarity labels cleanly above the lowered y=0.052 sockets
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(b.left, b.x + 18, 256);
    ctx.textAlign = 'right';
    ctx.fillText(b.right, b.x + b.w - 18, 256);
    ctx.textAlign = 'left';
  }

  // S5 Variable Voltage Radial Tick Arc (1.3V .. 24V) around knob at x=-0.142, y=0.112
  // Faceplate center (0, 0.084), size (0.366, 0.146) -> canvas center (512, 210)
  // knob cx = 512 + (-0.142 / 0.366) * 1024 = 114.7, cy = 210 - ((0.112 - 0.084) / 0.146) * 420 = 129.5
  const kcx = 115;
  const kcy = 130;
  const kr = 46;
  const startA = Math.PI * 0.75;
  const endA = Math.PI * 2.25;
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(kcx, kcy, kr, startA, endA);
  ctx.stroke();
  for (let i = 0; i <= 8; i++) {
    const frac = i / 8;
    const ang = startA + frac * (endA - startA);
    const major = i % 2 === 0;
    const len = major ? 9 : 5;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = major ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(kcx + Math.cos(ang) * kr, kcy + Math.sin(ang) * kr);
    ctx.lineTo(kcx + Math.cos(ang) * (kr + len), kcy + Math.sin(ang) * (kr + len));
    ctx.stroke();
  }
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('1.3', kcx - 38, kcy + 48);
  ctx.fillText('12', kcx, kcy - 58);
  ctx.fillText('24V', kcx + 42, kcy + 48);
  ctx.textAlign = 'left';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

export default function AlimPS1PSU({
  instrumentId = 'alim_ps1_psu',
  sourceVoltage = 12,
  selectedTerminal,
  highlightedTerminals = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels = false,
  powerOn = false,
  onZoomInstrument,
}) {
  const spec = INSTRUMENT_CATALOG.alim_ps1_psu;
  const knobRef = useRef();
  const { invalidate } = useThree();
  const panelTex = useMemo(() => createPS1FaceplateTexture(), []);

  // Map 1.3..24V -> -135°..+135° around Z (local Y because knob group is rotated Math.PI/2 around X)
  const frac = Math.max(0, Math.min(1, (Number(sourceVoltage) - 1.3) / (24 - 1.3)));
  const targetAngle = (1 - 2 * frac) * 2.35;

  useEffect(() => {
    if (knobRef.current && knobRef.current.userData.init == null) {
      knobRef.current.rotation.y = targetAngle;
      knobRef.current.userData.init = true;
    }
    invalidate();
  }, [sourceVoltage, powerOn, targetAngle, invalidate]);

  useEffect(() => {
    return () => {
      if (panelTex) panelTex.dispose();
    };
  }, [panelTex]);

  useFrame((state, delta) => {
    if (!knobRef.current) return;
    const diff = targetAngle - knobRef.current.rotation.y;
    if (Math.abs(diff) > 0.002) {
      knobRef.current.rotation.y += diff * Math.min(1, Math.min(delta, 0.05) * 10);
      state.invalidate();
    }
  });

  return (
    <group
      name="instrument-alim-ps1-psu"
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (onZoomInstrument) onZoomInstrument(instrumentId);
      }}
    >
      {/* Heavy Warm-Grey Hammer-Tone Metal Bench Enclosure */}
      <mesh position={[0, 0.08, 0]}>
        <boxGeometry args={[0.38, 0.16, 0.20]} />
        <meshLambertMaterial color="#8b8d8a" />
      </mesh>

      {/* Recessed Front Faceplate */}
      {panelTex && (
        <mesh position={[0, 0.084, 0.1008]}>
          <planeGeometry args={[0.366, 0.146]} />
          <meshLambertMaterial map={panelTex} />
        </mesh>
      )}

      {/* S5 Variable Voltage Rotary Knob (far left) — animated with sourceVoltage */}
      <group position={[-0.142, 0.112, 0.108]} rotation={[Math.PI / 2, 0, 0]}>
        <group ref={knobRef}>
          <mesh>
            <cylinderGeometry args={[0.013, 0.015, 0.016, 16]} />
            <meshLambertMaterial color="#18181b" />
          </mesh>
          <mesh position={[0, 0.0085, 0]}>
            <cylinderGeometry args={[0.009, 0.009, 0.002, 14]} />
            <meshLambertMaterial color="#94a3b8" />
          </mesh>
          {/* White indicator stripe */}
          <mesh position={[0, 0.0098, -0.006]}>
            <boxGeometry args={[0.0024, 0.0014, 0.009]} />
            <meshLambertMaterial color="#f8fafc" />
          </mesh>
        </group>
      </group>

      {/* 6 Box-Aligned Section Status LEDs (S5, S1, S2, S3, S4-12V, S4+12V) */}
      {[-0.115, -0.074, -0.006, 0.06, 0.116, 0.152].map((lx, idx) => (
        <mesh key={idx} position={[lx, 0.122, 0.102]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.0038, 0.0038, 0.003, 10]} />
          <meshLambertMaterial
            color={powerOn ? '#22c55e' : '#334155'}
            emissive={powerOn ? '#16a34a' : '#000000'}
            emissiveIntensity={powerOn ? 0.85 : 0}
          />
        </mesh>
      ))}

      {/* Right-Side Dual DIN Umbilical Output Ports */}
      {[0.045, 0.088].map((dy, i) => (
        <mesh key={i} position={[0.191, dy, 0.045]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.011, 0.011, 0.004, 14]} />
          <meshLambertMaterial color="#18181b" />
        </mesh>
      ))}

      {/* Interactive Front-Panel 4mm Banana Sockets */}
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
