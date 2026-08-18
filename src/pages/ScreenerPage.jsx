import { useMemo, useState } from 'react';
import { SearchX, Globe } from 'lucide-react';
import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import ScreenerFilters from '../components/screener/ScreenerFilters';
import ScreenerTable from '../components/screener/ScreenerTable';
import ScreenerPagination from '../components/screener/ScreenerPagination';
import ScreenerFooter from '../components/screener/ScreenerFooter';
import { DataUnavailable, EmptyState, LoadingSkeleton } from '../components/ui';
import { useScreener } from '../hooks/useScreener';
import { useScreenerOptions } from '../hooks/useScreenerOptions';
import { formatNumber } from '../utils/format';

const EMPTY_FILTERS = {
  sector: '',
  industry: '',
  country: '',
  mic: '',
  market_cap: '',
};

export default function ScreenerPage() {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [offset, setOffset] = useState(0);

  // Un filtre vide n'est pas envoyé : c'est le serveur qui applique son
  // périmètre par défaut (États-Unis, places US, sociétés actives).
  const params = useMemo(() => {
    const next = {};
    Object.entries(filters).forEach(([key, value]) => {
      if (value) next[key] = value;
    });
    if (offset > 0) next.offset = offset;
    return next;
  }, [filters, offset]);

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

  const hasActiveFilters = Object.values(filters).some(Boolean);
  const isDefaultScope = !filters.country && !filters.mic;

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
                <ScreenerTable items={items} />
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
            />
          </div>
        </main>
      </div>
    </div>
  );
}
