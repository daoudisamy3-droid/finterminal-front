import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { micLabel } from './venues';
import { METRICS, formatFiscalPeriod, formatMetric } from './metricLabels';

const HEAD_CLASS =
  'text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3';

/**
 * En-tête d'une colonne métrique, cliquable.
 *
 * Le tri est TOUJOURS délégué au back : trier côté client ne réordonnerait que
 * la page courante, et donnerait l'illusion d'un classement sur l'univers
 * entier alors qu'il ne porte que sur 50 lignes.
 */
function SortableHead({ metric, sort, order, onSort }) {
  const active = sort === metric;
  return (
    <th className={`text-right ${HEAD_CLASS} whitespace-nowrap`}>
      <button
        type="button"
        onClick={() => onSort(metric)}
        title={
          active
            ? order === 'desc'
              ? 'Trié du plus grand au plus petit — cliquer pour inverser'
              : 'Trié du plus petit au plus grand — cliquer pour retirer le tri'
            : 'Trier sur cette colonne'
        }
        className={`inline-flex items-center gap-1 uppercase tracking-wider transition-colors ${
          active
            ? 'text-text-primary'
            : 'text-text-tertiary hover:text-text-secondary'
        }`}
      >
        {METRICS[metric]?.label ?? metric}
        {active &&
          (order === 'desc' ? <ChevronDown size={11} /> : <ChevronUp size={11} />)}
      </button>
    </th>
  );
}

// `DataTable` (components/ui) impose la police mono sur toutes les cellules et
// n'expose pas de clic ligne : on écrit la table à la main, comme HoldersTable
// et IndicesTable. Texte en sans-serif, colonnes courtes en mono tabulaire.
export default function ScreenerTable({
  items,
  metricColumns = [],
  sort,
  order,
  onSort,
}) {
  const navigate = useNavigate();

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className={`text-left ${HEAD_CLASS}`}>Symbole</th>
              <th className={`text-left ${HEAD_CLASS}`}>Nom</th>
              <th className={`text-left ${HEAD_CLASS}`}>Secteur</th>
              <th className={`text-left ${HEAD_CLASS}`}>Industrie</th>
              <th className={`text-left ${HEAD_CLASS}`}>Capitalisation</th>
              <th className={`text-left ${HEAD_CLASS}`}>Place</th>
              {metricColumns.map((metric) => (
                <SortableHead
                  key={metric}
                  metric={metric}
                  sort={sort}
                  order={order}
                  onSort={onSort}
                />
              ))}
              {/* Deux lignes comparées peuvent porter des exercices distants de
                  onze mois : 85 % des émetteurs clôturent en décembre, les
                  autres s'étalent sur dix mois. Une infobulle rendrait la
                  comparaison entre lignes impossible — c'est une colonne. */}
              {metricColumns.length > 0 && (
                <th
                  className={`text-right ${HEAD_CLASS} whitespace-nowrap`}
                  title="Clôture de l'exercice dont proviennent les ratios"
                >
                  Exercice
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr
                key={item.symbol}
                onClick={() => navigate(`/ticker/${item.symbol}`)}
                className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors cursor-pointer"
              >
                <td className="py-2 px-3 font-mono text-[13px] text-text-primary font-tabular whitespace-nowrap">
                  {item.symbol}
                </td>
                <td
                  className="py-2 px-3 text-sm text-text-primary max-w-[280px] truncate"
                  title={item.name ?? undefined}
                >
                  {item.name ?? '—'}
                </td>
                <td className="py-2 px-3 text-sm text-text-secondary whitespace-nowrap">
                  {item.sector ?? '—'}
                </td>
                <td
                  className="py-2 px-3 text-sm text-text-secondary max-w-[220px] truncate"
                  title={item.industry ?? undefined}
                >
                  {item.industry ?? '—'}
                </td>
                <td className="py-2 px-3 font-mono text-[13px] text-text-secondary font-tabular whitespace-nowrap">
                  {item.market_cap ?? '—'}
                </td>
                <td
                  className="py-2 px-3 text-sm text-text-secondary whitespace-nowrap"
                  title={item.mic ?? undefined}
                >
                  {micLabel(item.mic)}
                </td>
                {metricColumns.map((metric) => {
                  const value = item[metric];
                  const missing = value === null || value === undefined;
                  return (
                    <td
                      key={metric}
                      className={`py-2 px-3 text-right font-mono text-[13px] font-tabular whitespace-nowrap ${
                        missing ? 'text-text-tertiary' : 'text-text-primary'
                      }`}
                    >
                      {formatMetric(metric, value)}
                    </td>
                  );
                })}
                {metricColumns.length > 0 && (
                  <td
                    className="py-2 px-3 text-right font-mono text-xs font-tabular text-text-tertiary whitespace-nowrap"
                    title={item.fiscal_period_end ?? undefined}
                  >
                    {formatFiscalPeriod(item.fiscal_period_end)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
