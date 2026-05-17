import { formatPercent, formatNumber } from '../../utils/format';
import { MetricRow } from '../ui';

export default function HoldersMajorStats({ major }) {
  if (!major) return null;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-3">
        Répartition du capital
      </div>
      <MetricRow
        label="Détenu par insiders"
        value={
          major.insidersPercent !== null && major.insidersPercent !== undefined
            ? formatPercent(major.insidersPercent, {
                alreadyPercent: false,
                withSign: false,
                decimals: 2,
              })
            : '—'
        }
      />
      <MetricRow
        label="Détenu par institutions"
        value={
          major.institutionsPercent !== null &&
          major.institutionsPercent !== undefined
            ? formatPercent(major.institutionsPercent, {
                alreadyPercent: false,
                withSign: false,
                decimals: 2,
              })
            : '—'
        }
      />
      <MetricRow
        label="% du float institutionnel"
        value={
          major.institutionsFloatPercent !== null &&
          major.institutionsFloatPercent !== undefined
            ? formatPercent(major.institutionsFloatPercent, {
                alreadyPercent: false,
                withSign: false,
                decimals: 2,
              })
            : '—'
        }
      />
      <MetricRow
        label="Nombre d'institutions"
        value={
          major.institutionsCount
            ? formatNumber(major.institutionsCount, 0)
            : '—'
        }
      />
    </div>
  );
}
