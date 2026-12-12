import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';

const NO_RAYCAST = () => null;

// Shared geometries & materials (zero per-instance GPU allocations)
const GEO_JMP_HIT = new THREE.BoxGeometry(0.018, 0.018, 0.014);
const GEO_JMP_PIN = new THREE.CylinderGeometry(0.0009, 0.0009, 0.008, 8);
const GEO_JMP_CAP = new THREE.BoxGeometry(0.013, 0.0082, 0.0066);
const GEO_JMP_TOP = new THREE.BoxGeometry(0.0105, 0.001, 0.0024);
const GEO_RING_IDLE = new THREE.RingGeometry(0.0044, 0.0062, 18);
const GEO_HALO_INNER = new THREE.RingGeometry(0.0054, 0.0086, 24);
const GEO_HALO_OUTER = new THREE.RingGeometry(0.0086, 0.0098, 24);
const GEO_BEACON = new THREE.ConeGeometry(0.0036, 0.0075, 4);
GEO_BEACON.rotateX(Math.PI); // Point downward toward jumper

const MAT_JMP_HIT = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
const MAT_JMP_GOLD = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.85, roughness: 0.25 });
const MAT_HALO_STROKE = new THREE.MeshBasicMaterial({ color: '#020617', side: THREE.DoubleSide });

/**
 * Shared high-visibility interactive PCB Jumper (used by ModuleMCM1 & ModuleMCM3).
 * - Safety-orange (#f97316) shunt cap when closed so state pops against emerald PCB.
 * - 3-layer highlight (enlarged halo + dark contrast stroke + floating 3D downward chevron + lifted tooltip).
 * - Relies on crisp 2560×1536 white PCB silkscreen (no opaque <BadgeSprite> pills covering silkscreen).
 * - Touch-safe hover guards so mobile taps never leave stuck tooltips.
 */
const JumperPin = React.memo(function JumperPin({
  id,
  silkLabel = '',
  label = '',
  position,
  orientation = 'H',
  inserted = false,
  highlighted = false,
  isCulprit = false,
  onToggle,
}) {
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
  const isActive = hovered || highlighted || isCulprit;
  const accentColor = isCulprit ? '#ef4444' : highlighted ? '#22d3ee' : '#facc15';

  return (
    <group position={position}>
      <group rotation={[0, rotY, 0]}>
        {/* Generous touch-friendly invisible hitbox */}
        <mesh
          position={[0, 0.006, 0]}
          onClick={(e) => {
            e.stopPropagation();
            if (e.shiftKey || e.delta > 6) return;
            if (onToggle) onToggle();
          }}
          onPointerOver={(e) => {
            if (e?.pointerType === 'touch') return;
            e.stopPropagation();
            hoveredRef.current = true;
            setHovered(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={(e) => {
            if (e?.pointerType === 'touch') return;
            e.stopPropagation();
            hoveredRef.current = false;
            setHovered(false);
            document.body.style.cursor = 'auto';
          }}
          geometry={GEO_JMP_HIT}
          material={MAT_JMP_HIT}
        />

        {/* Two gold header pins seated flush on PCB */}
        <mesh position={[-0.0032, 0.0006, 0]} geometry={GEO_JMP_PIN} material={MAT_JMP_GOLD} raycast={NO_RAYCAST} />
        <mesh position={[0.0032, 0.0006, 0]} geometry={GEO_JMP_PIN} material={MAT_JMP_GOLD} raycast={NO_RAYCAST} />

        {/* Safety-orange shunt cap when inserted (unmistakable vs emerald PCB) */}
        {inserted ? (
          <group position={[0, 0.0038, 0]}>
            <mesh geometry={GEO_JMP_CAP} raycast={NO_RAYCAST}>
              <meshStandardMaterial
                color={isCulprit ? '#ef4444' : highlighted ? '#22d3ee' : hovered ? '#fb923c' : '#f97316'}
                emissive={isCulprit ? '#ef4444' : highlighted ? '#22d3ee' : hovered ? '#f97316' : '#c2410c'}
                emissiveIntensity={isCulprit ? 1.05 : highlighted ? 0.9 : hovered ? 0.55 : 0.18}
                roughness={0.42}
                metalness={0.1}
              />
            </mesh>
            <mesh position={[0, 0.0044, 0]} geometry={GEO_JMP_TOP} raycast={NO_RAYCAST}>
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>
        ) : (
          <mesh position={[0, -0.0028, 0]} rotation={[-Math.PI / 2, 0, 0]} geometry={GEO_RING_IDLE} raycast={NO_RAYCAST}>
            <meshBasicMaterial color={isActive ? accentColor : '#cbd5e1'} side={THREE.DoubleSide} />
          </mesh>
        )}
      </group>

      {/* Layer 1: Enlarged high-contrast ground halo + dark outer stroke when hovered or guided */}
      {isActive && (
        <group position={[0, -0.0022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh geometry={GEO_HALO_INNER} raycast={NO_RAYCAST}>
            <meshBasicMaterial color={accentColor} side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={GEO_HALO_OUTER} material={MAT_HALO_STROKE} raycast={NO_RAYCAST} />
        </group>
      )}

      {/* Layer 2: Floating 3D downward chevron beacon when highlighted or culprit */}
      {(highlighted || isCulprit) && (
        <mesh position={[0, 0.018, 0]} geometry={GEO_BEACON} raycast={NO_RAYCAST}>
          <meshBasicMaterial color={isCulprit ? '#ef4444' : '#22d3ee'} />
        </mesh>
      )}

      {/* Layer 3: Enlarged lifted tooltip */}
      {isActive && (
        <Html position={[0, highlighted || isCulprit ? 0.028 : 0.022, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <div
            className={`px-2 py-1 rounded-md text-[11px] font-mono font-bold whitespace-nowrap border-2 pointer-events-none select-none shadow-lg leading-none ${
              isCulprit
                ? 'bg-red-600 text-white border-red-100 ring-2 ring-red-400/80'
                : highlighted
                ? 'bg-cyan-400 text-slate-950 border-white ring-2 ring-cyan-300/80'
                : inserted
                ? 'bg-orange-500 text-white border-orange-100'
                : 'bg-slate-900 text-amber-200 border-amber-400'
            }`}
          >
            {isCulprit ? `⚠ ${displayId} · RETIRER` : `${displayId} ${inserted ? '● FERMÉ' : '○ OUVERT'}`}
          </div>
        </Html>
      )}
    </group>
  );
});

export default JumperPin;
