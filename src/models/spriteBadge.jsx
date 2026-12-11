import React, { useMemo } from 'react';
import * as THREE from 'three';

const BADGE_CACHE = new Map();

/**
 * Generates and caches a crisp 2x HiDPI rounded-pill CanvasTexture for WebGL <sprite> labels.
 * Eliminates 40+ DOM <Html> matrix3d reflows per frame when orbiting/flipping the camera!
 */
export function getBadgeSpriteTexture(
  text,
  { bg = 'rgba(2, 6, 23, 0.94)', fg = '#f8fafc', border = '#64748b' } = {}
) {
  if (typeof document === 'undefined') return null;
  const label = String(text ?? '');
  const key = `${label}|${bg}|${fg}|${border}`;
  if (BADGE_CACHE.has(key)) return BADGE_CACHE.get(key);

  const fontSize = 30;
  const padX = 12;
  const height = 48;

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  mctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  const textW = Math.ceil(mctx.measureText(label).width);
  const width = Math.max(48, textW + padX * 2);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const r = 10;
  const b = 3;
  ctx.beginPath();
  ctx.moveTo(b + r, b);
  ctx.lineTo(width - b - r, b);
  ctx.quadraticCurveTo(width - b, b, width - b, b + r);
  ctx.lineTo(width - b, height - b - r);
  ctx.quadraticCurveTo(width - b, height - b, width - b - r, height - b);
  ctx.lineTo(b + r, height - b);
  ctx.quadraticCurveTo(b, height - b, b, height - b - r);
  ctx.lineTo(b, b + r);
  ctx.quadraticCurveTo(b, b, b + r, b);
  ctx.closePath();

  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = border;
  ctx.stroke();

  ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, width / 2, height / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;

  const entry = { texture, aspect: width / height };
  BADGE_CACHE.set(key, entry);
  return entry;
}

const NO_RAYCAST = () => null;

/**
 * Pure WebGL billboard pill label — zero DOM nodes, zero CSS layout reflows!
 */
export function BadgeSprite({
  text,
  position = [0, 0.020, 0],
  height = 0.014,
  bg = 'rgba(2, 6, 23, 0.94)',
  fg = '#f8fafc',
  border = '#64748b',
  depthTest = true,
  renderOrder = 12,
  onClick,
  onPointerOver,
  onPointerOut,
}) {
  const entry = useMemo(
    () => getBadgeSpriteTexture(text, { bg, fg, border }),
    [text, bg, fg, border]
  );
  if (!entry) return null;

  const interactive = Boolean(onClick || onPointerOver || onPointerOut);

  return (
    <sprite
      position={position}
      scale={[height * entry.aspect, height, 1]}
      renderOrder={renderOrder}
      raycast={interactive ? undefined : NO_RAYCAST}
      onClick={onClick}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
    >
      <spriteMaterial
        map={entry.texture}
        transparent
        depthTest={depthTest}
        depthWrite={false}
        toneMapped={false}
      />
    </sprite>
  );
}
