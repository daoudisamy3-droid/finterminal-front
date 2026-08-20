import { SEMANTIC_COLORS } from '../markets/colors';
import { formatNumber, formatPercent } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import { degradedLabel } from './riskLabels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Volatilité de portefeuille — covariance empirique, pas de modèle.
 *
 * Bordure ambre, jamais verte ni rouge : une volatilité n'est ni un gain ni une
 * perte, et la colorer en sémantique P&L lui prêterait un jugement que la mesure
 * ne porte pas.
 */
export default function RiskVolatilityBanner({ portfolio, asOf }) {
  const annualized = portfolio?.volatility?.annualized_pct ?? null;
  const daily = portfolio?.volatility?.daily_pct ?? null;
  const reason = degradedLabel(portfolio?.degraded_reason);

  return (
    <div
      className="rounded-card p-4 flex flex-col gap-1"
      style={{
        backgroundColor: SEMANTIC_COLORS.cardBg,
        border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
        borderLeft: `3px solid ${SEMANTIC_COLORS.amber}`,
        fontFamily: SANS,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.08em] font-medium"
        style={{ color: SEMANTIC_COLORS.textSecondary }}
      >
        Volatilité du portefeuille · annualisée
      </div>

      <div className="flex items-baseline gap-3">
        <span
          className="text-[26px] font-semibold leading-tight font-mono font-tabular"
          style={{ color: SEMANTIC_COLORS.textPrimary }}
        >
          {annualized === null
            ? '—'
            : formatPercent(annualized, { alreadyPercent: true, withSign: false })}
        </span>
        {daily !== null && (
          <span className="text-[12px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            soit{' '}
            <span className="font-mono font-tabular">
              {formatPercent(daily, { alreadyPercent: true, withSign: false })}
            </span>{' '}
            par séance
          </span>
        )}
      </div>

      {reason ? (
        <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
          {reason}
          {portfolio?.n_sessions !== null && portfolio?.n_sessions !== undefined && (
            <> · {formatNumber(portfolio.n_sessions, 0)} séances communes</>
          )}
        </div>
      ) : (
        <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
          <span className="font-mono font-tabular">
            {formatNumber(portfolio?.n_sessions, 0)}
          </span>{' '}
          séances intersectées ({formatDateShort(portfolio?.first_session)} →{' '}
          {formatDateShort(portfolio?.last_session)}) · dernière séance close{' '}
          {formatDateShort(asOf)}
        </div>
      )}
    </div>
  );
}
