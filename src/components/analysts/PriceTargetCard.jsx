import { useTickerPriceTarget } from '../../hooks/useTickerPriceTarget';
import { useTickerQuote } from '../../hooks/useTickerQuote';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { formatNumber, formatPercent } from '../../utils/format';
import { formatAmount, isMissing, priceTargetSourceLabel } from '../../utils/analysts';

// `currency` est la devise de COTATION du profil : les objectifs de cours s'y
// expriment (RIO.L : pence, `GBp`). `formatAmount` écrit le code d'une devise
// que `formatCurrency` ne connaît pas au lieu de retomber sur « $ ».
export default function PriceTargetCard({ symbol, currency = null }) {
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

  if (!target || isMissing(target.priceTargetAvg)) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5">
        <DataUnavailable reason="Aucun consensus analystes" />
      </div>
    );
  }

  const currentPrice = quote?.price;
  const sourceLabel = priceTargetSourceLabel(target);
  const upside =
    !isMissing(currentPrice) && currentPrice !== 0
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
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary">
          Cible 12 mois (consensus)
        </div>
        {sourceLabel && (
          <div className="text-xxs text-text-tertiary">Source : {sourceLabel}</div>
        )}
      </div>
      <div className="text-4xl font-mono font-tabular text-text-primary mb-2">
        {formatAmount(target.priceTargetAvg, currency)}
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
            {formatAmount(target.priceTargetLow, currency)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">Cible haute</span>
          <span className="text-text-primary font-mono font-tabular text-[13px]">
            {formatAmount(target.priceTargetHigh, currency)}
          </span>
        </div>
        {/* Médiane et nombre d'analystes sont TOUJOURS affichés, à « — » quand
            ils manquent, au lieu d'être masqués. La médiane est servie par les
            deux sources depuis le back `feat/analysts-yfinance`. Les deux sources n'ont pas la
            même couverture — FMP ne publie pas le nombre d'analystes, et la
            médiane peut manquer — et une ligne qui disparaît laisse croire
            que la donnée n'existe pas plutôt que qu'elle n'est pas fournie ici.
            `formatNumber` rend « — » sur null et « 0 » sur zéro. */}
        <div className="flex justify-between">
          <span className="text-text-secondary">Médiane</span>
          <span className="text-text-primary font-mono font-tabular text-[13px]">
            {formatAmount(target.priceTargetMedian, currency)}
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
