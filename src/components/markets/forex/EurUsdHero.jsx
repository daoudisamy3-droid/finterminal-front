import { TrendBadge } from '../../ui';
import { formatNumber, formatPercent } from '../../../utils/format';
import Sparkline from '../shared/Sparkline';
import PositionBar from '../shared/PositionBar';

function pnlColor(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'text-text-secondary';
  return value >= 0 ? 'text-semantic-positive' : 'text-semantic-negative';
}

export default function EurUsdHero({ data }) {
  // Try a few likely keys for EUR/USD
  const candidates = ['EURUSD', 'EUR_USD', 'EUR/USD'];
  let pair = null;
  if (data) {
    for (const k of candidates) {
      if (data[k]) {
        pair = data[k];
        break;
      }
    }
  }

  if (!pair) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-6">
        <span className="text-text-secondary">Paire EUR/USD indisponible</span>
      </div>
    );
  }

  return (
    <div className="bg-bg-card border border-border rounded-card p-6">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary">
        Paire de référence (Euro)
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-4 flex-wrap">
        <div>
          <div className="text-xl font-semibold text-text-primary">EUR/USD</div>
          <div className="font-mono text-[32px] font-semibold text-text-primary font-tabular leading-tight mt-1">
            {pair.price !== null && pair.price !== undefined
              ? formatNumber(pair.price, 4)
              : '—'}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={`font-mono font-tabular text-base ${pnlColor(pair.change)}`}>
            {pair.change > 0 ? '+' : ''}
            {pair.change !== null && pair.change !== undefined
              ? formatNumber(pair.change, 4)
              : '—'}
          </span>
          <TrendBadge value={pair.percent_change} alreadyPercent />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div>
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
            Plage 52 semaines
          </div>
          <PositionBar positionPct={pair.position_in_52w_pct} width={200} />
          <div className="mt-2 flex justify-between text-xxs text-text-tertiary font-mono">
            <span>{pair.low_52w !== undefined ? formatNumber(pair.low_52w, 4) : '—'}</span>
            <span>{pair.high_52w !== undefined ? formatNumber(pair.high_52w, 4) : '—'}</span>
          </div>
        </div>
        <div>
          <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
            Tendance 30 jours
          </div>
          <Sparkline data={pair.sparkline_30d} width={260} height={48} strokeWidth={1.5} />
        </div>
      </div>
    </div>
  );
}
