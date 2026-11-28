import { Coins } from 'lucide-react';
import { useMemo } from 'react';
import { useTickerDividendsList } from '../../hooks/useTickerDividendsList';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { formatCurrency } from '../../utils/format';
import { formatDateShort } from '../../utils/date';

export default function NextDividendCard({ symbol, currency = null }) {
  const { data: dividends, isLoading } = useTickerDividendsList(symbol);

  const nextDiv = useMemo(() => {
    if (!dividends || dividends.length === 0) return null;
    const now = new Date();
    const future = dividends.find((d) => new Date(d.date) >= now);
    return future || dividends[0];
  }, [dividends]);

  if (isLoading) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5">
        <LoadingSkeleton className="h-40" />
      </div>
    );
  }

  if (!nextDiv) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5">
        <div className="flex items-center gap-2 mb-3">
          <Coins size={16} strokeWidth={1.5} className="text-text-secondary" />
          <h3 className="text-xxs uppercase tracking-wider text-text-tertiary">
            Prochain dividende
          </h3>
        </div>
        <DataUnavailable
          reason={dividends ? "Aucun dividende dans l'historique servi" : 'Dividendes non lus'}
        />
      </div>
    );
  }

  const isFuture = new Date(nextDiv.date) >= new Date();
  const daysUntil = Math.ceil(
    (new Date(nextDiv.date) - new Date()) / (1000 * 60 * 60 * 24)
  );

  return (
    <div className="bg-bg-card border border-border rounded-card p-5">
      <div className="flex items-center gap-2 mb-3">
        <Coins size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-xxs uppercase tracking-wider text-text-tertiary">
          {isFuture ? 'Prochain dividende' : 'Dernier dividende versé'}
        </h3>
      </div>
      <div className="mb-4">
        <div className="text-3xl font-mono font-tabular text-text-primary mb-1">
          {formatCurrency(nextDiv.amount, currency)}
        </div>
        <div className="text-sm text-text-secondary font-mono">
          {nextDiv.frequency ? `${nextDiv.frequency} • ` : ''}
          {isFuture
            ? `Ex-div dans ${daysUntil} jour${daysUntil > 1 ? 's' : ''}`
            : 'Versé'}
        </div>
      </div>
      <div className="border-t border-border pt-3 space-y-1.5 text-sm">
        <div className="flex justify-between">
          <span className="text-text-secondary">Ex-dividende</span>
          <span className="text-text-primary font-mono font-tabular text-[13px]">
            {formatDateShort(nextDiv.date)}
          </span>
        </div>
        {nextDiv.paymentDate && (
          <div className="flex justify-between">
            <span className="text-text-secondary">Versement</span>
            <span className="text-text-primary font-mono font-tabular text-[13px]">
              {formatDateShort(nextDiv.paymentDate)}
            </span>
          </div>
        )}
        {nextDiv.declarationDate && (
          <div className="flex justify-between">
            <span className="text-text-secondary">Déclaration</span>
            <span className="text-text-tertiary font-mono font-tabular text-[13px]">
              {formatDateShort(nextDiv.declarationDate)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
