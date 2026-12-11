import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import TerminalSocket from './TerminalSocket.jsx';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

function createPSYTopTexture(isR4) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Anodized burnt-orange top plate
  ctx.fillStyle = '#c2591a';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 476, 476);

  // White silkscreen 0..10 radial dial numbers
  const cx = 240;
  const cy = 285;
  const r = 152;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i <= 10; i++) {
    const ang = Math.PI * 0.85 + (i / 10) * Math.PI * 1.45;
    ctx.fillText(String(i), cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
  }

  ctx.font = 'bold 24px Inter, Arial, sans-serif';
  ctx.fillText('Précision 0,5%', 256, 52);

  // Bottom labels clear of E2 socket (which sits near x=457, y=421)
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(isR4 ? '× 1 kΩ' : '× 100 Ω', 256, 468);
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(isR4 ? 'PSY R4' : 'PSY R3', 32, 468);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

export default function DecadeBoxPSY({
  instrumentId = 'decade_psy_r4',
  isR4 = true,
  dialValue = 2,
  onStepDial,
  selectedTerminal,
  highlightedTerminals = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels = false,
  onZoomInstrument,
}) {
  const spec = isR4 ? INSTRUMENT_CATALOG.decade_psy_r4 : INSTRUMENT_CATALOG.decade_psy_r3;
  const knobRef = useRef();
  const { invalidate } = useThree();
  const topTex = useMemo(() => createPSYTopTexture(isR4), [isR4]);

  useEffect(() => {
    if (knobRef.current && knobRef.current.userData.init == null) {
      knobRef.current.rotation.y = -((dialValue / 10) * Math.PI * 1.45);
      knobRef.current.userData.init = true;
    }
    invalidate();
  }, [dialValue, invalidate]);

  useEffect(() => {
    return () => {
      if (topTex) topTex.dispose();
    };
  }, [topTex]);

  useFrame((state, delta) => {
    if (!knobRef.current) return;
    const targetY = -((dialValue / 10) * Math.PI * 1.45);
    const diff = targetY - knobRef.current.rotation.y;
    if (Math.abs(diff) > 0.002) {
      state.invalidate();
      knobRef.current.rotation.y += diff * Math.min(1, Math.min(delta, 0.05) * 12);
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
      {/* Matte Black/Charcoal Square Body */}
      <mesh position={[0, 0.041, 0]}>
        <boxGeometry args={[0.12, 0.082, 0.12]} />
        <meshLambertMaterial color="#1f2937" />
      </mesh>

      {/* Anodized Burnt-Orange Top Plate */}
      <mesh position={[0, 0.0835, 0]}>
        <boxGeometry args={[0.114, 0.004, 0.114]} />
        <meshLambertMaterial color="#c2591a" />
      </mesh>

      {topTex && (
        <mesh position={[0, 0.0858, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.112, 0.112]} />
          <meshLambertMaterial map={topTex} />
        </mesh>
      )}

      {/* Clickable Fluted Black Rotary Knob with Brushed Silver Aluminum Cap */}
      <group
        ref={knobRef}
        position={[-0.004, 0.097, 0.008]}
        onClick={(e) => {
          e.stopPropagation();
          if (e.shiftKey || e.delta > 4) return;
          if (onStepDial) onStepDial((dialValue + 1) % 11);
        }}
      >
        <mesh>
          <cylinderGeometry args={[0.022, 0.025, 0.022, 18]} />
          <meshLambertMaterial color="#111827" />
        </mesh>
        <mesh position={[0, 0.0115, 0]}>
          <cylinderGeometry args={[0.017, 0.017, 0.0025, 16]} />
          <meshStandardMaterial color="#d1d5db" metalness={0.82} roughness={0.22} />
        </mesh>
        {/* Pointer nose */}
        <mesh position={[-0.021, -0.002, 0.0107]} rotation={[0, 0.47, 0]}>
          <boxGeometry args={[0.012, 0.012, 0.006]} />
          <meshLambertMaterial color="#f8fafc" />
        </mesh>
      </group>

      {/* Top-Left Black Guard/Chassis Socket (matches real orange PSY box) */}
      <mesh position={[-0.038, 0.089, -0.036]}>
        <cylinderGeometry args={[0.0085, 0.0095, 0.009, 14]} />
        <meshLambertMaterial color="#18181b" />
      </mesh>

      {/* 2 Active Right-Edge Resistor Sockets (E1 & E2) */}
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
