import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, MapPin, Search } from 'lucide-react';
import { useDebounced, SEARCH_DEBOUNCE_MS } from '../../hooks/useSymbolSearch';
import { useSymbolSearchByName } from '../../hooks/useDiscovery';
import { searchView } from '../../utils/marketDiscovery';

/**
 * Recherche par NOM, groupée par société, avec la place de cotation visible.
 *
 * ELLE REMPLACE l'autocomplétion par l'univers, et la raison est mesurée :
 * `/screener?q=` lit la table d'univers, qui est un INVENTAIRE et non une
 * autorité d'existence — `AIXA` en est absent alors qu'AIXTRON cote bel et
 * bien, et l'ancienne barre rendait donc zéro résultat sur un titre réel. La
 * nouvelle source le rend `AIXA.DE` au premier rang.
 *
 * **LE BIAIS EST MESURÉ ET IL EST MONTRÉ.** Sept requêtes sur vingt placent
 * l'ADR américain AVANT la cotation d'origine : `RIO` avant `RIO.L`, `SAN`
 * (Santander à New York) avant `SAN.MC`, `TM` avant `7203.T`. Ce n'est pas
 * une erreur de la source, c'est son classement, orienté audience
 * américaine — mais un utilisateur qui prend le premier résultat prend l'ADR
 * sans le savoir, et un ADR n'a ni la même devise, ni la même liquidité, ni
 * le même ratio que l'action sous-jacente.
 *
 * D'où le groupement PAR SOCIÉTÉ : les places apparaissent côte à côte, et le
 * choix reste à l'utilisateur, qui le fait en VOYANT les options. Le
 * groupement se fait sur (nom, secteur, industrie) — la source ne donne aucun
 * identifiant d'émetteur — donc c'est une heuristique, et elle est nommée
 * sous la liste. Le contre-exemple est rassurant : « Santander » rend trois
 * entités du même secteur sous trois noms différents, qui restent séparées.
 *
 * **Aucun ISIN n'est affiché, parce qu'aucun n'est servi.** La seule source
 * disponible rend l'ISIN d'une AUTRE société quand elle ne trouve pas le
 * ticker exact, et ces faux ISIN passent leur propre clé de contrôle. Ne pas
 * combler ce trou par une autre source sans mesure.
 */
export default function SymbolSearchBox() {
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const debounced = useDebounced(term, SEARCH_DEBOUNCE_MS);
  const cleaned = debounced.trim();
  const { data, isFetching } = useSymbolSearchByName(cleaned, { enabled: open });
  const view = searchView(data);

  // Un clic dehors referme. Sans cela le panneau reste ouvert sur la page
  // suivante et masque son contenu.
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const go = (symbol) => {
    setOpen(false);
    setTerm('');
    navigate(`/ticker/${symbol}`);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
    // Entrée sur une saisie non résolue : on tente le symbole tel quel, comme
    // avant. C'est la seule voie pour un symbole qu'on connaît déjà par cœur.
    if (event.key === 'Enter' && term.trim() !== '') {
      go(term.trim().toUpperCase());
    }
  };

  const searching = open && cleaned.length >= 2 && (isFetching || cleaned !== term.trim());

  return (
    <div className="relative w-full max-w-md" ref={containerRef}>
      <Search
        size={14}
        strokeWidth={1.5}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none"
      />
      <input
        type="text"
        value={term}
        onChange={(event) => {
          setTerm(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder="Rechercher une société ou un ticker (ex : AIXTRON, Rio Tinto, AAPL)…"
        className="w-full h-8 bg-bg-card border border-border rounded-btn pl-9 pr-8 text-sm text-text-primary placeholder:text-text-tertiary focus:outline-none focus:border-border-hover transition-colors"
      />
      {searching && (
        <Loader2
          size={13}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-text-tertiary animate-spin"
        />
      )}

      {open && cleaned.length >= 2 && (
        <div className="absolute left-0 right-0 top-9 z-30 bg-bg-card border border-border rounded-card shadow-xl max-h-[70vh] overflow-y-auto">
          {view.status === 'unavailable' ? (
            <p className="px-3 py-3 text-xxs text-text-tertiary">
              {view.reasonLabel
                ? `Recherche indisponible : ${view.reasonLabel}`
                : 'Recherche indisponible pour le moment.'}
            </p>
          ) : view.groups?.length === 0 ? (
            <p className="px-3 py-3 text-xxs text-text-tertiary">
              Aucune société ne correspond. La recherche porte sur le nom et
              sur le symbole.
            </p>
          ) : (
            <>
              {view.adrBiasDetected && (
                <p className="px-3 py-2 text-xxs text-text-tertiary leading-relaxed border-b border-border">
                  Sur cette recherche, une cotation américaine arrive avant la
                  cotation d’origine — c’est le classement de la source, orienté
                  audience américaine. Choisissez la place : un certificat de
                  dépôt n’a ni la même devise, ni la même liquidité, ni le même
                  rapport au titre sous-jacent.
                </p>
              )}

              {view.groups?.map((group) => (
                <div key={`${group.name}-${group.industry}`} className="border-b border-border last:border-b-0">
                  <div className="px-3 pt-2 pb-1">
                    <p className="text-xs text-text-primary font-medium truncate" title={group.name}>
                      {group.name}
                    </p>
                    {(group.sector || group.industry) && (
                      <p className="text-xxs text-text-tertiary truncate">
                        {[group.sector, group.industry].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                  <ul className="pb-1">
                    {group.listings.map((listing) => (
                      <li key={listing.symbol}>
                        <button
                          type="button"
                          onClick={() => go(listing.symbol)}
                          className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-bg-hover transition-colors text-left"
                        >
                          <span className="font-mono text-[13px] font-tabular text-text-primary w-24 shrink-0 truncate">
                            {listing.symbol}
                          </span>
                          <span className="flex items-center gap-1 text-xxs text-text-secondary min-w-0">
                            <MapPin size={9} strokeWidth={1.5} className="shrink-0" />
                            <span className="truncate">
                              {listing.exchange ?? listing.exchange_code ?? '—'}
                            </span>
                          </span>
                          {/* `is_us_listing` par ligne : c'est le champ qui
                              permet le choix éclairé, donc il est rendu, pas
                              seulement utilisé pour trier. */}
                          <span className="ml-auto text-xxs text-text-tertiary shrink-0">
                            {listing.is_us_listing
                              ? 'cotation américaine'
                              : 'cotation locale'}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              <div className="px-3 py-2 space-y-1 bg-bg">
                {view.grouping && (
                  <p className="text-xxs text-text-disabled leading-relaxed">
                    Regroupement par nom, secteur et industrie — une heuristique :
                    la source ne fournit aucun identifiant d’émetteur, donc deux
                    homonymes du même secteur seraient fusionnés.
                  </p>
                )}
                <p className="text-xxs text-text-disabled leading-relaxed">
                  Aucun code ISIN n’est affiché, et c’est délibéré : la seule
                  source disponible rend l’identifiant d’une autre société
                  lorsqu’elle ne trouve pas le titre exact, et ce faux
                  identifiant passe son propre contrôle d’intégrité.
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
