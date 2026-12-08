import React from 'react';
import { AlertTriangle, CheckCircle2, Gauge, Sliders, X } from 'lucide-react';
import { METER_CALIBRES } from '../engine/circuitSolver.js';

/**
 * Floating Zoom-to-Meter HUD positioned cleanly BELOW the floating TopBar (top-16).
 * Reads unit, label, divisions, and calibres dynamically from meterStatus (no ELT leftovers).
 */
export default function MeterZoomHUD({
  meterId,
  meterStatus,
  manualCalibre,
  onSelectCalibre,
  onEnableManualCalibre,
  onExitZoom,
}) {
  if (!meterId || !meterStatus) return null;

  const base = meterId.split('#')[0];
  const calibres = meterStatus.calibres || METER_CALIBRES[base] || [];
  const unit = meterStatus.unit || 'V';
  const title = meterStatus.label || meterId;
  const currentCal = meterStatus.calibre;
  const divisions = meterStatus.divisions ?? meterStatus.graduations ?? 0;
  const value = meterStatus.value ?? 0;
  const status = meterStatus.status || 'idle';
  const decimals = unit === 'µA' ? 1 : 2;

  const statusBadge =
    status === 'overload'
      ? { cls: 'bg-red-500/20 text-red-300 border-red-400/50', text: 'SURCHARGE — Augmenter le calibre !' }
      : status === 'reversed'
      ? { cls: 'bg-amber-500/20 text-amber-300 border-amber-400/50', text: 'Polarité inversée — Inverser + et COM' }
      : status === 'low' && Math.abs(value) > 1e-4 && calibres.indexOf(currentCal) > 0
      ? { cls: 'bg-amber-500/20 text-amber-300 border-amber-400/50', text: 'Déviation < 20% — Baisser le calibre' }
      : status === 'optimal'
      ? { cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50', text: 'Zone optimale (20–100%)' }
      : { cls: 'bg-slate-800 text-slate-300 border-slate-700', text: 'Hors tension / Inactif' };

  return (
    <div className="pointer-events-none absolute top-16 left-3 right-3 z-20 flex justify-center">
      <div className="pointer-events-auto w-full max-w-md max-h-[calc(100dvh-10rem)] overflow-y-auto rounded-2xl bg-slate-950/95 border border-cyan-500/50 shadow-2xl p-3 text-slate-100 space-y-2.5">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Gauge className="w-4 h-4 text-cyan-400 shrink-0" />
            <h3 className="text-xs font-extrabold text-white truncate">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onExitZoom}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 transition shrink-0"
            title="Retour paillasse (Échap)"
          >
            <X className="w-3.5 h-3.5" />
            Retour
          </button>
        </div>

        {/* Live Reading + Divisions */}
        <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-900 border border-slate-800 px-3 py-2">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Lecture</div>
            <div className="text-lg font-mono font-extrabold text-emerald-300">
              {Number(value).toFixed(decimals)} {unit}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              Graduation (X = C·n/100)
            </div>
            <div className="text-sm font-mono font-bold text-cyan-300">
              {Number(divisions).toFixed(1)} / 100 div
            </div>
          </div>
        </div>

        {/* Accuracy Status Pill */}
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${statusBadge.cls}`}
        >
          {status === 'optimal' ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{statusBadge.text}</span>
        </div>

        {/* Interactive Calibre Selector */}
        {calibres.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1 text-slate-400 font-semibold">
                <Sliders className="w-3 h-3 text-cyan-400" />
                Calibre ({manualCalibre ? 'Manuel' : 'Auto'})
              </span>
              {!manualCalibre && (
                <button
                  type="button"
                  onClick={onEnableManualCalibre}
                  className="text-[10px] font-bold text-cyan-300 hover:underline"
                >
                  Passer en Manuel
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {calibres.map((cal) => {
                const active = Number(currentCal) === Number(cal);
                return (
                  <button
                    key={cal}
                    type="button"
                    onClick={() => {
                      if (!manualCalibre) onEnableManualCalibre();
                      onSelectCalibre(meterId, cal);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition ${
                      active
                        ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                        : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400'
                    }`}
                  >
                    {cal} {unit}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
