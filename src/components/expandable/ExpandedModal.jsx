import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Minimize2 } from 'lucide-react';

/**
 * Vue agrandie GÉNÉRIQUE d'un badge : plein écran, arrière-plan du terminal
 * flouté, sous-onglets passés en props. Radix Dialog porte le piège du focus,
 * Échap et le retour du focus au bouton qui l'a ouverte (même socle que
 * `Panel`).
 *
 * `tabs` : `[{ key, label, render: ({ close }) => node }]`. Seul l'onglet choisi est
 * MONTÉ : un onglet fermé ne lance aucune requête. `initialTab` : clé de
 * l'onglet ouvert d'abord (le premier sinon).
 *
 * Contrôlé (`open`, `onOpenChange`) : le badge décide quand ouvrir.
 * `trigger` : le bouton qui ouvre (rendu en `Dialog.Trigger`), pour que Radix
 * lui rende le focus à la fermeture.
 */
export default function ExpandedModal({ open, onOpenChange, title, subtitle = null, tabs = [], initialTab = null, trigger = null }) {
  const first = tabs.find((t) => t.key === initialTab)?.key ?? tabs[0]?.key ?? null;
  const [active, setActive] = useState(first);
  const current = tabs.find((t) => t.key === active) ?? tabs[0] ?? null;

  const onTabKey = (e, index) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = tabs[(index + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    setActive(next.key);
    e.currentTarget.parentElement?.querySelector(`[data-tab="${next.key}"]`)?.focus();
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <Dialog.Trigger asChild>{trigger}</Dialog.Trigger> : null}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-overlay backdrop-blur-[7px] motion-reduce:backdrop-blur-none" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-4 sm:inset-8 z-50 bg-bg-card border border-border rounded-card p-4 flex flex-col overflow-hidden shadow-elev"
        >
          <div className="flex items-start gap-2 mb-3 shrink-0">
            <span aria-hidden="true" className="inline-block w-[3px] h-4 mt-0.5 bg-accent" />
            <div className="min-w-0">
              <Dialog.Title className="text-sm font-semibold text-text-primary">{title}</Dialog.Title>
              {subtitle ? <p className="text-xxs text-text-secondary mt-0.5">{subtitle}</p> : null}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Réduire"
                className="ml-auto p-1 rounded text-text-secondary hover:text-text-primary hover:bg-bg-hover"
              >
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>
          {tabs.length > 1 && (
            <div role="tablist" aria-label={`Vues de ${title}`} className="flex flex-wrap gap-1 mb-3 shrink-0 border-b border-border">
              {tabs.map((t, i) => {
                const selected = t.key === current?.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    id={`onglet-${t.key}`}
                    data-tab={t.key}
                    aria-selected={selected}
                    aria-controls={`panneau-${t.key}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActive(t.key)}
                    onKeyDown={(e) => onTabKey(e, i)}
                    className={`px-3 py-1.5 text-xs -mb-px border-b-2 ${
                      selected ? 'border-accent text-text-primary' : 'border-transparent text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          )}
          {current && (
            <div
              role="tabpanel"
              id={`panneau-${current.key}`}
              aria-labelledby={tabs.length > 1 ? `onglet-${current.key}` : undefined}
              className="flex-1 min-h-0 overflow-auto"
            >
              {current.render({ close: () => onOpenChange(false) })}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
