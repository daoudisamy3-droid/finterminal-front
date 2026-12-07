import { LoadingSkeleton, DataUnavailable } from '../../ui';
import { formatCurrency, formatNumber } from '../../../utils/format';
import { forexImpactView, missingText } from '../../../utils/forexImpact';
import { usePortfolioSummary } from '../../../hooks/usePortfolioSummary';
import { useMarketColors, pnlTextHex } from '../colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function signed(value) {
  return value !== null && value > 0 ? '+' : '';
}

function Figure({ label, missing, children }) {
  const C = useMarketColors();
  const hors = missingText(missing);
  return (
    <div>
      <div className="text-[10px] uppercase tracking-[0.08em] font-medium mb-1" style={{ color: C.textTertiary }}>
        {label}
      </div>
      {children}
      {hors && (
        <div className="text-[11px] mt-1" style={{ color: C.textTertiary }}>
          {hors}
        </div>
      )}
    </div>
  );
}

export default function PortfolioForexImpact() {
  const C = useMarketColors();
  const { data, isLoading, isError } = usePortfolioSummary();

  if (isLoading) return <LoadingSkeleton className="h-[140px]" />;
  if (isError) {
    return <DataUnavailable reason="Portefeuille indisponible : l’impact sur vos positions en dollars n’est pas calculé" />;
  }

  // Réponse absente ou aucune ligne en dollars : rien à montrer.
  const view = forexImpactView(data);
  if (!view) return null;
  const { usd, fxEffect, simulation } = view;

  return (
    <section>
      <h2
        className="text-[10px] uppercase tracking-[0.08em] font-medium mb-2.5"
        style={{ color: C.textSecondary, fontFamily: SANS }}
      >
        Impact sur votre portefeuille
      </h2>
      <div
        style={{
          backgroundColor: C.cardBg,
          border: `0.5px solid ${C.cardBorder}`,
          borderRadius: '10px',
          padding: '18px 20px',
          fontFamily: SANS,
        }}
      >
        <div
          className="text-[10px] uppercase tracking-[0.08em] font-medium mb-4"
          style={{ color: C.textSecondary }}
        >
          Exposition EUR/USD sur vos positions USD
        </div>

        <div className="flex flex-wrap gap-2 mb-4">
          {view.tickers.map((ticker) => (
            <span
              key={ticker}
              className="text-[11px] font-semibold"
              style={{
                padding: '3px 8px',
                borderRadius: '4px',
                backgroundColor: C.amberSoft,
                color: C.amber,
                fontFamily: SANS,
              }}
            >
              {ticker}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Figure label="Valeur totale USD" missing={usd.missing}>
            <div className="text-[20px] font-semibold" style={{ color: C.textPrimary, fontFamily: SANS }}>
              {formatNumber(usd.value, 2)}{' '}
              {usd.value !== null && (
                <span className="text-[12px]" style={{ color: C.textTertiary }}>
                  USD
                </span>
              )}
            </div>
          </Figure>
          <Figure label="Effet devise cumulé" missing={fxEffect.missing}>
            <div
              className="text-[20px] font-semibold"
              style={{ color: pnlTextHex(C, fxEffect.value), fontFamily: SANS }}
            >
              {signed(fxEffect.value)}
              {formatCurrency(fxEffect.value, 'EUR')}
            </div>
          </Figure>
          <Figure label="Simulation EUR/USD +5 %" missing={simulation.missing}>
            <div
              className="text-[20px] font-semibold"
              style={{ color: pnlTextHex(C, simulation.value), fontFamily: SANS }}
            >
              {signed(simulation.value)}
              {formatCurrency(simulation.value, 'EUR')}
            </div>
          </Figure>
        </div>

        {view.notes.length > 0 && (
          <div className="mt-4 space-y-1 text-[11px]" style={{ color: C.textSecondary }}>
            {view.notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
