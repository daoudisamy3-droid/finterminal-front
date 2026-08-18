import { useMemo, useState } from 'react';
import { SearchX, Globe } from 'lucide-react';
import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import ScreenerFilters from '../components/screener/ScreenerFilters';
import ScreenerMetricFilters from '../components/screener/ScreenerMetricFilters';
import ScreenerTable from '../components/screener/ScreenerTable';
import ScreenerPagination from '../components/screener/ScreenerPagination';
import ScreenerFooter from '../components/screener/ScreenerFooter';
import { DataUnavailable, EmptyState, LoadingSkeleton } from '../components/ui';
import { useScreener } from '../hooks/useScreener';
import { useScreenerOptions } from '../hooks/useScreenerOptions';
import { formatNumber } from '../utils/format';
import {
  DEFAULT_METRIC_COLUMNS,
  METRIC_FILTER_PARAMS,
  PARAM_TO_METRIC,
} from '../components/screener/metricLabels';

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

export default function ScreenerPage() {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [metricFilters, setMetricFilters] = useState(EMPTY_METRIC_FILTERS);
  const [metricsOpen, setMetricsOpen] = useState(false);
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
    if (sorting.sort) {
      next.sort = sorting.sort;
      next.order = sorting.order;
    }
    if (offset > 0) next.offset = offset;
    return next;
  }, [filters, metricFilters, sorting, offset]);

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

  // Les colonnes par défaut, plus toute métrique effectivement filtrée :
  // filtrer sur une donnée qu'on ne voit pas serait absurde. Une colonne triée
  // doit aussi rester visible.
  const metricColumns = useMemo(() => {
    const wanted = new Set(DEFAULT_METRIC_COLUMNS);
    activeMetricParams.forEach((param) => wanted.add(PARAM_TO_METRIC[param]));
    if (sorting.sort) wanted.add(sorting.sort);
    return [...wanted];
  }, [activeMetricParams.join('|'), sorting.sort]);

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

  const items = data?.items ?? [];
  // La taille de page est celle que le serveur a réellement appliquée.
  const limit = data?.limit ?? 50;
  const total = data?.total ?? 0;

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
                  Découverte d’actions dans l’univers FinanceDatabase
                </p>
              </div>
              {!isLoading && !isError && (
                <p className="text-sm text-text-secondary font-mono font-tabular">
                  {formatNumber(total, 0)}{' '}
                  {total > 1 ? 'résultats' : 'résultat'}
                </p>
              )}
            </header>

            {isDefaultScope && (
              <div className="flex items-center gap-2 text-xs text-text-tertiary">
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
                  description="Ce croisement de critères est vide dans l’univers. Élargissez un filtre pour retrouver des résultats."
                />
              </div>
            ) : (
              <div
                className={`space-y-3 transition-opacity ${
                  isFetching ? 'opacity-60' : 'opacity-100'
                }`}
              >
                <ScreenerTable
                  items={items}
                  metricColumns={metricColumns}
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
            />
          </div>
        </main>
      </div>
    </div>
  );
}
