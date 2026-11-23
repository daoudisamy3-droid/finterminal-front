import { useRef } from 'react';
import { useUiStore } from '../../stores/uiStore';

// Porté du labo (lot 3, vague 1, tâche 4), HORS de `src/components/ui/` : ce
// dossier est intouchable dans ce dépôt (le labo y mettait le groupe).

const TOUT = '__tout__';

/**
 * Bascule « Tout / un seul » au-dessus d'un groupe de blocs : « Tout » montre
 * les blocs à la suite, un bloc isolé s'affiche seul, pleine largeur.
 *
 * `role="radiogroup"` : « Tout » puis un `radio` par bloc, flèches gauche/droite
 * pour se déplacer (un seul arrêt de tabulation, comme un groupe natif).
 *
 * L'isolement vit dans le store (`solo`, non persisté). Un identifiant mémorisé
 * qui n'existe plus dans le groupe retombe sur « Tout » : jamais une page vide.
 * Un bloc non affiché n'est PAS monté (`render` n'est pas appelé), donc ses
 * requêtes ne partent pas.
 */
export default function BlockGroup({ id, label, layout = 'grid', blocks }) {
  const stored = useUiStore((s) => s.solo[id]);
  const setSolo = useUiStore((s) => s.setSolo);
  const refs = useRef({});

  const current = blocks.some((b) => b.id === stored) ? stored : TOUT;
  const options = [{ id: TOUT, label: 'Tout' }, ...blocks];

  const choose = (optId) => setSolo(id, optId === TOUT ? null : optId);

  const onKeyDown = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const i = options.findIndex((o) => o.id === current);
    const step = e.key === 'ArrowRight' ? 1 : -1;
    const next = options[(i + step + options.length) % options.length];
    choose(next.id);
    refs.current[next.id]?.focus();
  };

  const shown = current === TOUT ? blocks : blocks.filter((b) => b.id === current);
  const bodyClass =
    current !== TOUT
      ? ''
      : layout === 'stack'
        ? 'space-y-6'
        : 'grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-4';

  return (
    <div>
      <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className="flex flex-wrap items-center gap-1 mb-4">
        {options.map((o) => {
          const checked = o.id === current;
          return (
            <button
              key={o.id}
              ref={(el) => {
                refs.current[o.id] = el;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              onClick={() => choose(o.id)}
              className={`px-3 py-1 rounded text-xs border ${
                checked
                  ? 'bg-bg-hover text-text-primary border-accent'
                  : 'text-text-secondary border-border hover:text-text-primary hover:bg-bg-hover'
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      <div className={bodyClass}>
        {shown.map((b) => (
          <div key={b.id}>{b.render()}</div>
        ))}
      </div>
    </div>
  );
}
