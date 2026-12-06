import { useMemo } from 'react';
import { computeBeatRate, beatRateSample, surprisesCoverage } from '../../utils/tickerData';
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
          Historique des résultats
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

  const beatRateCount = beatRateSample(surprises);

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
            <span className="text-text-secondary mr-2">Taux de résultats au-dessus de l’attendu :</span>
            {/* Aucune teinte : les seuils 75 % et 50 % n'avaient aucune source (F89). */}
            <span
              data-testid="taux-au-dessus-attendu"
              className="font-mono font-tabular font-semibold text-text-primary"
            >
              {formatPercent(beatRate, {
                alreadyPercent: false,
                withSign: false,
                decimals: 1,
              })}
            </span>
            <span className="text-text-tertiary ml-2">
              sur {beatRateCount} publication{beatRateCount > 1 ? 's' : ''} comparable{beatRateCount > 1 ? 's' : ''}
            </span>
          </div>
        )}
      </div>
      {coverage.stale && (
        <p className="px-4 py-2 border-b border-border text-xs text-text-secondary">
          La source n’a aucune publication plus récente que le {formatDateShort(coverage.newest)} : pas de taux de
          résultats au-dessus de l’attendu sur des résultats aussi anciens.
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
                BPA attendu
              </th>
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                BPA publié
              </th>
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                Surprise
              </th>
              {hasRevenue && (
                <>
                  <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                    CA attendu
                  </th>
                  <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-4">
                    CA publié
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
