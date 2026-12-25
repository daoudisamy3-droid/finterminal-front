import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import { useAccountsCurrency } from '../../hooks/useAccountsCurrency';
import LazySection from '../../components/macro/LazySection';
import EventStudyCard from '../../components/calendar/EventStudyCard';
import EarningsDocumentsCard from '../../components/calendar/EarningsDocumentsCard';
import ForeignReportsCard from '../../components/calendar/ForeignReportsCard';
import NextEarningsCard from '../../components/calendar/NextEarningsCard';
import KeyDatesCard from '../../components/calendar/KeyDatesCard';
import NextDividendCard from '../../components/calendar/NextDividendCard';
import EventsTimeline from '../../components/calendar/EventsTimeline';
import DividendHistoryTable from '../../components/calendar/DividendHistoryTable';
import SplitsHistoryTable from '../../components/calendar/SplitsHistoryTable';

/**
 * Deux vues (F129) : `calendrier` (tout ce qui suit) et `reactions`, qui ne lit
 * que l'étude d'événements. Une clé absente ou inconnue ouvre le calendrier.
 */
export default function CalendarTab({ view }) {
  if (view === 'reactions') return <ReactionsView />;
  return <CalendarView />;
}

function ReactionsView() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  return (
    <div className="p-4 sm:p-6">
      <EventStudyCard key={upperSymbol} symbol={upperSymbol} currency={profile?.currency ?? null} />
    </div>
  );
}

function CalendarView() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  // DEUX DEVISES SUR CET ONGLET, et elles ne sont pas interchangeables.
  // Les dividendes sont versés en devise de COTATION ; le chiffre d'affaires
  // attendu de la prochaine publication est en devise de PUBLICATION. Sur
  // RIO.L, `GBp` contre `USD`.
  const currency = profile?.currency ?? null;
  // Jamais la cotation en repli (F163 : NVO, couronnes affichées en dollars).
  const reportingCurrency = useAccountsCurrency(upperSymbol);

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
