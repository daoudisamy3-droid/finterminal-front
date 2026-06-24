import { formatLargeNumber, formatNumber } from '../../utils/format';
import { formatDateShort } from '../../utils/date';

const VERDICT_MAP = {
  ACCUMULATION: { label: 'ACCUMULATION', color: 'text-semantic-positive' },
  DISTRIBUTION: { label: 'DISTRIBUTION', color: 'text-semantic-negative' },
  NEUTRE: { label: 'NEUTRE', color: 'text-text-secondary' },
  NEUTRAL: { label: 'NEUTRE', color: 'text-text-secondary' },
};

function netClass(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return 'text-text-secondary';
  if (value > 0) return 'text-semantic-positive';
  if (value < 0) return 'text-semantic-negative';
  return 'text-text-secondary';
}

function signedLarge(value, currencySymbol) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatLargeNumber(value, currencySymbol)}`;
}

function signedNumber(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatNumber(value, 0)}`;
}

export default function InsiderStatsCard({ signal, currency = 'USD' }) {
  const currencySymbol =
    currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';

  if (!signal) {
    return null;
  }

  const verdictKey = (signal.verdict || 'NEUTRE').toUpperCase();
  const verdict = VERDICT_MAP[verdictKey] || VERDICT_MAP.NEUTRE;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary">
          Signal insider
        </div>
        <div className={`text-xs font-semibold ${verdict.color}`}>{verdict.label}</div>
      </div>

      {signal.verdict_reason && (
        <div className="text-xs text-text-secondary mb-3">{signal.verdict_reason}</div>
      )}

      <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-text-secondary">Acheteurs</span>
          <span className="text-semantic-positive font-mono font-tabular">
            {signal.n_buyers ?? 0}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">Vendeurs</span>
          <span className="text-semantic-negative font-mono font-tabular">
            {signal.n_sellers ?? 0}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">Initiés distincts</span>
          <span className="text-text-primary font-mono font-tabular">
            {signal.distinct_insiders ?? 0}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">Dépôts (filings)</span>
          <span className="text-text-tertiary font-mono font-tabular">
            {signal.filings_count ?? 0}
          </span>
        </div>
      </div>

      <div className="border-t border-border mt-3 pt-3 space-y-1.5 text-sm">
        <div className="flex justify-between">
          <span className="text-text-secondary">Valeur acquise</span>
          <span className="text-semantic-positive font-mono font-tabular text-[13px]">
            {signal.value_acquired !== null && signal.value_acquired !== undefined && signal.value_acquired > 0
              ? formatLargeNumber(signal.value_acquired, currencySymbol)
              : '—'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">Valeur cédée</span>
          <span className="text-semantic-negative font-mono font-tabular text-[13px]">
            {signal.value_disposed !== null && signal.value_disposed !== undefined && signal.value_disposed > 0
              ? formatLargeNumber(signal.value_disposed, currencySymbol)
              : '—'}
          </span>
        </div>
        <div className="flex justify-between border-t border-border pt-1.5 mt-1.5">
          <span className="text-text-secondary font-semibold">Net (valeur)</span>
          <span className={`font-mono font-tabular text-[13px] font-semibold ${netClass(signal.net_value)}`}>
            {signedLarge(signal.net_value, currencySymbol)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary font-semibold">Net (actions)</span>
          <span className={`font-mono font-tabular text-[13px] font-semibold ${netClass(signal.net_shares)}`}>
            {signedNumber(signal.net_shares)}
          </span>
        </div>
      </div>

      <div className="border-t border-border mt-3 pt-3 flex items-center justify-between text-xxs">
        <span className="text-text-tertiary">
          Fenêtre :{' '}
          <span className="font-mono">
            {signal.window_start ? formatDateShort(signal.window_start) : '—'}
            {' → '}
            {signal.window_end ? formatDateShort(signal.window_end) : '—'}
          </span>
        </span>
        {signal.window_truncated && (
          <span className="text-semantic-warning">Fenêtre tronquée · dépôts très nombreux</span>
        )}
      </div>
    </div>
  );
}
