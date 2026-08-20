import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import {
  KPICard,
  TrendBadge,
  DataTable,
  MetricRow,
  SectionHeader,
  DataUnavailable,
  LoadingSkeleton,
} from '../components/ui';
import RiskSection from '../components/portfolio/RiskSection';
import { usePortfolioSummary } from '../hooks/usePortfolioSummary';
import { formatCurrency, formatNumber, formatPercent } from '../utils/format';

function pnlColor(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '';
  return value >= 0 ? 'text-semantic-positive' : 'text-semantic-negative';
}

export default function PortfolioPage() {
  const { data, isLoading, isError } = usePortfolioSummary();

  return (
    <div className="min-h-screen bg-bg text-text-primary flex">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <PortfolioSkeleton />
          ) : isError || !data ? (
            <DataUnavailable reason="Impossible de charger le portefeuille" />
          ) : (
            <PortfolioContent data={data} />
          )}
        </main>
      </div>
    </div>
  );
}

function PortfolioSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <LoadingSkeleton key={i} className="h-[100px]" />
        ))}
      </div>
      <LoadingSkeleton className="h-72" />
    </div>
  );
}

function PortfolioContent({ data }) {
  const { base_currency, fx_rate_eurusd, open_positions, closed_positions, totals } =
    data;

  const positionColumns = [
    {
      key: 'ticker',
      label: 'Position',
      align: 'left',
      render: (row) => (
        <div className="flex flex-col">
          <span className="text-text-primary font-semibold">{row.ticker}</span>
          <span className="text-xxs text-text-tertiary font-sans normal-case">
            {row.company}
          </span>
        </div>
      ),
    },
    {
      key: 'currency',
      label: 'Devise',
      align: 'center',
      render: (row) => (
        <span className="inline-block px-1.5 py-0.5 rounded-badge bg-bg-hover text-text-secondary text-xxs">
          {row.currency || '—'}
        </span>
      ),
    },
    {
      key: 'quantity',
      label: 'Qté',
      align: 'right',
      render: (row) => formatNumber(row.quantity, row.quantity < 10 ? 4 : 2),
    },
    {
      key: 'pru_native',
      label: 'PRU',
      align: 'right',
      render: (row) => formatCurrency(row.pru_native, row.currency),
    },
    {
      key: 'current_price_native',
      label: 'Prix actuel',
      align: 'right',
      render: (row) => formatCurrency(row.current_price_native, row.currency),
    },
    {
      key: 'current_value_eur',
      label: 'Valeur €',
      align: 'right',
      render: (row) => formatCurrency(row.current_value_eur, 'EUR'),
    },
    {
      key: 'capital_pnl_pct',
      label: 'Perf actif',
      align: 'right',
      render: (row) => <TrendBadge value={row.capital_pnl_pct} />,
    },
    {
      key: 'fx_effect_eur',
      label: 'Effet devise €',
      align: 'right',
      render: (row) => {
        if (row.fx_effect_eur === null || row.fx_effect_eur === undefined) {
          return <span className="text-text-tertiary">—</span>;
        }
        if (row.fx_effect_eur === 0) {
          return <span className="text-text-tertiary">{formatCurrency(0, 'EUR')}</span>;
        }
        return (
          <span className={pnlColor(row.fx_effect_eur)}>
            {row.fx_effect_eur > 0 ? '+' : ''}
            {formatCurrency(row.fx_effect_eur, 'EUR')}
          </span>
        );
      },
    },
    {
      key: 'dividends_native',
      label: 'Dividendes',
      align: 'right',
      render: (row) =>
        row.dividends_native && row.dividends_native > 0
          ? formatCurrency(row.dividends_native, row.currency)
          : '—',
    },
    {
      key: 'total_pnl_eur',
      label: 'P&L total €',
      align: 'right',
      render: (row) => {
        const total =
          (row.capital_pnl_eur ?? 0) +
          (row.dividends_eur ?? 0) +
          (row.fx_effect_eur ?? 0);
        return (
          <span className={pnlColor(total)}>
            {total > 0 ? '+' : ''}
            {formatCurrency(total, 'EUR')}
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* EN-TÊTE */}
      <div>
        <h1 className="text-xl font-semibold text-text-primary">Portefeuille</h1>
        <p className="text-xs text-text-secondary mt-1">
          Devise de base : {base_currency || 'EUR'} · Taux EUR/USD :{' '}
          <span className="font-mono font-tabular">
            {formatNumber(fx_rate_eurusd, 4)}
          </span>
        </p>
      </div>

      {/* BLOC RÉSUMÉ GLOBAL */}
      <div className="grid grid-cols-4 gap-4">
        <KPICard
          label="Valeur actuelle"
          value={formatCurrency(totals?.current_value_eur, 'EUR')}
        />
        <KPICard
          label="Investi total"
          value={formatCurrency(totals?.invested_eur, 'EUR')}
        />
        <KPICard
          label="P&L total"
          value={
            <span className={pnlColor(totals?.total_pnl_eur)}>
              {totals?.total_pnl_eur > 0 ? '+' : ''}
              {formatCurrency(totals?.total_pnl_eur, 'EUR')}
            </span>
          }
          footer={<TrendBadge value={totals?.total_pnl_pct} />}
        />
        <div className="bg-bg-card border border-border rounded-card p-4">
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
            Détail du P&L
          </div>
          <MetricRow
            label="Plus-value capital"
            value={
              <span className={pnlColor(totals?.capital_pnl_eur)}>
                {formatCurrency(totals?.capital_pnl_eur, 'EUR')}
              </span>
            }
          />
          <MetricRow
            label="Dividendes perçus"
            value={formatCurrency(totals?.dividends_eur, 'EUR')}
          />
          <MetricRow
            label="Effet devise"
            value={
              <span
                className={pnlColor(totals?.fx_effect_eur)}
                title="Impact du change EUR/USD sur tes positions en USD"
              >
                {formatCurrency(totals?.fx_effect_eur, 'EUR')}
              </span>
            }
          />
          <MetricRow
            label="P&L réalisé (vendues)"
            value={
              <span className={pnlColor(totals?.realized_pnl_eur)}>
                {formatCurrency(totals?.realized_pnl_eur, 'EUR')}
              </span>
            }
          />
        </div>
      </div>

      {/* POSITIONS OUVERTES */}
      <div>
        <SectionHeader title="Positions ouvertes" />
        {open_positions && open_positions.length > 0 ? (
          <div className="bg-bg-card border border-border rounded-card overflow-hidden">
            <DataTable columns={positionColumns} rows={open_positions} />
          </div>
        ) : (
          <DataUnavailable reason="Aucune position ouverte" />
        )}
      </div>

      {/* RISQUE — section autonome : son propre hook, ses propres états.
          Une panne de /risk ne peut pas emporter la page. */}
      <RiskSection />

      {/* POSITIONS CLÔTURÉES */}
      {closed_positions && closed_positions.length > 0 && (
        <div>
          <SectionHeader title="Positions clôturées (P&L réalisé)" />
          <div className="bg-bg-card border border-border rounded-card divide-y divide-border">
            {closed_positions.map((pos, idx) => (
              <div
                key={`${pos.ticker}-${idx}`}
                className="flex items-center justify-between px-4 py-3 hover:bg-bg-hover transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="text-text-primary font-mono font-semibold">
                    {pos.ticker}
                  </span>
                  <span className="text-xs text-text-secondary">{pos.company}</span>
                  <span className="inline-block px-1.5 py-0.5 rounded-badge bg-bg-hover text-text-tertiary text-xxs">
                    {pos.currency || '—'}
                  </span>
                </div>
                <span
                  className={`font-mono font-tabular text-sm ${pnlColor(
                    pos.realized_pnl_eur
                  )}`}
                >
                  {pos.realized_pnl_eur > 0 ? '+' : ''}
                  {formatCurrency(pos.realized_pnl_eur, 'EUR')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
