import React from 'react';
import {
  Cable,
  ChevronLeft,
  ChevronRight,
  Move,
  RotateCcw,
  ShieldCheck,
  Tag,
  Trash2,
  Unplug,
  X,
  Zap,
} from 'lucide-react';
import { formatTerminalName } from '../montages/instrumentCatalog.js';

export const WIRE_COLORS = [
  { id: 'red', hex: '#ef4444', label: 'Rouge' },
  { id: 'blue', hex: '#3b82f6', label: 'Bleu' },
  { id: 'orange', hex: '#f97316', label: 'Orange' },
  { id: 'purple', hex: '#a855f7', label: 'Violet' },
  { id: 'emerald', hex: '#10b981', label: 'Vert' },
  { id: 'cyan', hex: '#06b6d4', label: 'Cyan' },
  { id: 'yellow', hex: '#eab308', label: 'Jaune' },
  { id: 'black', hex: '#18181b', label: 'Noir (COM/GND)' },
];

/**
 * Floating bottom pill tool dock centered under the 3D bench.
 * Includes mobile-friendly Gauche / Centre / Droite camera pan pills, touch targets, and ARIA labels.
 */
export default function BottomToolDock({
  interactionMode,
  onChangeInteractionMode,
  activeWireColor,
  onChangeWireColor,
  cameraFocus,
  onChangeCameraFocus,
  showLabels,
  onToggleLabels,
  showCurrentFlow = false,
  onToggleCurrentFlow,
  practiceMode = false,
  onClearWires,
  onResetPositions,
  onVerifyMontage,
  wireCount,
  jumperCount = 0,
  selectedTerminal,
  onCancelSelection,
}) {
  const totalCount = wireCount + jumperCount;

  return (
    <div className="pointer-events-none absolute bottom-3 left-0 right-0 flex flex-col items-center gap-1.5 px-2 z-10">
      {/* Contextual wiring status pill */}
      {selectedTerminal && (
        <div className="pointer-events-auto flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500 text-slate-950 text-xs font-semibold shadow-lg max-w-full">
          <Cable className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            Départ : <strong className="font-mono">{formatTerminalName(selectedTerminal)}</strong> →
            Cliquez sur la borne cible
          </span>
          <button
            type="button"
            onClick={onCancelSelection}
            className="p-0.5 rounded-full hover:bg-amber-600/40 shrink-0"
            title="Annuler (Échap)"
            aria-label="Annuler la sélection de borne"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Floating Tool Dock */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-2xl sm:rounded-full bg-slate-950/95 border border-slate-700/90 shadow-2xl text-slate-100 max-w-full">
        {/* Wire / Move / Unplug mode switcher */}
        <div className="flex items-center rounded-full bg-slate-900 p-0.5 border border-slate-800">
          <button
            type="button"
            onClick={() => onChangeInteractionMode('wire')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition ${
              interactionMode === 'wire'
                ? 'bg-emerald-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Cable className="w-3.5 h-3.5" />
            Câbler
          </button>
          <button
            type="button"
            onClick={() => onChangeInteractionMode('move')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition ${
              interactionMode === 'move'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Move className="w-3.5 h-3.5" />
            Déplacer
          </button>
          <button
            type="button"
            onClick={() => onChangeInteractionMode('unplug')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition ${
              interactionMode === 'unplug'
                ? 'bg-red-500 text-white font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Unplug className="w-3.5 h-3.5" />
            Débrancher
          </button>
        </div>

        {/* Compact Vérifier pill for Trainer mode (especially handy on mobile) */}
        {onVerifyMontage && (
          <button
            type="button"
            onClick={onVerifyMontage}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow transition"
            title="Vérifier mon montage"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Vérifier
          </button>
        )}

        {/* Mobile / Quick Bench Pan: Gauche | Centre | Droite */}
        <div
          className="flex items-center rounded-full bg-slate-900 p-0.5 border border-slate-800"
          title="Déplacer la vue sur la paillasse (pratique sur téléphone)"
        >
          <button
            type="button"
            onClick={() => onChangeCameraFocus('left')}
            className={`flex items-center px-2 py-1 rounded-full text-[11px] font-semibold transition ${
              cameraFocus === 'left'
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Voir le côté gauche"
            aria-label="Vue côté gauche"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            G
          </button>
          <button
            type="button"
            onClick={() => onChangeCameraFocus('center')}
            className={`px-2 py-1 rounded-full text-[11px] font-semibold transition ${
              cameraFocus === 'center'
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Centrer la vue"
            aria-label="Vue centrée"
          >
            Centre
          </button>
          <button
            type="button"
            onClick={() => onChangeCameraFocus('right')}
            className={`flex items-center px-2 py-1 rounded-full text-[11px] font-semibold transition ${
              cameraFocus === 'right'
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Voir le côté droit"
            aria-label="Vue côté droit"
          >
            D
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 8 Distinct High-Contrast Wire Color Dots */}
        <div className="flex items-center gap-1.5 sm:gap-1 px-1" title="Couleur du prochain câble (rotation auto)">
          {WIRE_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              title={c.label}
              aria-label={`Couleur de fil : ${c.label}`}
              onClick={() => onChangeWireColor(c.hex)}
              className={`w-5 h-5 sm:w-4 sm:h-4 rounded-full border border-white/25 transition-transform ${
                activeWireColor === c.hex
                  ? 'scale-125 ring-2 ring-white ring-offset-1 ring-offset-slate-950'
                  : 'opacity-75 hover:opacity-100'
              }`}
              style={{ backgroundColor: c.hex }}
            />
          ))}
        </div>

        {/* Labels Toggle */}
        <button
          type="button"
          onClick={onToggleLabels}
          className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium border transition ${
            showLabels
              ? 'bg-slate-800 text-emerald-300 border-emerald-400/50'
              : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
          }`}
        >
          <Tag className="w-3.5 h-3.5" />
          Bornes
        </button>

        {/* Current Flow Toggle (OFF by default, locked in Mode Examen) */}
        {onToggleCurrentFlow && (
          <button
            type="button"
            onClick={onToggleCurrentFlow}
            disabled={practiceMode}
            title={
              practiceMode
                ? 'Indisponible en Mode Examen'
                : 'Afficher / masquer le sens du courant sur la carte mère'
            }
            className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium border transition disabled:opacity-40 disabled:cursor-not-allowed ${
              showCurrentFlow && !practiceMode
                ? 'bg-amber-500/20 text-amber-300 border-amber-400/60 shadow-sm'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            Courant
          </button>
        )}

        {/* Clear Wires & Jumpers */}
        <button
          type="button"
          onClick={onClearWires}
          disabled={totalCount === 0}
          className="flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-slate-900 hover:bg-red-950 text-slate-300 hover:text-red-300 border border-slate-800 disabled:opacity-40 transition"
          title="Effacer tous les câbles et pontets"
          aria-label="Effacer tous les câbles et pontets"
        >
          <Trash2 className="w-3.5 h-3.5" />
          ({totalCount})
        </button>

        {/* Reset Instrument Positions */}
        <button
          type="button"
          onClick={onResetPositions}
          className="p-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 transition"
          title="Réinitialiser la position des appareils"
          aria-label="Réinitialiser la position des appareils"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
