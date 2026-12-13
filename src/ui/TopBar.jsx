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
 * Docked single-row responsive top bar (matches ELT Mobile v3 parity).
 * Never wraps or overlaps the 3D canvas on phones; keeps all controls reachable in one row.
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
    <header className="shrink-0 h-11 sm:h-12 w-full bg-slate-950 border-b border-slate-800/90 px-2 sm:px-3 flex items-center justify-between gap-1.5 z-20 select-none">
      {/* Left: Brand + Active Montage + Optional Variant */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenSelector}
          className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/25 transition shrink-0"
          title="Choisir un TP"
          aria-label="Choisir un TP"
        >
          <img src="/logo.png" alt="USTHB TP ELN" className="w-4 h-4 object-contain shrink-0" />
          <span className="hidden md:inline text-xs font-extrabold tracking-wide">USTHB · TP ELN</span>
        </button>

        {activeTab === 'trainer' && montage && (
          <button
            type="button"
            onClick={onOpenSelector}
            className="flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/90 text-[11px] sm:text-xs font-semibold text-slate-100 transition min-w-0 max-w-[125px] sm:max-w-[270px] lg:max-w-[340px]"
            title="Changer de montage"
          >
            <span className="px-1.5 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300 text-[10px] font-mono font-bold shrink-0">
              {montage.code}
            </span>
            <span className="truncate">{montage.title}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>
        )}

        {activeTab === 'trainer' && montage?.variants && (
          <select
            value={variant}
            onChange={(e) => onChangeVariant(e.target.value)}
            aria-label="Variante du montage"
            className="min-w-0 max-w-[126px] sm:max-w-[195px] truncate px-1.5 sm:px-2 py-1.5 rounded-xl bg-slate-900 border border-emerald-500/40 text-[10px] sm:text-xs font-semibold text-emerald-300 focus:outline-none focus:border-emerald-400 cursor-pointer"
            title="Variante du montage"
          >
            {montage.variants.map((v) => (
              <option key={v.id} value={v.id} className="bg-slate-900 text-slate-100">
                {v.label}
              </option>
            ))}
          </select>
        )}

        {activeTab === 'sandbox' && (
          <span className="px-2 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-xs font-bold truncate">
            Mode Libre (Sandbox)
          </span>
        )}
      </div>

      {/* Right: Sandbox + 3D/Haut + Sidebar Toggle */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onChangeTab(activeTab === 'sandbox' ? 'trainer' : 'sandbox')}
          className={`flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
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
          <span className="hidden lg:inline">Sandbox</span>
        </button>

        <div className="flex items-center rounded-xl bg-slate-900 p-0.5 border border-slate-800">
          <button
            type="button"
            onClick={() => onChangeCameraMode('orbit')}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition ${
              cameraMode === 'orbit'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Vue 3D"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">3D</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeCameraMode('top')}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition ${
              cameraMode === 'top'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Vue de dessus"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Haut</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleSidebar}
          className="flex items-center gap-1 p-1.5 sm:px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-white transition"
          title={sidebarOpen ? 'Masquer le panneau' : 'Ouvrir le panneau TP'}
          aria-label={sidebarOpen ? 'Masquer le panneau' : 'Ouvrir le panneau TP'}
        >
          {sidebarOpen ? (
            <PanelRightClose className="w-4 h-4" />
          ) : (
            <PanelRightOpen className="w-4 h-4 text-emerald-400" />
          )}
          <span className="hidden xl:inline text-xs font-semibold">Panneau</span>
        </button>
      </div>
    </header>
  );
}
