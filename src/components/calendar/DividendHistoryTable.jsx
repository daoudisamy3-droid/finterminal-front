import { useTickerDividendsList } from '../../hooks/useTickerDividendsList';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { yearAgoComparison } from '../../utils/dividendCalendar';
import { formatCurrency, formatPercent } from '../../utils/format';
import { formatDateShort } from '../../utils/date';

export default function DividendHistoryTable({ symbol, currency = null }) {
  const { data: dividends, isLoading } = useTickerDividendsList(symbol);

  if (isLoading) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4">
        <LoadingSkeleton className="h-64" />
      </div>
    );
  }

  if (!dividends || dividends.length === 0) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4">
        <DataUnavailable
          reason={dividends ? "Aucun dividende dans l'historique servi" : 'Dividendes non lus'}
        />
      </div>
    );
  }

  const recent = dividends.slice(0, 15);
  const hasPaymentDate = recent.some((d) => d.paymentDate);

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-sm font-semibold text-text-primary">
          Historique des dividendes (15 derniers)
        </h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                Ex-div
              </th>
              {hasPaymentDate && (
                <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                  Versement
                </th>
              )}
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                Montant
              </th>
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                Δ sur un an
              </th>
            </tr>
          </thead>
          <tbody>
            {recent.map((div, idx) => {
              const comparison = yearAgoComparison(dividends, idx);
              const growth = comparison?.rate ?? null;
              const growthColor =
                growth === null
                  ? 'text-text-tertiary'
                  : growth > 0
                  ? 'text-semantic-positive'
                  : growth < 0
                  ? 'text-semantic-negative'
                  : 'text-text-tertiary';
              return (
                <tr
                  key={`${div.date}-${idx}`}
                  className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors"
                >
                  <td className="py-2 px-3 text-sm text-text-primary font-mono whitespace-nowrap">
                    {formatDateShort(div.date)}
                  </td>
                  {hasPaymentDate && (
                    <td className="py-2 px-3 text-sm text-text-secondary font-mono whitespace-nowrap">
                      {div.paymentDate ? formatDateShort(div.paymentDate) : '—'}
                    </td>
                  )}
                  <td className="py-2 px-3 text-right font-mono text-[13px] text-text-primary font-tabular whitespace-nowrap">
                    {formatCurrency(div.amount, currency)}
                  </td>
                  <td
                    className={`py-2 px-3 text-right font-mono text-[13px] font-tabular ${growthColor}`}
                    title={
                      comparison
                        ? `Comparé au ${formatDateShort(comparison.previousDate)} : ${formatCurrency(comparison.previousAmount, currency)}`
                        : 'Aucun versement détaché un an plus tôt, à 45 jours près'
                    }
                  >
                    {growth !== null
                      ? formatPercent(growth, {
                          alreadyPercent: false,
                          withSign: true,
                          decimals: 1,
                        })
                      : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="px-4 py-2 border-t border-border text-xxs text-text-tertiary">
        Montants ajustés des divisions d’actions. « Δ sur un an » compare au
        versement détaché un an plus tôt, à 45 jours près (un solde à un solde,
        un acompte à un acompte) ; sans pendant, « — ».
      </p>
    </div>
  );
}
