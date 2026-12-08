import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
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
  ctx.font = 'bold 17px Inter, Arial, sans-serif';
  ctx.fillText('ON  PWR', 20, 44);
  ctx.fillText('1M   100K   10K   1K   100   10   1', 124, 44);
  ctx.fillText('DUTY   ⊓⊔   ∧∨   ∿   ATT', 488, 44);

  // Main Frequency Scale (bottom-left)
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(120, 212, 66, Math.PI * 0.72, Math.PI * 2.28);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('.2      1.0      2.0', 54, 152);

  // Branding
  ctx.font = '900 22px Inter, Arial, sans-serif';
  ctx.fillText('GW INSTEK', 24, 304);
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 20px Inter, Arial, sans-serif';
  ctx.fillText('GFG-8015G', 164, 304);

  // Knob & Output labels
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 16px Inter, Arial, sans-serif';
  ctx.fillText('DUTY', 260, 286);
  ctx.fillText('OFFSET', 352, 286);
  ctx.fillText('AMPL', 456, 286);
  ctx.fillText('OUTPUT 50Ω', 586, 286);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

export default function GbfGFG8015G({
  instrumentId = 'gbf_gfg8015g',
  powerOn = false,
  selectedTerminal,
  highlightedTerminals = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels = false,
  onZoomInstrument,
}) {
  const spec = INSTRUMENT_CATALOG.gbf_gfg8015g;
  const panelTex = useMemo(() => createGFGPanelTexture(), []);

  useEffect(() => {
    return () => {
      if (panelTex) panelTex.dispose();
    };
  }, [panelTex]);

  return (
    <group
      name={`instrument-${instrumentId}`}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (onZoomInstrument) onZoomInstrument(instrumentId);
      }}
    >
      {/* Warm Taupe Benchtop Chassis */}
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[0.24, 0.10, 0.24]} />
        <meshLambertMaterial color="#7a7165" />
      </mesh>

      {/* Recessed Front Aluminum Faceplate */}
      {panelTex && (
        <mesh position={[0, 0.05, 0.1206]}>
          <planeGeometry args={[0.23, 0.092]} />
          <meshLambertMaterial map={panelTex} />
        </mesh>
      )}

      {/* Power LED + Teal-Green PWR Latching Button */}
      <mesh position={[-0.102, 0.068, 0.122]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.0028, 0.0028, 0.003, 10]} />
        <meshLambertMaterial
          color={powerOn ? '#ef4444' : '#450a0a'}
          emissive={powerOn ? '#dc2626' : '#000000'}
          emissiveIntensity={powerOn ? 0.9 : 0}
        />
      </mesh>
      <mesh position={[-0.088, 0.068, 0.124]}>
        <boxGeometry args={[0.011, 0.008, 0.007]} />
        <meshLambertMaterial color="#0d9488" />
      </mesh>

      {/* 7 Cream Frequency Range Pushbuttons + 4 Function Pushbuttons */}
      {Array.from({ length: 11 }).map((_, idx) => (
        <mesh key={idx} position={[-0.066 + idx * 0.015, 0.068, 0.124]}>
          <boxGeometry args={[0.01, 0.007, 0.006]} />
          <meshLambertMaterial color="#e7e5e4" />
        </mesh>
      ))}

      {/* Large Main Frequency Tuning Dial */}
      <group position={[-0.078, 0.036, 0.129]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh>
          <cylinderGeometry args={[0.019, 0.021, 0.016, 18]} />
          <meshLambertMaterial color="#d6d3d1" />
        </mesh>
        <mesh position={[0, 0.0085, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.002, 16]} />
          <meshLambertMaterial color="#3f3630" />
        </mesh>
      </group>

      {/* 3 Medium Cream Control Knobs (DUTY, OFFSET, AMPL) */}
      {[-0.034, -0.004, 0.026].map((kx, i) => (
        <mesh key={i} position={[kx, 0.036, 0.127]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.009, 0.01, 0.012, 14]} />
          <meshLambertMaterial color="#e7e5e4" />
        </mesh>
      ))}

      {/* Realistic BNC-to-Dual-Banana Adapter on OUTPUT 50Ω */}
      <mesh position={[0.082, 0.042, 0.126]}>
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
