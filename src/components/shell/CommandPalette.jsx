import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import { useNameSearch } from '../../hooks/useNameSearch';
import { matchEntries, navEntries } from './navCommands';
import { tickerPath, useShellLocation } from './useShellLocation';

const itemClass =
  'flex cursor-pointer items-center gap-3 px-3 py-1.5 text-sm text-text-primary data-[selected=true]:bg-select-bg';
const groupClass =
  '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-xxs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-[0.14em] [&_[cmdk-group-heading]]:text-accent';

/**
 * Palette Ctrl+K (F1-d2, portée de la tâche 6 du labo) : 1) la navigation du
 * manifeste, filtrée ici mot par mot ; 2) les titres de `/search`, par la même
 * recherche par nom que la ligne de commande. cmdk ne filtre rien
 * (`shouldFilter={false}`) : les titres arrivent déjà filtrés et ordonnés par le
 * serveur, un second tri flou les réordonnerait. Entrée ouvre l'élément
 * SURLIGNÉ, que le lecteur voit : la cotation n'est jamais choisie à sa place.
 * Chargée à la demande, à la première ouverture : elle ne pèse rien au démarrage.
 */
export default function CommandPalette({ open, onOpenChange }) {
  const navigate = useNavigate();
  const { symbol } = useShellLocation();
  const [query, setQuery] = useState('');
  const { view, active, searching } = useNameSearch(query, { enabled: open });

  const shown = useMemo(() => matchEntries(navEntries(symbol), query), [symbol, query]);
  const groups = active && view.status === 'ok' ? view.groups ?? [] : [];
  const unavailable = active && !searching && view.status === 'unavailable';

  // Toute fermeture (Échap, clic dehors, choix, Ctrl+K à nouveau) repart d'une saisie vide.
  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const go = (path) => {
    onOpenChange(false);
    navigate(path);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content
          aria-describedby="palette-aide"
          className="fixed left-1/2 top-[18%] z-50 w-[calc(100%-32px)] max-w-xl -translate-x-1/2 overflow-hidden rounded-btn border border-border-hover bg-bg-card shadow-2xl shadow-black/60 focus:outline-none"
        >
          <Dialog.Title className="sr-only">Palette de commandes</Dialog.Title>
          <Dialog.Description id="palette-aide" className="sr-only">
            Aller à un onglet, un sous-onglet ou la fiche d’un titre.
          </Dialog.Description>
          <Command shouldFilter={false} loop label="Palette de commandes" className="bg-bg-card">
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder="Aller à… (MACRO TAUX, RIO, Rio Tinto)"
              className="h-10 w-full border-b border-border bg-transparent px-3 font-mono text-sm text-text-primary caret-accent placeholder:text-text-tertiary focus:outline-none"
            />
            <Command.List className="max-h-[420px] overflow-y-auto">
              <Command.Empty className="px-3 py-4 text-xs text-text-secondary">
                {searching ? 'Recherche…' : 'Aucun résultat.'}
              </Command.Empty>
              {shown.length > 0 && (
                <Command.Group heading="NAVIGATION" className={groupClass}>
                  {shown.map((e) => (
                    <Command.Item key={e.id} value={e.id} onSelect={() => go(e.path)} className={itemClass}>
                      <span className="truncate">{e.label}</span>
                      {e.hint && <span className="ml-auto font-mono text-xxs text-text-tertiary">{e.hint}</span>}
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {groups.length > 0 && (
                <Command.Group heading="TITRES" className={groupClass}>
                  {view.adrBiasDetected && (
                    <p className="px-3 pb-1 text-xxs leading-relaxed text-text-secondary">
                      Une cotation américaine arrive avant la cotation d’origine : c’est le classement de la source.
                      Choisissez la place.
                    </p>
                  )}
                  {groups.flatMap((group) =>
                    group.listings.map((listing) => (
                      <Command.Item
                        key={`t-${listing.symbol}`}
                        value={`t-${listing.symbol}`}
                        onSelect={() => go(tickerPath(listing.symbol))}
                        aria-label={`${listing.symbol} · ${group.name} · ${listing.exchange ?? listing.exchange_code ?? 'place non servie'}`}
                        className={itemClass}
                      >
                        <span className="w-24 shrink-0 truncate font-mono text-xs font-medium">{listing.symbol}</span>
                        <span className="min-w-0 flex-1 truncate text-xs text-text-secondary" title={group.name}>
                          {group.name}
                        </span>
                        <span className="shrink-0 font-mono text-xxs text-text-tertiary">
                          {listing.exchange ?? listing.exchange_code ?? '—'}
                        </span>
                      </Command.Item>
                    ))
                  )}
                </Command.Group>
              )}
            </Command.List>
            {unavailable && (
              <p className="border-t border-border px-3 py-1.5 text-xxs text-text-secondary">
                {view.reasonLabel ? `Recherche de titres indisponible : ${view.reasonLabel}` : 'Recherche de titres indisponible pour le moment.'}
              </p>
            )}
            <div className="flex items-center gap-3 border-t border-border px-3 py-1.5 font-mono text-xxs text-text-secondary">
              <span>↑↓ choisir</span>
              <span>ENTRÉE ouvrir</span>
              <span>ÉCHAP fermer</span>
              {groups.length > 0 && <span className="ml-auto">SRC /search</span>}
            </div>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
