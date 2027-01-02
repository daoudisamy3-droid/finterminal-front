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
import { COMMODITY_LABELS } from '../labels';
import { useMarketColors } from '../colors';
import { EXTRA_COMMODITIES, commodityCode, extraCommodity } from '../../../utils/commodityDetail';
import { useMarketsCommoditiesPerformance } from '../../../hooks/useCommodityBadges';
import { commoditiesPerformanceView } from '../../../utils/commodityBadges';
import ExpandableCard from '../../expandable/ExpandableCard';
import CommodityCategoryCard from './CommodityCategoryCard';
import { PositioningPane, commodityTabs, pinkTabs } from './CommodityExpanded';
import PinkSheetCommodityCard, { PinkMonthlyStrip, PS_SOURCE_LINE } from './PinkSheetCommodityCard';
import { usePinkSheetBadges, usePinkSheetCatalogue } from '../../../hooks/usePinkSheet';
import { catalogueView, monthText, updatedText } from '../../../utils/pinkSheet';
import {
  YAHOO_BY_PINK,
  groupCatalogue,
  pinkBadgeView,
  pinkCategoryCells,
  yahooCategoryOf,
  yahooOnlyCategories,
} from '../../../utils/pinkSheetBadges';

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

/**
 * Les badges de catégorie : TOUTES les séries du Pink Sheet de la Banque
 * mondiale (catalogue servi), rangées par catégorie de la Banque mondiale ;
 * les neuf contrats cotés prennent la place de leur série appariée (une ligne,
 * un badge, deux séries étiquetées). Un clic déplie les badges des matières.
 */
function CategoryBadges({ card, pinkCard, selected }) {
  const perf = useMarketsCommoditiesPerformance();
  const view = useMemo(() => (perf.data ? commoditiesPerformanceView(perf.data) : null), [perf.data]);
  const catalogueQuery = usePinkSheetCatalogue();
  const catalogue = useMemo(() => (catalogueQuery.data ? catalogueView(catalogueQuery.data) : null), [catalogueQuery.data]);
  const psReady = catalogue?.state === 'ready';
  const rawCatalogue = psReady ? catalogueQuery.data.data.catalogue : null;
  const grouping = useMemo(() => (rawCatalogue ? groupCatalogue(rawCatalogue) : null), [rawCatalogue]);
  const categories = grouping?.categories ?? yahooOnlyCategories();
  // Dans l'ordre du catalogue servi : chaque série y est rangée une fois (cf. `groupCatalogue`).
  const psKeys = useMemo(() => (rawCatalogue ? rawCatalogue.map((s) => s.key) : []), [rawCatalogue]);
  const ps = usePinkSheetBadges(psKeys, { enabled: psReady });
  const globalLast = catalogueQuery.data?.data?.coverage?.last_period ?? null;

  // Un lien `?matiere=BRENT` ouvre la catégorie de la matière.
  const [openKey, setOpenKey] = useState(() => (selected ? yahooCategoryOf(selected) : null));
  const yahooRows =
    view?.state === 'ready' ? Object.fromEntries(view.categories.flatMap((c) => c.members).map((m) => [m.key, m])) : {};

  const badgeOf = (pinkKey) => pinkBadgeView(ps.series[pinkKey], { globalLast, updatedOn: ps.updatedOn });
  const rowOf = (pinkKey) => {
    const yahoo = YAHOO_BY_PINK[pinkKey];
    if (yahoo) {
      const m = yahooRows[yahoo];
      return {
        key: pinkKey,
        name: COMMODITY_LABELS[yahoo] ?? yahoo,
        tag: ps.series[pinkKey] ? '+ mensuel' : null,
        tagTitle: 'Contrat à terme coté (Yahoo) sur la ligne ; la moyenne mensuelle de la Banque mondiale est sur le badge de la matière.',
        served: m ? m.served : undefined,
        reasonLabel: m?.reasonLabel ?? null,
        cells: m?.cells ?? null,
      };
    }
    const s = ps.series[pinkKey];
    const label = s?.label ?? rawCatalogue?.find((c) => c.key === pinkKey)?.label ?? pinkKey;
    const lagging = s?.latest?.period && globalLast && s.latest.period !== globalLast;
    return {
      key: pinkKey,
      name: label,
      tag: lagging ? `mensuel · dernier ${monthText(s.latest.period)}` : 'mensuel',
      tagTitle: 'Moyenne mensuelle de la Banque mondiale (Pink Sheet) : mois contre mois précédent, et contre le même mois un an plus tôt.',
      served: s ? true : undefined,
      reasonLabel: null,
      cells: s ? pinkCategoryCells(s) : null,
    };
  };

  const loading = perf.isLoading || catalogueQuery.isLoading;
  const openCat = categories.find((c) => c.key === openKey) ?? null;

  return (
    <div style={{ marginBottom: '28px' }}>
      <SectionLabel>Par catégorie (Banque mondiale)</SectionLabel>
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          {[0, 1, 2, 3].map((k) => <LoadingSkeleton key={k} className="h-[120px]" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          {categories.map((c) => (
            <CommodityCategoryCard
              key={c.key}
              label={c.label}
              rows={c.members.map(rowOf)}
              open={openKey === c.key}
              onToggle={() => setOpenKey(openKey === c.key ? null : c.key)}
              panelId={`categorie-${c.key}`}
            />
          ))}
        </div>
      )}
      {!loading && view?.state !== 'ready' && (
        <p className="text-xxs text-text-tertiary mt-2">
          Horizons des contrats cotés indisponibles :{' '}
          {perf.isError
            ? 'la requête n’a pas abouti.'
            : (view?.reasonLabel ?? 'la forme servie n’est pas celle attendue.')}{' '}
          Les badges des matières restent accessibles.
        </p>
      )}
      {!loading && !psReady && (
        <p className="text-xxs text-text-tertiary mt-2">
          Cours mensuels de la Banque mondiale indisponibles :{' '}
          {catalogueQuery.isError
            ? 'la requête n’a pas abouti.'
            : (catalogue?.unavailableReasonLabel ?? 'la forme servie n’est pas celle attendue.')}{' '}
          Seuls les neuf contrats cotés sont rangés ci-dessus.
        </p>
      )}
      {psReady && ps.failed > 0 && (
        <p className="text-xxs text-text-tertiary mt-2">
          {ps.failed} lecture{ps.failed > 1 ? 's' : ''} sur {ps.calls} des séries mensuelles n’
          {ps.failed > 1 ? 'ont' : 'a'} pas abouti : les lignes concernées restent à « — ».
        </p>
      )}
      {grouping?.missing?.length > 0 && (
        <p className="text-xxs text-text-tertiary mt-2">
          {grouping.missing.length} série{grouping.missing.length > 1 ? 's' : ''} de la liste absente
          {grouping.missing.length > 1 ? 's' : ''} du classeur servi : {grouping.missing.join(', ')}.
        </p>
      )}
      <p className="text-xxs text-text-tertiary mt-2">
        Lignes cotées : contrat à terme le plus proche (série continue Yahoo), changements d’échéance sans raccord.
        {view?.horizonRule ? ` Horizons : ${view.horizonRule}.` : ''} Lignes « mensuel » : moyenne du mois publiée par
        la Banque mondiale (Pink Sheet{ps.updatedOn ? `, classeur du ${updatedText(ps.updatedOn)}` : ''}) — « Mois » compare
        le dernier mois publié au précédent, « Un an » au même mois un an plus tôt ; ni jour ni semaine. Catégories et
        noms de séries de la Banque mondiale (noms en anglais, tels que servis).
      </p>
      <p className="text-xxs text-text-tertiary mt-1">
        Un clic sur une catégorie affiche les badges de ses matières ; l’icône en haut à droite d’un badge l’agrandit
        (courbe jusqu’à 1960, et selon la matière positionnement, stocks, fiche). Un clic sur le nom d’une matière cotée
        ouvre son détail sous la grille.
      </p>
      {openCat && (
        <div id={`categorie-${openCat.key}`} className="mt-4">
          <SectionLabel>{openCat.label}</SectionLabel>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {openCat.members.map((pk) =>
              YAHOO_BY_PINK[pk] ? card(YAHOO_BY_PINK[pk], badgeOf(pk)) : pinkCard(pk, badgeOf(pk), ps.isLoading, rowOf(pk).name)
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * F207 — les treize contrats que la route du détail sert sans carte ni ligne
 * dans la liste (back R164) : une entrée chacun, qui ouvre la même fiche sous
 * cette liste. Rien n'est lu avant le clic.
 */
function ExtraContracts({ selected, onSelect }) {
  const C = useMarketColors();
  return (
    <div style={{ marginBottom: '28px' }}>
      <SectionLabel>Autres contrats à terme — fiche détaillée</SectionLabel>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Autres contrats à terme">
        {EXTRA_COMMODITIES.map((c) => (
          <button
            key={c.code}
            type="button"
            aria-pressed={selected === c.code}
            onClick={() => onSelect(c.code)}
            className="px-2 py-0.5 text-xs rounded-card border"
            style={{
              borderColor: selected === c.code ? C.textPrimary : C.cardBorder,
              color: selected === c.code ? C.textPrimary : C.textSecondary,
            }}
          >
            {c.label}
          </button>
        ))}
      </div>
      <p className="text-xxs text-text-tertiary mt-2">
        Treize contrats sans carte ci-dessus : un clic ouvre leur fiche (contrat le plus proche sur tout son
        historique, référence mensuelle de la Banque mondiale quand une série est appariée, positionnement des fonds
        quand la CFTC le publie et que le terminal le lit). Cacao et coton n’ont pas de courbe quotidienne.
      </p>
    </div>
  );
}

/** Le positionnement CFTC d'un des treize, ou la phrase qui dit qu'il n'est pas lu. */
function ExtraPositioning({ extra }) {
  return (
    <div className="mt-4 space-y-2">
      <SectionLabel>Positionnement des fonds (CFTC)</SectionLabel>
      {extra.cftc ? (
        <div className="max-h-[420px] overflow-y-auto">
          <PositioningPane contract={extra.cftc} />
        </div>
      ) : (
        <p className="text-xs text-text-secondary">
          Non lu par le terminal pour ce contrat : il ne figure pas dans la liste des contrats CFTC lus.
        </p>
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
  // Seule une carte servie, ou un des treize de F207, s'ouvre : une adresse
  // inventée ne part pas au back.
  const asked = commodityCode(params.get('matiere'));
  const extra = extraCommodity(asked);
  const selected = asked && (data?.[asked] || extra) ? asked : null;
  const select = (code) => {
    const next = new URLSearchParams(params);
    if (code && code !== selected) next.set('matiere', code);
    else next.delete('matiere');
    setParams(next, { replace: true });
  };
  const card = (k, pinkView = null) => (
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
        footer={pinkView ? <PinkMonthlyStrip view={pinkView} /> : null}
      />
    </ExpandableCard>
  );
  const pinkCard = (pk, pinkView, loading, name) =>
    pinkView ? (
      <ExpandableCard key={pk} title={pinkView.label} subtitle={`Matières premières · ${PS_SOURCE_LINE} · ${pinkView.unit}`} tabs={pinkTabs(pk)}>
        <PinkSheetCommodityCard view={pinkView} />
      </ExpandableCard>
    ) : loading ? (
      <LoadingSkeleton key={pk} className="h-[180px]" />
    ) : (
      <DataUnavailable key={pk} reason={`${name} : la Banque mondiale n’a rien servi à la lecture.`} />
    );

  return (
    <div>
      <div style={{ marginBottom: '28px' }}>
        <CommoditiesKpiBanner data={data} />
      </div>

      <CategoryBadges card={card} pinkCard={pinkCard} selected={selected} />

      <ExtraContracts selected={selected} onSelect={select} />

      {selected && (
        <div style={{ marginBottom: '28px' }}>
          <CommodityDetail
            key={selected}
            code={selected}
            label={COMMODITY_LABELS[selected] ?? extra?.label}
            onClose={() => select(null)}
          />
          {extra && <ExtraPositioning key={`cftc-${selected}`} extra={extra} />}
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
