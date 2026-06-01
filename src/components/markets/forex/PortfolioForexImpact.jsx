import { SectionHeader } from '../../ui';
import { formatCurrency, formatNumber } from '../../../utils/format';
import { usePortfolioSummary } from '../../../hooks/usePortfolioSummary';

function pnlColor(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'text-text-secondary';
  return value >= 0 ? 'text-semantic-positive' : 'text-semantic-negative';
}

export default function PortfolioForexImpact() {
  const { data, isLoading, isError } = usePortfolioSummary();

  if (isLoading || isError || !data) return null;

  const usdPositions = (data.open_positions || []).filter((p) => p.currency === 'USD');
  if (usdPositions.length === 0) return null;

  const totalUsd = usdPositions.reduce((s, p) => s + (p.current_value_native || 0), 0);
  const totalEurOfUsd = usdPositions.reduce((s, p) => s + (p.current_value_eur || 0), 0);
  const fxEffectCumulative = usdPositions.reduce((s, p) => s + (p.fx_effect_eur || 0), 0);
  const simulationPlus5 = totalEurOfUsd * (1 / 1.05 - 1);

  return (
    <section>
      <SectionHeader title="Impact sur votre portefeuille" />
      <div className="bg-bg-card border border-border rounded-card p-5">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-4">
          Exposition EUR/USD sur vos positions USD
        </div>

        <div className="flex flex-wrap gap-2 mb-5">
          {usdPositions.map((p) => (
            <span
              key={p.ticker}
              className="font-mono text-xs px-2 py-1 rounded-badge bg-bg-hover text-text-secondary"
            >
              {p.ticker}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-1">
              Valeur totale USD
            </div>
            <div className="font-mono text-xl font-semibold text-text-primary font-tabular">
              $ {formatNumber(totalUsd, 2)}
            </div>
          </div>
          <div>
            <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-1">
              Effet devise cumulé
            </div>
            <div className={`font-mono text-xl font-semibold font-tabular ${pnlColor(fxEffectCumulative)}`}>
              {fxEffectCumulative > 0 ? '+' : ''}
              {formatCurrency(fxEffectCumulative, 'EUR')}
            </div>
          </div>
          <div>
            <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-1">
              Simulation EUR/USD +5 %
            </div>
            <div className={`font-mono text-xl font-semibold font-tabular ${pnlColor(simulationPlus5)}`}>
              {simulationPlus5 > 0 ? '+' : ''}
              {formatCurrency(simulationPlus5, 'EUR')}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
