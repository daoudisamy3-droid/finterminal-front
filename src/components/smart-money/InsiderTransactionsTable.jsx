import { formatLargeNumber, formatNumber, currencySymbol as symbolFor } from '../../utils/format';
import { formatDateShort } from '../../utils/date';

const TYPE_LABELS = {
  BUY: { label: 'Achat', color: 'text-semantic-positive' },
  SELL: { label: 'Vente', color: 'text-semantic-negative' },
  GIFT: { label: 'Don', color: 'text-text-tertiary' },
  GRANT: { label: 'RSU/Grant', color: 'text-text-tertiary' },
};

export default function InsiderTransactionsTable({ transactions, currency = null }) {
  const currencySymbol = symbolFor(currency);

  if (!transactions || transactions.length === 0) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
          Transactions
        </div>
        <div className="text-text-tertiary text-sm py-6 text-center">
          Aucune transaction d'initié open-market sur la fenêtre
        </div>
      </div>
    );
  }

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-sm font-semibold text-text-primary">
          Transactions ({transactions.length})
        </h3>
      </div>
      <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 bg-bg-card z-10">
            <tr className="border-b border-border">
              <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                Date
              </th>
              <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                Insider
              </th>
              <th className="text-left text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                Titre
              </th>
              <th className="text-center text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                Type
              </th>
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                Actions
              </th>
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                Prix
              </th>
              <th className="text-right text-xxs uppercase tracking-wider text-text-tertiary font-medium py-2 px-3">
                Valeur
              </th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((t, idx) => {
              const typeInfo = TYPE_LABELS[t.type] || TYPE_LABELS.GRANT;
              const valueColor =
                t.type === 'BUY'
                  ? 'text-semantic-positive'
                  : t.type === 'SELL'
                  ? 'text-semantic-negative'
                  : 'text-text-tertiary';
              return (
                <tr
                  key={`${t.date}-${t.insider}-${idx}`}
                  className="border-b border-border last:border-b-0 hover:bg-bg-hover transition-colors"
                >
                  <td className="py-2 px-3 text-sm text-text-secondary font-mono whitespace-nowrap">
                    {t.date ? formatDateShort(t.date) : '—'}
                  </td>
                  <td className="py-2 px-3 text-sm text-text-primary whitespace-nowrap max-w-[180px] truncate" title={t.insider}>
                    {t.insider || '—'}
                  </td>
                  <td
                    className="py-2 px-3 text-xs text-text-tertiary whitespace-nowrap max-w-[180px] truncate"
                    title={t.security_title || t.position}
                  >
                    {t.security_title || t.position || '—'}
                  </td>
                  <td className="py-2 px-3 text-center">
                    <span className={`text-xs font-semibold ${typeInfo.color}`}>
                      {typeInfo.label}
                    </span>
                    {t.besidePlan && (
                      <span className="block text-xxs text-text-tertiary whitespace-nowrap">
                        à côté d’un plan
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[13px] text-text-primary font-tabular whitespace-nowrap">
                    {t.shares !== null && t.shares !== undefined
                      ? formatNumber(t.shares, 0)
                      : '—'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[13px] text-text-secondary font-tabular whitespace-nowrap">
                    {t.price !== null && t.price !== undefined && t.price > 0
                      ? `${currencySymbol}${formatNumber(t.price, 2)}`
                      : '—'}
                  </td>
                  <td
                    className={`py-2 px-3 text-right font-mono text-[13px] font-tabular whitespace-nowrap ${valueColor}`}
                  >
                    {t.value !== null && t.value !== undefined && t.value > 0
                      ? formatLargeNumber(t.value, currencySymbol)
                      : '—'}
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
