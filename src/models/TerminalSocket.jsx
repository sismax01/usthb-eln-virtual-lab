import React, { useEffect, useState } from 'react';
import { Html } from '@react-three/drei';
import { BadgeSprite } from './spriteBadge.jsx';

const NO_RAYCAST = () => null;

/**
 * Interactive Banana / PCB Eyelet Socket.
 * - Uses pure WebGL <BadgeSprite> when showLabels is ON (0 DOM reflows during camera rotation!).
 * - Uses <Html> ONLY on the single hovered / selected / step-hinted socket for full tooltip text.
 */
export default function TerminalSocket({
  instrumentId,
  terminalId,
  label,
  shortLabel,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  labelOffset = [0, 0.028, 0],
  socketColor = '#ef4444',
  variant = 'banana4mm',
  selectedTerminal,
  highlightedTerminals = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels = false,
}) {
  const [hovered, setHovered] = useState(false);
  useEffect(() => () => { document.body.style.cursor = 'auto'; }, []);

  const fullId = `${instrumentId}:${terminalId}`;
  const isSelected = selectedTerminal === fullId;
  const isCandidate = Boolean(selectedTerminal && selectedTerminal !== fullId);
  const isStepHint = highlightedTerminals.includes(fullId);
  const isPcb = variant === 'pcb2mm';

  const handleClick = (e) => {
    e.stopPropagation();
    if (onSelectTerminal) onSelectTerminal(fullId);
  };

  const handleOver = (e) => {
    e.stopPropagation();
    setHovered(true);
    if (onHoverTerminal) onHoverTerminal(fullId);
    document.body.style.cursor = 'pointer';
  };

  const handleOut = (e) => {
    e.stopPropagation();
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

  return (
    <group position={position}>
      {/* Socket geometry in local orientation */}
      <group rotation={rotation}>
        {/* Generous invisible hitbox for effortless clicking */}
        <mesh onClick={handleClick} onPointerOver={handleOver} onPointerOut={handleOut}>
          <sphereGeometry args={[isPcb ? 0.017 : 0.024, 10, 10]} />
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

      {/* Pure WebGL billboard pill when showLabels is ON (non-raycasted so unmounting never strands hover!) */}
      {showLabels && !showActiveHtml && (
        <BadgeSprite
          text={shortLabel || terminalId}
          position={labelOffset}
          height={isPcb ? 0.011 : 0.0145}
        />
      )}

      {/* Rich interactive <Html> pill ONLY for the 1 hovered / selected / step-hinted socket */}
      {showActiveHtml && (
        <Html position={labelOffset} center zIndexRange={[10, 0]}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (onSelectTerminal) onSelectTerminal(fullId);
            }}
            onMouseEnter={() => {
              setHovered(true);
              if (onHoverTerminal) onHoverTerminal(fullId);
            }}
            onMouseLeave={() => {
              setHovered(false);
              if (onHoverTerminal) onHoverTerminal((prev) => (prev === fullId ? null : prev));
            }}
            className={`px-1 py-0.5 rounded text-[9px] font-mono font-bold whitespace-nowrap border shadow-sm cursor-pointer select-none leading-none transition ${
              isSelected
                ? 'bg-amber-400 text-slate-950 border-amber-200 scale-110'
                : isStepHint
                ? 'bg-cyan-400 text-slate-950 border-cyan-100 scale-110 ring-2 ring-cyan-300/70'
                : hovered && isCandidate
                ? 'bg-emerald-500 text-white border-emerald-200 scale-105'
                : 'bg-sky-500 text-white border-sky-200 scale-105'
            }`}
            title={label}
          >
            {hovered ? label : shortLabel || terminalId}
          </button>
        </Html>
      )}
    </group>
  );
}
