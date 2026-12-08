import React, { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import TerminalSocket from './TerminalSocket.jsx';
import { OSCILLOSCOPE_SPEC } from '../montages/instrumentCatalog.js';

/**
 * Shared live CRT renderer used by BOTH the 3D CALTEK CA8020 screen texture
 * and the enlarged interactive ScopeZoomHUD 2D canvas.
 */
export function drawCaltekCRT(ctx, w, h, oscilloscopeData, settings = {}, ch2Invert = false, powerOn = false) {
  const { ch1Vdiv = 10, ch2Vdiv = 10, forceXY = false } = settings;

  // Phosphor CRT background gradient
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.05, w * 0.5, h * 0.5, w * 0.65);
  grad.addColorStop(0, '#0b2c23');
  grad.addColorStop(1, '#041410');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const padX = w * 0.06;
  const padY = h * 0.08;
  const gridW = w - padX * 2;
  const gridH = h - padY * 2;
  const cols = 10;
  const rows = 8;
  const stepX = gridW / cols;
  const stepY = gridH / rows;
  const midX = padX + gridW / 2;
  const midY = padY + gridH / 2;

  // 10x8 Graticule
  ctx.strokeStyle = 'rgba(134, 239, 172, 0.22)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= cols; i++) {
    const x = padX + i * stepX;
    ctx.beginPath();
    ctx.moveTo(x, padY);
    ctx.lineTo(x, padY + gridH);
    ctx.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    const y = padY + j * stepY;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(padX + gridW, y);
    ctx.stroke();
  }

  // Center axes with fine ticks
  ctx.strokeStyle = 'rgba(134, 239, 172, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(padX, midY);
  ctx.lineTo(padX + gridW, midY);
  ctx.moveTo(midX, padY);
  ctx.lineTo(midX, padY + gridH);
  ctx.stroke();

  const active = Boolean(oscilloscopeData?.active);
  if (!active) {
    // Idle flat zero beam
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, midY);
    ctx.lineTo(padX + gridW, midY);
    ctx.stroke();

    ctx.fillStyle = 'rgba(134, 239, 172, 0.7)';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(powerOn ? 'CALTEK CA8020 · CÂBLAGE INCOMPLET' : 'CALTEK CA8020 · EN ATTENTE (Alim OFF)', padX + 8, padY + 20);
    return;
  }

  const drawBloomPath = (pts, outerCol, coreCol) => {
    if (!pts || pts.length < 2) return;
    const stroke = (col, lw) => {
      ctx.beginPath();
      pts.forEach(([x, y], idx) => {
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'round';
      ctx.stroke();
    };
    stroke(outerCol, 7);
    stroke(coreCol, 2.4);
  };

  const fmtDiv = (v) => (v >= 1 ? `${v}V` : `${v * 1000}mV`);
  ctx.save();
  ctx.beginPath();
  ctx.rect(padX, padY, gridW, gridH);
  ctx.clip();

  // X-Y Mode (Zener 6V2 or Lissajous CH1 vs CH2 when forceXY is toggled ON)
  if (forceXY) {
    let pts = null;
    if (oscilloscopeData.xyPoints?.length) {
      pts = oscilloscopeData.xyPoints.map((p) => [
        midX + (p.x / Math.max(0.01, ch1Vdiv)) * stepX,
        midY - (p.y / Math.max(0.01, ch2Vdiv)) * stepY,
      ]);
    } else if (oscilloscopeData.ch1?.length && oscilloscopeData.ch2?.length) {
      const sign = ch2Invert ? -1 : 1;
      pts = oscilloscopeData.ch1.map((xVal, idx) => [
        midX + (xVal / Math.max(0.01, ch1Vdiv)) * stepX,
        midY - ((sign * oscilloscopeData.ch2[idx]) / Math.max(0.01, ch2Vdiv)) * stepY,
      ]);
    }
    if (pts) drawBloomPath(pts, 'rgba(34, 197, 94, 0.35)', '#86efac');
    ctx.restore();

    ctx.fillStyle = '#86efac';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`MODE: X-Y  (X:${fmtDiv(ch1Vdiv)}/div  Y:${fmtDiv(ch2Vdiv)}/div)`, padX + 8, padY + 18);
    return;
  }

  // Y-T Mode (TP2 Rectifiers, Zener Y-T, or TP3 Amplifier)
  if (oscilloscopeData.ch1?.length) {
    const pts1 = oscilloscopeData.ch1.map((v, idx) => [
      padX + (idx / (oscilloscopeData.ch1.length - 1)) * gridW,
      midY - (v / Math.max(0.01, ch1Vdiv)) * stepY,
    ]);
    drawBloomPath(pts1, 'rgba(250, 204, 21, 0.30)', '#fde047');
  }

  if (oscilloscopeData.ch2?.length) {
    const sign = oscilloscopeData.mode === 'XY' ? 1 : ch2Invert ? -1 : 1;
    const pts2 = oscilloscopeData.ch2.map((v, idx) => [
      padX + (idx / (oscilloscopeData.ch2.length - 1)) * gridW,
      midY - ((sign * v) / Math.max(0.01, ch2Vdiv)) * stepY,
    ]);
    drawBloomPath(pts2, 'rgba(56, 189, 248, 0.35)', '#7dd3fc');
  }
  ctx.restore();

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 13px monospace';
  if (oscilloscopeData.ch1) {
    ctx.fillText(`CH1: ${ch1Vdiv >= 1 ? `${ch1Vdiv}V` : `${ch1Vdiv * 1000}mV`}/div`, padX + 8, padY + 18);
  }
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(
    `CH2: ${ch2Vdiv >= 1 ? `${ch2Vdiv}V` : `${ch2Vdiv * 1000}mV`}/div`,
    padX + (oscilloscopeData.ch1 ? 155 : 8),
    padY + 18
  );
}

function createCaltekPanelTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#d6cfc2';
  ctx.fillRect(0, 0, 512, 384);

  ctx.fillStyle = '#1d4ed8';
  ctx.font = '900 28px Inter, Arial, sans-serif';
  ctx.fillText('CALTEK', 20, 38);
  ctx.fillStyle = '#1f2937';
  ctx.font = 'bold 20px Inter, Arial, sans-serif';
  ctx.fillText('CA8020  20MHz OSCILLOSCOPE', 148, 36);

  // Horizontal divider between Horizontal/Trigger and CH1/CH2
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(16, 175);
  ctx.lineTo(496, 175);
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('SEC/DIV       TRIGGER       AUTO / NORM', 24, 72);
  ctx.fillText('CH1 (X) VOLTS/DIV     MODE     CH2 (Y) VOLTS/DIV', 20, 206);
  ctx.fillText('CH1   COM1        CH2   COM', 24, 366);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

export default function OscilloscopeCaltek({
  instrumentId = 'oscillo_caltek',
  oscilloscopeData,
  scopeSettings,
  ch2Invert = false,
  powerOn = false,
  selectedTerminal,
  highlightedTerminals = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels = false,
  onZoomInstrument,
}) {
  const { invalidate } = useThree();
  const panelTex = useMemo(() => createCaltekPanelTexture(), []);

  const { crtCanvas, crtTex } = useMemo(() => {
    if (typeof document === 'undefined') return { crtCanvas: null, crtTex: null };
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 410;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return { crtCanvas: c, crtTex: t };
  }, []);

  useEffect(() => {
    if (!crtCanvas || !crtTex) return;
    const ctx = crtCanvas.getContext('2d');
    drawCaltekCRT(ctx, crtCanvas.width, crtCanvas.height, oscilloscopeData, scopeSettings, ch2Invert);
    crtTex.needsUpdate = true;
    invalidate();
  }, [crtCanvas, crtTex, oscilloscopeData, scopeSettings, ch2Invert, powerOn, invalidate]);

  useEffect(() => {
    return () => {
      if (panelTex) panelTex.dispose();
      if (crtTex) crtTex.dispose();
    };
  }, [panelTex, crtTex]);

  return (
    <group
      name={`instrument-${instrumentId}`}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (onZoomInstrument) onZoomInstrument(instrumentId);
      }}
    >
      {/* Light-Grey Rear Metal Enclosure */}
      <mesh position={[0, 0.09, -0.01]}>
        <boxGeometry args={[0.336, 0.172, 0.256]} />
        <meshLambertMaterial color="#cbd5e1" />
      </mesh>

      {/* Warm Beige/Tan Front ABS Bezel (CALTEK CA8020) */}
      <mesh position={[0, 0.09, 0.125]}>
        <boxGeometry args={[0.34, 0.178, 0.024]} />
        <meshLambertMaterial color="#d6cfc2" />
      </mesh>

      {/* Recessed Dark CRT Hood (left half) */}
      <mesh position={[-0.082, 0.095, 0.135]}>
        <boxGeometry args={[0.148, 0.124, 0.012]} />
        <meshLambertMaterial color="#1f2937" />
      </mesh>

      {/* Live Dynamic CRT Phosphor Screen */}
      {crtTex && (
        <mesh position={[-0.082, 0.095, 0.1415]}>
          <planeGeometry args={[0.134, 0.108]} />
          <meshLambertMaterial
            map={crtTex}
            emissive="#10b981"
            emissiveMap={crtTex}
            emissiveIntensity={oscilloscopeData?.active ? 0.45 : 0.12}
          />
        </mesh>
      )}

      {/* Right Control Faceplate */}
      {panelTex && (
        <mesh position={[0.078, 0.092, 0.1376]}>
          <planeGeometry args={[0.165, 0.146]} />
          <meshLambertMaterial map={panelTex} />
        </mesh>
      )}

      {/* Dual Concentric Knobs (SEC/DIV, CH1 VOLTS/DIV, CH2 VOLTS/DIV) */}
      {[
        { pos: [0.04, 0.13, 0.146], r: 0.015 },
        { pos: [0.036, 0.075, 0.146], r: 0.015 },
        { pos: [0.118, 0.075, 0.146], r: 0.015 },
      ].map((k, i) => (
        <group key={i} position={k.pos} rotation={[Math.PI / 2, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[k.r, k.r * 1.08, 0.015, 16]} />
            <meshLambertMaterial color="#e7e5e4" />
          </mesh>
          <mesh position={[0, 0.009, 0]}>
            <cylinderGeometry args={[k.r * 0.55, k.r * 0.6, 0.006, 14]} />
            <meshLambertMaterial color="#78716c" />
          </mesh>
        </group>
      ))}

      {/* Grounded U-Shaped Plastic Tilt Bail with Side Arms */}
      <group position={[0, 0.178, 0]}>
        <mesh position={[0, 0.008, 0]}>
          <boxGeometry args={[0.24, 0.009, 0.016]} />
          <meshLambertMaterial color="#a8a29e" />
        </mesh>
        <mesh position={[-0.115, -0.002, 0]}>
          <boxGeometry args={[0.01, 0.016, 0.016]} />
          <meshLambertMaterial color="#78716c" />
        </mesh>
        <mesh position={[0.115, -0.002, 0]}>
          <boxGeometry args={[0.01, 0.016, 0.016]} />
          <meshLambertMaterial color="#78716c" />
        </mesh>
      </group>

      {/* Realistic Dual BNC-to-Banana Adapter Blocks (CH1 left, CH2 right) */}
      {[0.027, 0.119].map((ax, i) => (
        <mesh key={i} position={[ax, 0.036, 0.141]}>
          <boxGeometry args={[0.046, 0.018, 0.011]} />
          <meshLambertMaterial color="#1f2937" />
        </mesh>
      ))}

      {/* Interactive CH1/COM1 & CH2/COM Front Sockets */}
      {OSCILLOSCOPE_SPEC.terminals.map((term) => (
        <TerminalSocket
          key={term.id}
          instrumentId={instrumentId}
          terminalId={term.id}
          shortLabel={term.shortLabel}
          label={term.label}
          position={term.localPos}
          rotation={term.rotation}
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
