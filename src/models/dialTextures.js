import * as THREE from 'three';

/**
 * High-resolution (1024px) procedural CanvasTexture generators for crisp,
 * razor-sharp USTHB lab meter dials & plaques with anisotropy=8.
 * Memoized by key so textures are generated once and never leak GPU memory.
 */
const textureCache = new Map();

function getCachedTexture(key, width, height, drawFn) {
  if (textureCache.has(key)) return textureCache.get(key);
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function getBenchNumberTexture(num = '10') {
  return getCachedTexture(`bench-num-hd-${num}`, 512, 320, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 18;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 190px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), w / 2, h / 2 + 8);
  });
}

export function getVariacDialTexture() {
  return getCachedTexture('variac-dial-hd', 1024, 1024, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = w * 0.48;

    ctx.fillStyle = '#d4d9dd';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#4b5563';
    ctx.lineWidth = 8;
    ctx.stroke();

    const startAngle = Math.PI * 0.65;
    const sweep = Math.PI * 1.7;

    for (let v = 0; v <= 250; v += 10) {
      const frac = v / 250;
      const ang = startAngle + frac * sweep;
      const isMajor = v % 50 === 0;
      const innerR = isMajor ? r * 0.61 : r * 0.7;
      const outerR = r * 0.78;

      ctx.strokeStyle = v === 50 ? '#dc2626' : '#111827';
      ctx.lineWidth = isMajor ? 10 : 5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
      ctx.lineTo(cx + Math.cos(ang) * outerR, cy + Math.sin(ang) * outerR);
      ctx.stroke();

      if (isMajor) {
        const tx = cx + Math.cos(ang) * (r * 0.87);
        const ty = cy + Math.sin(ang) * (r * 0.87);
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(ang + Math.PI / 2);
        ctx.fillStyle = v === 50 ? '#b91c1c' : '#0f172a';
        ctx.font = 'bold 56px Inter, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(v), 0, 0);
        ctx.restore();
      }
    }
  });
}

export function getVariacPlaqueTexture() {
  return getCachedTexture('variac-plaque-hd', 1024, 320, (ctx, w, h) => {
    ctx.fillStyle = '#e8da35';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3f3f1d';
    ctx.lineWidth = 12;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 68px Inter, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Sortie  0 à 250 V  ~ 5A', 46, 98);
    ctx.fillText('Secteur  220 V   ALT5A', 46, 188);
    ctx.font = 'bold 46px Inter, Arial, sans-serif';
    ctx.fillText('LANGLOIS  33174 GRADIGNAN', 46, 272);
  });
}

export function getAmmeterDialTexture() {
  return getCachedTexture('ammeter-ms301-dial-hd', 1024, 640, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    // Top 3 terminal boxes matching real MCP MS301 photo: COM | 10A | A
    const boxes = [
      { label: 'COM', x: 155, border: '#0f172a', text: '#0f172a' },
      { label: '10A', x: 512, border: '#dc2626', text: '#dc2626' },
      { label: 'A', x: 869, border: '#0f172a', text: '#0f172a' },
    ];
    for (const b of boxes) {
      ctx.strokeStyle = b.border;
      ctx.lineWidth = 6;
      ctx.strokeRect(b.x - 96, 24, 192, 82);
      ctx.fillStyle = b.text;
      ctx.font = 'bold 50px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x, 66);
    }

    const cx = w / 2;
    const cy = h * 0.96;
    const rOuter = 430;
    const rInner = 356;
    const startA = -Math.PI * 0.78;
    const endA = -Math.PI * 0.22;

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, startA, endA);
    ctx.stroke();

    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, rInner, startA, endA);
    ctx.stroke();

    for (let i = 0; i <= 50; i++) {
      const frac = i / 50;
      const ang = startA + frac * (endA - startA);
      const major = i % 10 === 0;
      const tickLen = major ? 36 : 18;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = major ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
      ctx.lineTo(cx + Math.cos(ang) * (rOuter + tickLen), cy + Math.sin(ang) * (rOuter + tickLen));
      ctx.stroke();

      if (major) {
        const val = i * 2;
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 46px Inter, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          String(val),
          cx + Math.cos(ang) * (rOuter + 68),
          cy + Math.sin(ang) * (rOuter + 68)
        );
      }
    }

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 118px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('A', cx, h * 0.74);

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 34px Inter, Arial, sans-serif';
    ctx.fillText('MCP MS301 • 600V CAT II', cx, h * 0.91);
  });
}

export function getVoltmeterDialTexture() {
  return getCachedTexture('voltmeter-ganz-dial-hd', 1024, 680, (ctx, w, h) => {
    ctx.fillStyle = '#f8faf9';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h * 1.02;
    const rOuter = 490;
    const rMirror = 424;
    const rInner = 372;
    const startA = -Math.PI * 0.78;
    const endA = -Math.PI * 0.22;

    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.arc(cx, cy, rMirror, startA, endA);
    ctx.stroke();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, startA, endA);
    ctx.stroke();

    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, rInner, startA, endA);
    ctx.stroke();

    for (let i = 0; i <= 75; i++) {
      const frac = i / 75;
      const ang = startA + frac * (endA - startA);
      const major = i % 15 === 0;
      const mid = i % 5 === 0;
      const len = major ? 40 : mid ? 24 : 12;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = major ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
      ctx.lineTo(cx + Math.cos(ang) * (rOuter + len), cy + Math.sin(ang) * (rOuter + len));
      ctx.stroke();

      if (major) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 48px Inter, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          String(i),
          cx + Math.cos(ang) * (rOuter + 76),
          cy + Math.sin(ang) * (rOuter + 76)
        );
      }
    }

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 128px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('V', cx, h * 0.72);

    ctx.font = 'bold 44px Inter, Arial, sans-serif';
    ctx.fillStyle = '#1e293b';
    ctx.textAlign = 'left';
    ctx.fillText('GANZ PDV', 40, 72);
    ctx.textAlign = 'right';
    ctx.fillText('5000 Ω/V • DC/AC', w - 40, 72);
  });
}

export function getWattmeterDialTexture() {
  return getCachedTexture('wattmeter-ms304-dial-hd', 1024, 640, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    const boxes = [
      { label: 'COM', sub: 'I*', x: 152 },
      { label: 'A', sub: 'I', x: 392 },
      { label: 'COM', sub: 'V*', x: 632 },
      { label: 'V', sub: 'V', x: 872 },
    ];
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    for (const b of boxes) {
      ctx.strokeRect(b.x - 84, 24, 168, 76);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 44px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x, 62);
    }

    const cx = w / 2;
    const cy = h * 0.98;
    const r = 420;
    const startA = -Math.PI * 0.78;
    const endA = -Math.PI * 0.22;

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, endA);
    ctx.stroke();

    for (let i = 0; i <= 60; i++) {
      const frac = i / 60;
      const ang = startA + frac * (endA - startA);
      const major = i % 15 === 0;
      const mid = i % 5 === 0;
      const len = major ? 40 : mid ? 24 : 14;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = major ? 7 : 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
      ctx.lineTo(cx + Math.cos(ang) * (r + len), cy + Math.sin(ang) * (r + len));
      ctx.stroke();

      if (major) {
        const val = i * 2;
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 48px Inter, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          String(val),
          cx + Math.cos(ang) * (r + 76),
          cy + Math.sin(ang) * (r + 76)
        );
      }
    }

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 124px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('W', cx, h * 0.74);

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 34px Inter, Arial, sans-serif';
    ctx.fillText('MCP MS304 • 1A/60V (×0.5 W/div)', cx, h * 0.91);
  });
}

export function getRheostatFrontTexture() {
  return getCachedTexture('rheostat-front-hd', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#45484a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 58px Inter, Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('100 Ω', w - 36, 144);
    ctx.fillText('1,8 A', w - 36, 216);
  });
}

export function getSismaxWallTexture() {
  return getCachedTexture('sismax-wall-gold-hd', 1024, 280, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    // Subtle brushed gold gradient
    const grad = ctx.createLinearGradient(0, 30, 0, h - 60);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.35, '#eab308');
    grad.addColorStop(0.7, '#ca8a04');
    grad.addColorStop(1, '#facc15');

    // Soft drop shadow for 3D embossed wall lettering look
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 6;

    ctx.fillStyle = grad;
    ctx.font = '900 162px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SISMAX', w / 2, h * 0.44);
    ctx.restore();

    // Crisp metallic gold stroke highlight
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 3;
    ctx.font = '900 162px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('SISMAX', w / 2, h * 0.44);

    // Clean subtitle bar underneath
    ctx.fillStyle = '#b45309';
    ctx.font = 'bold 30px Inter, Arial, sans-serif';
    ctx.fillText('USTHB  •  L2 AUTOMATIQUE  •  TP ÉLECTRONIQUE', w / 2, h * 0.84);
  });
}
