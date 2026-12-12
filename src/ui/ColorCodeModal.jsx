import React, { useEffect, useState } from 'react';
import { CheckCircle2, Palette, X } from 'lucide-react';
import { TP1_R22_OHMS } from '../engine/circuitSolver.js';

const DIGIT_BANDS = [
  { name: 'Noir', val: 0, hex: '#18181b' },
  { name: 'Marron', val: 1, hex: '#854d0e' },
  { name: 'Rouge', val: 2, hex: '#dc2626' },
  { name: 'Orange', val: 3, hex: '#f97316' },
  { name: 'Jaune', val: 4, hex: '#eab308' },
  { name: 'Vert', val: 5, hex: '#16a34a' },
  { name: 'Bleu', val: 6, hex: '#2563eb' },
  { name: 'Violet', val: 7, hex: '#7c3aed' },
  { name: 'Gris', val: 8, hex: '#64748b' },
  { name: 'Blanc', val: 9, hex: '#f8fafc' },
];

const MULT_BANDS = [
  { name: 'Noir (×1)', mult: 1, hex: '#18181b' },
  { name: 'Marron (×10)', mult: 10, hex: '#854d0e' },
  { name: 'Rouge (×100)', mult: 100, hex: '#dc2626' },
  { name: 'Orange (×1k)', mult: 1000, hex: '#f97316' },
  { name: 'Jaune (×10k)', mult: 10000, hex: '#eab308' },
  { name: 'Vert (×100k)', mult: 100000, hex: '#16a34a' },
  { name: 'Bleu (×1M)', mult: 1000000, hex: '#2563eb' },
  { name: 'Violet (×10M)', mult: 10000000, hex: '#7c3aed' },
  { name: 'Or (×0.1)', mult: 0.1, hex: '#d4af37' },
  { name: 'Argent (×0.01)', mult: 0.01, hex: '#94a3b8' },
];

const TOL_BANDS = [
  { name: 'Or (±5%)', tol: '±5%', hex: '#d4af37' },
  { name: 'Argent (±10%)', tol: '±10%', hex: '#94a3b8' },
  { name: 'Marron (±1%)', tol: '±1%', hex: '#854d0e' },
  { name: 'Rouge (±2%)', tol: '±2%', hex: '#dc2626' },
];

function formatOhms(ohms) {
  const clean = Number(ohms.toFixed(2));
  if (clean >= 1000000) return `${Number((clean / 1000000).toFixed(2))} MΩ`;
  if (clean >= 1000) return `${Number((clean / 1000).toFixed(2))} kΩ`;
  return `${clean} Ω`;
}

export default function ColorCodeModal({ open, practiceMode = false, onClose }) {
  const [b1, setB1] = useState(1);
  const [b2, setB2] = useState(0);
  const [b3, setB3] = useState(2);
  const [b4, setB4] = useState(0);

  useEffect(() => {
    if (!open) return;
    if (practiceMode) {
      setB1(4);
      setB2(7);
      setB3(2);
      setB4(0);
    } else {
      setB1(1);
      setB2(0);
      setB3(2);
      setB4(0);
    }
  }, [open, practiceMode]);

  if (!open) return null;

  const decodedOhms = (DIGIT_BANDS[b1].val * 10 + DIGIT_BANDS[b2].val) * MULT_BANDS[b3].mult;
  const matchesR22 =
    !practiceMode &&
    b1 === 1 &&
    b2 === 0 &&
    b3 === 2 &&
    b4 === 0 &&
    Math.abs(decodedOhms - TP1_R22_OHMS) < 0.1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 bg-slate-950 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-extrabold text-white">
              Décodeur Code Couleurs — Résistance R22 (TP1)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white"
            title="Fermer (Échap)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto overscroll-contain">
          {/* Interactive 4-Band Decoder */}
          <div className="space-y-3">
            {/* Live SVG Resistor Preview */}
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 flex flex-col items-center gap-2">
              <div className="flex items-center w-full max-w-[260px]">
                <div className="h-1.5 flex-1 bg-slate-400 rounded-l" />
                <div className="relative h-10 w-44 rounded-xl bg-[#d6b88d] border border-amber-900/40 flex items-center justify-around px-4 shadow-inner">
                  <span className="w-3 h-full rounded-sm" style={{ backgroundColor: DIGIT_BANDS[b1].hex }} />
                  <span className="w-3 h-full rounded-sm" style={{ backgroundColor: DIGIT_BANDS[b2].hex }} />
                  <span className="w-3 h-full rounded-sm" style={{ backgroundColor: MULT_BANDS[b3].hex }} />
                  <span className="w-3 h-full rounded-sm ml-3" style={{ backgroundColor: TOL_BANDS[b4].hex }} />
                </div>
                <div className="h-1.5 flex-1 bg-slate-400 rounded-r" />
              </div>
              <div className="text-xl font-mono font-extrabold text-emerald-300">
                {formatOhms(decodedOhms)} {TOL_BANDS[b4].tol}
              </div>
              {matchesR22 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[11px] font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Correspond à R22 sur MCM1 (Marron · Noir · Rouge · Or) !
                </div>
              )}
            </div>

            {/* Band Selectors (Band 1 cannot be 0/Noir per IEC 60062) */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-semibold">1er Chiffre</span>
                <select
                  value={b1}
                  onChange={(e) => setB1(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
                >
                  {DIGIT_BANDS.slice(1).map((d) => (
                    <option key={d.name} value={d.val}>
                      {d.val} — {d.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-semibold">2e Chiffre</span>
                <select
                  value={b2}
                  onChange={(e) => setB2(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
                >
                  {DIGIT_BANDS.map((d, i) => (
                    <option key={d.name} value={i}>
                      {d.val} — {d.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-semibold">Multiplicateur</span>
                <select
                  value={b3}
                  onChange={(e) => setB3(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
                >
                  {MULT_BANDS.map((m, i) => (
                    <option key={m.name} value={i}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-slate-400 font-semibold">Tolérance</span>
                <select
                  value={b4}
                  onChange={(e) => setB4(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
                >
                  {TOL_BANDS.map((t, i) => (
                    <option key={t.name} value={i}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Official USTHB Reference Chart Photo */}
          <div className="rounded-xl bg-white p-2 flex items-center justify-center border border-slate-700">
            <img
              src="/schemas/Ref_Code_Couleurs_Resistances.jpg"
              alt="Tableau Code Couleurs des Résistances"
              loading="lazy"
              decoding="async"
              className="max-h-80 w-auto object-contain rounded"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
