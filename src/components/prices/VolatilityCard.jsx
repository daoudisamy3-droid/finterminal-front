import { useTickerVolatility } from '../../hooks/useTickerVolatility';
import { LoadingSkeleton, DataUnavailable, ExpandableCalc } from '../ui';
// Le vocabulaire des raisons de dégradation appartient au BACK, pas à la page
// portefeuille : les deux consommateurs partagent la même table plutôt que d'en
// entretenir deux copies qui divergeraient au premier ajout de clé.
import { degradedLabel, DEGRADED_REASONS } from '../portfolio/riskLabels';
import { formatNumber, formatPercent } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import { truncatedDetail } from '../../utils/truncatedHistory';
import SessionCloseLines from '../portfolio/SessionCloseLines';

const PARAM_DECIMALS = 6;

function Shell({ children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4">{children}</div>
  );
}

function Header() {
  return (
    <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-3">
      Volatilité (GARCH)
    </div>
  );
}

/**
 * Volatilité conditionnelle H+1, dans la devise de cotation du titre.
 *
 * Chiffres en **sans-serif** : ce n'est pas une table dense, rien n'a à
 * s'aligner en colonne. Et aucune couleur sémantique — une volatilité n'est ni
 * un gain ni une perte, la colorer lui prêterait un verdict.
 *
 * Le front ne calcule rien : chaque terme de l'`ExpandableCalc`, la variance
 * H+1 et la volatilité viennent du payload.
 */
export default function VolatilityCard({ symbol }) {
  const { data, isLoading, isError, error } = useTickerVolatility(symbol);

  if (isLoading) {
    return (
      <Shell>
        <Header />
        <LoadingSkeleton className="h-28" />
      </Shell>
    );
  }

  // 404 `out_of_coverage` : moins de 1 000 séances. La carte reste, le chiffre
  // sort en « — ». Ce n'est pas une panne — c'est un titre trop jeune, ou une
  // cotation reprise après une longue interruption.
  if (data?.unavailable) {
    return (
      <Shell>
        <Header />
        <div className="text-3xl font-semibold text-text-tertiary mb-2">—</div>
        <p className="text-xs text-text-secondary">
          {DEGRADED_REASONS.insufficient_history}
        </p>
        {data.detail && (
          <p className="text-xxs text-text-tertiary mt-1">{data.detail}</p>
        )}
      </Shell>
    );
  }

  // 404 nu (ticker introuvable), 503, réseau : la carte seule tombe.
  if (isError || !data || !data.garch) {
    return (
      <Shell>
        <Header />
        <DataUnavailable reason={truncatedDetail(error) ?? 'Volatilité indisponible'} />
      </Shell>
    );
  }

  const { garch, currency, asOf, coverage } = data;
  const reason = degradedLabel(garch.degradedReason);
  const isNull = garch.annualizedPct === null || garch.annualizedPct === undefined;
  const isForeign = Boolean(currency) && currency !== 'USD';

  return (
    <Shell>
      <Header />

      {isNull ? (
        <div
          className="text-3xl font-semibold text-text-tertiary mb-2 cursor-help"
          title={reason || undefined}
        >
          —
        </div>
      ) : (
        <div className="text-3xl font-semibold text-text-primary mb-2">
          {formatPercent(garch.annualizedPct, {
            alreadyPercent: true,
            withSign: false,
          })}
        </div>
      )}

      <div className="text-xs text-text-secondary">
        {currency || '—'} · séance close du {formatDateShort(asOf)} ·{' '}
        {formatNumber(coverage.returnsUsed, 0)} séances
      </div>

      {data.sessionLines.length > 0 && (
        <div className="mt-2">
          <SessionCloseLines lines={data.sessionLines} />
        </div>
      )}

      {isNull ? (
        reason && <p className="text-xxs text-text-tertiary mt-2">{reason}</p>
      ) : (
        <div className="mt-3">
          <ExpandableCalc
            label="ω, α, β et reconstruction de la variance H+1"
            terms={[
              { label: 'ω (constante)', value: formatNumber(garch.omega, PARAM_DECIMALS) },
              { label: 'α (choc)', value: formatNumber(garch.alpha, PARAM_DECIMALS) },
              {
                label: 'β (persistance)',
                value: formatNumber(garch.beta, PARAM_DECIMALS),
              },
              {
                label: 'α + β',
                value: formatNumber(garch.persistence, PARAM_DECIMALS),
                hint: 'Strictement inférieur à 1, sinon le bloc sort en « — »',
              },
              {
                label: 'ε² (dernier choc au carré)',
                value: formatNumber(garch.lastShockSquared, PARAM_DECIMALS),
              },
              {
                label: 'σ² (dernière variance conditionnelle)',
                value: formatNumber(garch.lastVariance, PARAM_DECIMALS),
              },
              {
                label: 'Séances utilisées',
                value: formatNumber(garch.sessionsUsed, 0),
              },
            ]}
            formula={
              `var(H+1) = ω + α·ε² + β·σ² = ${formatNumber(garch.omega, PARAM_DECIMALS)}` +
              ` + ${formatNumber(garch.alpha, PARAM_DECIMALS)} × ${formatNumber(
                garch.lastShockSquared,
                PARAM_DECIMALS
              )}` +
              ` + ${formatNumber(garch.beta, PARAM_DECIMALS)} × ${formatNumber(
                garch.lastVariance,
                PARAM_DECIMALS
              )}` +
              ` = ${formatNumber(garch.varianceH1, PARAM_DECIMALS)}`
            }
            result={
              `√${formatNumber(garch.varianceH1, PARAM_DECIMALS)} = ` +
              `${formatPercent(garch.dailyPct, {
                alreadyPercent: true,
                withSign: false,
                decimals: 4,
              })} par séance` +
              ` → × √252 = ${formatPercent(garch.annualizedPct, {
                alreadyPercent: true,
                withSign: false,
              })} annualisés`
            }
          />
        </div>
      )}

      {/* La devise n'est pas un détail : le même ticker sort à un autre chiffre
          sur /portfolio/risk, qui convertit tout en USD et embarque donc aussi
          la volatilité de l'EUR/USD. Mesuré sur AIXA.DE : 67,36 % contre
          67,73 %. Deux chiffres justes, deux questions. */}
      {isForeign && (
        <p className="text-xxs text-text-tertiary mt-3 leading-relaxed">
          Vol intrinsèque en devise locale — diffère de la vol portefeuille
          (USD-convertie).
        </p>
      )}
    </Shell>
  );
}
