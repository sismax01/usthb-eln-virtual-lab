import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import TerminalSocket from './TerminalSocket.jsx';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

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

  // Analog PM-60 Meter Face (left upper)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(42, 106, 300, 144);
  ctx.strokeStyle = '#64748b';
  ctx.strokeRect(42, 106, 300, 144);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(192, 245, 115, -Math.PI * 0.78, -Math.PI * 0.22);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 18px Inter, Arial, sans-serif';
  ctx.fillText('0     10     20     30V', 98, 152);
  ctx.font = 'bold 14px Inter, Arial, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('PM-60              CLASS 2.5', 60, 238);

  // Toggle & LED labels
  ctx.fillStyle = '#3b7ea1';
  ctx.font = 'bold 18px Inter, Arial, sans-serif';
  ctx.fillText('VOLT', 416, 134);
  ctx.fillText('AMP', 420, 234);
  ctx.fillText('CONST V', 610, 138);
  ctx.fillText('TEMP', 610, 184);
  ctx.fillText('CONST A', 610, 230);

  // Lower header bars: VOLT | AMPERE | OUTPUT
  ctx.fillStyle = '#5a92b8';
  ctx.fillRect(24, 280, 280, 32);
  ctx.fillRect(314, 280, 105, 32);
  ctx.fillRect(429, 280, 315, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Inter, Arial, sans-serif';
  ctx.fillText('VOLT', 135, 303);
  ctx.fillText('AMPERE', 344, 303);
  ctx.fillText('OUTPUT', 562, 303);

  ctx.fillStyle = '#3b7ea1';
  ctx.font = 'bold 17px Inter, Arial, sans-serif';
  ctx.fillText('COARSE       FINE', 62, 444);
  ctx.fillText('0-30V / 2A', 548, 336);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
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
  const { invalidate } = useThree();
  const panelTex = useMemo(() => createVoltcraftPanelTexture(), []);

  useEffect(() => {
    invalidate();
  }, [voltage, powerOn, invalidate]);

  useEffect(() => {
    return () => {
      if (panelTex) panelTex.dispose();
    };
  }, [panelTex]);

  useFrame((state, delta) => {
    if (!needleRef.current) return;
    const frac = powerOn ? Math.max(0, Math.min(1, voltage / 30)) : 0;
    const targetZ = (0.5 - frac) * 1.72;
    const diff = targetZ - needleRef.current.rotation.z;
    if (Math.abs(diff) > 0.002) {
      state.invalidate();
      needleRef.current.rotation.z += diff * Math.min(1, Math.min(delta, 0.05) * 9);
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
      {/* Light-Grey Painted Steel U-Shell */}
      <mesh position={[0, 0.07, 0]}>
        <boxGeometry args={[0.22, 0.14, 0.24]} />
        <meshLambertMaterial color="#b5b6b2" />
      </mesh>

      {/* Recessed Front Faceplate */}
      {panelTex && (
        <mesh position={[0, 0.07, 0.1206]}>
          <planeGeometry args={[0.212, 0.132]} />
          <meshLambertMaterial map={panelTex} />
        </mesh>
      )}

      {/* Animated Thin Red Needle on PM-60 Meter */}
      <group ref={needleRef} position={[-0.053, 0.0686, 0.122]} rotation={[0, 0, 0.86]}>
        <mesh position={[0, 0.0145, 0]}>
          <boxGeometry args={[0.0014, 0.029, 0.001]} />
          <meshLambertMaterial color="#dc2626" />
        </mesh>
      </group>

      {/* 3 Vertical Status LEDs (CONST V green, TEMP amber, CONST A red) */}
      {[
        { y: 0.104, col: '#22c55e', lit: powerOn },
        { y: 0.091, col: '#f59e0b', lit: false },
        { y: 0.078, col: '#ef4444', lit: false },
      ].map((led, idx) => (
        <mesh key={idx} position={[0.052, led.y, 0.122]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.0032, 0.0032, 0.003, 10]} />
          <meshLambertMaterial
            color={led.lit ? led.col : '#334155'}
            emissive={led.lit ? led.col : '#000000'}
            emissiveIntensity={led.lit ? 0.9 : 0}
          />
        </mesh>
      ))}

      {/* 3 Fluted Light-Grey Control Knobs (COARSE, FINE, AMPERE) */}
      {[-0.078, -0.044, -0.01].map((kx, idx) => (
        <mesh key={idx} position={[kx, 0.038, 0.128]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.011, 0.012, 0.014, 14]} />
          <meshLambertMaterial color="#9ca3af" />
        </mesh>
      ))}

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
