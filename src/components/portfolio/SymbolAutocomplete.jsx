import { useState } from 'react';
import { Search } from 'lucide-react';
import { useSymbolSearch } from '../../hooks/useSymbolSearch';

const INPUT_CLASS =
  'w-full bg-bg border border-border rounded-btn pl-8 pr-2.5 py-1.5 text-sm ' +
  'font-mono text-text-primary placeholder:text-text-tertiary ' +
  'hover:border-border-hover focus:outline-none focus:border-semantic-info ' +
  'transition-colors';

/**
 * Recherche de titre dans l'univers, pour le formulaire de saisie.
 *
 * **Le champ reste libre.** La liste propose, elle n'impose pas : `VOXR` est
 * dans l'univers, mais un titre absent doit rester saisissable — l'univers est
 * un instantané rafraîchi à la main, et refuser ce qu'il ignore ferait
 * dépendre la saisie du portefeuille de la fraîcheur d'un fichier CSV.
 *
 * **Le symbole retenu est celui de la LIGNE choisie**, tel que l'univers le
 * porte. Choisir « AIXTRON SE » sur XETRA saisit `AIXA.DE`, pas `AIXA` — et
 * c'est un écart connu avec la table `transactions`, qui stocke `AIXA` pour la
 * position existante. La résolution des deux est le chantier N4, pas celui-ci.
 */
export default function SymbolAutocomplete({ value, onChange, onPick, disabled }) {
  const [open, setOpen] = useState(false);
  const { data, isSearching, enabled } = useSymbolSearch(value);
  const items = data?.items ?? [];

  return (
    <div className="relative">
      <Search
        size={14}
        strokeWidth={1.5}
        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none"
      />
      <input
        type="text"
        autoComplete="off"
        className={INPUT_CLASS}
        placeholder="AIXA.DE, EOG, Rio Tinto…"
        value={value}
        disabled={disabled}
        onChange={(event) => {
          onChange(event.target.value.toUpperCase());
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        // `onMouseDown` sur les entrées, pas `onClick` : le blur du champ part
        // avant le clic et fermerait la liste sous le curseur. Le délai laisse
        // passer une sélection au clavier sans garder la liste ouverte.
        onBlur={() => setTimeout(() => setOpen(false), 120)}
      />

      {open && enabled && (
        <div className="absolute z-20 mt-1 w-full bg-bg-card border border-border rounded-card shadow-lg overflow-hidden">
          {isSearching && (
            <div className="px-3 py-2 text-xxs text-text-tertiary">Recherche…</div>
          )}

          {!isSearching && items.length === 0 && (
            // Pas un état d'erreur : l'univers ne couvre pas tout, et le champ
            // reste libre. Annoncer un incident inviterait à retenter une
            // recherche qui ne rendra jamais rien.
            <div className="px-3 py-2 text-xxs text-text-tertiary">
              Aucun titre trouvé — la saisie reste possible.
            </div>
          )}

          {!isSearching &&
            items.map((item) => (
              <button
                key={item.symbol}
                type="button"
                className="w-full text-left px-3 py-2 hover:bg-bg-hover transition-colors flex items-baseline gap-2"
                onMouseDown={(event) => {
                  event.preventDefault();
                  onPick(item);
                  setOpen(false);
                }}
              >
                <span className="font-mono text-sm text-text-primary">
                  {item.symbol}
                </span>
                <span className="text-xxs text-text-secondary truncate flex-1">
                  {item.name}
                </span>
                <span className="text-xxs text-text-tertiary shrink-0">
                  {item.mic || '—'}
                </span>
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
