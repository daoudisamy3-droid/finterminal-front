import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Maximize2, Minimize2 } from 'lucide-react';

// Porté du labo (lot 3, vague 1, tâche 3), HORS de `src/components/ui/` : ce
// dossier est intouchable dans ce dépôt (le labo y mettait le cadre).

function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
}

const ICON_BUTTON = 'p-1 rounded text-text-secondary hover:text-text-primary hover:bg-bg-hover';

/**
 * Cadre commun d'un panneau : titre `h2` précédé d'un repère d'accent, source,
 * actions, bouton « Agrandir ». Agrandi (Radix Dialog sur fond flouté), les
 * enfants QUITTENT le cadre en place, qui dit « Affiché en grand » : jamais
 * deux montages simultanés, donc jamais deux fois les mêmes requêtes ni deux
 * graphiques sur un même conteneur. Échap referme, et Radix rend le focus au
 * bouton « Agrandir ». La touche `f`, cadre focalisé et hors champ de saisie,
 * agrandit.
 *
 * `children` peut être une fonction `({ expanded }) => …` : un graphique y lit
 * s'il doit prendre toute la hauteur.
 */
export default function Panel({ title, source, actions, expandable = true, className = '', children }) {
  const [open, setOpen] = useState(false);
  const render = (expanded) => (typeof children === 'function' ? children({ expanded }) : children);

  const onKeyDown = (e) => {
    // Un événement venu d'un PORTAIL (le dialogue d'un Panel enfant agrandi)
    // remonte l'arbre React jusqu'ici sans être dans le cadre : on l'ignore,
    // comme quand ce panneau est déjà ouvert.
    if (open || !e.currentTarget.contains(e.target)) return;
    if (!expandable) return;
    if (e.key !== 'f' && e.key !== 'F') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isTypingTarget(e.target)) return;
    // Panneaux imbriqués : la touche n'ouvre que le panneau le plus proche.
    e.stopPropagation();
    setOpen(true);
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <section
        onKeyDown={onKeyDown}
        className={`bg-bg-card border border-border rounded-card p-4 ${className}`}
      >
        <div className="flex items-center gap-2 mb-3 shrink-0">
          <span aria-hidden="true" className="inline-block w-[3px] h-4 bg-accent" />
          <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
          {source ? <span className="font-mono text-xxs text-text-secondary">{source}</span> : null}
          <div className="ml-auto flex items-center gap-2">
            {/* Agrandi, les actions vivent dans le dialogue seulement. */}
            {open ? null : actions}
            {expandable ? (
              <Dialog.Trigger asChild>
                <button type="button" aria-label={`Agrandir « ${title} »`} className={ICON_BUTTON}>
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </Dialog.Trigger>
            ) : null}
          </div>
        </div>
        {open ? <p className="text-xs text-text-secondary">Affiché en grand</p> : render(false)}
      </section>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-overlay backdrop-blur-[7px] motion-reduce:backdrop-blur-none" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-6 z-50 bg-bg-card border border-border rounded-card p-4 flex flex-col overflow-auto shadow-elev"
        >
          <div className="flex items-center gap-2 mb-3 shrink-0">
            <span aria-hidden="true" className="inline-block w-[3px] h-4 bg-accent" />
            <Dialog.Title className="text-sm font-semibold text-text-primary">{title}</Dialog.Title>
            {source ? <span className="font-mono text-xxs text-text-secondary">{source}</span> : null}
            <div className="ml-auto flex items-center gap-2">
              {actions}
              <Dialog.Close asChild>
                <button type="button" aria-label="Réduire" className={ICON_BUTTON}>
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </Dialog.Close>
            </div>
          </div>
          <div className="flex-1 min-h-0 flex flex-col">{open ? render(true) : null}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
