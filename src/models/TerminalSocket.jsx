import React, { useEffect, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { BadgeSprite } from './spriteBadge.jsx';

const NO_RAYCAST = () => null;

/**
 * Interactive Banana / PCB Eyelet Socket.
 * - Precision non-overlapping sphere hitboxes (22mm Ø for pcb2mm, 28mm Ø for 4mm banana).
 * - Pure WebGL <BadgeSprite> with depthTest when showLabels is ON (0 DOM reflows, no oblique stacking).
 * - Non-intercepting pointer-events-none <Html> tooltip ONLY on hovered / selected / step-hinted socket.
 */
export default function TerminalSocket({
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
    if (e.shiftKey || e.delta > 4) return;
    e.stopPropagation();
    if (onSelectTerminal) onSelectTerminal(fullId);
  };

  const handleOver = (e) => {
    e.stopPropagation();
    hoveredRef.current = true;
    setHovered(true);
    if (onHoverTerminal) onHoverTerminal(fullId);
    document.body.style.cursor = 'pointer';
  };

  const handleOut = (e) => {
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

  const badgePos = Array.isArray(labelOffset)
    ? labelOffset
    : [0, isPcb ? 0.016 : 0.022, 0];
  const htmlPos = Array.isArray(labelOffset)
    ? [labelOffset[0], labelOffset[1] + 0.008, labelOffset[2]]
    : [0, isPcb ? 0.022 : 0.030, 0];

  return (
    <group position={position}>
      {/* Socket geometry in local orientation */}
      <group rotation={rotation}>
        {/* Precision non-overlapping invisible hitbox (22mm Ø pcb2mm, 28mm Ø 4mm banana) */}
        <mesh onClick={handleClick} onPointerOver={handleOver} onPointerOut={handleOut}>
          <sphereGeometry args={[isPcb ? 0.011 : 0.014, 10, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {isPcb ? (
          <>
            {/* Sleek flush 2mm metallic PCB eyelet */}
            <mesh raycast={NO_RAYCAST}>
              <cylinderGeometry args={[0.0052, 0.0058, 0.0045, 14]} />
              <meshStandardMaterial
                color={isSelected ? '#facc15' : isStepHint ? '#22d3ee' : socketColor === '#d4af37' ? '#e2e8f0' : socketColor}
                emissive={activeEmissive}
                emissiveIntensity={emissiveIntensity}
                metalness={0.75}
                roughness={0.25}
              />
            </mesh>
            <mesh position={[0, 0.0024, 0]} raycast={NO_RAYCAST}>
              <cylinderGeometry args={[0.0024, 0.0024, 0.001, 10]} />
              <meshBasicMaterial color="#09090b" />
            </mesh>
          </>
        ) : (
          <>
            {/* Standard 4mm insulated banana socket */}
            <mesh raycast={NO_RAYCAST}>
              <cylinderGeometry args={[0.0094, 0.0102, 0.015, 14]} />
              <meshLambertMaterial
                color={isSelected ? '#facc15' : isStepHint ? '#22d3ee' : socketColor}
                emissive={activeEmissive}
                emissiveIntensity={emissiveIntensity}
              />
            </mesh>
            <mesh position={[0, 0.008, 0]} raycast={NO_RAYCAST}>
              <cylinderGeometry args={[0.0044, 0.0044, 0.002, 10]} />
              <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.25} />
            </mesh>
          </>
        )}

        {/* Crisp highlight halo ring on hover / select / checklist step hint */}
        {showActiveHtml && (
          <mesh position={[0, isPcb ? 0.003 : 0.009, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
            <ringGeometry args={[isPcb ? 0.007 : 0.012, isPcb ? 0.011 : 0.0165, 18]} />
            <meshBasicMaterial
              color={isSelected ? '#facc15' : isStepHint ? '#22d3ee' : isCandidate ? '#22c55e' : '#38bdf8'}
              side={2}
            />
          </mesh>
        )}
      </group>

      {/* Pure WebGL billboard pill when showLabels is ON (depthTest=true prevents oblique stacking) */}
      {showLabels && !showActiveHtml && (
        <BadgeSprite
          text={shortLabel || terminalId}
          position={badgePos}
          height={isPcb ? 0.0085 : 0.0115}
          depthTest={true}
        />
      )}

      {/* Non-intercepting <Html> tooltip ONLY for the 1 hovered / selected / step-hinted socket */}
      {showActiveHtml && (
        <Html
          position={htmlPos}
          center
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div
            className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold whitespace-nowrap max-w-[200px] truncate border shadow-sm pointer-events-none select-none leading-none ${
              isSelected
                ? 'bg-amber-400 text-slate-950 border-amber-200 scale-105'
                : isStepHint
                ? 'bg-cyan-400 text-slate-950 border-cyan-100 scale-105 ring-2 ring-cyan-300/70'
                : hovered && isCandidate
                ? 'bg-emerald-500 text-white border-emerald-200'
                : 'bg-sky-500 text-white border-sky-200'
            }`}
          >
            {hovered ? label : shortLabel || terminalId}
          </div>
        </Html>
      )}
    </group>
  );
}
