import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import TerminalSocket from './TerminalSocket.jsx';
import { getVoltmeterDialTexture } from './dialTextures.js';
import { INSTRUMENT_CATALOG } from '../montages/instrumentCatalog.js';

export default function VoltmeterGanzPDV({
  needleValue = 0,
  instrumentId = 'voltmeter',
  selectedTerminal,
  highlightedTerminals = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels = false,
  onZoomInstrument,
}) {
  const needleRef = useRef();
  const { invalidate } = useThree();
  const dialTex = useMemo(() => getVoltmeterDialTexture(), []);

  useEffect(() => {
    invalidate();
  }, [needleValue, invalidate]);
  const spec = INSTRUMENT_CATALOG.voltmeter;

  useFrame((state, delta) => {
    if (!needleRef.current) return;
    const clamped = Math.max(-0.04, Math.min(1.06, needleValue));
    const targetRotY = (0.5 - clamped) * 1.72;
    const diff = targetRotY - needleRef.current.rotation.y;
    if (Math.abs(diff) > 0.001) {
      state.invalidate();
      needleRef.current.rotation.y += diff * Math.min(1, Math.min(delta, 0.05) * 9);
    }
  });

  return (
    <group name="instrument-voltmeter-ganz-pdv" onDoubleClick={(e) => { e.stopPropagation(); if (onZoomInstrument) onZoomInstrument(instrumentId); }}>
      <mesh position={[0, 0.032, 0]}>
        <boxGeometry args={[0.246, 0.064, 0.198]} />
        <meshLambertMaterial color="#8e9398" />
      </mesh>

      <mesh position={[-0.032, 0.068, 0]}>
        <boxGeometry args={[0.178, 0.016, 0.196]} />
        <meshLambertMaterial color="#cfd3d6" />
      </mesh>

      <mesh position={[0.088, 0.0645, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.06, 0.184]} />
        <meshLambertMaterial color="#e6e8ea" />
      </mesh>

      <mesh position={[-0.032, 0.0765, -0.012]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.15, 0.12]} />
        <meshLambertMaterial map={dialTex} />
      </mesh>

      <group ref={needleRef} position={[-0.032, 0.079, 0.048]} rotation={[0, 0.86, 0]}>
        <mesh position={[0, 0, -0.049]}>
          <boxGeometry args={[0.0018, 0.0012, 0.098]} />
          <meshLambertMaterial color="#111827" />
        </mesh>
        <mesh position={[0, 0.0004, -0.092]}>
          <boxGeometry args={[0.0022, 0.0014, 0.014]} />
          <meshLambertMaterial color="#dc2626" />
        </mesh>
      </group>

      {/* Lightweight glass window */}
      <mesh position={[-0.032, 0.0815, -0.012]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.152, 0.122]} />
        <meshLambertMaterial color="#ffffff" transparent opacity={0.14} />
      </mesh>

      <mesh position={[-0.032, 0.077, 0.072]}>
        <cylinderGeometry args={[0.007, 0.007, 0.004, 12]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.25} />
      </mesh>

      <group position={[0.088, 0.076, 0.048]} rotation={[0, 0.55, 0]}>
        <mesh>
          <cylinderGeometry args={[0.018, 0.02, 0.022, 16]} />
          <meshLambertMaterial color="#18181b" />
        </mesh>
        <mesh position={[0, 0.0115, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.003, 14]} />
          <meshLambertMaterial color="#9ca3af" />
        </mesh>
        <mesh position={[0, 0.002, -0.016]}>
          <boxGeometry args={[0.005, 0.016, 0.012]} />
          <meshLambertMaterial color="#18181b" />
        </mesh>
      </group>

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
