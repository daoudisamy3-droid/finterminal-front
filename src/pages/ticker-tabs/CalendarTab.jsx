import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import NextEarningsCard from '../../components/calendar/NextEarningsCard';
import KeyDatesCard from '../../components/calendar/KeyDatesCard';
import NextDividendCard from '../../components/calendar/NextDividendCard';
import EventsTimeline from '../../components/calendar/EventsTimeline';
import DividendHistoryTable from '../../components/calendar/DividendHistoryTable';
import SplitsHistoryTable from '../../components/calendar/SplitsHistoryTable';

export default function CalendarTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  // DEUX DEVISES SUR CET ONGLET, et elles ne sont pas interchangeables.
  // Les dividendes sont versés en devise de COTATION ; le chiffre d'affaires
  // attendu de la prochaine publication est en devise de PUBLICATION. Sur
  // RIO.L, `GBp` contre `USD`.
  const currency = profile?.currency ?? null;
  const reportingCurrency = profile?.financialCurrency ?? profile?.currency ?? null;

  return (
    <div className="p-6 space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <NextEarningsCard symbol={upperSymbol} currency={reportingCurrency} />
        <NextDividendCard symbol={upperSymbol} currency={currency} />
      </div>

      {/* Dates clés (F2-d) : autre source que les deux cartes ci-dessus. */}
      <KeyDatesCard symbol={upperSymbol} currency={reportingCurrency} variant="full" />

      <EventsTimeline symbol={upperSymbol} currency={currency} />

      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2">
          <DividendHistoryTable symbol={upperSymbol} currency={currency} />
        </div>
        <div className="col-span-1">
          <SplitsHistoryTable symbol={upperSymbol} />
        </div>
      </div>
    </div>
  );
}
