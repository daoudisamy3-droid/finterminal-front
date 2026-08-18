import { formatNumber, formatPercent } from '../../utils/format';
import { MetricRow } from '../ui';

function signedCount(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatNumber(value, 0)}`;
}

function countClass(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'text-text-tertiary';
  }
  if (value > 0) return 'text-semantic-positive';
  if (value < 0) return 'text-semantic-negative';
  return 'text-text-secondary';
}

export default function HoldersAggregateStats({ aggregate }) {
  if (!aggregate) return null;

  const {
    investorsHolding,
    previousInvestorsHolding,
    investorsHoldingChangeQoq,
    institutionalOwnershipPct,
  } = aggregate;

  const arrow =
    investorsHoldingChangeQoq > 0
      ? '▲'
      : investorsHoldingChangeQoq < 0
      ? '▼'
      : null;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-3">
        Agrégat institutionnel
      </div>

      <MetricRow
        label="Institutions détentrices"
        value={
          investorsHolding === null || investorsHolding === undefined
            ? '—'
            : formatNumber(investorsHolding, 0)
        }
      />
      <MetricRow
        label="Trimestre précédent"
        value={
          previousInvestorsHolding === null ||
          previousInvestorsHolding === undefined
            ? '—'
            : formatNumber(previousInvestorsHolding, 0)
        }
      />
      {/* Variation en NOMBRE d'institutions, pas en pourcentage : c'est un
          compte, le pourcentage vit dans la carte breadth. */}
      <MetricRow
        label="Variation QoQ"
        value={
          <span
            className={`inline-flex items-center gap-1 ${countClass(
              investorsHoldingChangeQoq
            )}`}
          >
            {arrow && <span className="text-xs">{arrow}</span>}
            <span>{signedCount(investorsHoldingChangeQoq)}</span>
          </span>
        }
      />
      {/* Déjà un pourcentage côté back (98,022), contrairement à `pct_out`. */}
      <MetricRow
        label="Détenu par institutions"
        value={formatPercent(institutionalOwnershipPct, {
          alreadyPercent: true,
          withSign: false,
          decimals: 2,
        })}
      />
    </div>
  );
}
