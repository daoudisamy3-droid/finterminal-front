import { useMemo, useState } from 'react';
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
import { useMarketsCommoditiesPerformance } from '../../../hooks/useCommodityBadges';
import { commoditiesPerformanceView } from '../../../utils/commodityBadges';
import ExpandableCard from '../../expandable/ExpandableCard';
import CommodityCategoryCard from './CommodityCategoryCard';
import { commodityTabs } from './CommodityExpanded';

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

// Libellés de repli quand la route des horizons n'a rien servi : les badges
// de catégorie restent, avec « — ».
const CATEGORY_FALLBACK = {
  precious: 'Métaux précieux',
  energy: 'Énergie',
  industrial: 'Métaux industriels',
  agriculture: 'Agriculture',
};

/**
 * Les badges de catégorie (comme Marchés › Secteurs) : quatre horizons par
 * matière, servis par `/markets/commodities-performance`. Un clic déplie les
 * badges des matières de la catégorie, sous la grille.
 */
function CategoryBadges({ card, selected }) {
  const perf = useMarketsCommoditiesPerformance();
  const view = useMemo(() => (perf.data ? commoditiesPerformanceView(perf.data) : null), [perf.data]);
  // Un lien `?matiere=BRENT` ouvre la catégorie de la matière, pour que son
  // badge soit visible au-dessus de son détail.
  const [openKey, setOpenKey] = useState(
    () => Object.keys(COMMODITY_CATEGORIES).find((k) => COMMODITY_CATEGORIES[k].includes(selected)) ?? null
  );
  const served = view?.state === 'ready' ? Object.fromEntries(view.categories.map((c) => [c.key, c])) : {};
  const keys = Object.keys(COMMODITY_CATEGORIES);
  const names = COMMODITY_LABELS;

  return (
    <div style={{ marginBottom: '28px' }}>
      <SectionLabel>Par catégorie</SectionLabel>
      {perf.isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          {keys.map((k) => <LoadingSkeleton key={k} className="h-[120px]" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          {keys.map((k) => (
            <CommodityCategoryCard
              key={k}
              label={served[k]?.label ?? CATEGORY_FALLBACK[k] ?? k}
              keys={COMMODITY_CATEGORIES[k]}
              names={names}
              members={served[k]?.members ?? null}
              open={openKey === k}
              onToggle={() => setOpenKey(openKey === k ? null : k)}
              panelId={`categorie-${k}`}
            />
          ))}
        </div>
      )}
      {!perf.isLoading && view?.state !== 'ready' && (
        <p className="text-xxs text-text-tertiary mt-2">
          Horizons indisponibles :{' '}
          {perf.isError
            ? 'la requête n’a pas abouti.'
            : (view?.reasonLabel ?? 'la forme servie n’est pas celle attendue.')}{' '}
          Les badges des matières restent accessibles.
        </p>
      )}
      {view?.state === 'ready' && (
        <p className="text-xxs text-text-tertiary mt-2">
          Contrat à terme le plus proche (série continue Yahoo), changements d’échéance sans raccord : ce ne sont pas les
          chiffres du contrat coté des badges ci-dessous. {view.horizonRule ? `Horizons : ${view.horizonRule}.` : ''}{' '}
          {view.categoryNote ? `Catégorie : ${view.categoryNote}.` : ''}
        </p>
      )}
      <p className="text-xxs text-text-tertiary mt-1">
        Un clic sur une catégorie affiche les badges de ses matières ; l’icône en haut à droite d’un badge l’agrandit
        (courbe du jour à 1960, positionnement, stocks, fiche). Un clic sur le nom d’une matière ouvre son détail sous la grille.
      </p>
      {openKey && (
        <div id={`categorie-${openKey}`} className="mt-4">
          <SectionLabel>{served[openKey]?.label ?? CATEGORY_FALLBACK[openKey]}</SectionLabel>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">{COMMODITY_CATEGORIES[openKey].map(card)}</div>
        </div>
      )}
    </div>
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
    <ExpandableCard
      key={k}
      title={COMMODITY_LABELS[k] ?? k}
      subtitle={`Matières premières · ${data?.[k]?.symbol ?? '—'}`}
      tabs={commodityTabs(k, COMMODITY_LABELS[k])}
    >
      <CommodityCard
        commodityKey={k}
        item={data?.[k]}
        onOpen={data?.[k] && commodityCode(k) ? select : null}
        open={selected === k}
        reserveCorner
      />
    </ExpandableCard>
  );

  return (
    <div>
      <div style={{ marginBottom: '28px' }}>
        <CommoditiesKpiBanner data={data} />
      </div>

      <CategoryBadges card={card} selected={selected} />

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
