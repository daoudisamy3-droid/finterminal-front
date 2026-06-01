import { SectionHeader, LoadingSkeleton, DataUnavailable } from '../../ui';
import EurUsdHero from './EurUsdHero';
import ForexMatrix from './ForexMatrix';
import ForexConverter from './ForexConverter';
import ForexTable from './ForexTable';
import PortfolioForexImpact from './PortfolioForexImpact';
import { useMarketsForex } from '../../../hooks/useMarketsForex';

export default function ForexTab() {
  const forex = useMarketsForex();

  if (forex.isLoading) {
    return (
      <div className="space-y-8">
        <LoadingSkeleton className="h-[200px]" />
        <LoadingSkeleton className="h-[280px]" />
        <LoadingSkeleton className="h-[120px]" />
        <LoadingSkeleton className="h-[360px]" />
      </div>
    );
  }

  if (forex.isError || !forex.data?.data) {
    return <DataUnavailable reason="Impossible de charger les devises" />;
  }

  const data = forex.data.data;

  return (
    <div className="space-y-8">
      <EurUsdHero data={data} />

      <section>
        <SectionHeader title="Matrice des taux croisés" />
        <ForexMatrix data={data} />
      </section>

      <ForexConverter data={data} />

      <section>
        <SectionHeader title="Toutes les paires" />
        <ForexTable data={data} />
      </section>

      <PortfolioForexImpact />
    </div>
  );
}
