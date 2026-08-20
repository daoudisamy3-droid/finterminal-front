import { useTickerPriceTarget } from '../../hooks/useTickerPriceTarget';
import { useTickerQuote } from '../../hooks/useTickerQuote';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { formatCurrency, formatNumber, formatPercent } from '../../utils/format';

export default function PriceTargetCard({ symbol, currency = 'USD' }) {
  const { data: target, isLoading: targetLoading } =
    useTickerPriceTarget(symbol);
  const { data: quote } = useTickerQuote(symbol);

  if (targetLoading) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5">
        <LoadingSkeleton className="h-32" />
      </div>
    );
  }

  if (!target || !target.priceTargetAvg) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5">
        <DataUnavailable reason="Aucun consensus analystes" />
      </div>
    );
  }

  const currentPrice = quote?.price;
  const upside =
    currentPrice && target.priceTargetAvg
      ? (target.priceTargetAvg - currentPrice) / currentPrice
      : null;
  const upsideColor =
    upside === null
      ? 'text-text-tertiary'
      : upside >= 0
      ? 'text-semantic-positive'
      : 'text-semantic-negative';

  return (
    <div className="bg-bg-card border border-border rounded-card p-5">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-3">
        Cible 12 mois (consensus)
      </div>
      <div className="text-4xl font-mono font-tabular text-text-primary mb-2">
        {formatCurrency(target.priceTargetAvg, currency)}
      </div>
      {upside !== null && (
        <div className={`text-sm font-mono ${upsideColor} mb-3`}>
          {upside >= 0 ? '↑' : '↓'}{' '}
          {formatPercent(upside, {
            alreadyPercent: false,
            withSign: true,
            decimals: 2,
          })}{' '}
          vs prix actuel
        </div>
      )}
      <div className="border-t border-border pt-3 space-y-1.5 text-sm">
        <div className="flex justify-between">
          <span className="text-text-secondary">Cible basse</span>
          <span className="text-text-primary font-mono font-tabular text-[13px]">
            {target.priceTargetLow
              ? formatCurrency(target.priceTargetLow, currency)
              : '—'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">Cible haute</span>
          <span className="text-text-primary font-mono font-tabular text-[13px]">
            {target.priceTargetHigh
              ? formatCurrency(target.priceTargetHigh, currency)
              : '—'}
          </span>
        </div>
        {/* Médiane et nombre d'analystes sont TOUJOURS affichés, à « — » quand
            ils manquent, au lieu d'être masqués. Les deux sources n'ont pas la
            même couverture — yfinance ne publie pas de médiane, FMP ne publie
            pas le nombre d'analystes — et une ligne qui disparaît laisse croire
            que la donnée n'existe pas plutôt que qu'elle n'est pas fournie ici.
            `formatNumber` rend « — » sur null et « 0 » sur zéro. */}
        <div className="flex justify-between">
          <span className="text-text-secondary">Médiane</span>
          <span className="text-text-primary font-mono font-tabular text-[13px]">
            {target.priceTargetMedian === null ||
            target.priceTargetMedian === undefined
              ? '—'
              : formatCurrency(target.priceTargetMedian, currency)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">Analystes</span>
          <span className="text-text-primary font-mono font-tabular text-[13px]">
            {formatNumber(target.analystCount, 0)}
          </span>
        </div>
      </div>
    </div>
  );
}
