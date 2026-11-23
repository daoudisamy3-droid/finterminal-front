import { forwardRef, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useNameSearch } from '../../hooks/useNameSearch';
import { tickerPath, useShellLocation } from './useShellLocation';
import { findCommand } from './navCommands';

/** L'invite reflète l'adresse : « RIO SYNTHÈSE> », « MACRO TAUX> ». */
export function promptFor({ tab, sub, view, symbol }) {
  if (!tab) return 'FT>';
  const parts = symbol ? [symbol] : [tab.label];
  if (sub) parts.push(sub.label.toUpperCase());
  if (view) parts.push(view.label.toUpperCase());
  return `${parts.join(' ')}>`;
}

/**
 * Ce qu'Entrée ouvre, en fonction pure. Ordre de lecture :
 *   1. la cotation surlignée (flèches ou survol) ;
 *   2. une commande du manifeste tapée en entier (« MACRO TAUX ») ;
 *   3. une cotation dont le symbole est EXACTEMENT le texte tapé (casse
 *      ignorée) — « AIXA » ouvre AIXA même si la source sert AIXA.DE d'abord ;
 *   4. le texte lui-même comme symbole, s'il n'a pas d'espace ;
 *   5. sinon rien (`null`) : la liste reste ouverte et le lecteur choisit.
 * Jamais « la première cotation trouvée » : la source met l'ADR américain en
 * tête sur 7 requêtes mesurées sur 20 (`RIO` avant `RIO.L`) ; le prendre serait
 * choisir la place à la place du lecteur, sans le lui dire. `fresh` ne contient
 * que les cotations qui répondent au texte ACTUEL (pas pendant l'anti-rebond).
 */
export function commandTarget(raw, { highlighted = null, fresh = [], symbol = null } = {}) {
  if (highlighted) return tickerPath(highlighted.symbol);
  const text = String(raw ?? '').trim();
  if (!text) return null;
  const command = findCommand(text, symbol);
  if (command) return command;
  const exact = fresh.find((l) => String(l.symbol).toUpperCase() === text.toUpperCase());
  if (exact) return tickerPath(exact.symbol);
  if (!/\s/.test(text)) return tickerPath(text);
  return null;
}

/**
 * Ligne de commande : un titre (symbole ou nom de société, via `/search`) ou
 * une commande de navigation du manifeste. Elle remplace la recherche de
 * l'ancienne barre du haut, avec la même lecture groupée par société et les
 * mêmes avertissements (ADR avant la cotation d'origine, aucun ISIN servi).
 * « / » y donne le focus depuis n'importe où hors d'un champ de saisie.
 */
const CommandLine = forwardRef(function CommandLine(_props, inputRef) {
  const navigate = useNavigate();
  const location = useShellLocation();
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const containerRef = useRef(null);
  const listId = useId();

  const { view, active: searchActive, searching } = useNameSearch(term, { enabled: open });

  // Les cotations, à plat, dans l'ordre servi : c'est l'ordre des flèches.
  const listings = useMemo(
    () =>
      view.status === 'ok'
        ? (view.groups ?? []).flatMap((group) => group.listings.map((listing) => ({ ...listing, company: group.name })))
        : [],
    [view]
  );

  useEffect(() => setActive(-1), [term]);

  // Un clic dehors referme : sinon la liste reste ouverte sur l'écran suivant.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const finish = (path) => {
    setOpen(false);
    setTerm('');
    navigate(path);
  };

  const submit = () => {
    const target = commandTarget(term, {
      highlighted: active >= 0 ? listings[active] ?? null : null,
      fresh: searchActive && !searching ? listings : [],
      symbol: location.symbol,
    });
    if (target) finish(target);
    else if (term.trim()) setOpen(true);
  };

  const onKeyDown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    } else if (event.key === 'ArrowDown' && listings.length) {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % listings.length);
    } else if (event.key === 'ArrowUp' && listings.length) {
      event.preventDefault();
      setActive((i) => (i <= 0 ? listings.length - 1 : i - 1));
    } else if (event.key === 'Escape') {
      if (open && term) setOpen(false);
      else {
        setTerm('');
        event.currentTarget.blur();
      }
    }
  };

  const showList = open && searchActive;
  const optionId = (i) => `${listId}-opt-${i}`;
  let index = -1;

  return (
    <div
      ref={containerRef}
      className="relative flex h-9 items-center gap-3 border-b border-border px-3 transition-colors focus-within:bg-bg-card focus-within:shadow-[inset_0_0_0_1px_var(--ft-accent)]"
    >
      <span aria-hidden="true" className="shrink-0 whitespace-nowrap font-mono text-sm font-semibold text-accent">
        {promptFor(location)}
      </span>
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-label="Ligne de commande"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? optionId(active) : undefined}
        autoComplete="off"
        spellCheck={false}
        value={term}
        onChange={(event) => {
          setTerm(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Titre ou société (RIO, AIXA.DE, Rio Tinto) · commande (MACRO TAUX, MARCHÉS SÉANCES)"
        className="h-full min-w-0 flex-1 bg-transparent font-mono text-sm text-text-primary caret-accent placeholder:text-text-tertiary focus:outline-none focus-visible:outline-none"
      />
      {searching && <Loader2 size={13} className="shrink-0 animate-spin text-text-tertiary" aria-label="Recherche en cours" />}
      {/* Depuis F3-e la ligne partage sa largeur avec le bandeau : les rappels
          de touches ne s'affichent que sur un écran large. */}
      <span className="hidden shrink-0 items-center gap-1.5 font-mono text-xxs text-text-secondary 2xl:flex">
        <kbd className="rounded-badge border border-border-hover px-1 py-px">/</kbd>
        <span>saisir</span>
        <kbd className="ml-2 rounded-badge border border-border-hover px-1 py-px">ALT+1…9</kbd>
        <span>onglets</span>
        <kbd className="ml-2 rounded-badge border border-border-hover px-1 py-px">CTRL+K</kbd>
        <span>palette</span>
      </span>

      {showList && (
        <div
          id={listId}
          role="listbox"
          aria-label="Titres trouvés"
          className="absolute left-2 top-full z-40 max-h-[60vh] w-[calc(100%-16px)] max-w-[640px] overflow-y-auto rounded-b-btn border border-border-hover bg-bg-card shadow-2xl shadow-black/60"
        >
          {searching && listings.length === 0 ? (
            <p className="px-3 py-2 text-xs text-text-secondary">Recherche…</p>
          ) : view.status === 'unavailable' ? (
            <p className="px-3 py-2 text-xs text-text-secondary">
              {view.reasonLabel ? `Recherche indisponible : ${view.reasonLabel}` : 'Recherche indisponible pour le moment.'}
            </p>
          ) : listings.length === 0 ? (
            <p className="px-3 py-2 text-xs text-text-secondary">
              {/\s/.test(term.trim())
                ? 'Aucune société ne correspond.'
                : 'Aucune société ne correspond. Entrée ouvre le symbole tel quel.'}
            </p>
          ) : (
            <>
              {view.adrBiasDetected && (
                <p className="border-b border-border px-3 py-1.5 text-xxs leading-relaxed text-text-secondary">
                  Une cotation américaine arrive avant la cotation d’origine : c’est le classement de la source.
                  Choisissez la place, un certificat de dépôt n’a ni la même devise ni la même liquidité.
                </p>
              )}
              {view.groups.map((group) => (
                <div key={`${group.name}-${group.industry}`} className="border-b border-border py-1 last:border-b-0">
                  <p className="truncate px-3 pb-0.5 pt-1 text-xxs text-text-secondary" title={group.name}>
                    {group.name}
                    {group.sector ? ` · ${group.sector}` : ''}
                  </p>
                  {group.listings.map((listing) => {
                    index += 1;
                    const i = index;
                    return (
                      <div
                        key={listing.symbol}
                        id={optionId(i)}
                        role="option"
                        aria-selected={i === active}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => finish(tickerPath(listing.symbol))}
                        onMouseEnter={() => setActive(i)}
                        className={`flex cursor-pointer items-center gap-3 px-3 py-1 ${i === active ? 'bg-select-bg' : ''}`}
                      >
                        <span className="w-24 shrink-0 truncate font-mono text-xs font-medium text-text-primary">
                          {listing.symbol}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-xs text-text-secondary">
                          {listing.exchange ?? listing.exchange_code ?? '—'}
                        </span>
                        {/* `is_us_listing` par ligne : c'est le champ qui permet le choix éclairé. */}
                        <span className="shrink-0 text-xxs text-text-tertiary">
                          {listing.is_us_listing ? 'cotation américaine' : 'cotation locale'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))}
              <p className="bg-bg px-3 py-1.5 text-xxs leading-relaxed text-text-secondary">
                Regroupement par nom, secteur et industrie : une heuristique, la source ne fournit aucun identifiant
                d’émetteur. Aucun code ISIN n’est affiché : la seule source disponible rend l’identifiant d’une autre
                société lorsqu’elle ne trouve pas le titre exact.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
});

export default CommandLine;
