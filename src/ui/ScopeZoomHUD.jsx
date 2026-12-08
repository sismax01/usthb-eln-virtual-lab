import React, { useEffect, useRef } from 'react';
import { Activity, X } from 'lucide-react';
import { drawCaltekCRT } from '../models/OscilloscopeCaltek.jsx';

const VDIV_OPTIONS = [0.01, 0.02, 0.05, 0.1, 0.5, 1, 2, 5, 10, 20];

function formatVdiv(v) {
  return v >= 1 ? `${v} V/div` : `${v * 1000} mV/div`;
}

export default function ScopeZoomHUD({
  open,
  oscilloscopeData,
  scopeSettings,
  onChangeScopeSettings,
  ch2Invert,
  onToggleCh2Invert,
  onClose,
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    drawCaltekCRT(ctx, canvasRef.current.width, canvasRef.current.height, oscilloscopeData, scopeSettings, ch2Invert);
  }, [open, oscilloscopeData, scopeSettings, ch2Invert]);

  if (!open) return null;

  return (
    <div className="pointer-events-none absolute top-16 left-3 right-3 z-20 flex justify-center">
      <div className="pointer-events-auto w-full max-w-xl max-h-[calc(100dvh-10rem)] overflow-y-auto rounded-2xl bg-slate-950/95 border border-emerald-500/50 shadow-2xl p-3 text-slate-100 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-extrabold text-white">
              Oscilloscope CALTEK CA8020 (20 MHz) — Écran CRT Live
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 transition"
            title="Fermer (Échap)"
          >
            <X className="w-3.5 h-3.5" />
            Retour
          </button>
        </div>

        {/* Enlarged Live Phosphor CRT Canvas */}
        <div className="rounded-xl overflow-hidden border-2 border-slate-700 bg-black">
          <canvas ref={canvasRef} width={560} height={320} className="w-full h-auto block" />
        </div>

        {/* Controls: CH1 V/div, CH2 V/div, Mode X-Y, CH2 INV */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <label className="space-y-1">
            <span className="text-[10px] font-bold text-yellow-300">CH1 (X) V/div</span>
            <select
              value={scopeSettings.ch1Vdiv}
              onChange={(e) =>
                onChangeScopeSettings((s) => ({ ...s, ch1Vdiv: Number(e.target.value) }))
              }
              className="w-full px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-[11px]"
            >
              {VDIV_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {formatVdiv(v)}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[10px] font-bold text-sky-300">CH2 (Y) V/div</span>
            <select
              value={scopeSettings.ch2Vdiv}
              onChange={(e) =>
                onChangeScopeSettings((s) => ({ ...s, ch2Vdiv: Number(e.target.value) }))
              }
              className="w-full px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-[11px]"
            >
              {VDIV_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {formatVdiv(v)}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => onChangeScopeSettings((s) => ({ ...s, forceXY: !s.forceXY }))}
            className={`mt-auto py-1.5 px-2 rounded-lg text-[11px] font-bold border transition ${
              scopeSettings.forceXY
                ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
            }`}
          >
            Mode : {scopeSettings.forceXY ? 'X-Y' : 'Y-T'}
          </button>

          <button
            type="button"
            onClick={onToggleCh2Invert}
            className={`mt-auto py-1.5 px-2 rounded-lg text-[11px] font-bold border transition ${
              ch2Invert
                ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
            }`}
            title="Inverser la voie CH2 (indispensable en mode Zener X-Y)"
          >
            CH2 INV : {ch2Invert ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>
    </div>
  );
}
