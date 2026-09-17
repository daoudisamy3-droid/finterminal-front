import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import PriceChart from '../../components/overview/PriceChart';
import OverviewKPIs from '../../components/overview/OverviewKPIs';
import AnalystTargetCard from '../../components/overview/AnalystTargetCard';
import UpcomingEventsCard from '../../components/overview/UpcomingEventsCard';
import RecentNewsCard from '../../components/overview/RecentNewsCard';
import PeersCard from '../../components/overview/PeersCard';

export default function OverviewTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  // Devise de COTATION : ces écrans portent des prix. Plus de dollar par
  // défaut — une devise absente rend un montant nu, pas un montant en $.
  const currency = profile?.currency ?? null;

  return (
    <div className="p-6 space-y-4">
      <PriceChart symbol={upperSymbol} currency={currency} />

      <OverviewKPIs symbol={upperSymbol} currency={currency} />

      <div className="grid grid-cols-2 gap-4">
        <AnalystTargetCard symbol={upperSymbol} currency={currency} />
        <UpcomingEventsCard symbol={upperSymbol} currency={currency} />
      </div>

      <RecentNewsCard symbol={upperSymbol} />

      <PeersCard symbol={upperSymbol} />
    </div>
  );
}
