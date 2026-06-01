import { SectionHeader, LoadingSkeleton, DataUnavailable } from '../../ui';
import IndicesKpiBanner from './IndicesKpiBanner';
import IndicesHeatmap from './IndicesHeatmap';
import IndicesTable from './IndicesTable';
import PortfolioConnections from '../shared/PortfolioConnections';
import { useMarketsIndices } from '../../../hooks/useMarketsIndices';
import { usePortfolioMacroContext } from '../../../hooks/usePortfolioMacroContext';

export default function IndicesTab() {
  const indices = useMarketsIndices();
  const macroCtx = usePortfolioMacroContext();

  if (indices.isLoading) {
    return (
      <div className="space-y-8">
        <LoadingSkeleton className="h-[120px]" />
        <LoadingSkeleton className="h-[360px]" />
        <LoadingSkeleton className="h-[400px]" />
      </div>
    );
  }

  if (indices.isError || !indices.data?.data) {
    return <DataUnavailable reason="Impossible de charger les indices" />;
  }

  const data = indices.data.data;

  return (
    <div className="space-y-8">
      <IndicesKpiBanner data={data} />

      <IndicesHeatmap data={data} />

      <section>
        <SectionHeader title="Tableau détaillé" />
        <IndicesTable data={data} />
      </section>

      {macroCtx.data && (
        <PortfolioConnections
          data={macroCtx.data}
          linkType="index"
          title="Vos positions et leurs indices"
        />
      )}
    </div>
  );
}
