import React, { useEffect, useRef, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

const NO_RAYCAST = () => null;

const BENCH_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const RAYCASTER = new THREE.Raycaster();
const NDC = new THREE.Vector2();
const INTERSECT = new THREE.Vector3();

/**
 * Wraps any 3D lab instrument to allow smooth dragging across the white paillasse tabletop
 * when interactionMode === 'move' (or while holding Shift).
 * Binds pointermove, pointerup & Escape to `window` and cleans up drag state on unmount.
 */
export default function DraggableInstrument({
  id,
  position,
  footprint = { width: 0.2, depth: 0.24 },
  interactionMode = 'wire',
  onMove,
  onDragStateChange,
  children,
}) {
  const { camera, gl } = useThree();
  const [dragging, setDragging] = useState(false);
  const [hovered, setHovered] = useState(false);
  const dragOffset = useRef(new THREE.Vector3());
  const isDraggingRef = useRef(false);
  const hoveredRef = useRef(false);

  const canDrag = interactionMode === 'move';

  useEffect(() => {
    isDraggingRef.current = dragging;
    if (!dragging) return undefined;

    const handleWindowPointerMove = (e) => {
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      NDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      NDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      RAYCASTER.setFromCamera(NDC, camera);

      if (RAYCASTER.ray.intersectPlane(BENCH_PLANE, INTERSECT)) {
        const halfW = footprint.width / 2;
        const halfD = footprint.depth / 2;
        const clampedX = Math.max(-0.84 + halfW, Math.min(0.84 - halfW, INTERSECT.x + dragOffset.current.x));
        const clampedZ = Math.max(-0.31 + halfD, Math.min(0.42 - halfD, INTERSECT.z + dragOffset.current.z));
        if (onMove) {
          onMove(id, [clampedX, 0, clampedZ]);
        }
      }
    };

    const endDrag = () => {
      isDraggingRef.current = false;
      setDragging(false);
      if (onDragStateChange) onDragStateChange(false);
      document.body.style.cursor = canDrag ? 'grab' : 'auto';
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') endDrag();
    };

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      window.removeEventListener('keydown', handleKeyDown);
      if (isDraggingRef.current) {
        isDraggingRef.current = false;
        if (onDragStateChange) onDragStateChange(false);
        document.body.style.cursor = 'auto';
      }
    };
  }, [dragging, camera, gl, footprint.width, footprint.depth, id, onMove, onDragStateChange, canDrag]);

  const handlePointerDown = (e) => {
    if (!canDrag && !e.shiftKey) return;
    if (e.button !== 0) return;
    e.stopPropagation();

    if (e.ray.intersectPlane(BENCH_PLANE, INTERSECT)) {
      dragOffset.current.set(position[0] - INTERSECT.x, 0, position[2] - INTERSECT.z);
      isDraggingRef.current = true;
      setDragging(true);
      if (onDragStateChange) onDragStateChange(true);
      document.body.style.cursor = 'grabbing';
    }
  };

  return (
    <group
      position={position}
      onPointerDown={handlePointerDown}
      onPointerOver={(e) => {
        if (canDrag) {
          e.stopPropagation();
          hoveredRef.current = true;
          setHovered(true);
          if (!dragging) document.body.style.cursor = 'grab';
        }
      }}
      onPointerOut={() => {
        setHovered(false);
        if (hoveredRef.current) {
          hoveredRef.current = false;
          if (!dragging) document.body.style.cursor = 'auto';
        }
      }}
    >
      {children}

      {/* Tabletop selection outline when in Move Mode or actively dragging */}
      {(dragging || (canDrag && hovered)) && (
        <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
          <planeGeometry args={[footprint.width + 0.04, footprint.depth + 0.04]} />
          <meshBasicMaterial
            color={dragging ? '#0ea5e9' : '#38bdf8'}
            transparent
            opacity={dragging ? 0.28 : 0.16}
          />
        </mesh>
      )}
    </group>
  );
}
