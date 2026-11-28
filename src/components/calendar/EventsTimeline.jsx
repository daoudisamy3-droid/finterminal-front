import { useMemo } from 'react';
import { Calendar as CalendarIcon, Coins } from 'lucide-react';
import { useTickerNextEarnings } from '../../hooks/useTickerNextEarnings';
import { useTickerDividendsList } from '../../hooks/useTickerDividendsList';
import { formatDateShort } from '../../utils/date';
import { formatCurrency } from '../../utils/format';

const HORIZON_DAYS = 90;

const EVENT_TYPES = {
  earnings: {
    label: 'Earnings',
    icon: CalendarIcon,
    color: 'bg-semantic-premium',
    textColor: 'text-semantic-premium',
  },
  dividend: {
    label: 'Ex-div',
    icon: Coins,
    color: 'bg-semantic-positive',
    textColor: 'text-semantic-positive',
  },
  payment: {
    label: 'Versement',
    icon: Coins,
    color: 'bg-semantic-info',
    textColor: 'text-semantic-info',
  },
};

export default function EventsTimeline({ symbol, currency = null }) {
  const { data: nextEarnings } = useTickerNextEarnings(symbol);
  const { data: dividends } = useTickerDividendsList(symbol);

  const events = useMemo(() => {
    const now = new Date();
    const horizon = new Date();
    horizon.setDate(horizon.getDate() + HORIZON_DAYS);

    const list = [];

    if (nextEarnings && new Date(nextEarnings.date) <= horizon) {
      list.push({
        type: 'earnings',
        date: nextEarnings.date,
        label: 'Résultats trimestriels',
        sublabel: [
          nextEarnings.epsEstimated
            ? `EPS estimé : ${nextEarnings.epsEstimated.toFixed(2)}`
            : null,
          nextEarnings.sourceNote,
        ]
          .filter(Boolean)
          .join(' · '),
      });
    }

    if (dividends && dividends.length > 0) {
      const futureDivs = dividends.filter(
        (d) => new Date(d.date) >= now && new Date(d.date) <= horizon
      );
      futureDivs.forEach((d) => {
        list.push({
          type: 'dividend',
          date: d.date,
          label: 'Date ex-dividende',
          sublabel: `Montant : ${formatCurrency(d.amount, currency)}`,
        });
        if (
          d.paymentDate &&
          new Date(d.paymentDate) >= now &&
          new Date(d.paymentDate) <= horizon
        ) {
          list.push({
            type: 'payment',
            date: d.paymentDate,
            label: 'Versement dividende',
            sublabel: formatCurrency(d.amount, currency),
          });
        }
      });
    }

    return list.sort((a, b) => new Date(a.date) - new Date(b.date));
  }, [nextEarnings, dividends, currency]);

  if (events.length === 0) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-3">
          Timeline des événements (90 prochains jours)
        </div>
        <div className="text-text-tertiary text-sm py-8 text-center">
          Aucun événement annoncé sur les 90 prochains jours
        </div>
      </div>
    );
  }

  return (
    <div className="bg-bg-card border border-border rounded-card p-5">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-4">
        Timeline des événements (90 prochains jours)
      </div>
      <div className="relative pl-6">
        <div className="absolute left-2 top-2 bottom-2 w-px bg-border" />

        {events.map((event, idx) => {
          const config = EVENT_TYPES[event.type];
          const Icon = config.icon;
          const daysUntil = Math.ceil(
            (new Date(event.date) - new Date()) / (1000 * 60 * 60 * 24)
          );

          return (
            <div
              key={`${event.type}-${event.date}-${idx}`}
              className="relative pb-5 last:pb-0"
            >
              <div
                className={`absolute -left-[18px] top-1 w-3 h-3 rounded-full ${config.color} ring-4 ring-bg-card`}
              />

              <div className="ml-3">
                <div className="flex items-baseline gap-3 mb-1">
                  <Icon
                    size={14}
                    strokeWidth={1.5}
                    className={config.textColor}
                  />
                  <span
                    className={`text-xs uppercase tracking-wider font-semibold ${config.textColor}`}
                  >
                    {config.label}
                  </span>
                  <span className="text-text-tertiary text-xs font-mono">
                    {formatDateShort(event.date)}
                  </span>
                  <span className="text-text-tertiary text-xs">
                    (dans {daysUntil} jour{daysUntil > 1 ? 's' : ''})
                  </span>
                </div>
                <div className="text-sm text-text-primary">{event.label}</div>
                {event.sublabel && (
                  <div className="text-xs text-text-secondary font-mono mt-1">
                    {event.sublabel}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
