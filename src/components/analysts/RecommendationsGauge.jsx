import { useMemo } from 'react';
import { formatNumber } from '../../utils/format';

// Le comptage vient désormais de la famille `recommendations` (back #38), qui
// chaîne yfinance puis FMP côté serveur. Ce composant n'a plus à choisir entre
// deux sources ni à reconnaître leurs formes : il lit la période courante.
//
// `gradesData` reste en second, pour son seul libellé de consensus quand la
// ligne n'en porte pas — il vient de `/analyst-grades`, endpoint distinct et
// inchangé. Les comptages, eux, ne sont plus lus là : deux endpoints qui
// comptent la même chose donneraient deux totaux selon celui qui répond.
export default function RecommendationsGauge({ recommendations, gradesData }) {
  const breakdown = useMemo(() => {
    const latest = recommendations?.latest;
    if (!latest) return null;

    const counts = ['strongBuy', 'buy', 'hold', 'sell', 'strongSell'].map(
      (key) => latest[key]
    );
    // Une jauge est un rapport de proportions : elle ne se trace que si les
    // cinq comptages sont connus. Traiter un absent comme un zéro déplacerait
    // les barres sans que rien ne le signale.
    if (counts.some((value) => value === null || value === undefined)) {
      return null;
    }
    const total = counts.reduce((sum, value) => sum + value, 0);
    if (total <= 0) return null;

    return {
      strongBuy: latest.strongBuy,
      buy: latest.buy,
      hold: latest.hold,
      sell: latest.sell,
      strongSell: latest.strongSell,
      total,
      consensus: latest.consensus ?? gradesData?.consensus ?? null,
      source: recommendations.source,
    };
  }, [recommendations, gradesData]);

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
          {breakdown.source && (
            <span className="ml-2 normal-case tracking-normal text-text-tertiary">
              · {breakdown.source}
            </span>
          )}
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
