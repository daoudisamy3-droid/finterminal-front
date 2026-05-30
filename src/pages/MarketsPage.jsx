import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import {
  SectionHeader,
  LoadingSkeleton,
  DataUnavailable,
} from '../components/ui';
import IndicesGrid from '../components/markets/IndicesGrid';
import ForexGrid from '../components/markets/ForexGrid';
import CommoditiesGrid from '../components/markets/CommoditiesGrid';
import { useMarketsIndices } from '../hooks/useMarketsIndices';
import { useMarketsForex } from '../hooks/useMarketsForex';
import { useMarketsCommodities } from '../hooks/useMarketsCommodities';

function Section({ title, count, isLoading, isError, data, children }) {
  return (
    <section>
      <SectionHeader title={title} />
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: count }).map((_, i) => (
            <LoadingSkeleton key={i} className="h-[120px]" />
          ))}
        </div>
      ) : isError || !data ? (
        <DataUnavailable reason={`Impossible de charger ${title.toLowerCase()}`} />
      ) : (
        children
      )}
    </section>
  );
}

export default function MarketsPage() {
  const indices = useMarketsIndices();
  const forex = useMarketsForex();
  const commodities = useMarketsCommodities();

  return (
    <div className="min-h-screen bg-bg text-text-primary flex">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-7xl mx-auto space-y-8">
            <header>
              <h1 className="text-xl font-semibold text-text-primary">Marchés Globaux</h1>
              <p className="text-xs text-text-secondary mt-1">
                Données temps réel via yfinance · Mise à jour toutes les 5 minutes
              </p>
            </header>

            <Section
              title="Indices"
              count={13}
              isLoading={indices.isLoading}
              isError={indices.isError}
              data={indices.data?.data}
            >
              <IndicesGrid data={indices.data?.data} />
            </Section>

            <Section
              title="Devises"
              count={10}
              isLoading={forex.isLoading}
              isError={forex.isError}
              data={forex.data?.data}
            >
              <ForexGrid data={forex.data?.data} />
            </Section>

            <Section
              title="Matières premières"
              count={9}
              isLoading={commodities.isLoading}
              isError={commodities.isError}
              data={commodities.data?.data}
            >
              <CommoditiesGrid data={commodities.data?.data} />
            </Section>
          </div>
        </main>
      </div>
    </div>
  );
}
