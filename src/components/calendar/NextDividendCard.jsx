import { Coins } from 'lucide-react';
import { useMemo } from 'react';
import { useTickerDividendsList } from '../../hooks/useTickerDividendsList';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { formatCurrency } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import {
  daysFrom,
  dividendFrequencyLabel,
  inDaysText,
  lastExDividend,
  nextExDividend,
  paymentStatus,
  todayOf,
} from '../../utils/dividendCalendar';

// F165 : le plus proche à venir (jour même compris), sinon le dernier détaché ;
// « versé » seulement quand la date de versement servie est passée.
function statusText(div, isFuture, today) {
  if (isFuture) return `Détachement ${inDaysText(daysFrom(today, div.date.slice(0, 10)))}`;
  const pay = paymentStatus(div, today);
  if (pay.status === 'paid') return `Versé le ${formatDateShort(pay.date)}`;
  if (pay.status === 'pending') return `Détaché, versement le ${formatDateShort(pay.date)}`;
  return 'Détaché ; date de versement non servie par la source';
}

export default function NextDividendCard({ symbol, currency = null }) {
  const { data: dividends, isLoading } = useTickerDividendsList(symbol);
  const today = todayOf();

  const view = useMemo(() => {
    const next = nextExDividend(dividends, today);
    if (next) return { div: next, isFuture: true };
    const last = lastExDividend(dividends, today);
    return last ? { div: last, isFuture: false } : null;
  }, [dividends, today]);

  if (isLoading) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5">
        <LoadingSkeleton className="h-40" />
      </div>
    );
  }

  if (!view) {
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

  const { div: nextDiv, isFuture } = view;
  const frequency = dividendFrequencyLabel(nextDiv.frequency);

  return (
    <div className="bg-bg-card border border-border rounded-card p-5">
      <div className="flex items-center gap-2 mb-3">
        <Coins size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-xxs uppercase tracking-wider text-text-tertiary">
          {isFuture ? 'Prochain dividende' : 'Dernier dividende détaché'}
        </h3>
      </div>
      <div className="mb-4">
        <div className="text-3xl font-mono font-tabular text-text-primary mb-1">
          {formatCurrency(nextDiv.amount, currency)}
        </div>
        <div className="text-sm text-text-secondary font-mono">
          {frequency ? `Versement ${frequency} • ` : ''}
          {statusText(nextDiv, isFuture, today)}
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
