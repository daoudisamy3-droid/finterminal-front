import { useSearchParams } from 'react-router-dom';

import { LoadingSkeleton, DataUnavailable } from '../../ui';
import CommoditiesKpiBanner from './CommoditiesKpiBanner';
import CommodityCard from './CommodityCard';
import CommodityDetail from './CommodityDetail';
import ClosesBasisNote from '../forex/ClosesBasisNote';
import PortfolioConnections from '../shared/PortfolioConnections';
import ChangeBasisNote from '../shared/ChangeBasisNote';
import YearRangeNote from '../shared/YearRangeNote';
import { useMarketsCommodities } from '../../../hooks/useMarketsCommodities';
import { usePortfolioMacroContext } from '../../../hooks/usePortfolioMacroContext';
import { COMMODITY_CATEGORIES, COMMODITY_LABELS } from '../labels';
import { useMarketColors } from '../colors';
import { commodityCode } from '../../../utils/commodityDetail';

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

export default function CommoditiesTab() {
  const commodities = useMarketsCommodities();
  const macroCtx = usePortfolioMacroContext();
  // Le contrat ouvert vit dans l'adresse (`?matiere=BRENT`) : un lien le rouvre.
  const [params, setParams] = useSearchParams();

  if (commodities.isLoading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton className="h-[110px]" />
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
  // Seule une carte servie s'ouvre : une adresse inventée ne part pas au back.
  const asked = commodityCode(params.get('matiere'));
  const selected = asked && data?.[asked] ? asked : null;
  const select = (code) => {
    const next = new URLSearchParams(params);
    if (code && code !== selected) next.set('matiere', code);
    else next.delete('matiere');
    setParams(next, { replace: true });
  };
  const card = (k) => (
    <CommodityCard
      key={k}
      commodityKey={k}
      item={data?.[k]}
      onOpen={data?.[k] && commodityCode(k) ? select : null}
      open={selected === k}
    />
  );

  return (
    <div>
      <div style={{ marginBottom: '28px' }}>
        <CommoditiesKpiBanner data={data} />
      </div>

      <div style={{ marginBottom: '24px' }}>
        <SectionLabel>Métaux précieux</SectionLabel>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {COMMODITY_CATEGORIES.precious.map(card)}
        </div>
      </div>

      <div style={{ marginBottom: '24px' }}>
        <SectionLabel>Énergie</SectionLabel>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {COMMODITY_CATEGORIES.energy.map(card)}
        </div>
      </div>

      <div style={{ marginBottom: '28px' }}>
        <SectionLabel>Métaux industriels &amp; agriculture</SectionLabel>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {['COPPER', 'WHEAT', 'CORN'].map(card)}
        </div>
        <p className="text-xxs text-text-tertiary mt-2">
          Un clic sur le nom d’une matière première ouvre son détail : le contrat à terme le plus proche depuis sa première séance
          quand la mesure l’a retenu, et la moyenne mensuelle de la Banque mondiale.
        </p>
      </div>

      {selected && (
        <div style={{ marginBottom: '28px' }}>
          <CommodityDetail key={selected} code={selected} label={COMMODITY_LABELS[selected]} onClose={() => select(null)} />
        </div>
      )}

      {/* D118 : sur quoi reposent courbe, « Depuis janvier » et « 52 sem ». */}
      <div style={{ marginBottom: '28px' }}>
        <ClosesBasisNote
          subject="Courbe, « Depuis janvier » et « 52 sem »"
          items={Object.entries(data).map(([k, entry]) => ({ label: COMMODITY_LABELS[k] || k, entry }))}
        />
        <YearRangeNote items={Object.entries(data).map(([k, entry]) => ({ label: COMMODITY_LABELS[k] || k, entry }))} />
        {/* D120 : le week-end, la variation peut être le pourcentage publié par Yahoo (F94). */}
        <ChangeBasisNote items={Object.entries(data).map(([k, entry]) => ({ label: COMMODITY_LABELS[k] || k, entry }))} />
      </div>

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
