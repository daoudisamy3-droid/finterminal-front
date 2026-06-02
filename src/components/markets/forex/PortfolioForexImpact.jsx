import { formatCurrency, formatNumber } from '../../../utils/format';
import { usePortfolioSummary } from '../../../hooks/usePortfolioSummary';
import { SEMANTIC_COLORS, pnlTextHex } from '../colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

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
      <h2
        className="text-[10px] uppercase tracking-[0.08em] font-medium mb-2.5"
        style={{ color: SEMANTIC_COLORS.textSecondary, fontFamily: SANS }}
      >
        Impact sur votre portefeuille
      </h2>
      <div
        style={{
          backgroundColor: SEMANTIC_COLORS.cardBg,
          border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
          borderRadius: '10px',
          padding: '18px 20px',
          fontFamily: SANS,
        }}
      >
        <div
          className="text-[10px] uppercase tracking-[0.08em] font-medium mb-4"
          style={{ color: SEMANTIC_COLORS.textSecondary }}
        >
          Exposition EUR/USD sur vos positions USD
        </div>

        <div className="flex flex-wrap gap-2 mb-4">
          {usdPositions.map((p) => (
            <span
              key={p.ticker}
              className="text-[11px] font-semibold"
              style={{
                padding: '3px 8px',
                borderRadius: '4px',
                backgroundColor: SEMANTIC_COLORS.amberSoft,
                color: SEMANTIC_COLORS.amber,
                fontFamily: SANS,
              }}
            >
              {p.ticker}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <div
              className="text-[10px] uppercase tracking-[0.08em] font-medium mb-1"
              style={{ color: SEMANTIC_COLORS.textTertiary }}
            >
              Valeur totale USD
            </div>
            <div
              className="text-[20px] font-semibold"
              style={{ color: SEMANTIC_COLORS.textPrimary, fontFamily: SANS }}
            >
              {formatNumber(totalUsd, 2)}{' '}
              <span className="text-[12px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                USD
              </span>
            </div>
          </div>
          <div>
            <div
              className="text-[10px] uppercase tracking-[0.08em] font-medium mb-1"
              style={{ color: SEMANTIC_COLORS.textTertiary }}
            >
              Effet devise cumulé
            </div>
            <div
              className="text-[20px] font-semibold"
              style={{ color: pnlTextHex(fxEffectCumulative), fontFamily: SANS }}
            >
              {fxEffectCumulative > 0 ? '+' : ''}
              {formatCurrency(fxEffectCumulative, 'EUR')}
            </div>
          </div>
          <div>
            <div
              className="text-[10px] uppercase tracking-[0.08em] font-medium mb-1"
              style={{ color: SEMANTIC_COLORS.textTertiary }}
            >
              Simulation EUR/USD +5 %
            </div>
            <div
              className="text-[20px] font-semibold"
              style={{ color: pnlTextHex(simulationPlus5), fontFamily: SANS }}
            >
              {simulationPlus5 > 0 ? '+' : ''}
              {formatCurrency(simulationPlus5, 'EUR')}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
