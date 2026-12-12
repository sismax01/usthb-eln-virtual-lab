import React, { useEffect, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { BadgeSprite } from './spriteBadge.jsx';

const NO_RAYCAST = () => null;
const GEO_HITBOX_PCB = new THREE.SphereGeometry(0.0105, 10, 10);
const GEO_HITBOX_BANANA = new THREE.SphereGeometry(0.0135, 10, 10);
const GEO_EYELET = new THREE.CylinderGeometry(0.0054, 0.006, 0.0046, 14);
const GEO_EYELET_HOLE = new THREE.CylinderGeometry(0.0024, 0.0024, 0.001, 10);
const GEO_BANANA = new THREE.CylinderGeometry(0.0094, 0.0102, 0.015, 14);
const GEO_BANANA_PIN = new THREE.CylinderGeometry(0.0044, 0.0044, 0.002, 10);
const GEO_RING_PCB = new THREE.RingGeometry(0.0062, 0.0092, 22);
const GEO_RING_PCB_STROKE = new THREE.RingGeometry(0.0092, 0.0104, 22);
const GEO_RING_BANANA = new THREE.RingGeometry(0.0106, 0.0132, 22);
const GEO_RING_BANANA_STROKE = new THREE.RingGeometry(0.0132, 0.0144, 22);
const GEO_BEACON = new THREE.ConeGeometry(0.0036, 0.0075, 4);
GEO_BEACON.rotateX(Math.PI);

const MAT_INVISIBLE = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
const MAT_HOLE_BLACK = new THREE.MeshBasicMaterial({ color: '#09090b' });
const MAT_GOLD_PIN = new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.85, roughness: 0.25 });
const MAT_HALO_STROKE = new THREE.MeshBasicMaterial({ color: '#020617', side: THREE.DoubleSide });

/**
 * Interactive Banana / PCB Eyelet Socket.
 * - Precision touch-friendly sphere hitboxes (26mm Ø for pcb2mm, 32mm Ø for 4mm banana).
 * - Pure WebGL <BadgeSprite> on external bench instruments; suppressed on MCM1/MCM3 when hideBadge=true
 *   so the 2560×1536 white PCB silkscreen stays completely unobstructed.
 * - 3-layer highlight (enlarged halo + dark contrast stroke + floating downward chevron on select/step hint).
 */
function TerminalSocket({
  instrumentId,
  terminalId,
  label,
  shortLabel,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  labelOffset = null,
  socketColor = '#ef4444',
  variant = 'banana4mm',
  selectedTerminal,
  highlightedTerminals = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels = false,
  hideBadge = false,
}) {
  const [hovered, setHovered] = useState(false);
  const hoveredRef = useRef(false);

  useEffect(
    () => () => {
      if (hoveredRef.current) {
        document.body.style.cursor = 'auto';
      }
    },
    []
  );

  const fullId = `${instrumentId}:${terminalId}`;
  const isSelected = selectedTerminal === fullId;
  const isCandidate = Boolean(selectedTerminal && selectedTerminal !== fullId);
  const isStepHint = highlightedTerminals.includes(fullId);
  const isPcb = variant === 'pcb2mm';

  const handleClick = (e) => {
    if (e.shiftKey || e.delta > 6) return;
    e.stopPropagation();
    if (onSelectTerminal) onSelectTerminal(fullId);
  };

  const handleOver = (e) => {
    if (e?.pointerType === 'touch') return;
    e.stopPropagation();
    hoveredRef.current = true;
    setHovered(true);
    if (onHoverTerminal) onHoverTerminal(fullId);
    document.body.style.cursor = 'pointer';
  };

  const handleOut = (e) => {
    if (e?.pointerType === 'touch') return;
    e.stopPropagation();
    hoveredRef.current = false;
    setHovered(false);
    if (onHoverTerminal) onHoverTerminal((prev) => (prev === fullId ? null : prev));
    document.body.style.cursor = 'auto';
  };

  const activeEmissive = isSelected
    ? '#facc15'
    : isStepHint
    ? '#22d3ee'
    : hovered && isCandidate
    ? '#22c55e'
    : hovered
    ? '#38bdf8'
    : '#000000';

  const emissiveIntensity = isSelected
    ? 0.95
    : isStepHint
    ? 0.9
    : hovered
    ? 0.7
    : 0;

  const showActiveHtml = hovered || isSelected || isStepHint;
  const haloColor = isSelected ? '#facc15' : isStepHint ? '#22d3ee' : isCandidate ? '#22c55e' : '#38bdf8';

  const badgePos = Array.isArray(labelOffset)
    ? labelOffset
    : [0, isPcb ? 0.016 : 0.022, 0];
  const htmlPos = Array.isArray(labelOffset)
    ? [labelOffset[0], labelOffset[1] + 0.008, labelOffset[2]]
    : [0, isPcb ? (isSelected || isStepHint ? 0.026 : 0.020) : (isSelected || isStepHint ? 0.032 : 0.024), 0];

  return (
    <group position={position}>
      {/* Socket geometry in local orientation */}
      <group rotation={rotation}>
        {/* Precision non-overlapping invisible hitbox */}
        <mesh
          geometry={isPcb ? GEO_HITBOX_PCB : GEO_HITBOX_BANANA}
          material={MAT_INVISIBLE}
          onClick={handleClick}
          onPointerOver={handleOver}
          onPointerOut={handleOut}
        />

        {isPcb ? (
          <>
            {/* Sleek flush 2mm metallic PCB eyelet */}
            <mesh position={[0, -0.0012, 0]} geometry={GEO_EYELET} raycast={NO_RAYCAST}>
              <meshStandardMaterial
                color={isSelected ? '#facc15' : isStepHint ? '#22d3ee' : socketColor === '#d4af37' ? '#e2e8f0' : socketColor}
                emissive={activeEmissive}
                emissiveIntensity={emissiveIntensity}
                metalness={0.75}
                roughness={0.25}
              />
            </mesh>
            <mesh position={[0, 0.0012, 0]} geometry={GEO_EYELET_HOLE} material={MAT_HOLE_BLACK} raycast={NO_RAYCAST} />
          </>
        ) : (
          <>
            {/* Standard 4mm insulated banana socket */}
            <mesh geometry={GEO_BANANA} raycast={NO_RAYCAST}>
              <meshLambertMaterial
                color={isSelected ? '#facc15' : isStepHint ? '#22d3ee' : socketColor}
                emissive={activeEmissive}
                emissiveIntensity={emissiveIntensity}
              />
            </mesh>
            <mesh position={[0, 0.008, 0]} geometry={GEO_BANANA_PIN} material={MAT_GOLD_PIN} raycast={NO_RAYCAST} />
          </>
        )}

        {/* Enlarged high-contrast highlight halo ring + dark stroke on hover / select / step hint */}
        {showActiveHtml && (
          <group position={[0, isPcb ? 0.0008 : 0.0005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <mesh geometry={isPcb ? GEO_RING_PCB : GEO_RING_BANANA} raycast={NO_RAYCAST}>
              <meshBasicMaterial color={haloColor} side={THREE.DoubleSide} />
            </mesh>
            <mesh
              geometry={isPcb ? GEO_RING_PCB_STROKE : GEO_RING_BANANA_STROKE}
              material={MAT_HALO_STROKE}
              raycast={NO_RAYCAST}
            />
          </group>
        )}

        {/* Floating downward 3D chevron beacon on selected or guided socket */}
        {(isSelected || isStepHint) && (
          <mesh position={[0, isPcb ? 0.018 : 0.022, 0]} geometry={GEO_BEACON} raycast={NO_RAYCAST}>
            <meshBasicMaterial color={haloColor} />
          </mesh>
        )}
      </group>

      {/* Pure WebGL billboard pill on bench instruments (suppressed on MCM1/MCM3 PCB via hideBadge) */}
      {showLabels && !hideBadge && !showActiveHtml && (
        <BadgeSprite
          text={shortLabel || terminalId}
          position={badgePos}
          height={isPcb ? 0.0098 : 0.012}
          depthTest={true}
        />
      )}

      {/* Non-intercepting <Html> tooltip ONLY for hovered / selected / step-hinted socket */}
      {showActiveHtml && (
        <Html
          position={htmlPos}
          center
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div
            className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold whitespace-nowrap max-w-[220px] truncate border-2 shadow-md pointer-events-none select-none leading-tight ${
              isSelected
                ? 'bg-amber-400 text-slate-950 border-white scale-105'
                : isStepHint
                ? 'bg-cyan-400 text-slate-950 border-white scale-105 ring-2 ring-cyan-300/80'
                : hovered && isCandidate
                ? 'bg-emerald-500 text-white border-emerald-100'
                : 'bg-sky-500 text-white border-sky-100'
            }`}
          >
            {hovered || isStepHint ? label : shortLabel || terminalId}
          </div>
        </Html>
      )}
    </group>
  );
}

export default React.memo(TerminalSocket);
