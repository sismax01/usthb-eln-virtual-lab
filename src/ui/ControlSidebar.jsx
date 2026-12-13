import React from 'react';
import {
  Activity,
  AlertTriangle,
  Cable,
  CheckCircle2,
  Circle,
  Crosshair,
  ExternalLink,
  Eye,
  Gauge,
  Github,
  GraduationCap,
  Palette,
  Power,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  Wand2,
  X,
  ZoomIn,
} from 'lucide-react';
import SchemaCard from './SchemaCard.jsx';
import { formatJumperName, formatTerminalName } from '../montages/instrumentCatalog.js';
import { formatCalibreLabel } from '../engine/circuitSolver.js';

function getVoltageUnit(montage) {
  if (!montage) return 'V';
  if (
    montage.id === 'tp2_zener_xy' ||
    montage.id === 'tp2_mono_alternance' ||
    montage.id === 'tp2_pont_graetz'
  ) {
    return 'Vpp';
  }
  return 'V';
}

export default function ControlSidebar({
  montage,
  variant = 'default',
  sourceVoltage,
  onChangeSourceVoltage,
  powerOn,
  onTogglePower,
  wires,
  hoveredWireId,
  onHoverWire,
  onHoverChecklistStep,
  onHoverChecklistJumper,
  activeFocusStepId = null,
  onFocusStep,
  onLocateWire,
  onLocateJumper,
  onUnplugWire,
  jumpers,
  onToggleJumper,
  onAutoWire,
  onClearWires,
  onVerifyMontage,
  practiceMode,
  onTogglePracticeMode,
  strictColors,
  onToggleStrictColors,
  decadeR4,
  onChangeDecadeR4,
  decadeR3,
  onChangeDecadeR3,
  theveninOpenCircuit,
  onToggleTheveninOpenCircuit,
  baseCurrentUa,
  onChangeBaseCurrentUa,
  gbfAmplitudeMv,
  onChangeGbfAmplitudeMv,
  onOpenColorCode,
  manualCalibre,
  onToggleManualCalibre,
  focusedMeterId,
  onFocusMeter,
  validation,
  simulation,
}) {
  const checklist = validation?.checklist || [];
  const culpritWireIds = !practiceMode ? validation?.culpritWireIds || [] : [];
  const warningWireIds = !practiceMode ? validation?.warningCulpritWireIds || [] : [];
  const culpritJumperIds = !practiceMode ? validation?.culpritJumperIds || [] : [];
  const culpritWiresList = wires.filter((w) => culpritWireIds.includes(w.id));
  const warningWiresList = wires.filter((w) => warningWireIds.includes(w.id));
  const doneCount = checklist.filter((c) => c.done).length;
  const pct = checklist.length > 0 ? Math.round((doneCount / checklist.length) * 100) : 0;
  const voltageUnit = getVoltageUnit(montage);
  const activeInstruments = montage?.getInstruments?.(variant) || [];

  return (
    <aside className="w-full flex flex-col gap-3 p-3 text-slate-100">
      {/* 1. Primary Action Controls */}
      <section className="rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-2.5">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onAutoWire}
            disabled={practiceMode}
            className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 transition"
            title={practiceMode ? 'Désactivé en Mode Examen' : 'Câbler automatiquement la solution + pontets'}
          >
            <Wand2 className="w-3.5 h-3.5" />
            Auto-Montage
          </button>
          <button
            type="button"
            onClick={onVerifyMontage}
            className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition"
            title="Vérifier mon montage"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Vérifier
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onTogglePower}
            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold border transition ${
              powerOn
                ? 'bg-emerald-600/20 border-emerald-400 text-emerald-300'
                : 'bg-slate-950 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {powerOn ? 'Alim : ON' : 'Alim : OFF'}
          </button>
          <button
            type="button"
            onClick={onClearWires}
            disabled={wires.length === 0 && Object.values(jumpers || {}).filter(Boolean).length === 0}
            className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold bg-slate-950 hover:bg-red-950/60 border border-slate-800 text-slate-300 hover:text-red-300 disabled:opacity-40 transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Tout effacer
          </button>
        </div>

        {/* Mode Examen & Calibre Manuel */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onTogglePracticeMode}
            className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold border transition ${
              practiceMode
                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
            }`}
            title="Masque la checklist, les valeurs numériques et verrouille le calibre manuel"
          >
            <GraduationCap className="w-3.5 h-3.5" />
            {practiceMode ? 'Examen : ON' : 'Mode Examen'}
          </button>
          <button
            type="button"
            onClick={onToggleManualCalibre}
            disabled={practiceMode}
            className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold border disabled:opacity-60 disabled:cursor-not-allowed transition ${
              manualCalibre
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
            }`}
            title={
              practiceMode
                ? 'Calibre verrouillé en Manuel en Mode Examen'
                : 'Choisir manuellement les calibres des appareils analogiques'
            }
          >
            <Sliders className="w-3.5 h-3.5" />
            {manualCalibre ? 'Calibre : Man.' : 'Calibre : Auto'}
          </button>
        </div>

        {/* Source Voltage Slider + Quick Presets */}
        <div className="pt-1 border-t border-slate-800 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400 font-medium">
              {montage?.voltageLabel || 'Tension Source'}
            </span>
            <span className="font-mono font-bold text-emerald-300">
              {sourceVoltage} {voltageUnit}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={montage?.maxVoltage || 24}
            step={montage?.voltageStep || 0.5}
            value={sourceVoltage}
            onChange={(e) => onChangeSourceVoltage(Number(e.target.value))}
            className="w-full accent-emerald-400 cursor-pointer"
          />
          {montage?.voltagePresets && (
            <div className="flex items-center gap-1">
              {montage.voltagePresets.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => onChangeSourceVoltage(v)}
                  className={`flex-1 py-0.5 rounded text-[10px] font-mono font-bold border transition ${
                    sourceVoltage === v
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {v} {voltageUnit}
                </button>
              ))}
            </div>
          )}
          {/* TP1 Thévenin Decade Boxes R4 & R3 */}
          {montage?.id === 'tp1_thevenin' && (
            <div className="pt-2 border-t border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-orange-300 font-semibold">Boîtes PSY R4 + R3</span>
                <button
                  type="button"
                  onClick={onToggleTheveninOpenCircuit}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border transition ${
                    theveninOpenCircuit
                      ? 'bg-amber-500 text-slate-950 border-amber-300'
                      : 'bg-slate-950 text-slate-300 border-slate-700'
                  }`}
                >
                  {theveninOpenCircuit ? 'À vide (Uth)' : 'Chargé (R4+R3)'}
                </button>
              </div>
              {!theveninOpenCircuit && (
                <>
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>R4 (×1 kΩ)</span>
                    <span className="font-mono text-orange-300">{decadeR4} kΩ</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={decadeR4}
                    onChange={(e) => onChangeDecadeR4(Number(e.target.value))}
                    className="w-full accent-orange-400 cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>R3 (×100 Ω)</span>
                    <span className="font-mono text-orange-300">{decadeR3 * 100} Ω</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={decadeR3}
                    onChange={(e) => onChangeDecadeR3(Number(e.target.value))}
                    className="w-full accent-orange-400 cursor-pointer"
                  />
                </>
              )}
            </div>
          )}

          {/* TP3 Statique EC Base Current RV */}
          {montage?.id === 'tp3_statique_ec' && (
            <div className="pt-2 border-t border-slate-800 space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-cyan-300 font-medium">Potentiomètre RV (IB)</span>
                <span className="font-mono font-bold text-cyan-300">{baseCurrentUa} µA</span>
              </div>
              <input
                type="range"
                min={0}
                max={175}
                step={5}
                value={baseCurrentUa}
                onChange={(e) => onChangeBaseCurrentUa(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>
          )}

          {/* TP3 Amplificateur EC GBF Amplitude */}
          {montage?.id === 'tp3_amplificateur_ec' && (
            <div className="pt-2 border-t border-slate-800 space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-cyan-300 font-medium">GBF Ve crête (1 kHz)</span>
                <span className="font-mono font-bold text-cyan-300">{gbfAmplitudeMv} mV</span>
              </div>
              <input
                type="range"
                min={5}
                max={50}
                step={5}
                value={gbfAmplitudeMv}
                onChange={(e) => onChangeGbfAmplitudeMv(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>
          )}

          {/* Teacher's Wire Color Convention Coach Toggle */}
          <label className="pt-1.5 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
            <span>Respect strict couleurs (+ Rouge / − Noir)</span>
            <input
              type="checkbox"
              checked={Boolean(strictColors)}
              onChange={onToggleStrictColors}
              className="accent-emerald-400 cursor-pointer"
            />
          </label>
        </div>
      </section>

      {activeInstruments.includes('oscillo_caltek') && (
        <button
          type="button"
          onClick={() =>
            onFocusMeter &&
            onFocusMeter(focusedMeterId === 'oscillo_caltek' ? null : 'oscillo_caltek')
          }
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-xs font-bold transition"
        >
          <Activity className="w-4 h-4 text-emerald-400" />
          {focusedMeterId === 'oscillo_caltek'
            ? 'Fermer Écran Oscilloscope'
            : 'Ouvrir Oscilloscope (CRT Live)'}
        </button>
      )}

      {montage?.hasColorCodeTool && (
        <button
          type="button"
          onClick={onOpenColorCode}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-200 text-xs font-bold transition"
        >
          <Palette className="w-4 h-4 text-amber-400" />
          Décodeur Code Couleurs (R22)
        </button>
      )}

      {/* 2. Exact USTHB Exam ↔ Solution Schema Card */}
      <SchemaCard montage={montage} variant={variant} practiceMode={practiceMode} />

      {/* 3. Order-Independent Wire-by-Wire & Jumper Checklist */}
      <section className="rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
            Checklist de Câblage
          </h3>
          {!practiceMode && (
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                validation?.status === 'valid'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : validation?.status === 'danger'
                  ? 'bg-red-500/20 text-red-300'
                  : validation?.status === 'warning'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {doneCount}/{checklist.length} ({pct}%)
            </span>
          )}
        </div>

        {/* Critical Error Banner (hidden in Mode Examen until Vérifier is clicked) */}
        {!practiceMode && validation?.errors?.length > 0 && (
          <div className="rounded-lg bg-red-950/80 border border-red-500/60 p-2 space-y-1.5">
            {validation.errors.map((err) => (
              <div key={err.code} className="flex items-start gap-1.5 text-[11px] text-red-200">
                <ShieldAlert className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-red-300">{err.title} :</strong> {err.message}
                </div>
              </div>
            ))}
            {(culpritWiresList.length > 0 || culpritJumperIds.length > 0) && (
              <div className="flex flex-wrap gap-1 pt-1 border-t border-red-500/30">
                {culpritWiresList.map((cw) => (
                  <div key={cw.id} className="flex items-center gap-1 max-w-full">
                    <button
                      type="button"
                      onClick={() => onLocateWire && onLocateWire(cw)}
                      className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-600/30 hover:bg-red-600/50 border border-red-400/50 text-[10px] font-semibold text-red-100 truncate"
                    >
                      <Crosshair className="w-3 h-3 text-cyan-300 shrink-0" />
                      <span className="truncate">{formatTerminalName(cw.from)} ⟷ {formatTerminalName(cw.to)}</span>
                    </button>
                    {onUnplugWire && (
                      <button
                        type="button"
                        onClick={() => onUnplugWire(cw.id)}
                        className="px-1.5 py-0.5 rounded bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold shrink-0"
                        title="Retirer ce câble"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
                {culpritJumperIds.map((jk) => (
                  <div key={jk} className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onLocateJumper && onLocateJumper(jk)}
                      className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-600/30 hover:bg-red-600/50 border border-red-400/50 text-[10px] font-mono font-semibold text-red-100"
                    >
                      <Crosshair className="w-3 h-3 text-cyan-300" />
                      {formatJumperName(jk)}
                    </button>
                    {onToggleJumper && (
                      <button
                        type="button"
                        onClick={() => onToggleJumper(jk, true)}
                        className="px-1.5 py-0.5 rounded bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold"
                        title="Retirer ce pontet"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Warning Banner (hidden in Mode Examen until Vérifier is clicked) */}
        {!practiceMode && validation?.warnings?.length > 0 && (
          <div className="rounded-lg bg-amber-950/70 border border-amber-500/50 p-2 space-y-1.5">
            {validation.warnings.map((w) => (
              <div key={w.code} className="flex items-start gap-1.5 text-[11px] text-amber-200">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-amber-300">{w.title} :</strong> {w.message}
                </div>
              </div>
            ))}
            {warningWiresList.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1 border-t border-amber-500/30">
                {warningWiresList.map((ww) => (
                  <div key={ww.id} className="flex items-center gap-1 max-w-full">
                    <button
                      type="button"
                      onClick={() => onLocateWire && onLocateWire(ww)}
                      className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-[10px] font-semibold text-amber-100 truncate"
                    >
                      <Crosshair className="w-3 h-3 text-amber-300 shrink-0" />
                      <span className="truncate">{formatTerminalName(ww.from)} ⟷ {formatTerminalName(ww.to)}</span>
                    </button>
                    {onUnplugWire && (
                      <button
                        type="button"
                        onClick={() => onUnplugWire(ww.id)}
                        className="px-1.5 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 text-[10px] font-bold shrink-0"
                        title="Retirer ce câble"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {practiceMode ? (
          <div className="rounded-lg bg-amber-950/40 border border-amber-500/40 p-2.5 text-[11px] text-amber-200/90 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              <strong>Mode Examen actif :</strong> la checklist, les valeurs numériques et le schéma solution sont masqués. Suis le{' '}
              <em>Schéma Examen</em> ci-dessus, règle tes calibres puis clique sur <strong>Vérifier</strong>.
            </span>
          </div>
        ) : (
          <>
            {/* Progress bar */}
            <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-400">
              Survole ou touche une étape pour la localiser en 3D.
            </p>

            <ul className="space-y-1 sm:max-h-52 sm:overflow-y-auto pr-0.5">
              {checklist.map((item) => {
                const isJumper = item.type === 'jumper';
                const isFocused = activeFocusStepId === item.id;
                return (
                  <li
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onMouseEnter={() => {
                      if (activeFocusStepId) return;
                      if (isJumper) {
                        if (onHoverChecklistJumper) onHoverChecklistJumper(item.jumper);
                      } else if (onHoverChecklistStep) {
                        onHoverChecklistStep([item.a, item.b]);
                      }
                    }}
                    onMouseLeave={() => {
                      if (!activeFocusStepId) {
                        if (onHoverChecklistStep) onHoverChecklistStep([]);
                        if (onHoverChecklistJumper) onHoverChecklistJumper(null);
                      }
                    }}
                    onClick={() => {
                      if (isJumper) {
                        if (onToggleJumper) onToggleJumper(item.jumper, true);
                      } else if (onFocusStep) {
                        onFocusStep(item);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (isJumper) {
                          if (onToggleJumper) onToggleJumper(item.jumper, true);
                        } else if (onFocusStep) {
                          onFocusStep(item);
                        }
                      }
                    }}
                    className={`flex items-start gap-2 px-2 py-1.5 rounded-lg border text-[11px] cursor-pointer transition focus:outline-none focus:ring-1 focus:ring-cyan-400 ${
                      isFocused
                        ? 'bg-cyan-950/60 border-cyan-400 text-cyan-100'
                        : item.done
                        ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200 hover:border-emerald-400/70'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-cyan-500/60'
                    }`}
                  >
                    {item.done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-slate-600 shrink-0 mt-0.5" />
                    )}
                    <span className="leading-snug flex-1">{item.label}</span>
                    {isJumper ? (
                      <div className="flex items-center gap-1 shrink-0">
                        {onLocateJumper && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onLocateJumper(item.jumper);
                            }}
                            className="p-0.5 rounded bg-slate-800 hover:bg-cyan-600/40 text-cyan-300"
                            title="Localiser le pontet en 3D"
                            aria-label="Localiser le pontet"
                          >
                            <Crosshair className="w-3 h-3" />
                          </button>
                        )}
                        <span
                          className={`px-1 py-0.5 rounded text-[9px] font-mono font-bold ${
                            jumpers?.[item.jumper]
                              ? 'bg-orange-500 text-slate-950'
                              : 'bg-slate-800 text-orange-300'
                          }`}
                        >
                          Pontet
                        </span>
                      </div>
                    ) : (
                      <Eye className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${isFocused ? 'text-cyan-300' : 'text-slate-500'}`} />
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      {/* 4. Live Meter Readouts (Click to Zoom Camera + Calibre HUD) */}
      {simulation?.readings?.length > 0 && (
        <section className="rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-2">
          <div className="flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-cyan-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              {practiceMode ? 'Appareils de Mesure' : 'Lectures en Direct'}
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {simulation.readings.map((m) => {
              const isOverload = m.status === 'overload';
              const isReversed = m.status === 'reversed';
              const isIdle = m.status === 'idle';
              const base = m.baseType || m.id.split('#')[0];
              const calText = formatCalibreLabel(base, m.calibre, m.unit);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onFocusMeter && onFocusMeter(focusedMeterId === m.id ? null : m.id)}
                  className={`text-left p-2 rounded-lg border transition ${
                    isOverload
                      ? 'bg-red-950/60 border-red-500/70'
                      : focusedMeterId === m.id
                      ? 'bg-cyan-950/50 border-cyan-400'
                      : 'bg-slate-950 border-slate-800 hover:border-cyan-500/50'
                  }`}
                  title="Cliquer pour zoomer sur l'appareil"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] text-slate-400 truncate">{m.label}</span>
                    <ZoomIn className="w-3 h-3 text-cyan-400 shrink-0" />
                  </div>
                  <div
                    className={`text-sm font-mono font-extrabold mt-0.5 ${
                      isOverload
                        ? 'text-red-400'
                        : isReversed
                        ? 'text-amber-300'
                        : isIdle
                        ? 'text-slate-500'
                        : practiceMode
                        ? 'text-amber-200 text-xs'
                        : 'text-emerald-300'
                    }`}
                  >
                    {isOverload
                      ? 'SURCHARGE (OL)'
                      : isIdle
                      ? 'Inactif'
                      : practiceMode
                      ? 'Lire cadran'
                      : `${Number(m.value).toFixed(m.unit === 'µA' ? 1 : 2)} ${m.unit}`}
                  </div>
                  <div className="flex items-center justify-between text-[9px] font-mono text-slate-500">
                    <span>Cal. {calText}</span>
                    {isReversed && <span className="text-amber-400 font-bold">Inversé</span>}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 4b. Live Physics Summary (hidden in Mode Examen) */}
      {!practiceMode && simulation?.summary?.length > 0 && (
        <section className="rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-1.5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            Grandeurs Calculées
          </h3>
          <div className="space-y-1">
            {simulation.summary.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between text-[11px] px-2 py-1 rounded-lg bg-slate-950 border border-slate-800"
              >
                <span className="text-slate-400">{row.label}</span>
                <span className="font-mono font-bold text-cyan-300">{row.value}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. Connected Wires List */}
      <section className="rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-2">
        <div className="flex items-center gap-1.5">
          <Cable className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
            Câbles Branchés ({wires.length})
          </h3>
        </div>
        {wires.length === 0 ? (
          <p className="text-[11px] text-slate-500 italic">
            Clique sur une borne puis sur la borne cible pour poser un câble.
          </p>
        ) : (
          <ul className="space-y-1 sm:max-h-32 sm:overflow-y-auto pr-0.5">
            {wires.map((w) => {
              const isCulprit = culpritWireIds.includes(w.id);
              const isWarnWire = !isCulprit && warningWireIds.includes(w.id);
              return (
                <li
                  key={w.id}
                  onMouseEnter={() => onHoverWire && onHoverWire(w.id)}
                  onMouseLeave={() => onHoverWire && onHoverWire(null)}
                  className={`flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg border text-[11px] ${
                    isCulprit
                      ? 'bg-red-950/60 border-red-500/70 text-red-100'
                      : isWarnWire
                      ? 'bg-amber-950/60 border-amber-500/60 text-amber-100'
                      : hoveredWireId === w.id
                      ? 'bg-slate-800 border-emerald-400/70 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25"
                      style={{ backgroundColor: isCulprit ? '#ef4444' : w.color }}
                    />
                    <span className="truncate">
                      {isCulprit ? '⚠ ' : ''}{formatTerminalName(w.from)} ⟷ {formatTerminalName(w.to)}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {onLocateWire && (
                      <button
                        type="button"
                        onClick={() => onLocateWire(w)}
                        className="p-0.5 rounded hover:bg-cyan-500/20 text-slate-400 hover:text-cyan-300"
                        title="Localiser en 3D"
                        aria-label="Localiser ce câble"
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onUnplugWire && onUnplugWire(w.id)}
                      className="p-0.5 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400"
                      title="Débrancher"
                      aria-label="Débrancher ce câble"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 6. Creator Footer */}
      <footer className="pt-1 pb-2">
        <a
          href="https://github.com/sismax01"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-emerald-400/60 text-[11px] text-slate-300 hover:text-white transition"
        >
          <span className="flex items-center gap-2 font-semibold">
            <Github className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Créé par <strong className="text-emerald-300">SISMAX</strong> · @sismax01
            </span>
          </span>
          <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </a>
      </footer>
    </aside>
  );
}
