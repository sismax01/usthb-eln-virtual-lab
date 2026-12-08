import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, FileImage, Maximize2, X } from 'lucide-react';

/**
 * Sidebar Schema Card using the exact USTHB Drive Exam & Solution PNGs.
 * Enforces practiceMode in both inline view and fullscreen Lightbox, and supports Escape to close.
 */
export default function SchemaCard({ montage, practiceMode = false }) {
  const [mode, setMode] = useState('exam');
  const [revealedInPractice, setRevealedInPractice] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setMode('exam');
    setRevealedInPractice(false);
    setLightboxOpen(false);
  }, [montage?.id, practiceMode]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setLightboxOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [lightboxOpen]);

  if (!montage) return null;

  const canShowSolution = !practiceMode;
  const showingSolution = mode === 'solution' && canShowSolution;
  const activeSrc = showingSolution ? montage.solutionSchema : montage.examSchema;

  const handleRequestSolution = () => {
    if (practiceMode) return;
    setMode('solution');
  };

  return (
    <>
      <section className="rounded-xl bg-slate-900 border border-slate-800 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <FileImage className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-200 truncate">
              {showingSolution ? 'Schéma Solution' : 'Schéma Examen'}
            </h3>
          </div>

          <div className="flex items-center rounded-lg bg-slate-950 p-0.5 border border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => setMode('exam')}
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition ${
                !showingSolution
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Examen
            </button>
            <button
              type="button"
              onClick={handleRequestSolution}
              disabled={practiceMode}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold disabled:opacity-40 transition ${
                showingSolution
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
              title={
                practiceMode && !revealedInPractice
                  ? 'Révéler le schéma solution'
                  : 'Afficher le schéma solution'
              }
            >
              {practiceMode && !revealedInPractice ? (
                <EyeOff className="w-2.5 h-2.5" />
              ) : (
                <Eye className="w-2.5 h-2.5" />
              )}
              Solution
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          className="group relative w-full rounded-lg overflow-hidden bg-white border border-slate-700 hover:border-emerald-400 transition block"
          title="Cliquer pour agrandir en plein écran"
        >
          <img
            src={activeSrc}
            alt={`${montage.title} — ${showingSolution ? 'Solution' : 'Examen'}`}
            className="w-full h-auto max-h-56 object-contain contrast-[1.06]"
          />
          <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-900/85 text-white text-[10px] font-semibold opacity-85 group-hover:opacity-100 transition">
            <Maximize2 className="w-3 h-3 text-emerald-400" />
            Zoom
          </span>
        </button>
      </section>

      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="relative max-w-4xl w-full rounded-2xl bg-slate-900 border border-slate-700 p-3 shadow-2xl space-y-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-mono font-bold shrink-0">
                  {montage.code}
                </span>
                <span className="text-sm font-bold text-white truncate">{montage.title}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => (showingSolution ? setMode('exam') : handleRequestSolution())}
                  disabled={practiceMode}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-cyan-300 transition"
                >
                  {showingSolution
                    ? 'Voir Examen'
                    : practiceMode && !revealedInPractice
                    ? 'Révéler Solution'
                    : 'Voir Solution'}
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white"
                  title="Fermer (Échap)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="rounded-xl bg-white p-3 flex items-center justify-center max-h-[78vh] overflow-auto">
              <img
                src={activeSrc}
                alt={montage.title}
                className="max-h-[72vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
