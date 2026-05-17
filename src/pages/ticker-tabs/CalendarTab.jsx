import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import NextEarningsCard from '../../components/calendar/NextEarningsCard';
import NextDividendCard from '../../components/calendar/NextDividendCard';
import EventsTimeline from '../../components/calendar/EventsTimeline';
import DividendHistoryTable from '../../components/calendar/DividendHistoryTable';
import SplitsHistoryTable from '../../components/calendar/SplitsHistoryTable';

export default function CalendarTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  const currency = profile?.currency || 'USD';

  return (
    <div className="p-6 space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <NextEarningsCard symbol={upperSymbol} currency={currency} />
        <NextDividendCard symbol={upperSymbol} currency={currency} />
      </div>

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
