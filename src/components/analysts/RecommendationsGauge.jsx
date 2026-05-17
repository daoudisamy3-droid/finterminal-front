import { useMemo } from 'react';
import { formatNumber } from '../../utils/format';

export default function RecommendationsGauge({ estimates }) {
  const latest = useMemo(() => {
    if (
      !estimates ||
      estimates.type !== 'recommendations' ||
      !estimates.rows.length
    )
      return null;
    return estimates.rows.find((r) => r.period === '0m') || estimates.rows[0];
  }, [estimates]);

  if (!latest) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-3">
          Recommandations analystes
        </div>
        <div className="text-text-tertiary text-sm py-6 text-center">
          Détail des recommandations indisponible
        </div>
      </div>
    );
  }

  const total =
    latest.strongBuy +
    latest.buy +
    latest.hold +
    latest.sell +
    latest.strongSell;
  const buyPct = total > 0 ? ((latest.strongBuy + latest.buy) / total) * 100 : 0;
  const holdPct = total > 0 ? (latest.hold / total) * 100 : 0;
  const sellPct =
    total > 0 ? ((latest.sell + latest.strongSell) / total) * 100 : 0;

  let verdict = 'HOLD';
  let verdictColor = 'text-semantic-warning';
  if (buyPct > 60) {
    verdict = 'BUY';
    verdictColor = 'text-semantic-positive';
  } else if (sellPct > 40) {
    verdict = 'SELL';
    verdictColor = 'text-semantic-negative';
  }

  return (
    <div className="bg-bg-card border border-border rounded-card p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary">
          Recommandations analystes
        </div>
        <div className={`text-xs font-bold ${verdictColor}`}>{verdict}</div>
      </div>

      <div className="flex h-2 rounded-full overflow-hidden mb-4 bg-border">
        {buyPct > 0 && (
          <div
            className="bg-semantic-positive"
            style={{ width: `${buyPct}%` }}
          />
        )}
        {holdPct > 0 && (
          <div
            className="bg-semantic-warning"
            style={{ width: `${holdPct}%` }}
          />
        )}
        {sellPct > 0 && (
          <div
            className="bg-semantic-negative"
            style={{ width: `${sellPct}%` }}
          />
        )}
      </div>

      <div className="grid grid-cols-5 gap-2 text-center">
        <div>
          <div className="text-xxs uppercase text-text-tertiary mb-1">
            Strong Buy
          </div>
          <div className="text-semantic-positive font-mono font-tabular text-base">
            {latest.strongBuy}
          </div>
        </div>
        <div>
          <div className="text-xxs uppercase text-text-tertiary mb-1">Buy</div>
          <div className="text-semantic-positive font-mono font-tabular text-base">
            {latest.buy}
          </div>
        </div>
        <div>
          <div className="text-xxs uppercase text-text-tertiary mb-1">Hold</div>
          <div className="text-semantic-warning font-mono font-tabular text-base">
            {latest.hold}
          </div>
        </div>
        <div>
          <div className="text-xxs uppercase text-text-tertiary mb-1">Sell</div>
          <div className="text-semantic-negative font-mono font-tabular text-base">
            {latest.sell}
          </div>
        </div>
        <div>
          <div className="text-xxs uppercase text-text-tertiary mb-1">
            Strong Sell
          </div>
          <div className="text-semantic-negative font-mono font-tabular text-base">
            {latest.strongSell}
          </div>
        </div>
      </div>

      <div className="border-t border-border mt-4 pt-3 flex justify-between text-sm">
        <span className="text-text-secondary">Total analystes</span>
        <span className="text-text-primary font-mono font-tabular">
          {formatNumber(total, 0)}
        </span>
      </div>
    </div>
  );
}
