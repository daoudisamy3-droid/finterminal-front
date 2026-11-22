import { LoadingSkeleton, DataUnavailable } from '../../ui';
import EurUsdHero from './EurUsdHero';
import ForexMatrix from './ForexMatrix';
import ForexConverter from './ForexConverter';
import ForexTable from './ForexTable';
import PortfolioForexImpact from './PortfolioForexImpact';
import { useMarketsForex } from '../../../hooks/useMarketsForex';
import { useMarketColors } from '../colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function SectionLabel({ children }) {
  const C = useMarketColors();
  return (
    <h2
      className="text-[10px] uppercase tracking-[0.08em] font-medium mb-2.5"
      style={{ color: C.textSecondary, fontFamily: SANS }}
    >
      {children}
    </h2>
  );
}

export default function ForexTab() {
  const forex = useMarketsForex();

  if (forex.isLoading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton className="h-[180px]" />
        <LoadingSkeleton className="h-[240px]" />
        <LoadingSkeleton className="h-[100px]" />
        <LoadingSkeleton className="h-[320px]" />
      </div>
    );
  }

  if (forex.isError || !forex.data?.data) {
    return <DataUnavailable reason="Impossible de charger les devises" />;
  }

  const data = forex.data.data;

  return (
    <div>
      <div style={{ marginBottom: '28px' }}>
        <EurUsdHero data={data} />
      </div>

      <div style={{ marginBottom: '24px' }}>
        <SectionLabel>Matrice des taux croisés</SectionLabel>
        <ForexMatrix data={data} />
      </div>

      <div style={{ marginBottom: '24px' }}>
        <ForexConverter data={data} />
      </div>

      <div style={{ marginBottom: '28px' }}>
        <SectionLabel>Toutes les paires</SectionLabel>
        <ForexTable data={data} />
      </div>

      <PortfolioForexImpact />
    </div>
  );
}
