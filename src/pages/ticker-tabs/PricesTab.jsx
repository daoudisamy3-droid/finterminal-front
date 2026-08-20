import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import PricesChart from '../../components/prices/PricesChart';
import PerformanceTable from '../../components/prices/PerformanceTable';
import TechnicalStats from '../../components/prices/TechnicalStats';
import VolatilityCard from '../../components/prices/VolatilityCard';

export default function PricesTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  const currency = profile?.currency || 'USD';

  return (
    <div className="p-6 space-y-4">
      <PricesChart symbol={upperSymbol} />
      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2">
          <PerformanceTable symbol={upperSymbol} currency={currency} />
        </div>
        {/* La volatilité GARCH se lit contre l'ATR 14 juste au-dessus :
            l'un dit combien le titre A bougé, l'autre combien il devrait
            bouger demain. Même famille, même colonne. */}
        <div className="col-span-1 space-y-4">
          <TechnicalStats symbol={upperSymbol} currency={currency} />
          <VolatilityCard symbol={upperSymbol} />
        </div>
      </div>
    </div>
  );
}
