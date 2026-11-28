import { Calendar, Coins } from 'lucide-react';
import { isToday, parseISO } from 'date-fns';
import { useTickerEarningsCalendar } from '../../hooks/useTickerEarningsCalendar';
import { useTickerDividends } from '../../hooks/useTickerDividends';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { formatCurrency } from '../../utils/format';
import { formatDateLong, formatDateRelative } from '../../utils/date';

export default function UpcomingEventsCard({ symbol, currency = null }) {
  const { data: nextEarnings, isLoading: eLoading, isError: eError } =
    useTickerEarningsCalendar(symbol);
  const { data: nextDiv, isLoading: dLoading, isError: dError } = useTickerDividends(symbol);

  const isLoading = eLoading || dLoading;
  const unread = [eError && 'Date de résultats non lue', dError && 'Dividende non lu'].filter(Boolean);

  if (isLoading) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5">
        <LoadingSkeleton className="h-32" />
      </div>
    );
  }

  if (!nextEarnings && !nextDiv) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5 min-h-[180px] flex items-center justify-center">
        <DataUnavailable reason={unread.join(' · ') || "Pas d'événements à venir"} />
      </div>
    );
  }

  return (
    <div className="bg-bg-card border border-border rounded-card p-5">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-4">
        Prochains événements
      </div>
      <div className="space-y-4">
        {unread.map((message) => (
          <div key={message} className="text-xs text-text-tertiary">{message}</div>
        ))}
        {nextEarnings && nextEarnings.date && (
          <div className="flex items-start gap-3">
            <Calendar
              size={16}
              strokeWidth={1.5}
              className="text-semantic-premium mt-0.5 shrink-0"
            />
            <div>
              <div className="text-sm font-medium text-text-primary">
                Résultats trimestriels
              </div>
              <div className="text-xs text-text-secondary mt-0.5">
                {formatDateLong(nextEarnings.date)}
              </div>
              <div className="text-xxs text-text-tertiary mt-0.5">
                {isToday(parseISO(nextEarnings.date))
                  ? 'aujourd’hui'
                  : formatDateRelative(nextEarnings.date)}
              </div>
              {nextEarnings.sourceNote && (
                <div className="text-xxs text-text-tertiary mt-0.5">
                  {nextEarnings.sourceNote}
                </div>
              )}
            </div>
          </div>
        )}
        {nextDiv && nextDiv.exDate && (
          <div className="flex items-start gap-3">
            <Coins
              size={16}
              strokeWidth={1.5}
              className="text-semantic-info mt-0.5 shrink-0"
            />
            <div>
              <div className="text-sm font-medium text-text-primary">
                Détachement dividende
              </div>
              <div className="text-xs text-text-secondary mt-0.5">
                {formatDateLong(nextDiv.exDate)}
              </div>
              {nextDiv.amount && (
                <div className="text-xxs text-text-tertiary mt-0.5">
                  {formatCurrency(nextDiv.amount, currency)} par action
                </div>
              )}
              {nextDiv.sourceNote && (
                <div className="text-xxs text-text-tertiary mt-0.5">
                  {nextDiv.sourceNote}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
