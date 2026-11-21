import { useMemo, useState } from 'react';
import { SearchX, Globe } from 'lucide-react';
import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import ScreenerFilters from '../components/screener/ScreenerFilters';
import ScreenerMetricFilters from '../components/screener/ScreenerMetricFilters';
import ScreenerDiscoveryFilters from '../components/screener/ScreenerDiscoveryFilters';
import ScreenerTable from '../components/screener/ScreenerTable';
import ScreenerPagination from '../components/screener/ScreenerPagination';
import ScreenerFooter from '../components/screener/ScreenerFooter';
import FinancialUniverseNotice from '../components/screener/FinancialUniverseNotice';
import InsiderClusterView from '../components/screener/InsiderClusterView';
import GlobalScreenerPanel from '../components/screener/GlobalScreenerPanel';
import { DataUnavailable, EmptyState, LoadingSkeleton } from '../components/ui';
import { useScreener } from '../hooks/useScreener';
import { useScreenerOptions } from '../hooks/useScreenerOptions';
import { formatNumber } from '../utils/format';
import {
  DEFAULT_METRIC_COLUMNS,
  METRIC_FILTER_PARAMS,
  METRIC_PARAM_LABELS,
  PARAM_TO_METRIC,
  METRICS,
} from '../components/screener/metricLabels';
import {
  DEFAULT_DISCOVERY_COLUMNS,
  DISCOVERY_FILTER_PARAMS,
  DISCOVERY_PARAM_LABELS,
  DISCOVERY_PARAM_TO_METRIC,
} from '../components/screener/discoveryLabels';
import {
  DISCOVERY_METRICS,
  coverageReport,
  toParamValue,
} from '../utils/discovery';
import { financialFiltersView } from '../utils/nonUsCoverage';
import { ff48Industries, ff48Served } from '../utils/famaFrench';
import { FF48_COLUMN } from '../components/screener/famaFrenchLabels';

// Les bornes du back, nommées par leur libellé de saisie. Les deux panneaux
// partagent un seul espace de paramètres côté API : `financial_filters.applied`
// peut donc nommer l'un comme l'autre, et une seule table doit les couvrir tous.
const FILTER_PARAM_LABELS = { ...METRIC_PARAM_LABELS, ...DISCOVERY_PARAM_LABELS };

const EMPTY_FILTERS = {
  sector: '',
  industry: '',
  country: '',
  mic: '',
  market_cap: '',
};

const EMPTY_METRIC_FILTERS = Object.fromEntries(
  METRIC_FILTER_PARAMS.map((param) => [param, ''])
);

// `sic` et `sic_division` sont des filtres CATÉGORIELS servis par la même
// table que les filtres numériques de découverte : ils vivent dans le même
// état, mais ne portent ni borne ni échelle.
const EMPTY_DISCOVERY_FILTERS = {
  ...Object.fromEntries(DISCOVERY_FILTER_PARAMS.map((param) => [param, ''])),
  sic: '',
  sic_division: '',
  // Code court de la source (« Oil »), tel que servi par `ff48_industries`.
  ff48: '',
};

// Colonnes que l'utilisateur peut ajouter ou retirer. Les huit filtres de
// découverte ne méritent pas huit colonnes d'office : le tableau porte déjà
// six colonnes catégorielles, et une colonne de plus se paie en lisibilité.
const COLUMN_TOGGLES = [
  { key: 'market_cap_usd', label: 'Capitalisation' },
  { key: 'dividend_yield', label: 'Rendement' },
  { key: 'piotroski', label: 'Piotroski' },
  { key: 'altman_z2', label: 'Altman Z″' },
  { key: 'roic', label: 'ROIC' },
  { key: 'debt_to_market_cap', label: 'Dette / capi.' },
];

// LA TROISIÈME VUE EST UNE VUE À PART, ET DEUX RÉFÉRENTIELS EN SONT LA RAISON.
//
// « Filtres » part de notre table `universe` et range une ligne par PAYS DU
// SIÈGE, avec les neuf ratios que le back calcule. « Présélection mondiale »
// interroge une source externe au runtime et range une ligne par RÉGION DE
// COTATION, avec ses propres noms de champs. Les deux ne comptent pas la même
// chose — mesuré côté back : notre base met 4 474 lignes sous « Germany » quand
// la source en met 72 587 sous `region=de` — et leurs totaux ne s'additionnent
// jamais. En faire un filtre de plus du premier panneau aurait fondu les deux
// listes sous un seul nom, ce que `metrics_source` existe pour empêcher.
const VIEWS = [
  { key: 'filters', label: 'Filtres' },
  { key: 'insiders', label: 'Achats groupés d’initiés' },
  { key: 'global', label: 'Présélection mondiale' },
];

// `panel` : la vue qu'ouvre l'adresse (`/screener/monde`, F1-c).
export default function ScreenerPage({ panel = 'filters' }) {
  // Deux vues, et la seconde est une VUE À PART et pas un filtre de plus.
  // `min_insider_buyers` existe aussi sur `/screener` et suffirait si la seule
  // question était de filtrer. Elle ne l'est pas : la donnée porte une FENÊTRE
  // et un JEU nommés, qu'un tableau de screener générique ne mettrait nulle
  // part en évidence — et laisser croire que « récemment » veut dire cette
  // semaine serait faux de cinq mois.
  const [view, setView] = useState(panel);

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [metricFilters, setMetricFilters] = useState(EMPTY_METRIC_FILTERS);
  const [discoveryFilters, setDiscoveryFilters] = useState(EMPTY_DISCOVERY_FILTERS);
  const [metricsOpen, setMetricsOpen] = useState(false);
  const [discoveryOpen, setDiscoveryOpen] = useState(true);
  const [extraColumns, setExtraColumns] = useState([]);
  // `sort` à null = tri par défaut du serveur (symbole ASC). `sort=symbol`
  // n'est PAS une valeur acceptée par le back — il rend 422 : ne rien envoyer
  // est la seule façon de revenir au tri naturel.
  const [sorting, setSorting] = useState({ sort: null, order: 'desc' });
  const [offset, setOffset] = useState(0);

  // Un filtre vide n'est pas envoyé : c'est le serveur qui applique son
  // périmètre par défaut (États-Unis, places US, sociétés actives).
  const params = useMemo(() => {
    const next = {};
    Object.entries(filters).forEach(([key, value]) => {
      if (value) next[key] = value;
    });
    // Une chaîne vide n'est pas un seuil de 0 : elle ne doit pas partir.
    Object.entries(metricFilters).forEach(([key, value]) => {
      if (value !== '' && value !== null && value !== undefined) {
        next[key] = value;
      }
    });
    // LES ÉCHELLES DE SAISIE NE SONT PAS CELLES DES PARAMÈTRES.
    // La capitalisation se tape en milliards, la dette/capitalisation en
    // pourcent ; `toParamValue` applique le facteur à l'envoi. L'inverse —
    // envoyer 30 pour « au plus 30 % » — ne filtrerait rien du tout, puisque
    // `max_debt_to_market_cap` est un quotient et vaut 0,3 pour 30 %.
    DISCOVERY_FILTER_PARAMS.forEach((param) => {
      const converted = toParamValue(param, discoveryFilters[param]);
      if (converted !== null) next[param] = converted;
    });
    if (discoveryFilters.sic_division) next.sic_division = discoveryFilters.sic_division;
    if (discoveryFilters.ff48) next.ff48 = discoveryFilters.ff48;
    if (discoveryFilters.sic !== '') {
      const sic = Number(discoveryFilters.sic);
      if (Number.isFinite(sic)) next.sic = sic;
    }
    if (sorting.sort) {
      next.sort = sorting.sort;
      next.order = sorting.order;
    }
    if (offset > 0) next.offset = offset;
    return next;
  }, [filters, metricFilters, discoveryFilters, sorting, offset]);

  const { data, isLoading, isError, isFetching } = useScreener(params);
  const { data: options } = useScreenerOptions();

  const handleFiltersChange = (next) => {
    setFilters(next);
    setOffset(0);
  };

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    setOffset(0);
  };

  const handleMetricChange = (param, value) => {
    setMetricFilters((current) => ({ ...current, [param]: value }));
    setOffset(0);
  };

  const handleMetricReset = () => {
    setMetricFilters(EMPTY_METRIC_FILTERS);
    setOffset(0);
  };

  const handleDiscoveryChange = (param, value) => {
    setDiscoveryFilters((current) => ({ ...current, [param]: value }));
    setOffset(0);
  };

  const handleDiscoveryReset = () => {
    setDiscoveryFilters(EMPTY_DISCOVERY_FILTERS);
    setOffset(0);
  };

  // Cycle à trois états : décroissant d'abord — on cherche les meilleurs —
  // puis croissant, puis retour au tri par défaut.
  const handleSort = (metric) => {
    setSorting((current) => {
      if (current.sort !== metric) return { sort: metric, order: 'desc' };
      if (current.order === 'desc') return { sort: metric, order: 'asc' };
      return { sort: null, order: 'desc' };
    });
    setOffset(0);
  };

  const hasActiveFilters = Object.values(filters).some(Boolean);
  const isDefaultScope = !filters.country && !filters.mic;

  const activeMetricParams = METRIC_FILTER_PARAMS.filter(
    (param) => metricFilters[param] !== ''
  );
  const activeDiscoveryParams = DISCOVERY_FILTER_PARAMS.filter(
    (param) => discoveryFilters[param] !== ''
  );
  const activeDiscoveryCount =
    activeDiscoveryParams.length +
    (discoveryFilters.sic ? 1 : 0) +
    (discoveryFilters.sic_division ? 1 : 0) +
    (discoveryFilters.ff48 ? 1 : 0);

  // Les colonnes par défaut, plus toute métrique effectivement filtrée :
  // filtrer sur une donnée qu'on ne voit pas serait absurde. Une colonne triée
  // doit aussi rester visible.
  const metricColumns = useMemo(() => {
    const wanted = new Set(DEFAULT_METRIC_COLUMNS);
    activeMetricParams.forEach((param) => wanted.add(PARAM_TO_METRIC[param]));
    if (sorting.sort && METRICS[sorting.sort]) wanted.add(sorting.sort);
    return [...wanted];
  }, [activeMetricParams.join('|'), sorting.sort]);

  const discoveryColumns = useMemo(() => {
    const wanted = new Set([...DEFAULT_DISCOVERY_COLUMNS, ...extraColumns]);
    activeDiscoveryParams.forEach((param) =>
      wanted.add(DISCOVERY_PARAM_TO_METRIC[param])
    );
    if (sorting.sort && DISCOVERY_METRICS[sorting.sort]) wanted.add(sorting.sort);
    return [...wanted];
  }, [activeDiscoveryParams.join('|'), extraColumns.join('|'), sorting.sort]);

  const showSicDivision = Boolean(
    discoveryFilters.sic || discoveryFilters.sic_division || extraColumns.includes('sic')
  );

  // Filtrer sur une industrie qu'on ne voit pas serait absurde : la colonne
  // suit le filtre, comme la division SIC.
  const showFf48 = Boolean(discoveryFilters.ff48 || extraColumns.includes('ff48'));
  const ff48Options = useMemo(() => ff48Industries(options), [options]);

  // Le maillon faible : la métrique la MOINS couverte parmi les filtres
  // actifs. C'est elle qui explique la chute du total, et c'est le seul levier
  // sur lequel l'utilisateur peut agir.
  const weakestCoverage = useMemo(() => {
    const bounds = options?.metrics;
    if (!bounds || activeMetricParams.length === 0) return null;
    const seen = new Map();
    activeMetricParams.forEach((param) => {
      const metric = PARAM_TO_METRIC[param];
      const count = bounds[metric]?.count;
      if (typeof count === 'number') seen.set(metric, count);
    });
    if (seen.size === 0) return null;
    const [metric, count] = [...seen.entries()].sort((a, b) => a[1] - b[1])[0];
    return { metric, count };
  }, [options, activeMetricParams.join('|')]);

  const discoveryCoverage = useMemo(
    () =>
      coverageReport(
        activeDiscoveryParams,
        options?.metrics,
        DISCOVERY_PARAM_TO_METRIC
      ),
    [options, activeDiscoveryParams.join('|')]
  );

  // L'UNIVERS DES BORNES FINANCIÈRES, dit par le back sur chaque réponse — et
  // rendu SEULEMENT quand une borne est active, ce qui est exactement la
  // condition sous laquelle le back écrit sa note. Sans borne, la jointure ne
  // retire rien.
  const financialFilters = useMemo(() => financialFiltersView(data), [data]);

  const items = data?.items ?? [];
  // La taille de page est celle que le serveur a réellement appliquée.
  const limit = data?.limit ?? 50;
  const total = data?.total ?? 0;

  const toggleColumn = (key) =>
    setExtraColumns((current) =>
      current.includes(key) ? current.filter((k) => k !== key) : [...current, key]
    );

  return (
    <div className="min-h-screen bg-bg text-text-primary flex">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />

        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-7xl mx-auto space-y-4">
            <header className="flex items-baseline justify-between gap-4 flex-wrap">
              <div>
                <h1 className="text-base font-semibold text-text-primary">
                  Screener
                </h1>
                <p className="text-xs text-text-tertiary mt-0.5">
                  Chercher des titres que le portefeuille ne détient pas
                </p>
              </div>
              {view === 'filters' && !isLoading && !isError && (
                <p className="text-sm text-text-secondary font-mono font-tabular">
                  {formatNumber(total, 0)}{' '}
                  {total > 1 ? 'résultats' : 'résultat'}
                </p>
              )}
            </header>

            <nav className="flex items-center gap-1 border-b border-border">
              {VIEWS.map((tab) => {
                const isActive = view === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setView(tab.key)}
                    className={`relative h-9 px-4 text-[13px] transition-colors ${
                      isActive
                        ? 'text-text-primary font-semibold'
                        : 'text-text-secondary font-medium hover:text-text-primary'
                    }`}
                  >
                    {tab.label}
                    {isActive && (
                      <span
                        className="absolute left-0 right-0 -bottom-px h-0.5 bg-semantic-premium"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {view === 'insiders' ? (
              <InsiderClusterView />
            ) : view === 'global' ? (
              <GlobalScreenerPanel />
            ) : (
              <>
                {isDefaultScope && (
                  <div className="flex items-center gap-2 text-xs text-text-tertiary flex-wrap">
                    <Globe size={12} strokeWidth={1.5} />
                    <span>
                      Périmètre par défaut : sociétés américaines cotées sur les
                      places américaines.
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleFiltersChange({ ...filters, country: 'all', mic: 'all' })
                      }
                      className="text-semantic-info hover:underline"
                    >
                      Élargir au monde entier
                    </button>
                  </div>
                )}

                <ScreenerFilters
                  options={options}
                  filters={filters}
                  onChange={handleFiltersChange}
                  onReset={handleReset}
                  hasActiveFilters={hasActiveFilters}
                />

                <ScreenerDiscoveryFilters
                  open={discoveryOpen}
                  onToggle={() => setDiscoveryOpen((value) => !value)}
                  values={discoveryFilters}
                  bounds={options?.metrics}
                  sicDivisions={options?.sic_divisions ?? []}
                  onChange={handleDiscoveryChange}
                  onReset={handleDiscoveryReset}
                  activeCount={activeDiscoveryCount}
                  coverage={discoveryCoverage}
                  marketCapCategory={filters.market_cap}
                  onMarketCapCategoryChange={(value) =>
                    handleFiltersChange({ ...filters, market_cap: value })
                  }
                  marketCapCategories={options?.market_cap ?? []}
                  ff48Available={ff48Served(options)}
                  ff48Options={ff48Options}
                  ff48Source={options?.ff48_source ?? null}
                />

                <ScreenerMetricFilters
                  open={metricsOpen}
                  onToggle={() => setMetricsOpen((value) => !value)}
                  values={metricFilters}
                  bounds={options?.metrics}
                  onChange={handleMetricChange}
                  onReset={handleMetricReset}
                  activeCount={activeMetricParams.length}
                  coverage={weakestCoverage}
                />

                {/* Avant les résultats, jamais après : un « 0 résultat » lu
                    sans son univers se lit comme un verdict sur les sociétés
                    filtrées, alors qu'il porte sur la couverture de la borne. */}
                <FinancialUniverseNotice
                  view={financialFilters}
                  filterLabels={FILTER_PARAM_LABELS}
                />

                {isLoading ? (
                  <div className="space-y-2">
                    <LoadingSkeleton className="h-10" />
                    <LoadingSkeleton className="h-[520px]" />
                  </div>
                ) : isError ? (
                  <DataUnavailable reason="Le screener n’a pas pu être chargé" />
                ) : items.length === 0 ? (
                  <div className="bg-bg-card border border-border rounded-card">
                    <EmptyState
                      icon={SearchX}
                      title="Aucune société ne correspond à ces filtres"
                      description="Ce croisement de critères est vide dans l’univers. Élargissez un filtre — ou retirez celui dont la donnée est la moins répandue."
                    />
                  </div>
                ) : (
                  <div
                    className={`space-y-3 transition-opacity ${
                      isFetching ? 'opacity-60' : 'opacity-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">
                        Colonnes
                      </span>
                      {COLUMN_TOGGLES.map((column) => {
                        const forced =
                          DEFAULT_DISCOVERY_COLUMNS.includes(column.key) ||
                          activeDiscoveryParams.some(
                            (param) => DISCOVERY_PARAM_TO_METRIC[param] === column.key
                          );
                        const shown = discoveryColumns.includes(column.key);
                        return (
                          <button
                            key={column.key}
                            type="button"
                            disabled={forced}
                            onClick={() => toggleColumn(column.key)}
                            title={
                              forced
                                ? 'Affichée parce qu’un filtre porte dessus — filtrer sur une donnée qu’on ne voit pas serait absurde'
                                : undefined
                            }
                            className={`px-2 py-0.5 rounded-badge text-xxs transition-colors ${
                              shown
                                ? 'bg-bg-hover text-text-primary'
                                : 'text-text-tertiary hover:text-text-secondary'
                            } ${forced ? 'cursor-default' : ''}`}
                          >
                            {column.label}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => toggleColumn('sic')}
                        className={`px-2 py-0.5 rounded-badge text-xxs transition-colors ${
                          showSicDivision
                            ? 'bg-bg-hover text-text-primary'
                            : 'text-text-tertiary hover:text-text-secondary'
                        }`}
                      >
                        Division SIC
                      </button>
                      {ff48Served(options) && (
                        <button
                          type="button"
                          disabled={Boolean(discoveryFilters.ff48)}
                          onClick={() => toggleColumn('ff48')}
                          title={
                            discoveryFilters.ff48
                              ? 'Affichée parce qu’un filtre porte dessus — filtrer sur une donnée qu’on ne voit pas serait absurde'
                              : undefined
                          }
                          className={`px-2 py-0.5 rounded-badge text-xxs transition-colors ${
                            showFf48
                              ? 'bg-bg-hover text-text-primary'
                              : 'text-text-tertiary hover:text-text-secondary'
                          } ${discoveryFilters.ff48 ? 'cursor-default' : ''}`}
                        >
                          {FF48_COLUMN}
                        </button>
                      )}
                    </div>

                    <ScreenerTable
                      items={items}
                      metricColumns={metricColumns}
                      discoveryColumns={discoveryColumns}
                      showSicDivision={showSicDivision}
                      showFf48={showFf48}
                      ff48Options={ff48Options}
                      sort={sorting.sort}
                      order={sorting.order}
                      onSort={handleSort}
                    />
                    <ScreenerPagination
                      total={total}
                      limit={limit}
                      offset={data?.offset ?? 0}
                      onOffsetChange={setOffset}
                    />
                  </div>
                )}

                <ScreenerFooter
                  source={data?.source}
                  snapshotDate={data?.snapshot_date}
                  snapshotDateSource={data?.snapshot_date_source}
                  metricsSnapshotDate={data?.metrics_snapshot_date}
                  payload={data}
                />
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
