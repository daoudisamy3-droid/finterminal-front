import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronUp, Info, SearchX, Users } from 'lucide-react';
import { DataUnavailable, EmptyState, LoadingSkeleton } from '../ui';
import { formatDateShort } from '../../utils/date';
import { formatLargeNumber, formatNumber } from '../../utils/format';
import {
  formatDiscoveryValue,
  insiderClusterView,
  piotroskiLabel,
  valuePerBuyer,
} from '../../utils/discovery';
import { useInsiderClusterBuys } from '../../hooks/useDiscovery';
import ScreenerPagination from './ScreenerPagination';

const HEAD_CLASS =
  'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3';

// Les trois seules clés que la route accepte — `pattern` côté back, donc un
// autre nom rend 422 avant tout travail.
const SORTS = [
  { key: 'insider_buyers', label: 'Initiés' },
  { key: 'insider_buy_value', label: 'Montant déclaré' },
  { key: 'market_cap_usd', label: 'Capitalisation' },
];

function SortableHead({ column, sort, order, onSort, align = 'right' }) {
  const active = sort === column.key;
  return (
    <th className={`text-${align} ${HEAD_CLASS} whitespace-nowrap`}>
      <button
        type="button"
        onClick={() => onSort(column.key)}
        className={`inline-flex items-center gap-1 uppercase tracking-wider transition-colors ${
          active ? 'text-text-primary' : 'text-text-tertiary hover:text-text-secondary'
        }`}
      >
        {column.label}
        {active && (order === 'desc' ? <ChevronDown size={11} /> : <ChevronUp size={11} />)}
      </button>
    </th>
  );
}

/**
 * Achats groupés d'initiés — UNE MESURE, ET RIEN DE PLUS.
 *
 * Ce que la vue sert est un compte de dépôts publics sur une fenêtre datée.
 * Elle n'en tire aucune conclusion, et le vocabulaire de jugement en est
 * exclu jusque dans les commentaires — `check:discovery` les grèpe.
 *
 * Aucun mot de recommandation, aucune couleur directionnelle : les montants
 * et les comptes sont rendus dans la couleur du texte, pas en vert. Un vert
 * sur « 29 initiés » ferait du compte un avis. `check:discovery` grèpe le
 * vocabulaire interdit dans ce fichier.
 *
 * **La fenêtre est en tête du payload et elle est en tête de l'écran.** Le
 * jeu SEC le plus récent au 2026-09-18 est `2026q1` : « récemment » veut dire
 * janvier-mars 2026, pas cette semaine. Une vue qui laisserait supposer le
 * contraire serait fausse de cinq mois, et ce serait la seule vraie façon de
 * mentir ici.
 */
export default function InsiderClusterView() {
  const navigate = useNavigate();
  const [minBuyers, setMinBuyers] = useState(3);
  const [sorting, setSorting] = useState({ sort: 'insider_buyers', order: 'desc' });
  const [offset, setOffset] = useState(0);

  const params = useMemo(() => {
    const next = { min_buyers: minBuyers, sort: sorting.sort, order: sorting.order };
    if (offset > 0) next.offset = offset;
    return next;
  }, [minBuyers, sorting, offset]);

  const { data, isLoading, isError, isFetching } = useInsiderClusterBuys(params);
  const view = insiderClusterView(data);

  const handleSort = (key) => {
    setSorting((current) =>
      current.sort === key
        ? { sort: key, order: current.order === 'desc' ? 'asc' : 'desc' }
        : { sort: key, order: 'desc' }
    );
    setOffset(0);
  };

  if (isLoading) {
    return (
      <div className="space-y-2">
        <LoadingSkeleton className="h-16" />
        <LoadingSkeleton className="h-[480px]" />
      </div>
    );
  }

  if (isError) {
    return <DataUnavailable reason="Les achats groupés d’initiés n’ont pas pu être chargés" />;
  }

  return (
    <div className="space-y-4">
      {/* LA FENÊTRE, EN TÊTE. Le jeu est nommé, ses bornes sont datées, et son
          retard est dit en clair — la SEC ne publie pas plus vite, donc c'est
          une propriété de la source et pas un défaut à corriger. */}
      <div className="bg-bg-card border border-border rounded-card p-4">
        <div className="flex items-start gap-3 flex-wrap justify-between">
          <div className="flex items-start gap-2.5 min-w-0">
            <Users size={15} strokeWidth={1.5} className="text-text-tertiary mt-0.5 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-text-primary">
                Fenêtre de dépôt :{' '}
                <span className="font-mono font-tabular">
                  {formatDateShort(view.window.start)} → {formatDateShort(view.window.end)}
                </span>
              </h2>
              <p className="text-xs text-text-secondary mt-1 leading-relaxed max-w-3xl">
                Jeu{' '}
                <span className="font-mono font-tabular text-text-primary">
                  {view.window.dataset ?? '—'}
                </span>{' '}
                des <span className="text-text-primary">Insider Transactions Data Sets</span> de la
                SEC, le plus récent publié. La SEC diffuse chaque jeu avec
                plusieurs mois de décalage :{' '}
                <span className="text-text-primary">« récemment » désigne cette fenêtre</span>, pas
                les dernières semaines. Un complément titre par titre est
                possible depuis la fiche de chaque société.
              </p>
              {view.window.snapshotDate && (
                <p className="text-xxs text-text-tertiary mt-1.5">
                  Jeu ingéré chez nous le {formatDateShort(view.window.snapshotDate)} — c’est la
                  date de notre lecture, pas celle des transactions.
                </p>
              )}
            </div>
          </div>

          <label className="flex flex-col gap-1 shrink-0">
            <span className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">
              Initiés distincts min
            </span>
            <select
              value={minBuyers}
              onChange={(event) => {
                setMinBuyers(Number(event.target.value));
                setOffset(0);
              }}
              className="bg-bg border border-border rounded-btn px-2.5 py-1.5 text-sm font-mono font-tabular text-text-primary hover:border-border-hover focus:outline-none focus:border-semantic-info transition-colors"
            >
              {[2, 3, 5, 8].map((value) => (
                <option key={value} value={value}>
                  ≥ {value}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* La phrase du back, VERBATIM. La réécrire créerait deux
            descriptions divergentes d'une même décision — et c'est celle qui
            dit que rien n'est conclu ici. */}
        {view.notice && (
          <p className="text-xxs text-text-tertiary leading-relaxed mt-3 pt-3 border-t border-border">
            {view.notice}
          </p>
        )}
      </div>

      {/* Le point à signaler, sobrement et SANS le transformer en filtre.
          Ce qui est mesuré est une contradiction entre deux champs servis :
          plus d'initiés distincts que de transactions déclarées. Un initié qui
          achète sur le marché produit au moins une transaction, donc 14
          acheteurs pour 2 transactions ne sont pas quatorze achats
          individuels — plusieurs déclarants figurent sur un même dépôt.
          L'interprétation la plus fréquente est nommée, pas affirmée : les
          lignes de tête sont massivement des sociétés récemment introduites en
          bourse, où l'opération est collective. */}
      {view.collectiveCount > 0 && (
        <div className="bg-bg-card border border-border rounded-card px-4 py-3 flex items-start gap-2.5">
          <Info size={14} strokeWidth={1.5} className="text-text-tertiary mt-0.5 shrink-0" />
          <p className="text-xxs text-text-secondary leading-relaxed">
            <span className="text-text-primary">
              {formatNumber(view.collectiveCount, 0)} ligne
              {view.collectiveCount > 1 ? 's' : ''} de cette page
            </span>{' '}
            comptent plus d’initiés distincts que de transactions déclarées :
            plusieurs déclarants y figurent donc sur un même dépôt, et le
            décompte ne peut pas être celui d’achats individuels. Ce sont
            souvent des sociétés récemment introduites en bourse, où
            l’« achat » est le volet d’une opération collective — souscription
            de dirigeants, placement à l’introduction — et n’a pas le même sens
            qu’un achat sur le marché deux ans plus tard. Les lignes concernées
            portent la mention « dépôt groupé » ; aucune n’est écartée.
          </p>
        </div>
      )}

      {view.status === 'empty' ? (
        <div className="bg-bg-card border border-border rounded-card">
          <EmptyState
            icon={SearchX}
            title="Aucune société sur cette fenêtre avec ce nombre d’initiés"
            description="Abaissez le seuil d’initiés distincts pour élargir la liste."
          />
        </div>
      ) : (
        <div
          className={`space-y-3 transition-opacity ${isFetching ? 'opacity-60' : 'opacity-100'}`}
        >
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm text-text-secondary font-mono font-tabular">
              {formatNumber(view.total, 0)} société{view.total > 1 ? 's' : ''}
            </p>
          </div>

          <div className="bg-bg-card border border-border rounded-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-border">
                    <th className={`text-left ${HEAD_CLASS}`}>Symbole</th>
                    <th className={`text-left ${HEAD_CLASS}`}>Nom</th>
                    <th className={`text-left ${HEAD_CLASS}`}>Secteur</th>
                    <SortableHead
                      column={SORTS[0]}
                      sort={sorting.sort}
                      order={sorting.order}
                      onSort={handleSort}
                    />
                    <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>Dépôts</th>
                    <SortableHead
                      column={SORTS[1]}
                      sort={sorting.sort}
                      order={sorting.order}
                      onSort={handleSort}
                    />
                    <th
                      className={`text-right ${HEAD_CLASS} whitespace-nowrap`}
                      title="Montant déclaré divisé par le nombre d'initiés — de l'arithmétique, rien de plus"
                    >
                      Par initié
                    </th>
                    <SortableHead
                      column={SORTS[2]}
                      sort={sorting.sort}
                      order={sorting.order}
                      onSort={handleSort}
                    />
                    <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>Piotroski</th>
                  </tr>
                </thead>
                <tbody>
                  {view.items.map((item) => (
                    <tr
                      key={item.symbol}
                      onClick={() => navigate(`/ticker/${item.symbol}`)}
                      className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors cursor-pointer"
                    >
                      <td className="py-2 px-3 font-mono text-[13px] text-text-primary font-tabular whitespace-nowrap">
                        {item.symbol}
                      </td>
                      <td
                        className="py-2 px-3 text-sm text-text-primary max-w-[260px]"
                        title={item.name ?? undefined}
                      >
                        <span className="block truncate">{item.name ?? '—'}</span>
                        {item.collectiveFiling && (
                          <span className="text-xxs text-text-tertiary">
                            dépôt groupé — {item.insider_buyers} initiés sur{' '}
                            {item.insider_buy_transactions} transactions
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-sm text-text-secondary whitespace-nowrap">
                        {item.sector ?? '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-primary whitespace-nowrap">
                        {formatNumber(item.insider_buyers, 0)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-secondary whitespace-nowrap">
                        {formatNumber(item.insider_buy_transactions, 0)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-primary whitespace-nowrap">
                        {formatLargeNumber(item.insider_buy_value, '$')}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-[13px] font-tabular text-text-secondary whitespace-nowrap">
                        {formatLargeNumber(valuePerBuyer(item), '$')}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-mono text-[13px] font-tabular whitespace-nowrap ${
                          item.market_cap_usd === null || item.market_cap_usd === undefined
                            ? 'text-text-tertiary'
                            : 'text-text-primary'
                        }`}
                        title={
                          item.market_cap_usd === null || item.market_cap_usd === undefined
                            ? 'capitalisation non calculable sur cette ligne — cf. les quatre refus documentés du back'
                            : undefined
                        }
                      >
                        {formatDiscoveryValue('market_cap_usd', item.market_cap_usd)}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-mono text-[13px] font-tabular whitespace-nowrap ${
                          item.piotroski === null || item.piotroski === undefined
                            ? 'text-text-tertiary'
                            : 'text-text-secondary'
                        }`}
                      >
                        {piotroskiLabel(item.piotroski, null)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <ScreenerPagination
            total={view.total}
            limit={view.limit ?? 50}
            offset={view.offset}
            onOffsetChange={setOffset}
          />

          <p className="text-xxs text-text-tertiary leading-relaxed">
            Seul le code de transaction « P » (achat sur le marché) est compté :
            les attributions et les retenues fiscales, qui représentent dix fois
            plus de lignes dans le même jeu, feraient passer chaque acquisition
            de droits pour une décision. Les initiés sont comptés distincts, par
            leur identifiant de déclarant. Le rapprochement se fait par
            identifiant d’émetteur et non par symbole — 175 dépôts portent
            littéralement « NONE » ou « N/A » comme symbole.
          </p>
        </div>
      )}
    </div>
  );
}
