import { ExpandableCalc } from '../ui';
import { formatNumber, formatPercent } from '../../utils/format';
import { degradedLabel } from './riskLabels';

const PARAM_DECIMALS = 6;

/**
 * Volatilité GARCH(1,1) par ligne, horizon H+1.
 *
 * Chaque nombre affiché vient du payload — y compris ceux de la reconstruction.
 * Le front ne recalcule pas `var_h1` : il le remet en scène avec les termes
 * servis, pour qu'un lecteur puisse refaire l'opération à la main.
 */
function GarchRow({ ticker, block }) {
  const reason = degradedLabel(block?.degraded_reason);
  const annualized = block?.volatility?.annualized_pct ?? null;
  const isNull = annualized === null || annualized === undefined;

  return (
    <div className="px-4 py-3 space-y-2">
      <div className="flex items-baseline justify-between gap-4">
        <div className="flex items-baseline gap-3 min-w-0">
          <span className="font-mono font-semibold text-text-primary text-sm">
            {ticker}
          </span>
          {!isNull && (
            <span className="text-xxs text-text-tertiary font-sans">
              <span className="font-mono font-tabular">
                {formatNumber(block.sessions_used, 0)}
              </span>{' '}
              séances
            </span>
          )}
        </div>

        {isNull ? (
          // Un bloc nul n'est pas un incident : « — » et la raison en
          // infobulle, jamais un état d'erreur qui inviterait à retenter.
          <span
            className="font-mono font-tabular text-sm text-text-tertiary cursor-help"
            title={reason || undefined}
          >
            —
          </span>
        ) : (
          <span className="font-mono font-tabular text-sm text-text-primary">
            {formatPercent(annualized, { alreadyPercent: true, withSign: false })}
          </span>
        )}
      </div>

      {!isNull && (
        <ExpandableCalc
          label="ω, α, β et reconstruction de la variance H+1"
          terms={[
            { label: 'ω (constante)', value: formatNumber(block.omega, PARAM_DECIMALS) },
            { label: 'α (choc)', value: formatNumber(block.alpha, PARAM_DECIMALS) },
            { label: 'β (persistance)', value: formatNumber(block.beta, PARAM_DECIMALS) },
            {
              label: 'α + β',
              value: formatNumber(block.persistence, PARAM_DECIMALS),
              hint: 'Strictement inférieur à 1, sinon le bloc sort en « — »',
            },
            {
              label: 'ε² (dernier choc au carré)',
              value: formatNumber(block.last_shock_squared, PARAM_DECIMALS),
            },
            {
              label: 'σ² (dernière variance conditionnelle)',
              value: formatNumber(block.last_variance, PARAM_DECIMALS),
            },
            { label: 'Séances utilisées', value: formatNumber(block.sessions_used, 0) },
          ]}
          formula={
            `var(H+1) = ω + α·ε² + β·σ² = ${formatNumber(block.omega, PARAM_DECIMALS)}` +
            ` + ${formatNumber(block.alpha, PARAM_DECIMALS)} × ${formatNumber(
              block.last_shock_squared,
              PARAM_DECIMALS
            )}` +
            ` + ${formatNumber(block.beta, PARAM_DECIMALS)} × ${formatNumber(
              block.last_variance,
              PARAM_DECIMALS
            )}` +
            ` = ${formatNumber(block.variance_h1, PARAM_DECIMALS)}`
          }
          result={
            `√${formatNumber(block.variance_h1, PARAM_DECIMALS)} = ` +
            `${formatPercent(block.volatility.daily_pct, {
              alreadyPercent: true,
              withSign: false,
              decimals: 4,
            })} par séance` +
            ` → × √252 = ${formatPercent(annualized, {
              alreadyPercent: true,
              withSign: false,
            })} annualisés`
          }
        />
      )}
    </div>
  );
}

export default function GarchVolatilityTable({ garch, positions }) {
  if (!garch) return null;

  // L'ordre des lignes suit `positions` : c'est l'ordre du portefeuille, et
  // `garch` est un objet indexé par ticker, pas une liste ordonnée.
  const tickers = positions?.length
    ? positions.map((position) => position.ticker)
    : Object.keys(garch);

  return (
    <div className="bg-bg-card border border-border rounded-card divide-y divide-border">
      {tickers.map((ticker) => (
        <GarchRow key={ticker} ticker={ticker} block={garch[ticker]} />
      ))}
    </div>
  );
}
