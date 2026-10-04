import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronUp, Info } from 'lucide-react';
import { COLUMN_LABELS, sortLabel } from './globalScreenerLabels';

/**
 * LE TABLEAU DE LA PRÉSÉLECTION MONDIALE — ET IL N'A AUCUNE COLONNE DE CRITÈRE.
 *
 * C'est la règle structurante de cet écran. La source ne rend AUCUNE valeur de
 * critère : la clé `fields` du corps POST est ignorée (3 champs demandés, 1
 * présent, et ce 1 est `symbol`), la réponse porte une forme de cotation fixe,
 * et `criterion_values_served` vaut `false` sur chaque réponse. Dessiner une
 * colonne « dette nette / EBITDA », « ROE », « marge » ou « couverture
 * d'intérêts » produirait donc une colonne vide ou à zéro — c'est-à-dire un
 * faux. Les critères vivent dans le FORMULAIRE, et ce qui revient à l'écran est
 * `filters_applied` : « voilà ce que j'ai demandé », jamais « voilà ce que ça
 * vaut ».
 *
 * `check:screener-global` compte les occurrences de ces noms dans ce fichier
 * par `grep -o … | wc -l` : la règle ne dépend donc pas de la bonne volonté du
 * prochain lecteur.
 *
 * DEUX UNITÉS PAR LIGNE, ET UNE TROISIÈME DEVISE QUI N'EN EST PAS UNE. Le prix
 * porte `price_unit` (qui peut être une sous-unité), la capitalisation porte
 * `market_cap_unit` — l'unité MAJEURE de la même devise — et
 * `reporting_currency` est la devise des COMPTES, l'unité de rien ici.
 * `SHEL.L` cote 3 596,5 GBp, capitalise en GBP et publie en USD : trois codes
 * sur une ligne, dont un seul est l'unité du prix.
 *
 * AUCUN TIRET NU. Chaque absence porte la raison servie par le back dans
 * `unavailable_reasons`, en infobulle — c'est le défaut des trois lignes de
 * `ValuationTab.jsx`, qui affichent « — » sans raison faute d'une prop pour la
 * porter, et qu'on ne refait pas ici.
 */

const HEAD_CLASS =
  'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3';

/** Un en-tête triable. Le tri est TOUJOURS délégué au back. */
function SortableHead({ field, column, sort, order, onSort, align = 'right' }) {
  const active = sort === field;
  return (
    <th className={`${align === 'right' ? 'text-right' : 'text-left'} ${HEAD_CLASS} whitespace-nowrap`}>
      <button
        type="button"
        onClick={() => onSort(field)}
        title={
          active
            ? order === 'desc'
              ? 'Trié du plus grand au plus petit — cliquer pour inverser'
              : 'Trié du plus petit au plus grand — cliquer pour inverser'
            : `Trier sur ${sortLabel(field)}`
        }
        className={`inline-flex items-center gap-1 uppercase tracking-wider transition-colors ${
          active ? 'text-text-primary' : 'text-text-tertiary hover:text-text-secondary'
        }`}
      >
        {COLUMN_LABELS[column]}
        {active && (order === 'desc' ? <ChevronDown size={11} /> : <ChevronUp size={11} />)}
      </button>
    </th>
  );
}

/**
 * UNE CELLULE NUMÉRIQUE, ET SON ABSENCE PORTE SA RAISON.
 *
 * `cell.display` vaut déjà « — » quand la valeur est `null` ; ce composant y
 * attache l'infobulle servie. `dashWithoutReason` est le garde-fou : si le back
 * cessait un jour de nommer une absence, l'écran le dirait au lieu de montrer
 * un tiret muet.
 */
function Cell({ cell }) {
  if (!cell) return <td className="text-right py-2 px-3 text-text-tertiary">—</td>;
  const reason = cell.reason;
  return (
    <td
      className="text-right py-2 px-3 font-mono font-tabular text-text-primary whitespace-nowrap"
      title={
        cell.value === null
          ? (reason?.label ?? reason?.code ?? 'Valeur non servie, sans raison nommée')
          : undefined
      }
    >
      <span className={cell.value === null ? 'text-text-tertiary' : undefined}>
        {cell.display}
      </span>
      {cell.dashWithoutReason && (
        <Info size={10} className="inline ml-1 text-text-tertiary" aria-hidden="true" />
      )}
    </td>
  );
}

export default function GlobalScreenerTable({ view, sort, order, onSort }) {
  const navigate = useNavigate();
  const rows = view?.rows ?? [];

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      {/* Le tableau porte seize colonnes de cotation : il déborde par
          construction sous 1 024 px, et c'est ce conteneur qui l'absorbe. Le
          débordement reste INTERNE — mesuré à 400 px, le corps de la page ne
          défile pas horizontalement. */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="border-b border-border">
            <tr>
              <SortableHead
                field="symbol"
                column="symbol"
                sort={sort}
                order={order}
                onSort={onSort}
                align="left"
              />
              <th className={`text-left ${HEAD_CLASS}`}>{COLUMN_LABELS.name}</th>
              <th className={`text-left ${HEAD_CLASS}`}>{COLUMN_LABELS.exchange}</th>
              <SortableHead
                field="price"
                column="price"
                sort={sort}
                order={order}
                onSort={onSort}
              />
              <SortableHead
                field="market_cap"
                column="market_cap"
                sort={sort}
                order={order}
                onSort={onSort}
              />
              <SortableHead
                field="pe"
                column="pe_trailing"
                sort={sort}
                order={order}
                onSort={onSort}
              />
              <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>
                {COLUMN_LABELS.forward_pe}
              </th>
              <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>
                {COLUMN_LABELS.price_to_book}
              </th>
              <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>
                {COLUMN_LABELS.eps_trailing_12m}
              </th>
              <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>
                {COLUMN_LABELS.book_value_per_share}
              </th>
              <SortableHead
                field="dividend_yield"
                column="dividend_yield_pct"
                sort={sort}
                order={order}
                onSort={onSort}
              />
              <SortableHead
                field="volume"
                column="volume"
                sort={sort}
                order={order}
                onSort={onSort}
              />
              <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>
                {COLUMN_LABELS.average_volume_3m}
              </th>
              <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>
                {COLUMN_LABELS.fifty_two_week_low}
              </th>
              <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>
                {COLUMN_LABELS.fifty_two_week_high}
              </th>
              <th className={`text-left ${HEAD_CLASS} whitespace-nowrap`}>
                {COLUMN_LABELS.reporting_currency}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.symbol}
                onClick={() => navigate(`/ticker/${row.symbol}/overview`)}
                className="border-b border-border last:border-0 hover:bg-bg-hover cursor-pointer transition-colors"
              >
                <td className="py-2 px-3 font-mono text-text-primary whitespace-nowrap">
                  {row.symbol}
                </td>
                <td className="py-2 px-3 text-text-secondary max-w-[220px] truncate" title={row.name ?? undefined}>
                  {row.name ?? '—'}
                </td>
                <td
                  className="py-2 px-3 text-text-secondary whitespace-nowrap"
                  title={
                    [row.exchangeName, row.market, row.quoteType]
                      .filter(Boolean)
                      .join(' · ') || undefined
                  }
                >
                  {row.exchange ?? '—'}
                </td>

                {/* LE PRIX, AVEC SON UNITÉ — qui peut être une sous-unité. */}
                <td
                  className="text-right py-2 px-3 font-mono font-tabular text-text-primary whitespace-nowrap"
                  title={
                    row.price === null
                      ? (row.priceReason?.label ?? undefined)
                      : `Unité servie : ${row.priceUnit ?? '—'}`
                  }
                >
                  {row.priceDisplay}
                </td>

                {/* LA CAPITALISATION, AVEC L'AUTRE UNITÉ, ET LA RÈGLE QUI L'A
                    CHOISIE. `devise_de_cotation` veut dire que l'unité majeure
                    n'a PAS été mesurée pour cette devise : la mention est
                    affichée plutôt que tue. */}
                <td
                  className="text-right py-2 px-3 font-mono font-tabular text-text-primary whitespace-nowrap"
                  title={
                    row.marketCap === null
                      ? (row.marketCapReason?.label ??
                        row.marketCapUnitReason?.label ??
                        undefined)
                      : (row.capUnitRuleLabel ?? undefined)
                  }
                >
                  <span className={row.marketCap === null ? 'text-text-tertiary' : undefined}>
                    {row.marketCapDisplay}
                  </span>
                  {row.marketCap !== null && !row.capUnitMeasured && (
                    <span className="ml-1 text-text-tertiary font-sans text-xxs">
                      (unité non mesurée)
                    </span>
                  )}
                </td>

                <Cell cell={row.peTrailing} />
                <Cell cell={row.forwardPe} />
                <Cell cell={row.priceToBook} />
                <Cell cell={row.epsTrailing12m} />
                <Cell cell={row.bookValuePerShare} />
                <Cell cell={row.dividendYieldPct} />
                <Cell cell={row.volume} />
                <Cell cell={row.averageVolume3m} />
                <Cell cell={row.fiftyTwoWeekLow} />
                <Cell cell={row.fiftyTwoWeekHigh} />

                {/* LA DEVISE DE PUBLICATION N'EST L'UNITÉ DE RIEN ICI. Elle
                    n'est signalée que lorsqu'elle DIFFÈRE de celle de la
                    capitalisation : l'identité n'enseigne rien. */}
                <td className="py-2 px-3 text-text-secondary whitespace-nowrap font-mono">
                  {row.reportingCurrency ?? '—'}
                  {row.reportingDiffers && (
                    <span
                      className="ml-1 text-text-tertiary font-sans text-xxs"
                      title={`Les comptes sont publiés en ${row.reportingCurrency} quand la capitalisation est servie en ${row.marketCapUnit}. Aucune conversion n’est faite.`}
                    >
                      ≠ {row.marketCapUnit}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
