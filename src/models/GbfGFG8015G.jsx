import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const NO_RAYCAST = () => null;
import TerminalSocket from './TerminalSocket.jsx';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

function createGFGPanelTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  // Light-grey anodized aluminum faceplate
  ctx.fillStyle = '#9a948a';
  ctx.fillRect(0, 0, 768, 320);

  // Top dark charcoal header band
  ctx.fillStyle = '#2f2b29';
  ctx.fillRect(0, 0, 768, 66);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px Inter, Arial, sans-serif';
  ctx.fillText('ON PWR', 16, 42);
  ctx.fillText('1M  100K  10K  1K  100  10  1', 120, 42);
  ctx.fillText('DUTY  ⊓⊔  ∧∨  ∿  -20dB', 466, 42);

  // Main Frequency Scale (bottom-left) with radial .2..2.0 vernier ticks & numbers
  const fcx = 124;
  const fcy = 208;
  const fr = 64;
  const startA = Math.PI * 0.72;
  const endA = Math.PI * 2.28;
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(fcx, fcy, fr, startA, endA);
  ctx.stroke();

  const vernierLabels = [
    { val: 0.2, txt: '.2' },
    { val: 0.5, txt: '.5' },
    { val: 1.0, txt: '1.0' },
    { val: 1.5, txt: '1.5' },
    { val: 2.0, txt: '2.0' },
  ];
  for (let i = 0; i <= 18; i++) {
    const frac = i / 18;
    const ang = startA + frac * (endA - startA);
    const major = i % 3 === 0;
    const len = major ? 10 : 5;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = major ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(fcx + Math.cos(ang) * fr, fcy + Math.sin(ang) * fr);
    ctx.lineTo(fcx + Math.cos(ang) * (fr + len), fcy + Math.sin(ang) * (fr + len));
    ctx.stroke();
  }
  vernierLabels.forEach((lbl) => {
    const frac = (lbl.val - 0.2) / 1.8;
    const ang = startA + frac * (endA - startA);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl.txt, fcx + Math.cos(ang) * (fr + 21), fcy + Math.sin(ang) * (fr + 21));
  });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Branding
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 22px Inter, Arial, sans-serif';
  ctx.fillText('GW INSTEK', 24, 304);
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 20px Inter, Arial, sans-serif';
  ctx.fillText('GFG-8015G', 164, 304);

  // Knob & Output labels positioned ABOVE controls so 3D knobs/adapter don't occlude them
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 16px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DUTY', 270, 146);
  ctx.fillText('OFFSET', 370, 146);
  ctx.fillText('AMPL', 470, 146);
  ctx.fillText('OUTPUT 50Ω', 658, 134);
  ctx.textAlign = 'left';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export default function GbfGFG8015G({
  instrumentId = 'gbf_gfg8015g',
  powerOn = false,
  sourceVoltage = 20,
  gbfAmplitudeMv = 20,
  montageId = '',
  selectedTerminal,
  highlightedTerminals = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels = false,
  onZoomInstrument,
}) {
  const spec = INSTRUMENT_CATALOG.gbf_gfg8015g;
  const amplRef = useRef();
  const freqRef = useRef();
  const { invalidate } = useThree();
  const panelTex = useMemo(() => createGFGPanelTexture(), []);

  // 12 pushbuttons: [0..6]=1M,100K,10K,1K,100,10,1 | [7]=DUTY | [8]=Square | [9]=Triangle | [10]=Sine | [11]=ATT -20dB
  const isTp3 = montageId === 'tp3_amplificateur_ec';
  const activeRangeIdx = isTp3 ? 3 : 4;
  const activeWaveIdx = 10; // Sine wave (∿)

  // Map amplitude: TP3 uses 5..50 mV (gbfAmplitudeMv), TP2 uses 0..24 Vpp (sourceVoltage)
  const amplFrac = isTp3
    ? Math.max(0, Math.min(1, (Number(gbfAmplitudeMv) - 5) / 45))
    : Math.max(0, Math.min(1, Number(sourceVoltage) / 24));
  const targetAmplAngle = (1 - 2 * amplFrac) * 2.2;
  // Vernier dial: match painted .2..2.0 arc (0.72*PI .. 2.28*PI)
  const targetFreqVal = isTp3 ? 1.0 : 0.5;
  const targetFreqAngle =
    Math.PI * 1.5 - (Math.PI * 0.72 + ((targetFreqVal - 0.2) / 1.8) * Math.PI * 1.56);

  useEffect(() => {
    if (amplRef.current && amplRef.current.userData.init == null) {
      amplRef.current.rotation.y = targetAmplAngle;
      amplRef.current.userData.init = true;
    }
    if (freqRef.current && freqRef.current.userData.init == null) {
      freqRef.current.rotation.y = targetFreqAngle;
      freqRef.current.userData.init = true;
    }
    invalidate();
  }, [sourceVoltage, gbfAmplitudeMv, montageId, powerOn, targetAmplAngle, targetFreqAngle, invalidate]);

  useEffect(() => {
    return () => {
      if (panelTex) panelTex.dispose();
    };
  }, [panelTex]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    let dirty = false;
    if (amplRef.current) {
      const diff = targetAmplAngle - amplRef.current.rotation.y;
      if (Math.abs(diff) > 0.002) {
        amplRef.current.rotation.y += diff * Math.min(1, dt * 10);
        dirty = true;
      }
    }
    if (freqRef.current) {
      const fDiff = targetFreqAngle - freqRef.current.rotation.y;
      if (Math.abs(fDiff) > 0.002) {
        freqRef.current.rotation.y += fDiff * Math.min(1, dt * 10);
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
      {/* Warm Taupe Benchtop Chassis */}
      <mesh position={[0, 0.05, 0]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.24, 0.10, 0.24]} />
        <meshLambertMaterial color="#7a7165" />
      </mesh>

      {/* Recessed Front Aluminum Faceplate */}
      {panelTex && (
        <mesh position={[0, 0.05, 0.1206]} raycast={NO_RAYCAST}>
          <planeGeometry args={[0.23, 0.092]} />
          <meshLambertMaterial map={panelTex} />
        </mesh>
      )}

      {/* Power LED + Teal-Green PWR Latching Button */}
      <mesh position={[-0.104, 0.068, 0.122]} rotation={[Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
        <cylinderGeometry args={[0.0028, 0.0028, 0.003, 10]} />
        <meshLambertMaterial
          color={powerOn ? '#ef4444' : '#450a0a'}
          emissive={powerOn ? '#dc2626' : '#000000'}
          emissiveIntensity={powerOn ? 0.9 : 0}
        />
      </mesh>
      <mesh position={[-0.09, 0.068, powerOn ? 0.1222 : 0.1242]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.011, 0.008, 0.007]} />
        <meshLambertMaterial color={powerOn ? '#0f766e' : '#0d9488'} />
      </mesh>

      {/* 7 Frequency Range + 4 Function + 1 ATT -20dB Pushbuttons (12 total) */}
      {Array.from({ length: 12 }).map((_, idx) => {
        const depressed = idx === activeRangeIdx || idx === activeWaveIdx;
        return (
          <mesh
            key={idx}
            position={[-0.068 + idx * 0.014, 0.068, depressed ? 0.122 : 0.1242]}
          >
            <boxGeometry args={[0.0095, 0.007, 0.006]} />
            <meshLambertMaterial color={depressed ? '#cbd5e1' : '#e7e5e4'} />
          </mesh>
        );
      })}

      {/* Large Main Frequency Tuning Vernier Dial */}
      <group position={[-0.078, 0.036, 0.129]} rotation={[Math.PI / 2, 0, 0]}>
        <group ref={freqRef}>
          <mesh raycast={NO_RAYCAST}>
            <cylinderGeometry args={[0.019, 0.021, 0.016, 18]} />
            <meshLambertMaterial color="#d6d3d1" />
          </mesh>
          <mesh position={[0, 0.0085, 0]} raycast={NO_RAYCAST}>
            <cylinderGeometry args={[0.014, 0.014, 0.002, 16]} />
            <meshLambertMaterial color="#3f3630" />
          </mesh>
          <mesh position={[0, 0.0098, -0.009]} raycast={NO_RAYCAST}>
            <boxGeometry args={[0.0026, 0.0014, 0.01]} />
            <meshLambertMaterial color="#f8fafc" />
          </mesh>
        </group>
      </group>

      {/* 2 Static Cream Knobs (DUTY, OFFSET) */}
      {[-0.034, -0.004].map((kx, i) => (
        <group key={i} position={[kx, 0.036, 0.127]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh raycast={NO_RAYCAST}>
            <cylinderGeometry args={[0.009, 0.01, 0.012, 14]} />
            <meshLambertMaterial color="#e7e5e4" />
          </mesh>
          <mesh position={[0, 0.0064, -0.004]} raycast={NO_RAYCAST}>
            <boxGeometry args={[0.002, 0.0012, 0.006]} />
            <meshLambertMaterial color="#1f2937" />
          </mesh>
        </group>
      ))}

      {/* AMPL Knob (animated with gbfAmplitudeMv) */}
      <group position={[0.026, 0.036, 0.127]} rotation={[Math.PI / 2, 0, 0]}>
        <group ref={amplRef}>
          <mesh raycast={NO_RAYCAST}>
            <cylinderGeometry args={[0.009, 0.01, 0.012, 14]} />
            <meshLambertMaterial color="#e7e5e4" />
          </mesh>
          <mesh position={[0, 0.0064, -0.004]} raycast={NO_RAYCAST}>
            <boxGeometry args={[0.0022, 0.0012, 0.007]} />
            <meshLambertMaterial color="#dc2626" />
          </mesh>
        </group>
      </group>

      {/* Realistic BNC-to-Dual-Banana Adapter on OUTPUT 50Ω */}
      <mesh position={[0.082, 0.042, 0.126]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.048, 0.018, 0.012]} />
        <meshLambertMaterial color="#1f2937" />
      </mesh>

      {/* Front-Facing BNC-to-Banana Output Sockets */}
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
