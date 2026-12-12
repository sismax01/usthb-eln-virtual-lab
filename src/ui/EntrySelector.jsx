import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Boxes, Sparkles, X } from 'lucide-react';
import { MONTAGE_GROUPS, MONTAGES_LIST } from '../montages/montagesRegistry.js';
import { INSTRUMENT_LIST } from '../montages/instrumentCatalog.js';

const ACCENT_MAP = {
  emerald: {
    border: 'border-emerald-500/40 hover:border-emerald-400',
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
    btn: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
  },
  cyan: {
    border: 'border-cyan-500/40 hover:border-cyan-400',
    badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40',
    btn: 'bg-cyan-500 hover:bg-cyan-400 text-slate-950',
  },
  violet: {
    border: 'border-violet-500/40 hover:border-violet-400',
    badge: 'bg-violet-500/20 text-violet-300 border-violet-400/40',
    btn: 'bg-violet-500 hover:bg-violet-400 text-white',
  },
};

export default function EntrySelector({
  currentMontageId,
  currentVariant = null,
  activeTab = 'trainer',
  onSelectMontage,
  onOpenSandbox,
  onClose,
  canClose = false,
  practiceMode = false,
}) {
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [pickedVariants, setPickedVariants] = useState({});

  const groupMeta = MONTAGE_GROUPS.find((g) => g.id === selectedGroup);
  const groupMontages = selectedGroup
    ? MONTAGES_LIST.filter((m) => m.group === selectedGroup)
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-2.5 sm:p-4"
      onClick={() => canClose && onClose && onClose()}
    >
      <div
        className="w-full max-w-3xl max-h-[94dvh] flex flex-col rounded-2xl sm:rounded-3xl bg-slate-900 border border-slate-700/90 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 bg-gradient-to-r from-slate-950 via-slate-900 to-emerald-950/40 border-b border-slate-800">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center shrink-0">
              <img src="/logo.png" alt="USTHB TP ELN" className="w-6 h-6 sm:w-7 sm:h-7 object-contain shrink-0" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-lg font-extrabold text-white tracking-tight truncate">
                USTHB L2 Automatique — TP Électronique 1
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Labo Virtuel 3D · 9 Montages Officiels (TP1–TP3) &amp; Sandbox
              </p>
            </div>
          </div>
          {canClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition shrink-0"
              title="Fermer"
              aria-label="Fermer le sélecteur de TP"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {!selectedGroup ? (
            <div className="p-3.5 sm:p-6 space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Étape 1 — Choisis ta séance de TP
                </span>
                <span className="text-[11px] text-slate-400">{INSTRUMENT_LIST.length} appareils réels</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                {MONTAGE_GROUPS.map((g) => {
                  const count = MONTAGES_LIST.filter((m) => m.group === g.id).length;
                  const style = ACCENT_MAP[g.accent] || ACCENT_MAP.emerald;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGroup(g.id)}
                      className={`group text-left rounded-2xl bg-slate-950/95 border p-3 sm:p-4 transition flex flex-col justify-between gap-2.5 ${style.border}`}
                    >
                      <div className="space-y-1.5 sm:space-y-2">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${style.badge}`}
                          >
                            {g.badge}
                          </span>
                          <span className="text-[10px] sm:text-[11px] font-mono text-slate-400">
                            {count} TP
                          </span>
                        </div>
                        <h2 className="text-xs sm:text-sm font-bold text-white group-hover:text-emerald-300 transition leading-snug">
                          {g.title}
                        </h2>
                        <p className="text-[11px] sm:text-xs text-slate-400 leading-snug line-clamp-2 sm:line-clamp-none">
                          {g.subtitle}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-slate-300 group-hover:text-white">
                        <span>Explorer</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </button>
                  );
                })}

                {/* Compact Sandbox card on mobile 2x2 grid */}
                <button
                  type="button"
                  onClick={onOpenSandbox}
                  className="sm:hidden group text-left rounded-2xl bg-slate-950/95 border border-cyan-500/40 hover:border-cyan-400 p-3 transition flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-cyan-500/20 text-cyan-300 border-cyan-400/40">
                        Libre
                      </span>
                      <Boxes className="w-3.5 h-3.5 text-cyan-400" />
                    </div>
                    <h2 className="text-xs font-bold text-white leading-snug">Mode Sandbox</h2>
                    <p className="text-[11px] text-slate-400 leading-snug line-clamp-2">
                      Câble librement tous les appareils USTHB.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-cyan-300">
                    <span>Ouvrir</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              </div>

              {/* Desktop full-width Sandbox CTA */}
              <button
                type="button"
                onClick={onOpenSandbox}
                className="hidden sm:flex w-full items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-slate-950/80 hover:bg-slate-800/80 border border-slate-800 hover:border-cyan-400/50 transition text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center shrink-0">
                    <Boxes className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white flex items-center gap-1.5">
                      Mode Libre (Sandbox)
                      <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                    </div>
                    <p className="text-xs text-slate-400">
                      Pose librement n&apos;importe lequel des {INSTRUMENT_LIST.length} appareils (MCM1, MCM3, Platine BJT, CALTEK, GBF...) et câble à volonté.
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-cyan-400 shrink-0" />
              </button>
            </div>
          ) : (
            <div className="p-3.5 sm:p-6 space-y-3 sm:space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedGroup(null)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Retour aux TP
                </button>
                <span className="text-xs font-bold text-emerald-300">
                  {groupMeta?.badge} — {groupMeta?.title}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                {groupMontages.map((m) => {
                  const style = ACCENT_MAP[groupMeta?.accent || 'emerald'];
                  const chosenVar =
                    pickedVariants[m.id] ||
                    (m.id === currentMontageId && currentVariant ? currentVariant : m.defaultVariant);
                  const isActive = activeTab === 'trainer' && currentMontageId === m.id;
                  return (
                    <div
                      key={m.id}
                      className={`rounded-2xl bg-slate-950/95 border p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 ${
                        isActive ? 'border-emerald-400 ring-1 ring-emerald-400/40' : 'border-slate-800'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${style.badge}`}
                          >
                            {m.code}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {m.getInstruments(chosenVar).length} appareils
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-white">{m.title}</h3>
                        {!practiceMode && (
                          <p className="text-xs text-slate-400 leading-snug">{m.shortDesc}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        {m.variants && (
                          <select
                            value={chosenVar}
                            onChange={(e) =>
                              setPickedVariants((prev) => ({ ...prev, [m.id]: e.target.value }))
                            }
                            aria-label={`Variante pour ${m.title}`}
                            className="flex-1 min-w-0 px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-emerald-400"
                          >
                            {m.variants.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.label}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => onSelectMontage(m.id, chosenVar)}
                          className={`px-4 py-2 rounded-xl text-xs font-bold transition shrink-0 ${
                            m.variants ? '' : 'w-full'
                          } ${style.btn}`}
                        >
                          Ouvrir
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
