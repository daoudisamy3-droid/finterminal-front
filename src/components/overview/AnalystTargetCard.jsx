import { useTickerAnalystEstimates } from '../../hooks/useTickerAnalystEstimates';
import { useTickerQuote } from '../../hooks/useTickerQuote';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { formatCurrency, formatPercent } from '../../utils/format';

export default function AnalystTargetCard({ symbol, currency = 'USD' }) {
  const {
    data: estimates,
    isLoading: estLoading,
    isError: estError,
  } = useTickerAnalystEstimates(symbol);
  const { data: quote } = useTickerQuote(symbol);

  if (estLoading) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5">
        <LoadingSkeleton className="h-32" />
      </div>
    );
  }

  if (estError || !estimates || !estimates.priceTargetAvg) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5 min-h-[180px] flex items-center justify-center">
        <DataUnavailable reason="Pas de consensus analystes" />
      </div>
    );
  }

  const target = estimates.priceTargetAvg;
  const currentPrice = quote?.price;
  const upside =
    currentPrice && target ? (target - currentPrice) / currentPrice : null;
  const upsideColor =
    upside === null
      ? 'text-text-secondary'
      : upside > 0
      ? 'text-semantic-positive'
      : 'text-semantic-negative';
  const arrow = upside === null ? '' : upside > 0 ? '↑' : '↓';

  return (
    <div className="bg-bg-card border border-border rounded-card p-5">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-3">
        Cible 12 mois (consensus)
      </div>
      <div className="font-mono text-3xl font-semibold text-text-primary font-tabular mb-2">
        {formatCurrency(target, currency)}
      </div>
      {upside !== null && (
        <div className={`font-mono text-sm font-medium mb-3 ${upsideColor}`}>
          {arrow}{' '}
          {formatPercent(upside, {
            alreadyPercent: false,
            withSign: true,
          })}{' '}
          vs prix actuel
        </div>
      )}
      {(estimates.priceTargetLow || estimates.priceTargetHigh) && (
        <div className="text-xs text-text-secondary font-mono">
          Range : {formatCurrency(estimates.priceTargetLow, currency)} —{' '}
          {formatCurrency(estimates.priceTargetHigh, currency)}
        </div>
      )}
      {estimates.analystCount && (
        <div className="text-xs text-text-tertiary mt-1">
          {estimates.analystCount} analystes
        </div>
      )}
    </div>
  );
}
