import { useMemo } from 'react';
import { formatNumber } from '../../utils/format';

export default function RecommendationsGauge({ gradesData, estimatesData }) {
  const breakdown = useMemo(() => {
    if (gradesData && gradesData.total > 0) {
      return {
        strongBuy: gradesData.strongBuy,
        buy: gradesData.buy,
        hold: gradesData.hold,
        sell: gradesData.sell,
        strongSell: gradesData.strongSell,
        total: gradesData.total,
        consensus: gradesData.consensus,
        source: 'fmp',
      };
    }

    if (
      estimatesData &&
      estimatesData.type === 'recommendations' &&
      estimatesData.rows.length > 0
    ) {
      const latest =
        estimatesData.rows.find((r) => r.period === '0m') ||
        estimatesData.rows[0];
      if (latest) {
        const total =
          latest.strongBuy +
          latest.buy +
          latest.hold +
          latest.sell +
          latest.strongSell;
        if (total > 0) {
          return {
            strongBuy: latest.strongBuy,
            buy: latest.buy,
            hold: latest.hold,
            sell: latest.sell,
            strongSell: latest.strongSell,
            total,
            consensus: null,
            source: 'yfinance',
          };
        }
      }
    }

    return null;
  }, [gradesData, estimatesData]);

  if (!breakdown) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-5">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-3">
          Recommandations analystes
        </div>
        <div className="text-text-tertiary text-sm py-6 text-center">
          Détail des recommandations non disponible
        </div>
      </div>
    );
  }

  const buyPct =
    ((breakdown.strongBuy + breakdown.buy) / breakdown.total) * 100;
  const holdPct = (breakdown.hold / breakdown.total) * 100;
  const sellPct =
    ((breakdown.sell + breakdown.strongSell) / breakdown.total) * 100;

  let verdict;
  let verdictColor;
  if (breakdown.consensus) {
    const c = breakdown.consensus.toLowerCase();
    if (c.includes('buy')) {
      verdict = breakdown.consensus.toUpperCase();
      verdictColor = 'text-semantic-positive';
    } else if (c.includes('sell')) {
      verdict = breakdown.consensus.toUpperCase();
      verdictColor = 'text-semantic-negative';
    } else {
      verdict = breakdown.consensus.toUpperCase();
      verdictColor = 'text-semantic-warning';
    }
  } else {
    if (buyPct > 60) {
      verdict = 'BUY';
      verdictColor = 'text-semantic-positive';
    } else if (sellPct > 40) {
      verdict = 'SELL';
      verdictColor = 'text-semantic-negative';
    } else {
      verdict = 'HOLD';
      verdictColor = 'text-semantic-warning';
    }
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
            {breakdown.strongBuy}
          </div>
        </div>
        <div>
          <div className="text-xxs uppercase text-text-tertiary mb-1">Buy</div>
          <div className="text-semantic-positive font-mono font-tabular text-base">
            {breakdown.buy}
          </div>
        </div>
        <div>
          <div className="text-xxs uppercase text-text-tertiary mb-1">Hold</div>
          <div className="text-semantic-warning font-mono font-tabular text-base">
            {breakdown.hold}
          </div>
        </div>
        <div>
          <div className="text-xxs uppercase text-text-tertiary mb-1">Sell</div>
          <div className="text-semantic-negative font-mono font-tabular text-base">
            {breakdown.sell}
          </div>
        </div>
        <div>
          <div className="text-xxs uppercase text-text-tertiary mb-1">
            Strong Sell
          </div>
          <div className="text-semantic-negative font-mono font-tabular text-base">
            {breakdown.strongSell}
          </div>
        </div>
      </div>

      <div className="border-t border-border mt-4 pt-3 flex justify-between text-sm">
        <span className="text-text-secondary">Total analystes</span>
        <span className="text-text-primary font-mono font-tabular">
          {formatNumber(breakdown.total, 0)}
        </span>
      </div>
    </div>
  );
}
