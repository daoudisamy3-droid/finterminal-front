import { formatLargeNumber, formatNumber } from '../../utils/format';

export default function ForwardEstimatesTable({ estimates, currency = 'USD' }) {
  const currencySymbol =
    currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';

  if (!estimates || estimates.type !== 'forward' || estimates.rows.length === 0) {
    return null;
  }

  const currentYear = new Date().getFullYear();
  const forwardRows = estimates.rows.filter(
    (r) => parseInt(r.year, 10) >= currentYear
  );
  if (forwardRows.length === 0) return null;

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-sm font-semibold text-text-primary">
          Estimations forward (consensus analystes)
        </h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                Année
              </th>
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                Revenue (avg)
              </th>
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                EBITDA (avg)
              </th>
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                Résultat net
              </th>
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                EPS (avg)
              </th>
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                EPS (low–high)
              </th>
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                Analystes
              </th>
            </tr>
          </thead>
          <tbody>
            {forwardRows.map((row) => (
              <tr
                key={row.year}
                className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors"
              >
                <td className="text-left py-2 px-4 text-sm text-text-primary font-mono font-tabular">
                  {row.year}
                </td>
                <td className="text-right py-2 px-4 font-mono text-[13px] text-text-primary font-tabular">
                  {row.revenueAvg
                    ? formatLargeNumber(row.revenueAvg, currencySymbol)
                    : '—'}
                </td>
                <td className="text-right py-2 px-4 font-mono text-[13px] text-text-secondary font-tabular">
                  {row.ebitdaAvg
                    ? formatLargeNumber(row.ebitdaAvg, currencySymbol)
                    : '—'}
                </td>
                <td className="text-right py-2 px-4 font-mono text-[13px] text-text-secondary font-tabular">
                  {row.netIncomeAvg
                    ? formatLargeNumber(row.netIncomeAvg, currencySymbol)
                    : '—'}
                </td>
                <td className="text-right py-2 px-4 font-mono text-[13px] text-text-primary font-tabular">
                  {row.epsAvg ? formatNumber(row.epsAvg, 2) : '—'}
                </td>
                <td className="text-right py-2 px-4 font-mono text-xs text-text-tertiary font-tabular whitespace-nowrap">
                  {row.epsLow && row.epsHigh
                    ? `${formatNumber(row.epsLow, 2)} – ${formatNumber(row.epsHigh, 2)}`
                    : '—'}
                </td>
                <td className="text-right py-2 px-4 font-mono text-[13px] text-text-tertiary font-tabular">
                  {row.numAnalystsEps || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
