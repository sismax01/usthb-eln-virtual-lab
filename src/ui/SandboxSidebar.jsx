import React, { useState } from 'react';
import { Boxes, Cable, ExternalLink, Github, Plus, Power, Sparkles, Trash2, X } from 'lucide-react';
import {
  INSTRUMENT_LIST,
  formatTerminalName,
  getCatalogSpec,
} from '../montages/instrumentCatalog.js';

const CATEGORIES = [
  { id: 'all', label: `Tous (${INSTRUMENT_LIST.length})` },
  { id: 'board', label: 'Platines' },
  { id: 'source', label: 'Sources' },
  { id: 'meter', label: 'Mesure' },
  { id: 'passive', label: 'Décades' },
];

export default function SandboxSidebar({
  activeInstrumentIds,
  powerOn = false,
  onTogglePower,
  onSpawnInstrument,
  onRemoveInstrument,
  onLoadAllShowcase,
  onClearBench,
  wires,
  hoveredWireId,
  onHoverWire,
  onUnplugWire,
}) {
  const [category, setCategory] = useState('all');

  const filtered =
    category === 'all'
      ? INSTRUMENT_LIST
      : INSTRUMENT_LIST.filter((item) => item.category === category);

  return (
    <aside className="w-full flex flex-col gap-3 p-3 text-slate-100">
      <section className="rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Boxes className="w-4 h-4 text-emerald-400" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Catalogue Matériel ELN
            </h2>
          </div>
          <span className="text-[10px] font-mono text-slate-400">
            {activeInstrumentIds.length} posé(s)
          </span>
        </div>

        {/* Sandbox Power Toggle */}
        {onTogglePower && (
          <button
            type="button"
            onClick={onTogglePower}
            className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold border transition ${
              powerOn
                ? 'bg-emerald-600/20 border-emerald-400 text-emerald-300'
                : 'bg-slate-950 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {powerOn ? 'Alimentation Sandbox : ON' : 'Alimentation Sandbox : OFF'}
          </button>
        )}

        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={onLoadAllShowcase}
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Afficher tout ({INSTRUMENT_LIST.length})
          </button>
          <button
            type="button"
            onClick={onClearBench}
            disabled={activeInstrumentIds.length === 0 && wires.length === 0}
            className="flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg text-[11px] font-medium bg-slate-950 hover:bg-red-950 text-slate-300 hover:text-red-300 border border-slate-800 disabled:opacity-40 transition"
            title="Vider la paillasse"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Vider
          </button>
        </div>

        <div className="flex flex-wrap gap-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition ${
                category === c.id
                  ? 'bg-cyan-600 border-cyan-400 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <ul className="space-y-1.5 sm:max-h-56 sm:overflow-y-auto pr-0.5">
          {filtered.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="px-1 py-0.5 rounded bg-slate-800 text-[9px] font-mono text-emerald-300">
                    {item.modelCode}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-100 truncate">
                    {item.shortName}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 truncate mt-0.5">{item.specs}</p>
              </div>
              <button
                type="button"
                onClick={() => onSpawnInstrument(item.id)}
                className="p-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white shrink-0 transition"
                title={`Ajouter ${item.name} sur la paillasse`}
                aria-label={`Ajouter ${item.shortName}`}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
          Sur la Paillasse ({activeInstrumentIds.length})
        </h3>
        {activeInstrumentIds.length === 0 ? (
          <p className="text-[11px] text-slate-500 italic">
            Paillasse vide. Cliquez sur + ci-dessus pour poser un appareil.
          </p>
        ) : (
          <ul className="space-y-1 sm:max-h-32 sm:overflow-y-auto pr-0.5">
            {activeInstrumentIds.map((instId) => {
              const spec = getCatalogSpec(instId);
              const suffix = instId.includes('#') ? ` #${instId.split('#')[1]}` : '';
              return (
                <li
                  key={instId}
                  className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px]"
                >
                  <span className="truncate text-slate-200">
                    <span className="font-mono text-emerald-300 mr-1.5">{spec?.modelCode}</span>
                    {spec?.shortName}
                    {suffix}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveInstrument(instId)}
                    className="p-0.5 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400"
                    title="Retirer de la paillasse"
                    aria-label={`Retirer ${spec?.shortName || instId}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-2">
        <div className="flex items-center gap-2">
          <Cable className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Câbles Branchés ({wires.length})
          </h3>
        </div>
        {wires.length === 0 ? (
          <p className="text-[11px] text-slate-500 italic">
            Cliquez sur n&apos;importe quelle borne pour tester le câblage libre (double-clic sur un appareil pour zoomer).
          </p>
        ) : (
          <ul className="space-y-1 sm:max-h-28 sm:overflow-y-auto pr-0.5">
            {wires.map((w) => (
              <li
                key={w.id}
                onMouseEnter={() => onHoverWire && onHoverWire(w.id)}
                onMouseLeave={() => onHoverWire && onHoverWire(null)}
                className={`flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg border text-[11px] ${
                  hoveredWireId === w.id
                    ? 'bg-slate-800 border-emerald-400/70 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/25"
                    style={{ backgroundColor: w.color }}
                  />
                  <span className="truncate">
                    {formatTerminalName(w.from)} ⟷ {formatTerminalName(w.to)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onUnplugWire && onUnplugWire(w.id)}
                  className="p-0.5 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400"
                  aria-label="Débrancher ce câble"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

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
