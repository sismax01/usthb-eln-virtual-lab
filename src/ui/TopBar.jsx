import React from 'react';
import {
  Boxes,
  ChevronDown,
  Eye,
  LayoutGrid,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';

/**
 * Slim floating translucent top pill bar over the 3D canvas (zero wasted black header space).
 */
export default function TopBar({
  activeTab,
  onChangeTab,
  montage,
  variant,
  onChangeVariant,
  onOpenSelector,
  cameraMode,
  onChangeCameraMode,
  sidebarOpen,
  onToggleSidebar,
}) {
  return (
    <header className="pointer-events-none absolute top-3 left-0 right-0 z-20 flex justify-center px-2">
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-2xl sm:rounded-full bg-slate-950/95 border border-slate-700/80 shadow-2xl text-slate-100 max-w-full">
        {/* Brand pill */}
        <button
          type="button"
          onClick={onOpenSelector}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/25 transition"
          title="Choisir un TP"
        >
          <img src="/logo.png" alt="USTHB TP ELN" className="w-4 h-4 object-contain shrink-0" />
          <span className="text-xs font-extrabold tracking-wide">USTHB · TP ELN</span>
        </button>

        {/* Active Montage Picker */}
        {activeTab === 'trainer' && montage && (
          <button
            type="button"
            onClick={onOpenSelector}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-100 transition max-w-[180px] sm:max-w-[300px]"
            title="Changer de montage"
          >
            <span className="px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 text-[10px] font-mono font-bold shrink-0">
              {montage.code}
            </span>
            <span className="truncate">{montage.title}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>
        )}

        {/* Optional Variant Selector (e.g., TP2 Filter Cap or TP3 CE) */}
        {activeTab === 'trainer' && montage?.variants && (
          <select
            value={variant}
            onChange={(e) => onChangeVariant(e.target.value)}
            aria-label="Variante du montage"
            className="max-w-[145px] sm:max-w-[210px] truncate px-2.5 py-1 rounded-full bg-slate-900 border border-emerald-500/40 text-xs font-semibold text-emerald-300 focus:outline-none focus:border-emerald-400 cursor-pointer"
            title="Variante du montage"
          >
            {montage.variants.map((v) => (
              <option key={v.id} value={v.id} className="bg-slate-900 text-slate-100">
                {v.label}
              </option>
            ))}
          </select>
        )}

        {/* Trainer / Sandbox Switch */}
        <button
          type="button"
          onClick={() => onChangeTab(activeTab === 'sandbox' ? 'trainer' : 'sandbox')}
          className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
            activeTab === 'sandbox'
              ? 'bg-emerald-500 text-slate-950 border-emerald-400'
              : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
          }`}
          title={
            activeTab === 'sandbox'
              ? 'Retourner au Mode TP Guidé'
              : 'Basculer en Mode Libre (Sandbox)'
          }
          aria-label={activeTab === 'sandbox' ? 'Mode TP Guidé' : 'Mode Libre Sandbox'}
        >
          <Boxes className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Sandbox</span>
        </button>

        {/* Camera 3D / Vue Haut Toggle */}
        <div className="flex items-center rounded-full bg-slate-900 p-0.5 border border-slate-800">
          <button
            type="button"
            onClick={() => onChangeCameraMode('orbit')}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold transition ${
              cameraMode === 'orbit'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Eye className="w-3 h-3" />
            3D
          </button>
          <button
            type="button"
            onClick={() => onChangeCameraMode('top')}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold transition ${
              cameraMode === 'top'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3 h-3" />
            Haut
          </button>
        </div>

        {/* Right Sidebar Toggle */}
        <button
          type="button"
          onClick={onToggleSidebar}
          className="p-1.5 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition"
          title={sidebarOpen ? 'Masquer le panneau latéral' : 'Afficher le panneau latéral'}
          aria-label={sidebarOpen ? 'Masquer le panneau latéral' : 'Afficher le panneau latéral'}
        >
          {sidebarOpen ? (
            <PanelRightClose className="w-3.5 h-3.5" />
          ) : (
            <PanelRightOpen className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
    </header>
  );
}
