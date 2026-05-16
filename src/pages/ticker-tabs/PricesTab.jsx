import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import PricesChart from '../../components/prices/PricesChart';
import PerformanceTable from '../../components/prices/PerformanceTable';
import TechnicalStats from '../../components/prices/TechnicalStats';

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
        <div className="col-span-1">
          <TechnicalStats symbol={upperSymbol} currency={currency} />
        </div>
      </div>
    </div>
  );
}
