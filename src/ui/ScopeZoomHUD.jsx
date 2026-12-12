import React, { useEffect, useRef } from 'react';
import { Activity, Power, X } from 'lucide-react';
import { drawCaltekCRT } from '../models/OscilloscopeCaltek.jsx';

const VDIV_OPTIONS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20];
const SECDIV_OPTIONS = [
  { val: 0.0001, label: '0.1 ms/div' },
  { val: 0.0002, label: '0.2 ms/div' },
  { val: 0.0005, label: '0.5 ms/div' },
  { val: 0.001, label: '1 ms/div' },
  { val: 0.002, label: '2 ms/div' },
  { val: 0.005, label: '5 ms/div' },
  { val: 0.01, label: '10 ms/div' },
  { val: 0.02, label: '20 ms/div' },
];
const COUPLING_MODES = ['AC', 'DC', 'GND'];

function formatVdiv(v) {
  if (v === 10 || v === 20) return `${v} V/div (×10)`;
  return v >= 1 ? `${v} V/div` : `${v * 1000} mV/div`;
}

export default function ScopeZoomHUD({
  open,
  powerOn = false,
  practiceMode = false,
  oscilloscopeData,
  scopeSettings,
  onChangeScopeSettings,
  ch2Invert,
  onToggleCh2Invert,
  onTurnPowerOn,
  onClose,
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    drawCaltekCRT(
      ctx,
      canvasRef.current.width,
      canvasRef.current.height,
      oscilloscopeData,
      scopeSettings,
      ch2Invert,
      powerOn
    );
  }, [open, oscilloscopeData, scopeSettings, ch2Invert, powerOn]);

  if (!open) return null;

  const ch1Coupling = scopeSettings.ch1Coupling || 'DC';
  const ch2Coupling = scopeSettings.ch2Coupling || 'DC';

  return (
    <div className="pointer-events-none absolute top-2 sm:top-3 left-2.5 sm:left-3 z-20 w-[calc(100%-1.25rem)] max-w-[390px]">
      <div className="pointer-events-auto max-h-[calc(100dvh-9.5rem)] overflow-y-auto overscroll-contain rounded-2xl bg-slate-950/95 border border-emerald-500/50 shadow-2xl p-3 text-slate-100 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Activity className="w-4 h-4 text-emerald-400 shrink-0" />
            <h3 className="text-xs font-extrabold text-white truncate">
              CALTEK CA8020 — Écran CRT Live
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 transition shrink-0"
            title="Fermer (Échap)"
          >
            <X className="w-3.5 h-3.5" />
            Retour
          </button>
        </div>

        {!powerOn && onTurnPowerOn && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-950/60 border border-amber-500/40 px-2.5 py-1.5 text-[11px] text-amber-200">
            <span>Alimentation éteinte (OFF)</span>
            <button
              type="button"
              onClick={onTurnPowerOn}
              className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[10px] shrink-0 transition"
            >
              <Power className="w-3 h-3" />
              Allumer l&apos;alim
            </button>
          </div>
        )}

        {/* Enlarged Live Phosphor CRT Canvas (exact 10:8 graticule aspect ratio = 500x400) */}
        <div className="rounded-xl overflow-hidden border-2 border-slate-700 bg-black">
          <canvas ref={canvasRef} width={500} height={400} className="w-full h-auto block" />
        </div>

        {/* Controls: CH1 V/div, CH2 V/div, SEC/DIV */}
        <div className="grid grid-cols-3 gap-2 text-xs">
          <label className="space-y-1">
            <span className="text-[10px] font-bold text-yellow-300">CH1 (X) V/div</span>
            <select
              value={scopeSettings.ch1Vdiv}
              onChange={(e) =>
                onChangeScopeSettings((s) => ({ ...s, ch1Vdiv: Number(e.target.value) }))
              }
              className="w-full px-1.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-[11px]"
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
              className="w-full px-1.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-[11px]"
            >
              {VDIV_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {formatVdiv(v)}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[10px] font-bold text-emerald-300">SEC/DIV</span>
            <select
              value={scopeSettings.secDiv ?? 0.005}
              onChange={(e) =>
                onChangeScopeSettings((s) => ({ ...s, secDiv: Number(e.target.value) }))
              }
              disabled={scopeSettings.forceXY}
              className="w-full px-1.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-[11px] disabled:opacity-40"
            >
              {SECDIV_OPTIONS.map((opt) => (
                <option key={opt.val} value={opt.val}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* AC / DC / GND Coupling Controls for CH1 & CH2 */}
        <div className="grid grid-cols-2 gap-2 text-[10px]">
          <div className="flex items-center justify-between gap-1 rounded-lg bg-slate-900 border border-slate-800 px-2 py-1">
            <span className="font-bold text-yellow-300">CH1</span>
            <div className="flex gap-0.5">
              {COUPLING_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangeScopeSettings((s) => ({ ...s, ch1Coupling: m }))}
                  className={`px-1.5 py-0.5 rounded font-mono font-bold transition ${
                    ch1Coupling === m
                      ? 'bg-yellow-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-1 rounded-lg bg-slate-900 border border-slate-800 px-2 py-1">
            <span className="font-bold text-sky-300">CH2</span>
            <div className="flex gap-0.5">
              {COUPLING_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangeScopeSettings((s) => ({ ...s, ch2Coupling: m }))}
                  className={`px-1.5 py-0.5 rounded font-mono font-bold transition ${
                    ch2Coupling === m
                      ? 'bg-sky-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Mode X-Y & CH2 INV */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <button
            type="button"
            onClick={() => onChangeScopeSettings((s) => ({ ...s, forceXY: !s.forceXY }))}
            className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition ${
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
            className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition ${
              ch2Invert
                ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
            }`}
            title={practiceMode ? 'Inverser la polarité de la voie CH2' : 'Inverser la voie CH2 (indispensable en mode Zener X-Y)'}
          >
            CH2 INV : {ch2Invert ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>
    </div>
  );
}
