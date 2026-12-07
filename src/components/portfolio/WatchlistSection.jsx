import { useMemo, useState } from 'react';
import { Plus, Star, Trash2, ArrowDown, ArrowUp } from 'lucide-react';
import { DataUnavailable, EmptyState, LoadingSkeleton, SectionHeader } from '../ui';
import SymbolAutocomplete from './SymbolAutocomplete';
import WatchlistChart from './WatchlistChart';
import WatchlistComposition from './WatchlistComposition';
import WatchlistCalendar from './WatchlistCalendar';
import WatchlistFilings from './WatchlistFilings';
import YearRangeLine from '../prices/YearRangeLine';
import {
  addErrorMessage,
  useAddToWatchlist,
  useRemoveFromWatchlist,
  useWatchlist,
} from '../../hooks/useWatchlist';
import {
  INDISPONIBLE_LABEL,
  WATCHLIST_COLUMNS,
  sortRows,
  truncationNotice,
} from '../../utils/watchlist';
import { useWatchlistMetrics } from '../../hooks/useWatchlistMetrics';
import {
  PAID_COLUMNS,
  mergeMetrics,
  metricsNotice,
  metricsView,
} from '../../utils/watchlistMetrics';
import {
  priceSeriesLabel,
  sectorLabel,
  watchlistUnavailableReasonLabel,
} from './labels';

/** Vert / rouge sur une variation. `0` reste NEUTRE : il n'est ni l'un ni l'autre. */
function changeColor(cellValue) {
  if (cellValue === null || cellValue === undefined) return '';
  if (cellValue > 0) return 'text-semantic-positive';
  if (cellValue < 0) return 'text-semantic-negative';
  return '';
}

/**
 * Une cellule servie. Le tiret porte TOUJOURS sa raison en infobulle.
 *
 * C'est la règle de l'écran : un tiret nu se lit « zéro » ou « bug » selon
 * l'humeur du lecteur, et les deux sont faux.
 */
function Cell({ cell, colorize = false }) {
  if (!cell.available) {
    return (
      <span
        className="text-text-tertiary cursor-help"
        title={cell.why || INDISPONIBLE_LABEL}
      >
        {cell.display}
      </span>
    );
  }
  return (
    <span className={colorize ? changeColor(cell.value) : ''}>{cell.display}</span>
  );
}

/**
 * Une cellule PAYANTE. Trois états, pas deux.
 *
 * `pending` n'est pas `missing` : la colonne arrive, elle n'est pas absente.
 * Le bloc de chargement a une largeur FIXE — sans elle, la colonne se
 * réduirait au tiret puis s'élargirait à la valeur, et toute la ligne
 * sauterait sous les yeux du lecteur.
 */
function PaidCell({ cell }) {
  if (cell.state === 'pending') {
    return (
      <span
        className="inline-block w-12 h-3 rounded bg-bg-hover animate-pulse align-middle"
        title="chargement en cours"
        aria-label="chargement en cours"
      />
    );
  }
  if (!cell.available) {
    return (
      <span className="text-text-tertiary cursor-help" title={cell.why}>
        {cell.display}
      </span>
    );
  }
  return <span>{cell.display}</span>;
}

export default function WatchlistSection() {
  const { data: view, isLoading, isError } = useWatchlist();
  // Hook INDÉPENDANT : ni sa lenteur, ni son échec, ni son absence ne peuvent
  // atteindre le tableau. Il n'est jamais attendu — aucune de ses trois
  // valeurs de retour n'entre dans une garde de rendu.
  const paid = useWatchlistMetrics();
  const add = useAddToWatchlist();
  const remove = useRemoveFromWatchlist();

  const [term, setTerm] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [sort, setSort] = useState({ key: 'change1y', direction: 'desc' });

  const metrics = useMemo(
    () =>
      metricsView(paid.data, { isLoading: paid.isLoading, isError: paid.isError }),
    [paid.data, paid.isLoading, paid.isError]
  );

  // FUSION D'ABORD, TRI ENSUITE. L'inverse trierait les lignes gratuites puis
  // y collerait des métriques : le tri sur une colonne payante n'aurait alors
  // rien à trier. Et la fusion ne réordonne jamais — c'est `sortRows` qui
  // ordonne, sur la liste enrichie.
  const rows = useMemo(() => {
    if (!view) return [];
    const merged = mergeMetrics(view.rows, metrics.bySymbol, {
      loaded: metrics.state === 'ready',
    });
    return sortRows(merged, sort.key, sort.direction);
  }, [view, metrics, sort]);

  function submit(symbol) {
    const cleaned = (symbol ?? '').trim().toUpperCase();
    if (!cleaned) return;
    setFeedback(null);
    add.mutate(cleaned, {
      onSuccess: (created) => {
        setTerm('');
        setFeedback({ tone: 'ok', message: `${created.symbol} ajouté aux favoris.` });
      },
      onError: (error) => setFeedback(addErrorMessage(error)),
    });
  }

  function toggleSort(key) {
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'desc' ? 'asc' : 'desc' }
        : { key, direction: 'desc' }
    );
  }

  if (isLoading) return <LoadingSkeleton />;
  if (isError) return <DataUnavailable reason="Impossible de charger la watchlist" />;

  const notice = truncationNotice(view);

  return (
    <div className="space-y-4">
      <SectionHeader title="Watchlist" />

      {/* --- La comparaison, AU-DESSUS de la recherche ---------------------
          Son hook est INDÉPENDANT de celui du tableau : sa lenteur, son échec
          et son absence sont confinés à sa carte. Le tableau en dessous ne
          l'attend jamais. */}
      <WatchlistChart />

      {/* --- La COMPOSITION sectorielle, sous la comparaison ---------------
          Elle ne fait AUCUN appel : elle compte les lignes de la vue déjà
          chargée pour le tableau. Ni sa présence ni son absence ne peuvent donc
          retarder le tableau ou le graphe comparatif, et elle ne lance jamais —
          une watchlist vide ne rend rien du tout ici, l'`EmptyState` plus bas
          le dit déjà.

          Les lignes comptées sont celles du PAYLOAD (`view.rows`), avant tri et
          avant fusion des colonnes payantes : un décompte ne doit dépendre ni de
          l'ordre d'affichage ni de l'arrivée d'un second endpoint. */}
      <WatchlistComposition view={view} />

      {/* --- Recherche et ajout ------------------------------------------- */}
      <div className="bg-bg-card border border-border rounded-card p-4 space-y-2">
        <div className="flex items-start gap-2">
          <div className="flex-1">
            <SymbolAutocomplete
              value={term}
              onChange={setTerm}
              onPick={(item) => submit(item.symbol)}
              disabled={add.isPending}
            />
          </div>
          <button
            type="button"
            onClick={() => submit(term)}
            disabled={add.isPending || !term.trim()}
            className="flex items-center gap-1.5 h-[34px] px-3 rounded-btn border border-border text-sm text-text-primary hover:border-border-hover hover:bg-bg-hover disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Plus size={14} strokeWidth={1.5} />
            {add.isPending ? 'Ajout…' : 'Suivre'}
          </button>
        </div>

        {/* Un doublon est une INFORMATION, pas une panne : il se distingue
            d'une erreur technique par sa teinte et par sa phrase. */}
        {feedback && (
          <p
            className={`text-xxs ${
              feedback.tone === 'error'
                ? 'text-semantic-negative'
                : feedback.tone === 'ok'
                  ? 'text-semantic-positive'
                  : 'text-text-secondary'
            }`}
          >
            {feedback.message}
          </p>
        )}

        <p className="text-xxs text-text-tertiary">
          La liste propose, elle n’impose pas : un titre absent de l’univers
          reste ajoutable.
        </p>
      </div>

      {/* --- La troncature, jamais muette --------------------------------- */}
      {notice && (
        <p className="text-xxs text-semantic-warning">{notice}</p>
      )}

      {/* --- Le tableau, ou l'état du premier jour ------------------------ */}
      {view.isEmpty ? (
        <div className="bg-bg-card border border-border rounded-card">
          <EmptyState
            icon={Star}
            title="Aucun titre suivi pour l’instant"
            description="Cherche un titre ci-dessus et clique sur Suivre. La watchlist est indépendante du portefeuille : suivre un titre ne l’achète pas, et en acheter un ne l’ajoute pas ici."
          />
        </div>
      ) : (
        <div className="bg-bg-card border border-border rounded-card overflow-hidden">
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-border">
                  {[...WATCHLIST_COLUMNS, ...PAID_COLUMNS].map((col) => (
                    <th
                      key={col.key}
                      className={`text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3 ${
                        col.align === 'left' ? 'text-left' : 'text-right'
                      }`}
                    >
                      {col.sortKey ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(col.sortKey)}
                          className="inline-flex items-center gap-1 uppercase tracking-wider hover:text-text-primary transition-colors"
                        >
                          {col.label}
                          {sort.key === col.sortKey &&
                            (sort.direction === 'desc' ? (
                              <ArrowDown size={11} strokeWidth={1.5} />
                            ) : (
                              <ArrowUp size={11} strokeWidth={1.5} />
                            ))}
                        </button>
                      ) : (
                        col.label
                      )}
                    </th>
                  ))}
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const reason = watchlistUnavailableReasonLabel(row.unavailableReason);
                  return (
                    <tr
                      key={row.symbol}
                      className="border-b border-border hover:bg-bg-hover transition-colors"
                    >
                      <td className="py-1.5 px-3 text-left">
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-[13px] text-text-primary font-semibold">
                            {row.symbol}
                          </span>
                          <span className="text-xxs text-text-secondary truncate max-w-[18rem]">
                            {row.company || '—'}
                          </span>
                          <span className="text-xxs text-text-tertiary shrink-0">
                            {row.mic || '—'}
                          </span>
                        </div>
                        {/* La raison du back, traduite. Une ligne muette reste
                            affichée et DIT pourquoi elle est vide. */}
                        {reason && (
                          <p className="text-xxs text-text-tertiary mt-0.5">
                            {INDISPONIBLE_LABEL} — {reason}
                          </p>
                        )}
                      </td>

                      {/* LE SECTEUR — un titre non classé affiche « non
                          classé », jamais une case vide et jamais « — ». Le
                          tiret est réservé aux données INDISPONIBLES sur cet
                          écran, et il porte toujours une raison ; ici la donnée
                          est parfaitement connue, c'est le CLASSEMENT qui
                          manque. Teinte tertiaire et italique pour que la
                          colonne se lise d'un coup d'œil sans confondre les deux
                          états. */}
                      <td className="py-1.5 px-3 text-left whitespace-nowrap">
                        {row.sector ? (
                          <span className="text-xs text-text-secondary">
                            {sectorLabel(row.sector)}
                          </span>
                        ) : (
                          <span
                            className="text-xs text-text-tertiary italic"
                            title="titre présent dans l’univers, mais qu’aucune classification sectorielle ne couvre"
                          >
                            {sectorLabel(null)}
                          </span>
                        )}
                      </td>

                      <td className="font-mono text-[13px] font-tabular py-1.5 px-3 text-right">
                        <Cell cell={row.lastClose} />
                        {/* L'âge de la donnée, toujours visible : ce n'est pas
                            un prix, c'est une clôture, et elle porte sa date. */}
                        {row.lastCloseDate && (
                          <span className="block text-xxs text-text-tertiary font-sans">
                            {row.lastCloseDate}
                          </span>
                        )}
                      </td>

                      <td className="font-mono text-[13px] font-tabular py-1.5 px-3 text-right">
                        <Cell cell={row.change1d} colorize />
                      </td>
                      <td className="font-mono text-[13px] font-tabular py-1.5 px-3 text-right">
                        <Cell cell={row.change1mo} colorize />
                      </td>
                      <td className="font-mono text-[13px] font-tabular py-1.5 px-3 text-right">
                        <Cell cell={row.change1y} colorize />
                      </td>
                      <td className="font-mono text-[13px] font-tabular py-1.5 px-3 text-right text-text-secondary">
                        <Cell cell={row.band52w} />
                      </td>
                      <td className="font-mono text-[13px] font-tabular py-1.5 px-3 text-right">
                        <Cell cell={row.position52w} />
                      </td>

                      {/* --- Les trois colonnes PAYANTES, en second temps --- */}
                      <td className="font-mono text-[13px] font-tabular py-1.5 px-3 text-right">
                        <PaidCell cell={row.peRatio} />
                      </td>
                      <td className="font-mono text-[13px] font-tabular py-1.5 px-3 text-right">
                        <PaidCell cell={row.dividendYield} />
                      </td>
                      <td className="font-mono text-[13px] font-tabular py-1.5 px-3 text-right">
                        <PaidCell cell={row.volatility} />
                      </td>
                      {/* L'état de séance : valeur brute, heure UTC dessous. */}
                      <td className="font-mono text-[13px] font-tabular py-1.5 px-3 text-right">
                        <PaidCell cell={row.marketState} />
                        {row.marketState.available && (
                          <span
                            className={`block text-xxs font-sans ${
                              row.marketState.at.available
                                ? 'text-text-tertiary'
                                : 'text-text-tertiary cursor-help'
                            }`}
                            title={row.marketState.at.why ?? undefined}
                          >
                            {row.marketState.at.available
                              ? row.marketState.at.display
                              : `heure ${INDISPONIBLE_LABEL.toLowerCase()}`}
                          </span>
                        )}
                      </td>

                      <td className="py-1.5 px-2 text-right">
                        {confirming === row.symbol ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                remove.mutate(row.symbol, {
                                  onSettled: () => setConfirming(null),
                                })
                              }
                              className="text-xxs text-semantic-negative hover:underline"
                            >
                              Retirer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirming(null)}
                              className="text-xxs text-text-tertiary hover:underline"
                            >
                              Annuler
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            title={`Retirer ${row.symbol} des favoris`}
                            onClick={() => setConfirming(row.symbol)}
                            className="text-text-tertiary hover:text-semantic-negative transition-colors"
                          >
                            <Trash2 size={14} strokeWidth={1.5} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- Ce que valent les nombres, discrètement ---------------------- */}
      {!view.isEmpty && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          {view.count} titre{view.count > 1 ? 's' : ''} suivi
          {view.count > 1 ? 's' : ''}
          {view.lastCloseDate ? ` · clôtures du ${view.lastCloseDate}` : ''}
          {priceSeriesLabel(view.priceSeries)
            ? ` · ${priceSeriesLabel(view.priceSeries)}`
            : ''}
          . Les variations sont des rendements de prix, hors dividendes.
        </p>
      )}
      {!view.isEmpty && <YearRangeLine basis={view.yearRangeBasis} reason={view.yearRangeBasisReason} />}

      {/* --- Ce que valent les trois colonnes payantes ------------------- */}
      {!view.isEmpty && metricsNotice(metrics) && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          {metricsNotice(metrics)}
        </p>
      )}

      {/* Un échec des colonnes payantes tient en UNE PHRASE, sous le tableau.
          Il ne prend ni la place du tableau, ni un état d'erreur de page : les
          six colonnes gratuites sont là et restent lisibles. */}
      {!view.isEmpty && metrics.state === 'failed' && (
        <p className="text-xxs text-text-tertiary">
          PER, rendement et volatilité n’ont pas pu être chargés. Le reste du
          tableau est à jour.
        </p>
      )}

      {/* --- Le calendrier des publications, SOUS le tableau --------------
          Un complément, pas une colonne : son hook est indépendant, replié par
          défaut, et ne lance sa requête qu'à l'ouverture. Une watchlist vide
          ne l'affiche pas — l'`EmptyState` plus haut le dit déjà. */}
      {!view.isEmpty && <WatchlistCalendar />}

      {/* --- Les nouveaux dépôts SEC (R22-2) : même règle, panneau replié. */}
      {!view.isEmpty && <WatchlistFilings />}
    </div>
  );
}
