import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, EyeOff, FileImage, Maximize2, X } from 'lucide-react';

/**
 * Sidebar Schema Card using the exact USTHB Drive Exam & Solution PNGs.
 * Shows active variant jumper banner, enforces practiceMode, and portals Lightbox to document.body.
 */
export default function SchemaCard({ montage, variant = 'default', practiceMode = false }) {
  const [mode, setMode] = useState('exam');
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setMode('exam');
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
  const resolveSchemaSrc = () => {
    const base = showingSolution ? montage.solutionSchema : montage.examSchema;
    if (!base) return base;
    if (
      (montage.id === 'tp2_mono_alternance' || montage.id === 'tp2_pont_graetz') &&
      variant &&
      variant !== 'sans_filtre'
    ) {
      return base.replace(/_(Exam|Solution)\.png$/, '_Filtre_$1.png');
    }
    if (montage.id === 'tp3_amplificateur_ec' && variant === 'sans_CE') {
      return base.replace(/_(Exam|Solution)\.png$/, '_SansCE_$1.png');
    }
    return base;
  };
  const activeSrc = resolveSchemaSrc();
  const activeVariantObj = montage.variants?.find((v) => v.id === variant) || null;

  const handleRequestSolution = () => {
    if (practiceMode) return;
    setMode('solution');
  };

  const lightboxNode =
    lightboxOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/95 p-4"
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
                    title={practiceMode ? 'Verrouillé en Mode Examen' : 'Basculer Examen / Solution'}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-cyan-300 transition"
                  >
                    {showingSolution
                      ? 'Voir Examen'
                      : practiceMode
                      ? 'Verrouillé (Examen)'
                      : 'Voir Solution'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(false)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white"
                    title="Fermer (Échap)"
                    aria-label="Fermer l'aperçu du schéma"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {activeVariantObj && (
                <div className="px-2.5 py-1 rounded-lg bg-emerald-950/70 border border-emerald-500/40 text-[11px] font-semibold text-emerald-200">
                  Variante active : <span className="text-white">{activeVariantObj.label}</span>
                </div>
              )}
              {(montage?.id === 'tp2_mono_alternance' || montage?.id === 'tp2_pont_graetz') &&
                variant === 'sans_filtre' &&
                showingSolution && (
                  <div className="px-2.5 py-1 rounded-lg bg-amber-950/75 border border-amber-500/45 text-[11px] font-semibold text-amber-200">
                    {montage?.id === 'tp2_mono_alternance' ? (
                      <>Variante Sans filtre : laisser <span className="font-mono text-white">J21, J23, J25</span> OUVERTS (<span className="font-mono text-white">J20 + J27</span> fermés pour le retour AC2).</>
                    ) : (
                      <>Variante Sans filtre : laisser <span className="font-mono text-white">J21, J23, J25, J27</span> OUVERTS.</>
                    )}
                  </div>
                )}
              {montage?.id === 'tp3_amplificateur_ec' && variant === 'sans_CE' && showingSolution && (
                <div className="px-2.5 py-1 rounded-lg bg-amber-950/75 border border-amber-500/45 text-[11px] font-semibold text-amber-200">
                  Variante sans CE : ne PAS câbler le fil <span className="font-mono text-white">RE → CE+</span>.
                </div>
              )}
              <div className="rounded-xl bg-white p-3 flex items-center justify-center max-h-[78vh] overflow-auto">
                <img
                  src={activeSrc}
                  alt={montage.title}
                  className="max-h-[72vh] w-auto object-contain"
                />
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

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

          <div className="flex items-center gap-1 shrink-0">
            <div className="flex items-center rounded-lg bg-slate-950 p-0.5 border border-slate-800">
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
                title={practiceMode ? 'Verrouillé en Mode Examen' : 'Afficher le schéma solution'}
              >
                {practiceMode ? (
                  <EyeOff className="w-2.5 h-2.5" />
                ) : (
                  <Eye className="w-2.5 h-2.5" />
                )}
                Solution
              </button>
            </div>
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="flex items-center gap-1 px-1.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/60 text-emerald-300 text-[10px] font-bold transition"
              title="Agrandir le schéma en plein écran"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {activeVariantObj && (
          <div className="px-2 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/35 text-[10px] font-semibold text-emerald-200 truncate">
            Variante : <span className="text-white">{activeVariantObj.label}</span>
          </div>
        )}

        {(montage?.id === 'tp2_mono_alternance' || montage?.id === 'tp2_pont_graetz') &&
          variant === 'sans_filtre' &&
          showingSolution && (
            <div className="px-2 py-1 rounded-lg bg-amber-950/70 border border-amber-500/45 text-[10px] font-semibold text-amber-200">
              {montage?.id === 'tp2_mono_alternance' ? (
                <>Sans filtre : <span className="font-mono text-white">J21, J23, J25</span> OUVERTS (<span className="font-mono text-white">J20 + J27</span> fermés).</>
              ) : (
                <>Variante Sans filtre : laisser <span className="font-mono text-white">J21, J23, J25, J27</span> OUVERTS.</>
              )}
            </div>
          )}

        {montage?.id === 'tp3_amplificateur_ec' && variant === 'sans_CE' && showingSolution && (
          <div className="px-2 py-1 rounded-lg bg-amber-950/70 border border-amber-500/45 text-[10px] font-semibold text-amber-200">
            Variante sans CE : ne PAS câbler le fil <span className="font-mono text-white">RE → CE+</span>.
          </div>
        )}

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
        </button>
      </section>

      {lightboxNode}
    </>
  );
}
