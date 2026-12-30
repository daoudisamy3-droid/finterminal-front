import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import { useNameSearch } from '../../hooks/useNameSearch';
import { matchEntries, navEntries, normalizeCommand, paletteKey, shortcutLetter, subEntries } from './navCommands';
import { NAV } from '../../navigation/manifest';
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
 *
 * Raccourcis (30/12/2026), palette ouverte seulement — fermée, Ctrl+S et Ctrl+P
 * restent ceux du navigateur : Ctrl+S, Ctrl+P, Ctrl+M ouvrent Screener,
 * Portefeuille, Marchés (Ctrl resté enfoncé depuis Ctrl+K ou rappuyé), et la
 * palette passe au SECOND NIVEAU : les sous-onglets de la page, numérotés depuis
 * le manifeste ; un chiffre sans Ctrl en ouvre un et ferme, Entrée ouvre le
 * surligné, Retour arrière sur un champ vide remonte, Échap ferme sur la page.
 * Le détail des touches est dans `paletteKey` (navCommands.js).
 */
export default function CommandPalette({ open, onOpenChange }) {
  const navigate = useNavigate();
  const { symbol } = useShellLocation();
  const [query, setQuery] = useState('');
  // Second niveau : la clé de l'onglet dont les sous-onglets sont listés, ou null.
  const [level, setLevel] = useState(null);
  const { view, active, searching } = useNameSearch(query, { enabled: open && !level });

  const shown = useMemo(() => (level ? [] : matchEntries(navEntries(symbol), query)), [symbol, query, level]);
  const subs = useMemo(() => {
    if (!level) return [];
    const words = normalizeCommand(query).split(' ').filter(Boolean);
    return subEntries(level).filter((s) => words.every((w) => normalizeCommand(s.label).includes(w)));
  }, [level, query]);
  const levelTab = level ? NAV.find((t) => t.key === level) : null;
  const groups = !level && active && view.status === 'ok' ? view.groups ?? [] : [];
  const unavailable = !level && active && !searching && view.status === 'unavailable';

  // Toute fermeture (Échap, clic dehors, choix, Ctrl+K à nouveau) repart d'une saisie vide, au premier niveau.
  useEffect(() => {
    if (!open) {
      setQuery('');
      setLevel(null);
    }
  }, [open]);

  const go = (path) => {
    onOpenChange(false);
    navigate(path);
  };

  const onKeyDown = (event) => {
    const action = paletteKey(event, level, query);
    if (!action) return;
    event.preventDefault(); // Ctrl+S / Ctrl+P : ni enregistrement ni impression, palette ouverte
    if (action.type === 'page') {
      navigate(action.path);
      setLevel(action.tab);
      setQuery('');
    } else if (action.type === 'sub') go(action.path);
    else setLevel(null);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content
          aria-describedby="palette-aide"
          onKeyDown={onKeyDown}
          className="fixed left-1/2 top-[18%] z-50 w-[calc(100%-32px)] max-w-xl -translate-x-1/2 overflow-hidden rounded-btn border border-border-hover bg-bg-card shadow-2xl shadow-black/60 focus:outline-none"
        >
          <Dialog.Title className="sr-only">Palette de commandes</Dialog.Title>
          <Dialog.Description id="palette-aide" className="sr-only">
            Aller à un onglet, un sous-onglet ou la fiche d’un titre. Contrôle S, P ou M ouvre Screener, Portefeuille
            ou Marchés, puis un chiffre ouvre l’un de ses sous-onglets.
          </Dialog.Description>
          <Command shouldFilter={false} loop label="Palette de commandes" className="bg-bg-card">
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder={
                levelTab
                  ? `Sous-onglets de ${levelTab.label} : un chiffre, ou filtrer…`
                  : 'Aller à… (MACRO TAUX, RIO, Rio Tinto)'
              }
              className="h-10 w-full border-b border-border bg-transparent px-3 font-mono text-sm text-text-primary caret-accent placeholder:text-text-tertiary focus:outline-none"
            />
            <Command.List className="max-h-[420px] overflow-y-auto">
              <Command.Empty className="px-3 py-4 text-xs text-text-secondary">
                {searching ? 'Recherche…' : 'Aucun résultat.'}
              </Command.Empty>
              {levelTab && subs.length > 0 && (
                <Command.Group heading={`${levelTab.label} · SOUS-ONGLETS`} className={groupClass}>
                  {subs.map((s) => (
                    <Command.Item
                      key={s.id}
                      value={s.id}
                      onSelect={() => go(s.path)}
                      aria-keyshortcuts={s.num ?? undefined}
                      className={itemClass}
                    >
                      <span className="w-4 shrink-0 text-center font-mono text-xs text-accent">{s.num ?? ''}</span>
                      <span className="truncate">{s.label}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {shown.length > 0 && (
                <Command.Group heading="NAVIGATION" className={groupClass}>
                  {shown.map((e) => {
                    const letter = shortcutLetter(e.id);
                    return (
                      <Command.Item
                        key={e.id}
                        value={e.id}
                        onSelect={() => go(e.path)}
                        aria-keyshortcuts={letter ? `Control+${letter}` : undefined}
                        className={itemClass}
                      >
                        <span className="truncate">{e.label}</span>
                        {(e.hint || letter) && (
                          <span className="ml-auto flex shrink-0 gap-2 font-mono text-xxs text-text-tertiary">
                            {e.hint && <span>{e.hint}</span>}
                            {letter && <kbd className="text-text-secondary">{`CTRL ${letter}`}</kbd>}
                          </span>
                        )}
                      </Command.Item>
                    );
                  })}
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
            <p role="status" className="sr-only">
              {levelTab
                ? `${levelTab.label} ouvert. ${subs.length} sous-onglets : tapez leur chiffre, ou Retour arrière pour revenir.`
                : ''}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-t border-border px-3 py-1.5 font-mono text-xxs text-text-secondary">
              <span>↑↓ choisir</span>
              <span>ENTRÉE ouvrir</span>
              <span>ÉCHAP fermer</span>
              {levelTab ? <span>CHIFFRE sous-onglet · ⌫ retour</span> : <span>CTRL S·P·M page</span>}
              {groups.length > 0 && <span className="ml-auto">SRC /search</span>}
            </div>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
