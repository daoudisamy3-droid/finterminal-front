import { useParams } from 'react-router-dom';
import { useTickerProfile } from '../../hooks/useTickerProfile';
import PricesChart from '../../components/prices/PricesChart';
import PerformanceTable from '../../components/prices/PerformanceTable';
import TechnicalStats from '../../components/prices/TechnicalStats';

export default function PricesTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();
  const { data: profile } = useTickerProfile(upperSymbol);
  // Devise de COTATION : ces écrans portent des prix. Plus de dollar par
  // défaut — une devise absente rend un montant nu, pas un montant en $.
  const currency = profile?.currency ?? null;

  return (
    <div className="p-6 space-y-4">
      <PricesChart symbol={upperSymbol} />
      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2">
          <PerformanceTable symbol={upperSymbol} currency={currency} />
        </div>
        {/* La volatilité GARCH a rejoint l'onglet Risque, à côté de la VaR :
            deux lectures du risque de la séance suivante. */}
        <div className="col-span-1 space-y-4">
          <TechnicalStats symbol={upperSymbol} currency={currency} />
        </div>
      </div>
    </div>
  );
}
