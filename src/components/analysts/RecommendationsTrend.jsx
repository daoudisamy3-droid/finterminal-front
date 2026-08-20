import { formatNumber } from '../../utils/format';

const PERIOD_LABELS = {
  '0m': 'Ce mois',
  '-1m': 'M-1',
  '-2m': 'M-2',
  '-3m': 'M-3',
};

const COLUMNS = [
  { key: 'strongBuy', label: 'Strong Buy', tone: 'text-semantic-positive' },
  { key: 'buy', label: 'Buy', tone: 'text-semantic-positive' },
  { key: 'hold', label: 'Hold', tone: 'text-semantic-warning' },
  { key: 'sell', label: 'Sell', tone: 'text-semantic-negative' },
  { key: 'strongSell', label: 'Strong Sell', tone: 'text-semantic-negative' },
];

// Tendance du consensus sur les périodes servies.
//
// La profondeur dépend de la source et n'est pas normalisée : 4 périodes chez
// yfinance, 1 seule chez FMP. Quand il n'y en a qu'une, ce bloc ne s'affiche
// pas du tout — un tableau à une ligne intitulé « tendance » promettrait une
// évolution qu'on n'a pas mesurée. Le comptage courant reste lisible dans la
// jauge au-dessus.
//
// `formatNumber(value, 0)` rend « 0 » sur zéro et « — » sur null : un titre
// sans aucun vendeur (EOG, sur les quatre périodes) et un comptage absent ne
// s'écrivent pas pareil.
export default function RecommendationsTrend({ recommendations }) {
  if (!recommendations || !recommendations.hasTrend) return null;

  const { rows } = recommendations;

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-text-primary">
          Évolution des recommandations
        </h3>
        <span className="text-xxs text-text-tertiary">
          {rows.length} périodes · source {recommendations.source ?? '—'}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                Période
              </th>
              {COLUMNS.map((column) => (
                <th
                  key={column.key}
                  className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4"
                >
                  {column.label}
                </th>
              ))}
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const counts = COLUMNS.map((column) => row[column.key]);
              const known = counts.filter(
                (value) => value !== null && value !== undefined
              );
              // Total sur les seuls comptages connus, et « — » si aucun ne
              // l'est. Sommer en traitant les absents comme des zéros
              // rendrait un total plus petit que la réalité, sans le dire.
              const total =
                known.length === 0
                  ? null
                  : known.reduce((sum, value) => sum + value, 0);

              return (
                <tr
                  key={row.period}
                  className="border-b border-border last:border-0 hover:bg-bg-hover"
                >
                  <td className="py-2 px-4 text-sm text-text-primary">
                    {PERIOD_LABELS[row.period] ?? row.period}
                  </td>
                  {COLUMNS.map((column) => (
                    <td
                      key={column.key}
                      className={`py-2 px-4 text-right font-mono font-tabular text-[13px] ${column.tone}`}
                    >
                      {formatNumber(row[column.key], 0)}
                    </td>
                  ))}
                  <td className="py-2 px-4 text-right font-mono font-tabular text-[13px] text-text-primary">
                    {formatNumber(total, 0)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
