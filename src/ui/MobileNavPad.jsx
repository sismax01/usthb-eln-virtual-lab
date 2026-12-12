import React, { useEffect, useRef } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Minus,
  Plus,
} from 'lucide-react';

/**
 * Compact, zero-lag 4-way hold-to-glide navigation pad + Zoom +/- for touch & narrow screens.
 * - Mutates `navVelocityRef.current` directly (ZERO React state updates while moving).
 * - Calls `onWakeNav()` on press to start the demand-driven glide loop; stops immediately on release.
 */
export default function MobileNavPad({
  navVelocityRef,
  onWakeNav,
  onResetCenter,
  hasSelectedTerminal = false,
}) {
  const activeKeyRef = useRef(null);

  const stop = () => {
    activeKeyRef.current = null;
    if (navVelocityRef?.current) {
      navVelocityRef.current.vx = 0;
      navVelocityRef.current.vz = 0;
      navVelocityRef.current.vZoom = 0;
    }
  };

  useEffect(() => {
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('blur', stop);
      stop();
    };
  }, []);

  const bindHold = (key, vx, vz, vZoom = 0) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
      activeKeyRef.current = key;
      if (navVelocityRef?.current) {
        navVelocityRef.current.vx = vx;
        navVelocityRef.current.vz = vz;
        navVelocityRef.current.vZoom = vZoom;
      }
      if (onWakeNav) onWakeNav();
    },
    onPointerUp: (e) => {
      e.stopPropagation();
      if (activeKeyRef.current === key) stop();
    },
    onPointerCancel: () => {
      if (activeKeyRef.current === key) stop();
    },
    onLostPointerCapture: () => {
      if (activeKeyRef.current === key) stop();
    },
    onContextMenu: (e) => e.preventDefault(),
  });

  const btnBase =
    'flex items-center justify-center w-9 h-9 rounded-xl bg-slate-900/90 active:bg-sky-500 active:text-slate-950 text-slate-200 border border-slate-700/80 shadow-md touch-none select-none transition-colors';

  return (
    <div
      className={`pointer-events-auto absolute ${hasSelectedTerminal ? 'bottom-[116px]' : 'bottom-[68px]'} right-2.5 z-20 flex items-end gap-1.5 select-none transition-all`}
      aria-label="Contrôles de déplacement de la caméra"
    >
      {/* Zoom + / - */}
      <div className="flex flex-col gap-1 p-1 rounded-2xl bg-slate-950/85 border border-slate-700/80 shadow-xl">
        <button
          type="button"
          className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-900/90 active:bg-sky-500 active:text-slate-950 text-slate-200 border border-slate-700/70 touch-none select-none"
          title="Zoomer"
          aria-label="Zoomer"
          {...bindHold('zoomIn', 0, 0, -1)}
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-900/90 active:bg-sky-500 active:text-slate-950 text-slate-200 border border-slate-700/70 touch-none select-none"
          title="Dézoomer"
          aria-label="Dézoomer"
          {...bindHold('zoomOut', 0, 0, 1)}
        >
          <Minus className="w-4 h-4" />
        </button>
      </div>

      {/* 4-Way Hold-to-Glide D-Pad + Center Reset */}
      <div className="grid grid-cols-3 gap-1 p-1.5 rounded-2xl bg-slate-950/85 border border-slate-700/80 shadow-xl">
        <div />
        <button
          type="button"
          className={btnBase}
          title="Avancer la vue"
          aria-label="Avancer la vue"
          {...bindHold('up', 0, -1, 0)}
        >
          <ChevronUp className="w-5 h-5" />
        </button>
        <div />

        <button
          type="button"
          className={btnBase}
          title="Déplacer vers la gauche"
          aria-label="Déplacer vers la gauche"
          {...bindHold('left', -1, 0, 0)}
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            stop();
            if (onResetCenter) onResetCenter();
          }}
          className="flex items-center justify-center w-9 h-9 rounded-xl bg-slate-800/90 active:bg-amber-500 active:text-slate-950 text-sky-300 border border-slate-600/80 shadow-md touch-none select-none"
          title="Recentrer la paillasse"
          aria-label="Recentrer la paillasse"
        >
          <Crosshair className="w-4 h-4" />
        </button>
        <button
          type="button"
          className={btnBase}
          title="Déplacer vers la droite"
          aria-label="Déplacer vers la droite"
          {...bindHold('right', 1, 0, 0)}
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        <div />
        <button
          type="button"
          className={btnBase}
          title="Reculer la vue"
          aria-label="Reculer la vue"
          {...bindHold('down', 0, 1, 0)}
        >
          <ChevronDown className="w-5 h-5" />
        </button>
        <div />
      </div>
    </div>
  );
}
