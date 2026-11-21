import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import UniverseRail from './UniverseRail';
import { RAIL_COLLAPSED_PX, RAIL_MAX_PX, RAIL_MIN_PX, clampRailWidth, defaultRailWidth, railKeyAction } from './railWidth';

const focusRing = 'focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-select';

/**
 * Le rail UNIVERS à largeur réglable (F1-d2) : un séparateur qu'on glisse à la
 * souris, ou qu'on règle au clavier (flèches par pas de 16 px, Début et Fin aux
 * bornes, Entrée replie) ; double-clic = largeur par défaut. Replié, il garde
 * une colonne de 36 px pour se déplier, et le rail n'est plus monté : ses deux
 * lectures ne partent pas. Aucune dépendance : un glissé d'une seule largeur ne
 * justifiait pas une bibliothèque de panneaux.
 */
export default function ResizableRail({ width, collapsed, onResize, onToggle }) {
  const drag = useRef(null);

  if (collapsed) {
    return (
      <div style={{ width: RAIL_COLLAPSED_PX }} className="shrink-0 border-r border-border bg-bg">
        <button
          type="button"
          onClick={onToggle}
          aria-label="Déplier le rail Univers"
          aria-expanded={false}
          title="Déplier le rail ( [ )"
          className={`flex h-full w-full flex-col items-center gap-2 pt-2 text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary ${focusRing}`}
        >
          <ChevronRight size={14} aria-hidden="true" />
          <span aria-hidden="true" className="font-mono text-xxs font-semibold tracking-[0.14em] [writing-mode:vertical-rl]">
            UNIVERS
          </span>
        </button>
      </div>
    );
  }

  const onPointerDown = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    drag.current = { x: event.clientX, width };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = (event) => {
    if (!drag.current) return;
    onResize(clampRailWidth(drag.current.width + event.clientX - drag.current.x));
  };
  const onPointerUp = (event) => {
    drag.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };
  const onKeyDown = (event) => {
    const action = railKeyAction(event.key, width);
    if (!action) return;
    event.preventDefault();
    if (action.toggle) onToggle();
    else onResize(action.width);
  };

  return (
    <>
      <div style={{ width }} className="flex shrink-0 flex-col">
        <div className="flex h-6 shrink-0 items-center justify-between border-b border-r border-border bg-bg pl-3 pr-1">
          <span className="font-mono text-xxs font-semibold tracking-[0.14em] text-text-secondary">UNIVERS</span>
          <button
            type="button"
            onClick={onToggle}
            aria-label="Replier le rail Univers"
            aria-expanded
            title="Replier le rail ( [ )"
            className={`rounded-badge p-0.5 text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary ${focusRing}`}
          >
            <ChevronLeft size={12} aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1">
          <UniverseRail />
        </div>
      </div>
      <div
        role="separator"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label="Largeur du rail Univers"
        aria-valuemin={RAIL_MIN_PX}
        aria-valuemax={RAIL_MAX_PX}
        aria-valuenow={width}
        aria-valuetext={`${width} pixels`}
        title="Glisser pour régler la largeur · double-clic : largeur par défaut"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        onDoubleClick={() => onResize(defaultRailWidth(window.innerWidth))}
        className="-ml-px w-1 shrink-0 cursor-col-resize touch-none bg-transparent transition-colors hover:bg-border-hover focus-visible:bg-select focus-visible:outline-none active:bg-select"
      />
    </>
  );
}
