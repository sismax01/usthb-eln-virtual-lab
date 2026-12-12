import React from 'react';
import { AlertTriangle, CheckCircle2, Gauge, Power, Sliders, X } from 'lucide-react';
import { METER_CALIBRES, formatCalibreLabel } from '../engine/circuitSolver.js';

/**
 * Floating Zoom-to-Meter HUD docked top-left so the zoomed 3D analog dial stays unobstructed.
 * Shows real dual-scale divisions (N=100/30 PHYWE, N=150/30 GANZ, direct ±150µA/±25mA Jinling),
 * live exam formula, SURCHARGE (OL) masking, Auto↔Manuel toggle, and Mode Examen masking.
 */
export default function MeterZoomHUD({
  meterId,
  meterStatus,
  powerOn = false,
  practiceMode = false,
  onTurnPowerOn,
  manualCalibre,
  onSelectCalibre,
  onToggleManualCalibre,
  onExitZoom,
}) {
  if (!meterId || !meterStatus) return null;

  const base = meterId.split('#')[0];
  const calibres = meterStatus.calibres || METER_CALIBRES[base] || [];
  const unit = meterStatus.unit || 'V';
  const title = meterStatus.label || meterId;
  const currentCal = meterStatus.calibre;
  const recommendedCal = meterStatus.recommendedCalibre;
  const divisions = meterStatus.divisions ?? meterStatus.graduations ?? 0;
  const scaleMax = meterStatus.scaleMax ?? 100;
  const percentFS = meterStatus.percentFS ?? 0;
  const value = meterStatus.value ?? 0;
  const status = meterStatus.status || 'idle';
  const formulaText = meterStatus.formulaText || '';
  const decimals = unit === 'µA' ? 1 : 2;
  const isLowestCal = calibres.indexOf(currentCal) === 0;
  const canLowerCal = !isLowestCal && recommendedCal != null && Number(recommendedCal) < Number(currentCal);
  const isOverload = status === 'overload';
  const isIdle = status === 'idle';
  const isJinling = base === 'galvano_jinling';

  const scaleLabel = isJinling
    ? `Échelle ±${scaleMax} ${scaleMax === 25 ? 'mA' : 'µA'}`
    : `Échelle N = ${scaleMax}`;

  const divDisplay = Math.abs(divisions) > 0 && Math.abs(divisions) < 1
    ? Number(divisions).toFixed(2)
    : Number(divisions).toFixed(1);

  let statusBadge;
  if (isOverload) {
    statusBadge = {
      cls: 'bg-red-500/20 text-red-300 border-red-400/60',
      text: 'SURCHARGE (OL) — Augmenter le calibre !',
    };
  } else if (status === 'reversed') {
    statusBadge = {
      cls: 'bg-amber-500/20 text-amber-300 border-amber-400/50',
      text: 'Polarité inversée — Inverser + et COM',
    };
  } else if (status === 'zero') {
    statusBadge = {
      cls: 'bg-slate-800 text-cyan-200 border-cyan-500/40',
      text: 'Courant / Tension nulle (0.0)',
    };
  } else if (status === 'low') {
    statusBadge = practiceMode
      ? {
          cls: 'bg-slate-800 text-slate-200 border-slate-600',
          text: 'Déviation faible — lire sur le cadran',
        }
      : canLowerCal
      ? {
          cls: 'bg-amber-500/20 text-amber-300 border-amber-400/50',
          text: `Déviation < 20% (${percentFS}%) — Baisser le calibre`,
        }
      : {
          cls: 'bg-slate-800 text-slate-200 border-slate-600',
          text: `Déviation faible (${percentFS}% · calibre adapté)`,
        };
  } else if (status === 'optimal') {
    statusBadge = {
      cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50',
      text: practiceMode ? 'Aiguille en zone de lecture' : `Zone optimale (${percentFS}% pleine échelle)`,
    };
  } else {
    statusBadge = {
      cls: 'bg-slate-800 text-slate-300 border-slate-700',
      text: powerOn ? 'Câblage incomplet / Circuit ouvert' : 'Hors tension (Alim OFF)',
    };
  }

  return (
    <div className="pointer-events-none absolute top-2 sm:top-3 left-2.5 sm:left-3 z-20 w-[calc(100%-1.25rem)] max-w-[310px]">
      <div className="pointer-events-auto max-h-[calc(100dvh-8.5rem)] overflow-y-auto overscroll-contain rounded-2xl bg-slate-950/95 border border-cyan-500/50 shadow-2xl p-3 text-slate-100 space-y-2.5">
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

        {/* Live Reading + Dual-Scale Divisions */}
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
            isOverload
              ? 'bg-red-950/60 border-red-500/60'
              : 'bg-slate-900 border-slate-800'
          }`}
        >
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Lecture</div>
            <div
              className={`text-lg font-mono font-extrabold ${
                isOverload
                  ? 'text-red-400'
                  : isIdle
                  ? 'text-slate-500'
                  : practiceMode
                  ? 'text-amber-300 text-sm'
                  : 'text-emerald-300'
              }`}
            >
              {isOverload
                ? 'OL (Surcharge)'
                : isIdle
                ? 'Inactif'
                : practiceMode
                ? 'Lire sur le cadran'
                : `${Number(value).toFixed(decimals)} ${unit}`}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">{scaleLabel}</div>
            <div className="text-sm font-mono font-bold text-cyan-300">
              {isOverload
                ? `> ${scaleMax}`
                : isIdle
                ? '—'
                : practiceMode
                ? 'Mode Examen'
                : `${divDisplay} / ${scaleMax} div`}
            </div>
          </div>
        </div>

        {/* Live Exam Formula Bar (hidden in Mode Examen) */}
        {!practiceMode && formulaText && !isOverload && !isIdle && (
          <div className="rounded-lg bg-slate-900/90 border border-slate-800 px-2.5 py-1.5 text-[10px] font-mono text-cyan-200 leading-snug">
            {formulaText}
          </div>
        )}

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

        {/* 1-Click Power On if Alim OFF */}
        {!powerOn && onTurnPowerOn && (
          <button
            type="button"
            onClick={onTurnPowerOn}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition"
          >
            <Power className="w-3.5 h-3.5" />
            Allumer l&apos;alim
          </button>
        )}

        {/* Interactive Calibre Selector */}
        {calibres.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1 text-slate-400 font-semibold">
                <Sliders className="w-3 h-3 text-cyan-400" />
                Calibre ({manualCalibre ? 'Manuel' : 'Auto'})
              </span>
              {onToggleManualCalibre && !practiceMode && (
                <button
                  type="button"
                  onClick={onToggleManualCalibre}
                  className="text-[10px] font-bold text-cyan-300 hover:underline"
                >
                  {manualCalibre ? 'Revenir en Auto' : 'Passer en Manuel'}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {calibres.map((cal) => {
                const active = Number(currentCal) === Number(cal);
                const isOptimal =
                  !practiceMode && !isIdle && Number(recommendedCal) === Number(cal);
                return (
                  <button
                    key={cal}
                    type="button"
                    onClick={() => onSelectCalibre(meterId, cal)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold border transition ${
                      active
                        ? isOverload
                          ? 'bg-red-500 text-white border-red-300'
                          : 'bg-cyan-500 text-slate-950 border-cyan-300'
                        : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400'
                    }`}
                  >
                    {formatCalibreLabel(base, cal, unit)}
                    {isOptimal ? ' ★' : ''}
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
