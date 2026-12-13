import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Crosshair,
  Eye,
  Power,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { formatJumperName, formatTerminalName } from '../montages/instrumentCatalog.js';

const CONFETTI_PIECES = [
  { left: '12%', delay: '0s', color: '#10b981' },
  { left: '22%', delay: '0.1s', color: '#06b6d4' },
  { left: '34%', delay: '0.05s', color: '#38bdf8' },
  { left: '46%', delay: '0.18s', color: '#34d399' },
  { left: '58%', delay: '0.08s', color: '#fbbf24' },
  { left: '70%', delay: '0.15s', color: '#22c55e' },
  { left: '82%', delay: '0.04s', color: '#38bdf8' },
  { left: '90%', delay: '0.12s', color: '#10b981' },
];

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

/**
 * Pure-CSS Screen-Edge Celebration & Fault Feedback Overlay.
 * Enforces Mode Examen by genericizing warning/fault specifics and hiding 1-click localization/removal.
 */
export default function VerificationOverlay({
  result,
  montage,
  sourceVoltage,
  wires,
  powerOn,
  practiceMode = false,
  onUnplugWire,
  onLocateWire,
  onLocateJumper,
  onToggleJumper,
  onShowStep,
  onTurnPowerOn,
  onOpenScope,
  onDismiss,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [focusBanner, setFocusBanner] = useState(null);
  useEffect(() => {
    setCollapsed(false);
    setFocusBanner(null);
  }, [result?.status, montage?.id]);

  if (!result) return null;

  const {
    status,
    errors = [],
    warnings = [],
    checklist = [],
    culpritWireIds = [],
    culpritJumperIds = [],
    warningCulpritWireIds = [],
  } = result;
  const targetV = montage?.targetVoltage ?? 12;
  const shownV = sourceVoltage > 0 ? sourceVoltage : targetV;
  const unit = getVoltageUnit(montage);

  const edgeShadow =
    status === 'valid'
      ? 'inset 0 0 85px 14px rgba(16, 185, 129, 0.62)'
      : status === 'danger'
      ? 'inset 0 0 95px 16px rgba(239, 68, 68, 0.68)'
      : status === 'warning'
      ? 'inset 0 0 80px 12px rgba(245, 158, 11, 0.58)'
      : 'inset 0 0 70px 10px rgba(56, 189, 248, 0.45)';

  const culpritWires = wires.filter((w) => culpritWireIds.includes(w.id));
  const warningWires = wires.filter((w) => warningCulpritWireIds.includes(w.id));
  const missingItems = checklist.filter((c) => !c.done);
  const missingJumpers = missingItems.filter((c) => c.type === 'jumper');
  const missingWires = missingItems.filter((c) => c.type !== 'jumper');
  const usesScope = Boolean(montage?.getInstruments?.()?.includes('oscillo_caltek'));

  if (collapsed && !practiceMode) {
    return (
      <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
        <div className="absolute top-3 left-1/2 -translate-x-1/2 w-[94%] max-w-lg pointer-events-auto">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/95 border border-cyan-400/70 px-3 py-2 shadow-2xl text-slate-100">
            <span className="text-xs font-semibold text-cyan-200 truncate">
              {focusBanner || 'Élément localisé sur la paillasse 3D'}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-200 text-[11px] font-bold transition"
              >
                <ChevronDown className="w-3 h-3" />
                Détails
              </button>
              <button
                type="button"
                onClick={onDismiss}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
                title="Fermer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {/* Screen-edge glowing vignette */}
      <div className="absolute inset-0 animate-edge-glow" style={{ boxShadow: edgeShadow }} />

      {/* Lightweight CSS confetti burst on valid celebration */}
      {status === 'valid' && (
        <div className="absolute top-0 left-0 right-0 h-32 overflow-hidden">
          {CONFETTI_PIECES.map((c, idx) => (
            <span
              key={idx}
              className="animate-confetti absolute top-2 w-2.5 h-2.5 rounded-sm"
              style={{
                left: c.left,
                backgroundColor: c.color,
                animationDelay: c.delay,
              }}
            />
          ))}
        </div>
      )}

      {/* Floating feedback card cleanly BELOW TopBar */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 w-[94%] max-w-lg max-h-[calc(100dvh-9.5rem)] overflow-y-auto overscroll-contain pointer-events-auto">
        {status === 'valid' && (
          <div className="rounded-2xl bg-emerald-950/95 border-2 border-emerald-400 p-3.5 shadow-2xl text-emerald-50">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-extrabold text-emerald-200">
                    Bravo ! Montage électriquement valide !
                  </h3>
                  <p className="text-xs text-emerald-100/90 mt-0.5">
                    {powerOn
                      ? usesScope
                        ? `Le circuit est sous tension (${shownV} ${unit}) : ouvre l’oscilloscope CALTEK pour observer les signaux.`
                        : practiceMode
                        ? `Le circuit est sous tension (${shownV} ${unit}) : lis les aiguilles en zoomant sur les appareils.`
                        : `Le circuit est sous tension (${shownV} ${unit}) : observe les aiguilles et les mesures à droite.`
                      : `Ton câblage est correct ! Tu peux maintenant mettre sous tension (${shownV} ${unit}).`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onDismiss}
                className="p-1 rounded-lg hover:bg-emerald-900 text-emerald-300"
                title="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-2.5 flex flex-wrap justify-end gap-2">
              {usesScope && onOpenScope && (
                <button
                  type="button"
                  onClick={() => {
                    if (!powerOn) onTurnPowerOn();
                    onOpenScope();
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition"
                >
                  <Activity className="w-3.5 h-3.5" />
                  Ouvrir Oscilloscope (CRT)
                </button>
              )}
              {!powerOn && (
                <button
                  type="button"
                  onClick={() => {
                    onTurnPowerOn();
                    onDismiss();
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition"
                >
                  <Power className="w-3.5 h-3.5" />
                  Mise sous tension ({shownV} {unit})
                </button>
              )}
            </div>
          </div>
        )}

        {status === 'warning' && (
          <div className="rounded-2xl bg-amber-950/95 border-2 border-amber-400 p-3.5 shadow-2xl text-amber-50 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-extrabold text-amber-200">
                    Montage presque parfait ({warnings.length} point{warnings.length > 1 ? 's' : ''} à corriger)
                  </h3>
                  {practiceMode ? (
                    <p className="text-xs text-amber-100/95 leading-snug">
                      Mode Examen : vérifie la polarité de tes appareils, tes pontets ou le code couleur de tes cordons.
                    </p>
                  ) : (
                    warnings.map((w) => (
                      <p key={w.code} className="text-xs text-amber-100/95 leading-snug">
                        <strong className="text-amber-300">{w.title} :</strong> {w.message}
                      </p>
                    ))
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onDismiss}
                className="p-1 rounded-lg hover:bg-amber-900 text-amber-300"
                title="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!practiceMode && warningWires.length > 0 && onLocateWire && (
              <div className="rounded-xl bg-amber-900/50 border border-amber-500/40 p-2 space-y-1.5">
                <div className="text-[11px] font-bold text-amber-200">
                  Câble(s) concerné(s) :
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {warningWires.map((w) => (
                    <div key={w.id} className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onLocateWire(w);
                          setFocusBanner(`⚠ ${formatTerminalName(w.from)} ⟷ ${formatTerminalName(w.to)}`);
                          setCollapsed(true);
                        }}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-100 text-[11px] font-semibold transition"
                      >
                        <Crosshair className="w-3 h-3 text-amber-300" />
                        Localiser : {formatTerminalName(w.from)} ⟷ {formatTerminalName(w.to)}
                      </button>
                      {onUnplugWire && (
                        <button
                          type="button"
                          onClick={() => onUnplugWire(w.id)}
                          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold transition"
                        >
                          <Trash2 className="w-3 h-3" />
                          Retirer
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(!powerOn || (usesScope && onOpenScope)) && (
              <div className="flex flex-wrap justify-end gap-2">
                {!powerOn && (
                  <button
                    type="button"
                    onClick={() => {
                      onTurnPowerOn();
                      onDismiss();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold transition"
                  >
                    <Power className="w-3.5 h-3.5" />
                    Mettre sous tension ({shownV} {unit})
                  </button>
                )}
                {usesScope && onOpenScope && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!powerOn) onTurnPowerOn();
                      onOpenScope();
                      onDismiss();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold transition"
                  >
                    Ouvrir Oscilloscope (CRT)
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {status === 'danger' && (
          <div className="rounded-2xl bg-red-950/95 border-2 border-red-500 p-3.5 shadow-2xl text-red-50 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-extrabold text-red-200">
                    Attention — Défaut critique détecté !
                  </h3>
                  {practiceMode ? (
                    <p className="text-xs text-red-100/95 leading-snug">
                      Mode Examen : {errors.length} erreur{errors.length > 1 ? 's' : ''} de sécurité (court-circuit, pontet interdit ou conflit de branchement). Inspecte ton montage avant de réalimenter.
                    </p>
                  ) : (
                    errors.map((err) => (
                      <p key={err.code} className="text-xs text-red-100/95 leading-snug">
                        <strong className="text-red-300">{err.title}</strong> — {err.message}
                      </p>
                    ))
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onDismiss}
                className="p-1 rounded-lg hover:bg-red-900 text-red-300"
                title="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!practiceMode && culpritWires.length > 0 && (
              <div className="rounded-xl bg-red-900/60 border border-red-500/50 p-2 space-y-1.5">
                <div className="text-[11px] font-bold text-red-200">
                  Câble(s) en cause (en rouge sur la paillasse) :
                </div>
                <div className="flex flex-col gap-1.5">
                  {culpritWires.map((w) => (
                    <div
                      key={w.id}
                      className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg bg-red-950/70 border border-red-500/40 px-2 py-1"
                    >
                      <span className="text-[11px] font-semibold text-red-100 truncate">
                        {formatTerminalName(w.from)} ⟷ {formatTerminalName(w.to)}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {onLocateWire && (
                          <button
                            type="button"
                            onClick={() => {
                              onLocateWire(w);
                              setFocusBanner(`⚠ Câble en cause : ${formatTerminalName(w.from)} ⟷ ${formatTerminalName(w.to)}`);
                              setCollapsed(true);
                            }}
                            className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-200 text-[10px] font-bold transition"
                          >
                            <Crosshair className="w-3 h-3" />
                            Localiser
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onUnplugWire(w.id)}
                          className="flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold transition"
                        >
                          <Trash2 className="w-3 h-3" />
                          Retirer
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!practiceMode && culpritJumperIds.length > 0 && (
              <div className="rounded-xl bg-red-900/60 border border-red-500/50 p-2 space-y-1.5">
                <div className="text-[11px] font-bold text-red-200">
                  Pontet(s) interdit(s) en cause (en rouge sur la carte) :
                </div>
                <div className="flex flex-col gap-1.5">
                  {culpritJumperIds.map((jKey) => (
                    <div
                      key={jKey}
                      className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg bg-red-950/70 border border-red-500/40 px-2 py-1"
                    >
                      <span className="text-[11px] font-mono font-semibold text-red-100">
                        {formatJumperName(jKey)}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {onLocateJumper && (
                          <button
                            type="button"
                            onClick={() => {
                              onLocateJumper(jKey);
                              setFocusBanner(`⚠ Pontet interdit : ${formatJumperName(jKey)}`);
                              setCollapsed(true);
                            }}
                            className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-200 text-[10px] font-bold transition"
                          >
                            <Crosshair className="w-3 h-3" />
                            Localiser
                          </button>
                        )}
                        {onToggleJumper && (
                          <button
                            type="button"
                            onClick={() => onToggleJumper(jKey, true)}
                            className="flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold transition"
                          >
                            <Trash2 className="w-3 h-3" />
                            Retirer pontet
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {status === 'incomplete' && (
          <div className="rounded-2xl bg-slate-950/95 border-2 border-cyan-400 p-3.5 shadow-2xl text-slate-100 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 flex-1 min-w-0">
                <AlertTriangle className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-cyan-200">
                    {practiceMode
                      ? missingJumpers.length > 0
                        ? `Montage incomplet (${missingWires.length} câble${missingWires.length > 1 ? 's' : ''} et ${missingJumpers.length} pontet${missingJumpers.length > 1 ? 's' : ''} manquant${missingItems.length > 1 ? 's' : ''})`
                        : `Montage incomplet (${missingWires.length} câble${missingWires.length > 1 ? 's' : ''} manquant${missingWires.length > 1 ? 's' : ''})`
                      : missingJumpers.length > 0
                        ? `Câblage incomplet (${missingJumpers.length} pontet${missingJumpers.length > 1 ? 's' : ''}, ${missingWires.length} câble${missingWires.length > 1 ? 's' : ''}) :`
                        : `Câblage incomplet (${missingWires.length} câble${missingWires.length > 1 ? 's' : ''}) :`}
                  </h3>
                  {practiceMode ? (
                    <p className="text-xs text-slate-300 mt-1">
                      Mode Examen actif : vérifie tes pontets et tes liaisons d&apos;après le Schéma Examen.
                      {warnings.length > 0 ? ` (${warnings.length} avertissement${warnings.length > 1 ? 's' : ''} détecté${warnings.length > 1 ? 's' : ''})` : ''}
                    </p>
                  ) : (
                    <>
                      <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
                        {[...missingJumpers, ...missingWires].map((item) => {
                          const isJumper = item.type === 'jumper';
                          return (
                            <li
                              key={item.id}
                              className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/90 border border-slate-800 px-2 py-1.5"
                            >
                              <span className="leading-snug flex-1 min-w-0">{item.label}</span>
                              <div className="flex items-center gap-1 shrink-0">
                                {isJumper ? (
                                  <>
                                    {onLocateJumper && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onLocateJumper(item.jumper);
                                          setFocusBanner(`Pontet manquant : ${item.label}`);
                                          setCollapsed(true);
                                        }}
                                        className="flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-200 text-[10px] font-bold transition"
                                      >
                                        <Eye className="w-3 h-3" />
                                        Voir
                                      </button>
                                    )}
                                    {onToggleJumper && (
                                      <button
                                        type="button"
                                        onClick={() => onToggleJumper(item.jumper, true)}
                                        className="px-2 py-0.5 rounded bg-orange-500 hover:bg-orange-400 text-slate-950 text-[10px] font-bold transition"
                                      >
                                        Fermer
                                      </button>
                                    )}
                                  </>
                                ) : (
                                  onShowStep && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onShowStep(item, true);
                                        setFocusBanner(`Câble manquant : ${item.label}`);
                                        setCollapsed(true);
                                      }}
                                      className="flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-200 text-[10px] font-bold transition"
                                    >
                                      <Eye className="w-3 h-3" />
                                      Voir
                                    </button>
                                  )
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                      {warnings.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {warnings.map((w) => (
                            <div key={w.code} className="rounded bg-amber-950/80 border border-amber-500/40 px-2 py-1 text-[11px] text-amber-200">
                              <strong>{w.title} :</strong> {w.message}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onDismiss}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white shrink-0"
                title="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
