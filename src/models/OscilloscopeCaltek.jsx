import React, { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

const NO_RAYCAST = () => null;
import TerminalSocket from './TerminalSocket.jsx';
import { OSCILLOSCOPE_SPEC } from '../montages/instrumentCatalog.js';

const VDIV_STEPS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20];
const SECDIV_STEPS = [0.0001, 0.0002, 0.0005, 0.001, 0.002, 0.005, 0.01, 0.02];

/**
 * CALTEK CA8020 rotary switches: larger V/div & s/div sit CCW (left),
 * smaller values sit CW (right). In local Y (facing +Z), positive angle is CCW.
 */
function getStepKnobAngle(value, steps) {
  let idx = steps.indexOf(Number(value));
  if (idx < 0) {
    let best = 0;
    let bestDiff = Infinity;
    steps.forEach((s, i) => {
      const d = Math.abs(Math.log10(Math.max(1e-6, s)) - Math.log10(Math.max(1e-6, Number(value) || s)));
      if (d < bestDiff) {
        bestDiff = d;
        best = i;
      }
    });
    idx = best;
  }
  const frac = steps.length > 1 ? idx / (steps.length - 1) : 0.5;
  return (2 * frac - 1) * 2.1;
}

function fmtSecDiv(secDiv) {
  const s = Number(secDiv) || 0.005;
  if (s >= 0.001) return `${Number((s * 1000).toFixed(2))}ms/div`;
  return `${Math.round(s * 1e6)}µs/div`;
}

function applyCoupling(samples, coupling = 'DC', knownDcOffset = null) {
  if (!samples?.length) return samples;
  if (coupling === 'GND') return samples.map(() => 0);
  if (coupling === 'AC') {
    const mean =
      typeof knownDcOffset === 'number' && Number.isFinite(knownDcOffset)
        ? knownDcOffset
        : samples.reduce((acc, v) => acc + v, 0) / samples.length;
    return samples.map((v) => v - mean);
  }
  return samples;
}

/**
 * Shared live CRT renderer used by BOTH the 3D CALTEK CA8020 screen texture
 * and the enlarged interactive ScopeZoomHUD 2D canvas.
 */
export function drawCaltekCRT(ctx, w, h, oscilloscopeData, settings = {}, ch2Invert = false, powerOn = false) {
  const {
    ch1Vdiv = 10,
    ch2Vdiv = 10,
    secDiv = 0.005,
    forceXY = false,
    ch1Coupling = 'DC',
    ch2Coupling = 'DC',
  } = settings;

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

  // Center axes with 5-per-div subdivision ticks
  ctx.strokeStyle = 'rgba(134, 239, 172, 0.52)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(padX, midY);
  ctx.lineTo(padX + gridW, midY);
  ctx.moveTo(midX, padY);
  ctx.lineTo(midX, padY + gridH);
  ctx.stroke();

  const tickHalf = Math.max(3, Math.round(Math.min(stepX, stepY) * 0.1));
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i <= cols * 5; i++) {
    if (i % 5 === 0) continue;
    const tx = padX + (i / 5) * stepX;
    ctx.moveTo(tx, midY - tickHalf);
    ctx.lineTo(tx, midY + tickHalf);
  }
  for (let j = 0; j <= rows * 5; j++) {
    if (j % 5 === 0) continue;
    const ty = padY + (j / 5) * stepY;
    ctx.moveTo(midX - tickHalf, ty);
    ctx.lineTo(midX + tickHalf, ty);
  }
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

    ctx.fillStyle = 'rgba(134, 239, 172, 0.78)';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(
      powerOn ? 'CALTEK CA8020 · CÂBLAGE INCOMPLET' : 'CALTEK CA8020 · EN ATTENTE (Alim OFF)',
      padX + 8,
      padY + 20
    );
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
      const xs = applyCoupling(oscilloscopeData.xyPoints.map((p) => p.x), ch1Coupling);
      const ys = applyCoupling(oscilloscopeData.xyPoints.map((p) => p.y), ch2Coupling);
      pts = xs.map((xVal, idx) => [
        midX + (xVal / Math.max(0.01, ch1Vdiv)) * stepX,
        midY - (ys[idx] / Math.max(0.01, ch2Vdiv)) * stepY,
      ]);
    } else if (oscilloscopeData.ch1?.length && oscilloscopeData.ch2?.length) {
      const ch1Sig = applyCoupling(oscilloscopeData.ch1, ch1Coupling);
      const ch2Sig = applyCoupling(oscilloscopeData.ch2, ch2Coupling);
      const sign = ch2Invert ? -1 : 1;
      pts = ch1Sig.map((xVal, idx) => [
        midX + (xVal / Math.max(0.01, ch1Vdiv)) * stepX,
        midY - ((sign * ch2Sig[idx]) / Math.max(0.01, ch2Vdiv)) * stepY,
      ]);
    }
    if (pts) {
      drawBloomPath(pts, 'rgba(34, 197, 94, 0.35)', '#86efac');
    } else {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.9)';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('MODE X-Y : CH1 (X) non connecté (basculez en Y-T)', midX, midY - 10);
      ctx.textAlign = 'left';
    }
    ctx.restore();

    ctx.fillStyle = '#86efac';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(
      `MODE: X-Y  (X:${fmtDiv(ch1Vdiv)} ${ch1Coupling}  Y:${fmtDiv(ch2Vdiv)} ${ch2Coupling})`,
      padX + 8,
      padY + 18
    );
    return;
  }

  // Y-T Mode (TP2 Rectifiers, Zener Y-T, or TP3 Amplifier)
  if (oscilloscopeData.ch1?.length) {
    const ch1Sig = applyCoupling(oscilloscopeData.ch1, ch1Coupling, oscilloscopeData.ch1DcOffset);
    const pts1 = ch1Sig.map((v, idx) => [
      padX + (idx / (ch1Sig.length - 1)) * gridW,
      midY - (v / Math.max(0.01, ch1Vdiv)) * stepY,
    ]);
    drawBloomPath(pts1, 'rgba(250, 204, 21, 0.30)', '#fde047');
  }

  if (oscilloscopeData.ch2?.length) {
    const ch2Sig = applyCoupling(oscilloscopeData.ch2, ch2Coupling, oscilloscopeData.ch2DcOffset);
    const sign = oscilloscopeData.mode === 'XY' ? 1 : ch2Invert ? -1 : 1;
    const pts2 = ch2Sig.map((v, idx) => [
      padX + (idx / (ch2Sig.length - 1)) * gridW,
      midY - ((sign * v) / Math.max(0.01, ch2Vdiv)) * stepY,
    ]);
    drawBloomPath(pts2, 'rgba(56, 189, 248, 0.35)', '#7dd3fc');
  }
  ctx.restore();

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 13px monospace';
  if (oscilloscopeData.ch1) {
    ctx.fillText(`CH1:${fmtDiv(ch1Vdiv)} ${ch1Coupling}`, padX + 8, padY + 18);
  }
  if (oscilloscopeData.ch2?.length) {
    const showInv = Boolean(ch2Invert && oscilloscopeData.mode !== 'XY');
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(
      `CH2:${fmtDiv(ch2Vdiv)} ${ch2Coupling}${showInv ? ' [INV]' : ''}`,
      padX + (oscilloscopeData.ch1 ? 156 : 8),
      padY + 18
    );
  }
  ctx.fillStyle = '#86efac';
  ctx.textAlign = 'right';
  ctx.fillText(fmtSecDiv(secDiv), padX + gridW - 8, padY + 18);
  ctx.textAlign = 'left';
}

function createCaltekPanelTexture() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 453;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#d6cfc2';
  ctx.fillRect(0, 0, 512, 453);

  ctx.fillStyle = '#1d4ed8';
  ctx.font = '900 28px Inter, Arial, sans-serif';
  ctx.fillText('CALTEK', 20, 44);
  ctx.fillStyle = '#1f2937';
  ctx.font = 'bold 20px Inter, Arial, sans-serif';
  ctx.fillText('CA8020  20MHz OSCILLOSCOPE', 148, 42);

  // Horizontal divider between Horizontal/Trigger and CH1/CH2
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(16, 206);
  ctx.lineTo(496, 206);
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('SEC/DIV       TRIGGER       AUTO / NORM', 24, 62);
  ctx.fillText('CH1 (X) VOLTS/DIV     MODE     CH2 (Y) VOLTS/DIV', 18, 224);

  // Aligned socket silkscreen under CH1 (x=0.012), COM1 (x=0.042), CH2 (x=0.104), COM (x=0.134)
  // Faceplate center x=0.078, width=0.165 -> u = (x - 0.078)/0.165 + 0.5 -> px = u * 512
  // x=0.012 -> px=51, x=0.042 -> px=144, x=0.104 -> px=337, x=0.134 -> px=430
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1e293b';
  ctx.fillText('CH1', 51, 438);
  ctx.fillText('COM1', 144, 438);
  ctx.fillText('CH2', 337, 438);
  ctx.fillText('COM', 430, 438);
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 13px Inter, Arial, sans-serif';
  ctx.fillText('PWR', 18, 366);
  ctx.textAlign = 'left';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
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
    t.anisotropy = 4;
    return { crtCanvas: c, crtTex: t };
  }, []);

  useEffect(() => {
    if (!crtCanvas || !crtTex) return;
    const ctx = crtCanvas.getContext('2d');
    drawCaltekCRT(ctx, crtCanvas.width, crtCanvas.height, oscilloscopeData, scopeSettings, ch2Invert, powerOn);
    crtTex.needsUpdate = true;
    invalidate();
  }, [crtCanvas, crtTex, oscilloscopeData, scopeSettings, ch2Invert, powerOn, invalidate]);

  useEffect(() => {
    return () => {
      if (panelTex) panelTex.dispose();
      if (crtTex) crtTex.dispose();
    };
  }, [panelTex, crtTex]);

  const secDivRot = getStepKnobAngle(scopeSettings?.secDiv ?? 0.005, SECDIV_STEPS);
  const ch1Rot = getStepKnobAngle(scopeSettings?.ch1Vdiv ?? 10, VDIV_STEPS);
  const ch2Rot = getStepKnobAngle(scopeSettings?.ch2Vdiv ?? 10, VDIV_STEPS);

  const knobs = [
    { pos: [0.04, 0.13, 0.146], r: 0.015, rot: secDivRot },
    { pos: [0.036, 0.075, 0.146], r: 0.015, rot: ch1Rot },
    { pos: [0.118, 0.075, 0.146], r: 0.015, rot: ch2Rot },
  ];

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
      <mesh position={[0, 0.09, 0.125]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.34, 0.178, 0.024]} />
        <meshLambertMaterial color="#d6cfc2" />
      </mesh>

      {/* Recessed Dark CRT Hood (left half) */}
      <mesh position={[-0.082, 0.095, 0.135]} raycast={NO_RAYCAST}>
        <boxGeometry args={[0.148, 0.124, 0.012]} />
        <meshLambertMaterial color="#1f2937" />
      </mesh>

      {/* Live Dynamic CRT Phosphor Screen */}
      {crtTex && (
        <mesh position={[-0.082, 0.095, 0.1415]} raycast={NO_RAYCAST}>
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
        <mesh position={[0.078, 0.092, 0.1376]} raycast={NO_RAYCAST}>
          <planeGeometry args={[0.165, 0.146]} />
          <meshLambertMaterial map={panelTex} />
        </mesh>
      )}

      {/* Red POWER LED bottom-left of controls */}
      <mesh position={[0.002, 0.044, 0.139]} rotation={[Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
        <cylinderGeometry args={[0.0032, 0.0032, 0.003, 10]} />
        <meshLambertMaterial
          color={powerOn ? '#ef4444' : '#450a0a'}
          emissive={powerOn ? '#dc2626' : '#000000'}
          emissiveIntensity={powerOn ? 1.0 : 0}
        />
      </mesh>

      {/* Dual Concentric Knobs (SEC/DIV, CH1 VOLTS/DIV, CH2 VOLTS/DIV) with live pointers */}
      {knobs.map((k, i) => (
        <group key={i} position={k.pos} rotation={[Math.PI / 2, 0, 0]}>
          <group rotation={[0, k.rot, 0]}>
            <mesh raycast={NO_RAYCAST}>
              <cylinderGeometry args={[k.r, k.r * 1.08, 0.015, 16]} />
              <meshLambertMaterial color="#e7e5e4" />
            </mesh>
            <mesh position={[0, 0.009, 0]} raycast={NO_RAYCAST}>
              <cylinderGeometry args={[k.r * 0.55, k.r * 0.6, 0.006, 14]} />
              <meshLambertMaterial color="#78716c" />
            </mesh>
            {/* Pointer bar */}
            <mesh position={[0, 0.0085, -k.r * 0.72]} raycast={NO_RAYCAST}>
              <boxGeometry args={[0.0028, 0.0022, k.r * 0.55]} />
              <meshLambertMaterial color="#0f172a" />
            </mesh>
          </group>
        </group>
      ))}

      {/* Grounded U-Shaped Plastic Tilt Bail with Side Arms */}
      <group position={[0, 0.178, 0]}>
        <mesh position={[0, 0.008, 0]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.24, 0.009, 0.016]} />
          <meshLambertMaterial color="#a8a29e" />
        </mesh>
        <mesh position={[-0.115, -0.002, 0]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.01, 0.016, 0.016]} />
          <meshLambertMaterial color="#78716c" />
        </mesh>
        <mesh position={[0.115, -0.002, 0]} raycast={NO_RAYCAST}>
          <boxGeometry args={[0.01, 0.016, 0.016]} />
          <meshLambertMaterial color="#78716c" />
        </mesh>
      </group>

      {/* Realistic Dual BNC-to-Banana Adapter Blocks (CH1 left, CH2 right) */}
      {[0.027, 0.119].map((ax, i) => (
        <mesh key={i} position={[ax, 0.036, 0.141]} raycast={NO_RAYCAST}>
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
