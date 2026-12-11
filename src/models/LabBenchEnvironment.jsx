import React, { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

const NO_RAYCAST = () => null;
import { getBenchNumberTexture } from './dialTextures.js';

function LabBenchEnvironment({ breakerTripped = false }) {
  const { invalidate } = useThree();
  const benchNumTex = useMemo(() => getBenchNumberTexture('10'), []);
  const [bannerTex, setBannerTex] = useState(null);

  useEffect(() => {
    let active = true;
    let loadedTex = null;
    const loader = new THREE.TextureLoader();
    loader.load('/sismax-banner.jpg', (tex) => {
      if (!active) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      loadedTex = tex;
      setBannerTex(tex);
      invalidate();
    });
    return () => {
      active = false;
      if (loadedTex) loadedTex.dispose();
    };
  }, [invalidate]);

  return (
    <group name="usthb-lab-bench">
      {/* Lab room floor */}
      <mesh position={[0, -0.78, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
        <planeGeometry args={[10, 10]} />
        <meshLambertMaterial color="#d8d4ca" />
      </mesh>

      {/* Framed SISMAX Gold/Black Tech Banner on Lab Back Wall (centered in default camera view) */}
      <group position={[0, 0.31, -0.54]}>
        {/* Sleek dark-metallic outer frame */}
        <mesh position={[0, 0, -0.006]} raycast={NO_RAYCAST}>
          <boxGeometry args={[1.18, 0.42, 0.014]} />
          <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.55} />
        </mesh>
        {/* Subtle gold trim bezel */}
        <mesh position={[0, 0, -0.002]} raycast={NO_RAYCAST}>
          <boxGeometry args={[1.156, 0.394, 0.008]} />
          <meshStandardMaterial color="#d4af37" roughness={0.28} metalness={0.75} />
        </mesh>
        {/* High-res SISMAX banner artwork */}
        {bannerTex && (
          <mesh position={[0, 0, 0.004]} raycast={NO_RAYCAST}>
            <planeGeometry args={[1.14, 0.38]} />
            <meshBasicMaterial map={bannerTex} toneMapped={false} />
          </mesh>
        )}
      </group>

      {/* Lab rear wall */}
      <mesh position={[0, 0.9, -0.62]} raycast={NO_RAYCAST}>
        <planeGeometry args={[10, 3.6]} />
        <meshLambertMaterial color="#e5e7eb" />
      </mesh>

      {/* Main White Laminate Paillasse Tabletop (y = 0) */}
      <mesh position={[0, -0.018, 0]} raycast={NO_RAYCAST}>
        <boxGeometry args={[1.8, 0.036, 0.9]} />
        <meshLambertMaterial color="#f1f3f2" />
      </mesh>

      {/* Dark-grey PVC edge trim */}
      <mesh position={[0, -0.018, 0.452]} raycast={NO_RAYCAST}>
        <boxGeometry args={[1.804, 0.038, 0.006]} />
        <meshLambertMaterial color="#4b5563" />
      </mesh>
      <mesh position={[-0.902, -0.018, 0]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.006, 0.038, 0.904]} />
        <meshLambertMaterial color="#4b5563" />
      </mesh>
      <mesh position={[0.902, -0.018, 0]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.006, 0.038, 0.904]} />
        <meshLambertMaterial color="#4b5563" />
      </mesh>

      {/* Steel frame & 4 legs */}
      {[
        [-0.82, -0.408, -0.38],
        [0.82, -0.408, -0.38],
        [-0.82, -0.408, 0.38],
        [0.82, -0.408, 0.38],
      ].map((pos, idx) => (
        <mesh key={idx} position={pos} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.045, 0.74, 0.045]} />
          <meshStandardMaterial color="#374151" roughness={0.5} metalness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, -0.06, 0]} raycast={NO_RAYCAST}>
        <boxGeometry args={[1.66, 0.045, 0.76]} />
        <meshStandardMaterial color="#374151" roughness={0.55} metalness={0.45} />
      </mesh>

      {/* Rear Power Console (Goulotte) */}
      <group position={[0, 0.075, -0.395]}>
        <mesh raycast={NO_RAYCAST}>
          <boxGeometry args={[1.76, 0.15, 0.11]} />
          <meshLambertMaterial color="#e8ecef" />
        </mesh>

        <mesh position={[-0.22, 0, 0.056]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.003, 0.15, 0.002]} />
          <meshLambertMaterial color="#9ca3af" />
        </mesh>
        <mesh position={[0.35, 0, 0.056]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.003, 0.15, 0.002]} />
          <meshLambertMaterial color="#9ca3af" />
        </mesh>

        {/* Red 3-Phase Industrial CEE Socket */}
        <group position={[-0.58, 0.0, 0.058]}>
          <mesh raycast={NO_RAYCAST}>
            <boxGeometry args={[0.095, 0.095, 0.018]} />
            <meshLambertMaterial color="#d1d5db" />
          </mesh>
          <mesh position={[0, 0, 0.022]} rotation={[Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
            <cylinderGeometry args={[0.036, 0.038, 0.032, 18]} />
            <meshLambertMaterial color="#e5e7eb" />
          </mesh>
          <mesh position={[0, 0, 0.039]} rotation={[Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
            <cylinderGeometry args={[0.034, 0.034, 0.008, 18]} />
            <meshLambertMaterial color="#c62828" />
          </mesh>
          <mesh position={[0, 0.036, 0.034]} raycast={NO_RAYCAST}>
            <boxGeometry args={[0.022, 0.012, 0.014]} />
            <meshLambertMaterial color="#b91c1c" />
          </mesh>
        </group>

        {/* Red Mushroom Emergency Stop */}
        <group position={[-0.46, 0.075, 0.0]}>
          <mesh position={[0, 0.012, 0]} raycast={NO_RAYCAST}>
            <cylinderGeometry args={[0.022, 0.024, 0.024, 16]} />
            <meshLambertMaterial color="#1f2937" />
          </mesh>
          <mesh position={[0, 0.034, 0]} raycast={NO_RAYCAST}>
            <cylinderGeometry args={[0.026, 0.022, 0.024, 18]} />
            <meshLambertMaterial color="#dc2626" />
          </mesh>
        </group>

        {/* Circuit Breaker (Disjoncteur) with lightweight translucent cover */}
        <group position={[-0.08, 0.0, 0.06]}>
          <mesh raycast={NO_RAYCAST}>
            <boxGeometry args={[0.068, 0.084, 0.022]} />
            <meshLambertMaterial color="#cbd5e1" />
          </mesh>
          <mesh
            position={[0, breakerTripped ? -0.012 : 0.012, 0.018]}
            rotation={[breakerTripped ? 0.55 : -0.55, 0, 0]}
           raycast={NO_RAYCAST}>
            <boxGeometry args={[0.028, 0.026, 0.016]} />
            <meshLambertMaterial
              color={breakerTripped ? '#ef4444' : '#1e293b'}
              emissive={breakerTripped ? '#dc2626' : '#000000'}
              emissiveIntensity={breakerTripped ? 0.6 : 0}
            />
          </mesh>
          <mesh position={[0, 0, 0.026]} raycast={NO_RAYCAST}>
            <boxGeometry args={[0.064, 0.078, 0.018]} />
            <meshLambertMaterial color="#f8fafc" transparent opacity={0.26} />
          </mesh>
        </group>

        {/* Bench Number Badge "10" */}
        {benchNumTex && (
          <mesh position={[0.04, 0.044, 0.057]} raycast={NO_RAYCAST}>
            <planeGeometry args={[0.085, 0.052]} />
            <meshLambertMaterial map={benchNumTex} />
          </mesh>
        )}

        {/* White Wall Rocker Switch */}
        <group position={[0.18, 0.004, 0.058]}>
          <mesh raycast={NO_RAYCAST}>
            <boxGeometry args={[0.075, 0.075, 0.012]} />
            <meshLambertMaterial color="#f8fafc" />
          </mesh>
          <mesh position={[0, 0, 0.009]} rotation={[0.1, 0, 0]} raycast={NO_RAYCAST}>
            <boxGeometry args={[0.042, 0.046, 0.01]} />
            <meshLambertMaterial color="#ffffff" />
          </mesh>
        </group>

        {/* White Schuko 230V Outlet */}
        <group position={[0.46, 0.004, 0.058]}>
          <mesh raycast={NO_RAYCAST}>
            <boxGeometry args={[0.078, 0.078, 0.014]} />
            <meshLambertMaterial color="#f1f5f9" />
          </mesh>
          <mesh position={[0, 0, 0.008]} rotation={[Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
            <cylinderGeometry args={[0.022, 0.022, 0.006, 16]} />
            <meshLambertMaterial color="#cbd5e1" />
          </mesh>
          <mesh position={[-0.009, 0, 0.012]} rotation={[Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
            <cylinderGeometry args={[0.003, 0.003, 0.004, 8]} />
            <meshLambertMaterial color="#111827" />
          </mesh>
          <mesh position={[0.009, 0, 0.012]} rotation={[Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
            <cylinderGeometry args={[0.003, 0.003, 0.004, 8]} />
            <meshLambertMaterial color="#111827" />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export default React.memo(LabBenchEnvironment);
