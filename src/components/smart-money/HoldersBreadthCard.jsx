import { formatPercent } from '../../utils/format';
import { formatPoints } from '../../utils/macroGdpnow';
import { MetricRow } from '../ui';
import { BREADTH_VERDICT_MAP, formatQuarterLabel } from './labels';

// Toutes les valeurs de pourcentage du signal breadth sont DÉJÀ des
// pourcentages côté back (7.97 = +7,97 %), d'où `alreadyPercent: true`.
const PCT = { alreadyPercent: true, decimals: 2 };

export default function HoldersBreadthCard({ signal, asOfQuarter, sourceDataset }) {
  if (!signal) return null;

  const verdict = BREADTH_VERDICT_MAP[signal.verdict] ?? null;
  const quarterLabel = formatQuarterLabel(asOfQuarter);
  const threshold = signal.materiality_threshold;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary">
          Breadth institutionnelle
        </div>
        {verdict ? (
          <span
            className={`px-2 py-0.5 rounded-badge text-xs font-semibold ${verdict.bg} ${verdict.color}`}
          >
            {verdict.label}
          </span>
        ) : (
          // Verdict refusé : on l'affiche « — » sans masquer les comptes.
          <span className="text-xs font-semibold text-text-tertiary">—</span>
        )}
      </div>

      {/* Le `basis` du back explique pourquoi le verdict vaut ce qu'il vaut,
          y compris quand il est refusé. Il se suffit à lui-même. */}
      {signal.basis && (
        <p className="text-xs text-text-tertiary mb-3 leading-relaxed">
          {signal.basis}
        </p>
      )}

      {quarterLabel && (
        <div className="flex items-center justify-between mb-3 px-2 py-1.5 rounded-btn bg-bg-hover">
          <span className="text-xs text-text-secondary">Données 13F</span>
          <span className="text-xs font-semibold text-text-primary">
            {quarterLabel}
          </span>
        </div>
      )}

      {/* Le détail du calcul : le verdict porte sur l'excès par rapport à la
          dérive médiane du trimestre, pas sur la variation brute. Sans ces
          quatre lignes, le seuil serait magique. */}
      <MetricRow
        label="Variation QoQ (brute)"
        value={formatPercent(signal.value, { ...PCT, withSign: true })}
      />
      <MetricRow
        label="Dérive médiane du trimestre"
        value={formatPercent(signal.quarter_median_pct_change, {
          ...PCT,
          withSign: true,
        })}
      />
      {/* L'excès est la DIFFÉRENCE de deux variations en % : un écart en
          points (TMDX : -3,26 % − 3,37 % = -6,63 pt), comparé à un seuil en
          points lui aussi. */}
      <MetricRow
        label="Excès vs médiane"
        value={formatPoints(signal.excess_vs_median)}
      />
      <MetricRow
        label="Seuil de matérialité"
        value={
          threshold === null || threshold === undefined
            ? '—'
            : `± ${formatPoints(threshold, { signed: false })}`
        }
      />

      {sourceDataset && (
        <div className="border-t border-border mt-3 pt-2 text-xxs text-text-tertiary">
          Source : SEC, jeu structuré 13F{' '}
          <span className="font-mono">{sourceDataset}</span>
        </div>
      )}
    </div>
  );
}
