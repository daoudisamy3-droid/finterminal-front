import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import LazySection from '../../components/macro/LazySection';
import EarningsDocumentsCard from '../../components/calendar/EarningsDocumentsCard';
import ForeignReportsCard from '../../components/calendar/ForeignReportsCard';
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

      {/* Rapports et communiqués 10-Q / 10-K (F63) : même requête que les 6-K. */}
      <LazySection id="calendar-earnings-documents">
        {(visible) => visible && <EarningsDocumentsCard key={upperSymbol} symbol={upperSymbol} />}
      </LazySection>

      {/* Dates clés (F2-d) : autre source que les deux cartes ci-dessus. */}
      <KeyDatesCard symbol={upperSymbol} currency={reportingCurrency} variant="full" />

      <EventsTimeline symbol={upperSymbol} currency={currency} />

      {/* Communiqués 6-K (R45-2) : montés au défilement, la route lit aussi l'index SEC. */}
      <LazySection id="calendar-foreign-reports">
        {(visible) => visible && <ForeignReportsCard key={upperSymbol} symbol={upperSymbol} />}
      </LazySection>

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
