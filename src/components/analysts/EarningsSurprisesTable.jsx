import { useMemo } from 'react';
import { computeBeatRate, surprisesCoverage } from '../../utils/tickerData';
import { formatNumber, formatPercent, formatLargeNumber, currencySymbol as symbolFor } from '../../utils/format';
import { formatDateShort } from '../../utils/date';

export default function EarningsSurprisesTable({ surprises, currency = null }) {
  const currencySymbol = symbolFor(currency);
  const coverage = surprisesCoverage(surprises);
  const beatRate = useMemo(() => computeBeatRate(surprises), [surprises]);

  if (!surprises || surprises.length === 0) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
          Historique earnings
        </div>
        <div className="text-text-tertiary text-sm py-6 text-center">
          Aucun historique disponible
        </div>
      </div>
    );
  }

  const hasRevenue = surprises.some(
    (s) => s.revenueActual !== null && s.revenueActual !== undefined
  );

  const beatRateColor =
    beatRate === null
      ? 'text-text-primary'
      : beatRate > 0.75
      ? 'text-semantic-positive'
      : beatRate < 0.5
      ? 'text-semantic-negative'
      : 'text-text-primary';

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <div>
          {/* « Publications » : RIO publie par semestre, pas par trimestre. */}
          <h3 className="text-sm font-semibold text-text-primary">
            Surprises historiques ({coverage.count} publication{coverage.count > 1 ? 's' : ''})
          </h3>
          <div className="text-xs text-text-tertiary">
            {coverage.count > 1
              ? `Du ${formatDateShort(coverage.oldest)} au ${formatDateShort(coverage.newest)}`
              : `Le ${formatDateShort(coverage.newest)}`}
          </div>
        </div>
        {!coverage.stale && beatRate !== null && (
          <div className="text-xs">
            <span className="text-text-secondary mr-2">Beat Rate :</span>
            <span
              className={`font-mono font-tabular font-semibold ${beatRateColor}`}
            >
              {formatPercent(beatRate, {
                alreadyPercent: false,
                withSign: false,
                decimals: 1,
              })}
            </span>
          </div>
        )}
      </div>
      {coverage.stale && (
        <p className="px-4 py-2 border-b border-border text-xs text-text-secondary">
          La source n’a aucune publication plus récente que le {formatDateShort(coverage.newest)} : pas de Beat
          Rate sur des résultats aussi anciens.
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                Publication
              </th>
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                EPS Estimé
              </th>
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                EPS Réel
              </th>
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                Surprise
              </th>
              {hasRevenue && (
                <>
                  <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                    CA Estimé
                  </th>
                  <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                    CA Réel
                  </th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {surprises.map((s, idx) => {
              const surpriseColor =
                s.surprisePct === null || s.surprisePct === undefined
                  ? 'text-text-tertiary'
                  : s.surprisePct >= 0
                  ? 'text-semantic-positive'
                  : 'text-semantic-negative';
              return (
                <tr
                  key={`${s.date}-${idx}`}
                  className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors"
                >
                  <td className="text-left py-2 px-4 text-sm text-text-primary font-mono whitespace-nowrap">
                    {formatDateShort(s.date)}
                  </td>
                  <td className="text-right py-2 px-4 font-mono text-[13px] text-text-secondary font-tabular">
                    {s.epsEstimated !== null && s.epsEstimated !== undefined
                      ? formatNumber(s.epsEstimated, 2)
                      : '—'}
                  </td>
                  <td className="text-right py-2 px-4 font-mono text-[13px] text-text-primary font-tabular font-semibold">
                    {s.epsActual !== null && s.epsActual !== undefined
                      ? formatNumber(s.epsActual, 2)
                      : '—'}
                  </td>
                  <td
                    className={`text-right py-2 px-4 font-mono text-[13px] font-tabular ${surpriseColor}`}
                  >
                    {s.surprisePct !== null && s.surprisePct !== undefined
                      ? formatPercent(s.surprisePct, {
                          alreadyPercent: false,
                          withSign: true,
                          decimals: 2,
                        })
                      : '—'}
                  </td>
                  {hasRevenue && (
                    <>
                      <td className="text-right py-2 px-4 font-mono text-[13px] text-text-secondary font-tabular">
                        {s.revenueEstimated
                          ? formatLargeNumber(s.revenueEstimated, currencySymbol)
                          : '—'}
                      </td>
                      <td className="text-right py-2 px-4 font-mono text-[13px] text-text-primary font-tabular">
                        {s.revenueActual
                          ? formatLargeNumber(s.revenueActual, currencySymbol)
                          : '—'}
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
