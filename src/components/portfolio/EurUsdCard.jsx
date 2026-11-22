import { DataUnavailable, LoadingSkeleton } from '../ui';
import { useEurUsd } from '../../hooks/useEurUsd';
import { eurUsdView, FX_NO_SOURCE } from '../../utils/fxEurUsd';
import { formatNumber } from '../../utils/format';

/**
 * Taux EUR/USD du jour, aide à la saisie d'une transaction (F2-f).
 *
 * Placé en Transactions et PAS en Synthèse : la route ne sert ni source ni
 * date, alors qu'un taux n'est jamais montré seul. La Synthèse garde celui de
 * `/summary`, qui porte les deux. Ici la phrase le dit, verbatim.
 * Monté au défilement : `enabled` vient de la `LazySection` qui l'enveloppe.
 */
export default function EurUsdCard({ enabled = true }) {
  const query = useEurUsd(enabled);
  const view = eurUsdView(query.data, { isLoading: !enabled || query.isLoading, isError: query.isError });

  if (view.state === 'loading') return <LoadingSkeleton className="h-16" />;
  if (view.state === 'failed') return <DataUnavailable reason="Impossible de charger le taux EUR/USD du jour" />;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-1" data-testid="eurusd-card">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary">Taux EUR/USD du jour — aide à la saisie</div>
      {view.state === 'silent' ? (
        <p className="text-sm text-text-secondary">Taux non servi par la source pour l’instant.</p>
      ) : (
        <p className="text-sm text-text-primary font-mono font-tabular">
          1 EUR = {formatNumber(view.rate, 4)} USD · 1 USD = {formatNumber(view.usdToEur, 4)} EUR
        </p>
      )}
      <p className="text-xxs text-text-tertiary">{FX_NO_SOURCE}.</p>
    </div>
  );
}
