import { Calendar } from 'lucide-react';
import { useTickerNextEarnings } from '../../hooks/useTickerNextEarnings';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { formatLargeNumber, formatNumber, currencySymbol as symbolFor } from '../../utils/format';
import { formatDateLong } from '../../utils/date';

export default function NextEarningsCard({ symbol, currency = null }) {
  const { data: nextEarnings, isLoading, isError } = useTickerNextEarnings(symbol);
  const currencySymbol = symbolFor(currency);

  if (isLoading) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5">
        <LoadingSkeleton className="h-40" />
      </div>
    );
  }

  if (!nextEarnings) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5">
        <div className="flex items-center gap-2 mb-3">
          <Calendar size={16} strokeWidth={1.5} className="text-text-secondary" />
          <h3 className="text-xxs uppercase tracking-wider text-text-tertiary">
            Prochains résultats trimestriels
          </h3>
        </div>
        <DataUnavailable reason={isError ? 'Date de résultats non lue' : 'Aucun prochain earnings annoncé'} />
      </div>
    );
  }

  const daysColor =
    nextEarnings.daysUntil <= 7
      ? 'text-semantic-warning'
      : nextEarnings.daysUntil <= 30
      ? 'text-semantic-positive'
      : 'text-text-secondary';

  return (
    <div className="bg-bg-card border border-border rounded-card p-5">
      <div className="flex items-center gap-2 mb-3">
        <Calendar size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-xxs uppercase tracking-wider text-text-tertiary">
          Prochains résultats trimestriels
        </h3>
      </div>
      <div className="mb-4">
        <div className="text-2xl font-mono text-text-primary mb-1">
          {formatDateLong(nextEarnings.date)}
        </div>
        <div className={`text-sm font-mono ${daysColor}`}>
          {nextEarnings.daysUntil === 0
            ? 'aujourd’hui'
            : `dans ${nextEarnings.daysUntil} jour${nextEarnings.daysUntil > 1 ? 's' : ''}`}
        </div>
        {nextEarnings.sourceNote && (
          <div className="text-xxs text-text-tertiary mt-1">{nextEarnings.sourceNote}</div>
        )}
      </div>
      <div className="border-t border-border pt-3 space-y-1.5 text-sm">
        <div className="flex justify-between">
          <span className="text-text-secondary">EPS estimé</span>
          <span className="text-text-primary font-mono font-tabular text-[13px]">
            {nextEarnings.epsEstimated !== null &&
            nextEarnings.epsEstimated !== undefined
              ? formatNumber(nextEarnings.epsEstimated, 2)
              : '—'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">CA estimé</span>
          <span className="text-text-primary font-mono font-tabular text-[13px]">
            {nextEarnings.revenueEstimated
              ? formatLargeNumber(nextEarnings.revenueEstimated, currencySymbol)
              : '—'}
          </span>
        </div>
      </div>
    </div>
  );
}
