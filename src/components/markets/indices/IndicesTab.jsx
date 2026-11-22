import { LoadingSkeleton, DataUnavailable } from '../../ui';
import IndicesKpiBanner from './IndicesKpiBanner';
import IndicesHeatmap from './IndicesHeatmap';
import IndicesTable from './IndicesTable';
import PortfolioConnections from '../shared/PortfolioConnections';
import { useMarketsIndices } from '../../../hooks/useMarketsIndices';
import { usePortfolioMacroContext } from '../../../hooks/usePortfolioMacroContext';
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

export default function IndicesTab() {
  const indices = useMarketsIndices();
  const macroCtx = usePortfolioMacroContext();

  if (indices.isLoading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton className="h-[110px]" />
        <LoadingSkeleton className="h-[320px]" />
        <LoadingSkeleton className="h-[380px]" />
      </div>
    );
  }

  if (indices.isError || !indices.data?.data) {
    return <DataUnavailable reason="Impossible de charger les indices" />;
  }

  const data = indices.data.data;

  return (
    <div>
      <div style={{ marginBottom: '28px' }}>
        <IndicesKpiBanner data={data} />
      </div>

      <div style={{ marginBottom: '24px' }}>
        <IndicesHeatmap data={data} />
      </div>

      <div style={{ marginBottom: '28px' }}>
        <SectionLabel>Tableau détaillé</SectionLabel>
        <IndicesTable data={data} />
      </div>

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
