import { LoadingSkeleton, DataUnavailable } from '../../ui';
import CommoditiesKpiBanner from './CommoditiesKpiBanner';
import CommodityCard from './CommodityCard';
import AgricultureTable from './AgricultureTable';
import PortfolioConnections from '../shared/PortfolioConnections';
import { useMarketsCommodities } from '../../../hooks/useMarketsCommodities';
import { usePortfolioMacroContext } from '../../../hooks/usePortfolioMacroContext';
import { COMMODITY_CATEGORIES } from '../labels';

function CategorySection({ title, keys, data, columns = 3 }) {
  const gridClass =
    columns === 3
      ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'
      : 'grid grid-cols-1 gap-3';
  return (
    <section>
      <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium mb-3">
        {title}
      </h3>
      <div className={gridClass}>
        {keys.map((k) => (
          <CommodityCard key={k} commodityKey={k} item={data?.[k]} />
        ))}
      </div>
    </section>
  );
}

export default function CommoditiesTab() {
  const commodities = useMarketsCommodities();
  const macroCtx = usePortfolioMacroContext();

  if (commodities.isLoading) {
    return (
      <div className="space-y-8">
        <LoadingSkeleton className="h-[120px]" />
        <LoadingSkeleton className="h-[200px]" />
        <LoadingSkeleton className="h-[200px]" />
        <LoadingSkeleton className="h-[200px]" />
      </div>
    );
  }

  if (commodities.isError || !commodities.data?.data) {
    return <DataUnavailable reason="Impossible de charger les matières premières" />;
  }

  const data = commodities.data.data;

  return (
    <div className="space-y-8">
      <CommoditiesKpiBanner data={data} />

      <CategorySection
        title="Métaux précieux"
        keys={COMMODITY_CATEGORIES.precious}
        data={data}
      />

      <CategorySection title="Énergie" keys={COMMODITY_CATEGORIES.energy} data={data} />

      <section>
        <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium mb-3">
          Métaux industriels & agriculture
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <CommodityCard commodityKey="COPPER" item={data?.COPPER} />
          <AgricultureTable data={data} />
        </div>
      </section>

      {macroCtx.data && (
        <PortfolioConnections
          data={macroCtx.data}
          linkType="commodities"
          title="Matières premières et votre portefeuille"
        />
      )}
    </div>
  );
}
