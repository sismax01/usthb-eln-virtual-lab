import React from 'react';
import {
  Cable,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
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
 * Mobile-first floating bottom tool dock:
 * - Single horizontally scrollable row on phones (no multi-row wrapping covering the 3D bench).
 * - Collapsed 1-dot color cycler on mobile (<640px), full 8-dot palette on sm+.
 * - Includes Pavé toggle for MobileNavPad, Bornes toggle (bench instruments), and Courant toggle.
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
  showNavPad = false,
  onToggleNavPad,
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

  const activeColorMeta = WIRE_COLORS.find((c) => c.hex === activeWireColor) || WIRE_COLORS[0];
  const handleCycleColor = () => {
    const idx = WIRE_COLORS.findIndex((c) => c.hex === activeWireColor);
    const next = WIRE_COLORS[(idx + 1) % WIRE_COLORS.length];
    onChangeWireColor(next.hex);
  };

  return (
    <div className="pointer-events-none absolute bottom-2 sm:bottom-3 left-0 right-0 flex flex-col items-center gap-1.5 px-2 z-10 select-none">
      {/* Contextual wiring status pill */}
      {selectedTerminal && (
        <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500 text-slate-950 text-xs font-semibold shadow-lg max-w-full">
          <Cable className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            Départ : <strong className="font-mono">{formatTerminalName(selectedTerminal)}</strong> →
            Touchez la borne cible
          </span>
          <button
            type="button"
            onClick={onCancelSelection}
            className="p-1 rounded-full hover:bg-amber-600/40 shrink-0"
            title="Annuler (Échap)"
            aria-label="Annuler la sélection de borne"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Single-Row Scrollable Mobile Tool Dock */}
      <div className="pointer-events-auto flex flex-nowrap items-center gap-1.5 px-2 py-1.5 rounded-full bg-slate-950/95 border border-slate-700/90 shadow-2xl text-slate-100 max-w-full overflow-x-auto no-scrollbar">
        {/* Wire / Move / Unplug mode switcher */}
        <div className="flex items-center rounded-full bg-slate-900 p-0.5 border border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => onChangeInteractionMode('wire')}
            className={`flex items-center gap-1 px-2.5 py-1.5 sm:py-1 rounded-full text-xs font-medium transition ${
              interactionMode === 'wire'
                ? 'bg-emerald-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Câbler"
          >
            <Cable className="w-3.5 h-3.5" />
            <span>Câbler</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeInteractionMode('move')}
            className={`flex items-center gap-1 px-2.5 py-1.5 sm:py-1 rounded-full text-xs font-medium transition ${
              interactionMode === 'move'
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Déplacer un appareil"
          >
            <Move className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Déplacer</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeInteractionMode('unplug')}
            className={`flex items-center gap-1 px-2.5 py-1.5 sm:py-1 rounded-full text-xs font-medium transition ${
              interactionMode === 'unplug'
                ? 'bg-red-500 text-white font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Débrancher un fil"
          >
            <Unplug className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Débrancher</span>
          </button>
        </div>

        {/* Compact Vérifier pill for Trainer mode */}
        {onVerifyMontage && (
          <button
            type="button"
            onClick={onVerifyMontage}
            className="flex items-center gap-1 px-2.5 py-1.5 sm:py-1 rounded-full text-xs font-bold bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow transition shrink-0"
            title="Vérifier mon montage"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Vérifier</span>
          </button>
        )}

        {/* Mobile Collapsed 1-Dot Color Cycler (<640px) */}
        <button
          type="button"
          onClick={handleCycleColor}
          className="flex sm:hidden items-center gap-1.5 px-2 py-1.5 rounded-full bg-slate-900 border border-slate-700 text-[11px] font-semibold text-slate-200 shrink-0"
          title={`Couleur : ${activeColorMeta.label} (toucher pour changer)`}
          aria-label={`Changer la couleur du câble (${activeColorMeta.label})`}
        >
          <span
            className="w-4 h-4 rounded-full border-2 border-white/80 shrink-0"
            style={{ backgroundColor: activeColorMeta.hex }}
          />
        </button>

        {/* Desktop 8 High-Contrast Wire Color Dots (sm+) */}
        <div className="hidden sm:flex items-center gap-1 px-1 shrink-0" title="Couleur du prochain câble">
          {WIRE_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              title={c.label}
              aria-label={`Couleur de fil : ${c.label}`}
              onClick={() => onChangeWireColor(c.hex)}
              className={`w-4 h-4 rounded-full border border-white/25 transition-transform ${
                activeWireColor === c.hex
                  ? 'scale-125 ring-2 ring-white ring-offset-1 ring-offset-slate-950'
                  : 'opacity-75 hover:opacity-100'
              }`}
              style={{ backgroundColor: c.hex }}
            />
          ))}
        </div>

        {/* Quick Bench Pan: G | Centre | D (desktop & tablet) */}
        <div
          className="hidden md:flex items-center rounded-full bg-slate-900 p-0.5 border border-slate-800 shrink-0"
          title="Déplacer la vue sur la paillasse"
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

        {/* Pavé directionnel toggle (MobileNavPad) */}
        {onToggleNavPad && (
          <button
            type="button"
            onClick={onToggleNavPad}
            className={`flex items-center gap-1 px-2 py-1.5 sm:py-1 rounded-full text-xs font-medium border transition shrink-0 ${
              showNavPad
                ? 'bg-sky-500/20 text-sky-300 border-sky-400/60'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
            }`}
            title="Afficher/masquer le pavé de déplacement caméra"
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Pavé</span>
          </button>
        )}

        {/* Bornes Toggle (External bench instruments; MCM1/MCM3 use crisp white silkscreen) */}
        <button
          type="button"
          onClick={onToggleLabels}
          className={`flex items-center gap-1 px-2 py-1.5 sm:py-1 rounded-full text-xs font-medium border transition shrink-0 ${
            showLabels
              ? 'bg-slate-800 text-emerald-300 border-emerald-400/50'
              : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
          }`}
          title="Étiquettes des bornes des appareils externes (MCM1/MCM3 utilisent la sérigraphie blanche)"
        >
          <Tag className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Bornes</span>
        </button>

        {/* Current Flow Toggle */}
        {onToggleCurrentFlow && (
          <button
            type="button"
            onClick={onToggleCurrentFlow}
            disabled={practiceMode}
            title={
              practiceMode
                ? 'Indisponible en Mode Examen'
                : 'Visualiser le trajet réel du courant (actif quand le montage est valide et sous tension)'
            }
            className={`flex items-center gap-1 px-2 py-1.5 sm:py-1 rounded-full text-xs font-medium border transition shrink-0 ${
              practiceMode
                ? 'bg-slate-900 text-slate-600 border-slate-800 cursor-not-allowed opacity-50'
                : showCurrentFlow
                ? 'bg-amber-500/20 text-amber-300 border-amber-400/60'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Courant</span>
          </button>
        )}

        {/* Clear All Wires */}
        <button
          type="button"
          onClick={onClearWires}
          disabled={totalCount === 0}
          className="flex items-center gap-1 px-2 py-1.5 sm:py-1 rounded-full text-xs font-medium bg-slate-900 hover:bg-red-950/60 text-slate-300 hover:text-red-300 border border-slate-800 disabled:opacity-35 transition shrink-0"
          title="Effacer tous les câbles et pontets"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span className="font-mono text-[11px]">({wireCount})</span>
        </button>

        {/* Reset Positions */}
        <button
          type="button"
          onClick={onResetPositions}
          className="p-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 transition shrink-0"
          title="Réinitialiser la position des appareils et recentrer la vue"
          aria-label="Réinitialiser les positions"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
