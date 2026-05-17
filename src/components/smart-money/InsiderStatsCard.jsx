import { useMemo } from 'react';
import { computeInsiderStats } from '../../utils/tickerData';
import { formatLargeNumber } from '../../utils/format';

export default function InsiderStatsCard({ transactions, currency = 'USD' }) {
  const stats = useMemo(
    () => computeInsiderStats(transactions, 180),
    [transactions]
  );
  const currencySymbol =
    currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';

  if (!stats) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
          Activité insiders (6 mois)
        </div>
        <div className="text-text-tertiary text-sm py-4 text-center">
          Aucune activité récente
        </div>
      </div>
    );
  }

  let verdict = 'NEUTRE';
  let verdictColor = 'text-text-secondary';
  if (stats.buyCount > 0 && stats.totalBuyValue > stats.totalSellValue) {
    verdict = 'ACCUMULATION';
    verdictColor = 'text-semantic-positive';
  } else if (stats.totalSellValue > stats.totalBuyValue * 2) {
    verdict = 'DISTRIBUTION';
    verdictColor = 'text-semantic-negative';
  }

  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary">
          Activité insiders (6 mois)
        </div>
        <div className={`text-xs font-semibold ${verdictColor}`}>{verdict}</div>
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-text-secondary">Achats</span>
          <span className="text-semantic-positive font-mono font-tabular">
            {stats.buyCount}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">Ventes</span>
          <span className="text-semantic-negative font-mono font-tabular">
            {stats.sellCount}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">Grants/RSU</span>
          <span className="text-text-tertiary font-mono font-tabular">
            {stats.grantCount}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">Donations</span>
          <span className="text-text-tertiary font-mono font-tabular">
            {stats.giftCount}
          </span>
        </div>
      </div>
      <div className="border-t border-border mt-3 pt-3 space-y-1.5 text-sm">
        <div className="flex justify-between">
          <span className="text-text-secondary">Valeur achetée</span>
          <span className="text-semantic-positive font-mono font-tabular text-[13px]">
            {stats.totalBuyValue > 0
              ? formatLargeNumber(stats.totalBuyValue, currencySymbol)
              : '—'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">Valeur vendue</span>
          <span className="text-semantic-negative font-mono font-tabular text-[13px]">
            {stats.totalSellValue > 0
              ? formatLargeNumber(stats.totalSellValue, currencySymbol)
              : '—'}
          </span>
        </div>
        <div className="flex justify-between border-t border-border pt-1.5 mt-1.5">
          <span className="text-text-secondary font-semibold">Net</span>
          <span
            className={`font-mono font-tabular text-[13px] font-semibold ${
              stats.netActivity >= 0
                ? 'text-semantic-positive'
                : 'text-semantic-negative'
            }`}
          >
            {stats.netActivity >= 0 ? '+' : ''}
            {formatLargeNumber(stats.netActivity, currencySymbol)}
          </span>
        </div>
      </div>
    </div>
  );
}
