import { formatNumber, formatPercent } from '../../utils/format';
import { MetricRow } from '../ui';
import { INSTITUTIONS_ABOVE_100_NOTE } from '../overview/tearSheetLabels.js';

function signedCount(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatNumber(value, 0)}`;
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
          compte, le pourcentage vit dans la carte breadth. Sans teinte : la
          variation brute dérive vers le haut d'un trimestre à l'autre (médiane
          +3,37 %), une hausse n'est donc pas un gain ; le verdict de la source
          (BREADTH_*) est sur la carte breadth, avec la dérive médiane. */}
      <MetricRow
        label="Variation QoQ"
        value={
          <span className="inline-flex items-center gap-1">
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
      {/* La part servie dépasse 100 % sur certains titres (PODD 111,138, TMDX
          106,39) : même phrase que la fiche synthèse, aucune cause affirmée. */}
      {institutionalOwnershipPct > 100 && (
        <p className="text-xxs text-text-tertiary mt-1">{INSTITUTIONS_ABOVE_100_NOTE}</p>
      )}
    </div>
  );
}
