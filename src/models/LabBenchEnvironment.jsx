import React, { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

const NO_RAYCAST = () => null;
import { getBenchNumberTexture } from './dialTextures.js';


function createCatStickerTexture(kind) {
  if (typeof document === 'undefined') return null;
  const W = 512;
  const H = 580;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Soft drop shadow + crisp white Polaroid card
  ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.beginPath();
  ctx.roundRect(22, 26, W - 36, H - 36, 18);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(14, 14, W - 36, H - 36, 16);
  ctx.fill();
  ctx.stroke();

  // Inner pastel background
  const bgMap = { orange: '#fef3c7', black: '#e0f2fe', sleepy: '#fce7f3' };
  ctx.fillStyle = bgMap[kind] || '#fef3c7';
  ctx.beginPath();
  ctx.roundRect(38, 38, W - 84, 412, 12);
  ctx.fill();

  const cx = W / 2 - 4;
  const cy = 262;

  if (kind === 'orange') {
    // Cute orange tabby cat face
    ctx.fillStyle = '#fb923c';
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 9;
    ctx.lineJoin = 'round';
    // Left & right ears
    ctx.beginPath();
    ctx.moveTo(cx - 108, cy - 34);
    ctx.lineTo(cx - 122, cy - 150);
    ctx.lineTo(cx - 30, cy - 94);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 108, cy - 34);
    ctx.lineTo(cx + 122, cy - 150);
    ctx.lineTo(cx + 30, cy - 94);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Inner pink ears
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.moveTo(cx - 98, cy - 52);
    ctx.lineTo(cx - 106, cy - 122);
    ctx.lineTo(cx - 46, cy - 86);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 98, cy - 52);
    ctx.lineTo(cx + 106, cy - 122);
    ctx.lineTo(cx + 46, cy - 86);
    ctx.closePath();
    ctx.fill();
    // Round head
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 124, 102, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Forehead stripes
    ctx.strokeStyle = '#c2410c';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    for (const dx of [-24, 0, 24]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy - 96);
      ctx.lineTo(cx + dx, cy - 66);
      ctx.stroke();
    }
    // Eyes
    ctx.fillStyle = '#1e293b';
    for (const dx of [-46, 46]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy - 8, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + dx - 5, cy - 13, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
    }
    // Blush cheeks
    ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx - 76, cy + 20, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + 76, cy + 20, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Nose + ':3' mouth
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy + 12);
    ctx.lineTo(cx + 11, cy + 12);
    ctx.lineTo(cx, cy + 24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx - 14, cy + 32, 14, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 14, cy + 32, 14, 0, Math.PI);
    ctx.stroke();
    // Whiskers
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 86, cy + 8);
      ctx.lineTo(cx + s * 144, cy + 2);
      ctx.moveTo(cx + s * 86, cy + 26);
      ctx.lineTo(cx + s * 142, cy + 34);
      ctx.stroke();
    }
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TP ELN  =^.^=', cx, 514);
  } else if (kind === 'black') {
    // Cute black cat with golden eyes
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 104, cy - 28);
    ctx.lineTo(cx - 118, cy - 148);
    ctx.lineTo(cx - 26, cy - 90);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 104, cy - 28);
    ctx.lineTo(cx + 118, cy - 148);
    ctx.lineTo(cx + 26, cy - 90);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, cy + 6, 120, 98, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Big golden eyes
    for (const dx of [-44, 44]) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy - 2, 24, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy - 2, 10, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + dx - 6, cy - 10, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Pink nose & smile
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(cx, cy + 26, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 84, cy + 16);
      ctx.lineTo(cx + s * 140, cy + 10);
      ctx.moveTo(cx + s * 84, cy + 32);
      ctx.lineTo(cx + s * 138, cy + 40);
      ctx.stroke();
    }
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SISMAX LAB', cx, 514);
  } else {
    // Cute sleepy white loaf cat
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    // Ears
    ctx.beginPath();
    ctx.moveTo(cx - 96, cy - 24);
    ctx.lineTo(cx - 106, cy - 128);
    ctx.lineTo(cx - 28, cy - 78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 96, cy - 24);
    ctx.lineTo(cx + 106, cy - 128);
    ctx.lineTo(cx + 28, cy - 78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Chubby loaf head
    ctx.beginPath();
    ctx.ellipse(cx, cy + 10, 122, 92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Closed happy sleepy eyes (U U)
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx - 46, cy + 4, 20, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 46, cy + 4, 20, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    // Pink cheeks + tiny smile
    ctx.fillStyle = 'rgba(244, 114, 182, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx - 76, cy + 28, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + 76, cy + 28, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(cx, cy + 24, 7, 0, Math.PI * 2);
    ctx.fill();
    // Floating Zzz
    ctx.fillStyle = '#db2777';
    ctx.font = 'bold 38px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('zZz', cx + 78, cy - 96);
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MEOW · 50Hz', cx, 514);
  }

  // Translucent yellow masking tape strip at top
  ctx.fillStyle = 'rgba(253, 224, 71, 0.72)';
  ctx.fillRect(cx - 56, 2, 112, 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function LabBenchEnvironment({ breakerTripped = false }) {
  const { invalidate } = useThree();
  const benchNumTex = useMemo(() => getBenchNumberTexture('10'), []);
  const catOrangeTex = useMemo(() => createCatStickerTexture('orange'), []);
  const catBlackTex = useMemo(() => createCatStickerTexture('black'), []);
  const catSleepyTex = useMemo(() => createCatStickerTexture('sleepy'), []);
  const [bannerTex, setBannerTex] = useState(null);

  useEffect(() => {
    return () => {
      if (catOrangeTex) catOrangeTex.dispose();
      if (catBlackTex) catBlackTex.dispose();
      if (catSleepyTex) catSleepyTex.dispose();
    };
  }, [catOrangeTex, catBlackTex, catSleepyTex]);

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

      {/* Cute Polaroid Cat Stickers resting on open corners of the lab bench */}
      {catOrangeTex && (
        <mesh position={[-0.75, 0.0008, 0.30]} rotation={[-Math.PI / 2, 0, 0.16]} raycast={NO_RAYCAST}>
          <planeGeometry args={[0.135, 0.153]} />
          <meshBasicMaterial map={catOrangeTex} transparent toneMapped={false} />
        </mesh>
      )}
      {catBlackTex && (
        <mesh position={[0.75, 0.0008, 0.30]} rotation={[-Math.PI / 2, 0, -0.18]} raycast={NO_RAYCAST}>
          <planeGeometry args={[0.135, 0.153]} />
          <meshBasicMaterial map={catBlackTex} transparent toneMapped={false} />
        </mesh>
      )}
      {catSleepyTex && (
        <mesh position={[0.78, 0.0008, -0.22]} rotation={[-Math.PI / 2, 0, 0.12]} raycast={NO_RAYCAST}>
          <planeGeometry args={[0.125, 0.142]} />
          <meshBasicMaterial map={catSleepyTex} transparent toneMapped={false} />
        </mesh>
      )}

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
