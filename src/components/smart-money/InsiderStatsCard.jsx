import { formatLargeNumber, formatNumber, currencySymbol as symbolFor } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import { marketCapView } from '../../utils/insiderMarketCap';
import { ABNORMAL_REASON_LABELS, VERDICT_REASON_LABELS } from './labels';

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

export default function InsiderStatsCard({ signal, currency = null }) {
  const currencySymbol = symbolFor(currency);

  if (!signal) {
    return null;
  }

  const verdictKey = (signal.verdict || 'NEUTRE').toUpperCase();
  const verdict = VERDICT_MAP[verdictKey] || VERDICT_MAP.NEUTRE;

  // Jamais la clé machine à l'écran : sans libellé connu, on n'affiche rien.
  const reasonLabel = VERDICT_REASON_LABELS[signal.verdict_reason] ?? null;

  const abnormalReasons = Array.isArray(signal.abnormal_selling_reasons)
    ? signal.abnormal_selling_reasons
    : [];
  const isAbnormal = signal.verdict_reason === 'abnormal_selling';
  const abnormalLabels = abnormalReasons
    .map((reason) => ABNORMAL_REASON_LABELS[reason])
    .filter(Boolean);

  const intensity =
    signal.selling_intensity_bps === null ||
    signal.selling_intensity_bps === undefined
      ? null
      : signal.selling_intensity_bps;
  const marketCap = marketCapView(signal);
  const thresholdBps = signal.thresholds?.abnormal_selling_bps ?? null;
  const thresholdSellers =
    signal.thresholds?.abnormal_selling_min_sellers ?? null;

  // La fenêtre demandée n'est pas toujours celle couverte : le cap de filings
  // la rebinde côté back. On annonce l'effective, jamais la demandée.
  const effectiveDays = signal.window_days_effective ?? null;
  // `window_start` / `window_end` ne bornent PAS la période lue : ce sont les
  // dates de la première et de la dernière transaction comptée (F131).
  const { window_start: firstTrade, window_end: lastTrade } = signal;
  let tradeDates = null;
  if (firstTrade || lastTrade) {
    tradeDates =
      firstTrade === lastTrade
        ? `le ${formatDateShort(firstTrade)}`
        : `du ${formatDateShort(firstTrade)} au ${formatDateShort(lastTrade)}`;
  }

  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary">
          Signal insider
        </div>
        <div className={`text-xs font-semibold ${verdict.color}`}>{verdict.label}</div>
      </div>

      {reasonLabel && (
        <div className="text-xs text-text-secondary mb-3">{reasonLabel}</div>
      )}

      {/* Le verdict DISTRIBUTION est réservé aux ventes anormales : on dit
          lesquels des deux critères ont mordu, et avec quels chiffres. Sans
          ça, le seuil serait magique. */}
      {isAbnormal && (
        <div className="mb-3 px-2 py-2 rounded-btn bg-semantic-negative-bg space-y-1">
          {abnormalLabels.length > 0 && (
            <div className="text-xs text-text-secondary">
              Critères déclenchés : {abnormalLabels.join(' · ')}
            </div>
          )}
          {intensity !== null && (
            <div className="flex justify-between gap-3 text-xs" data-testid="insider-ratio">
              <span className="text-text-secondary">
                Ventes / capitalisation
              </span>
              <span className="font-mono font-tabular text-text-primary text-right">
                {formatNumber(intensity, 2)} points de base
                {thresholdBps !== null && (
                  <span className="text-text-tertiary">
                    {' '}
                    (seuil {formatNumber(thresholdBps, 0)})
                  </span>
                )}
              </span>
            </div>
          )}
          {intensity !== null && marketCap && (
            <div data-testid="insider-market-cap">
              <div className="flex justify-between gap-3 text-xs">
                <span className="text-text-secondary">Capitalisation utilisée</span>
                <span className="font-mono font-tabular text-text-primary">
                  {/* En dollars par le NOM du champ servi (`market_cap_usd`). */}
                  {formatLargeNumber(marketCap.amount, '$')}
                </span>
              </div>
              {marketCap.provenance && (
                <div className="text-xxs text-text-tertiary">{marketCap.provenance}</div>
              )}
            </div>
          )}
          {thresholdSellers !== null && (
            <div className="flex justify-between text-xs">
              <span className="text-text-secondary">Vendeurs distincts</span>
              <span className="font-mono font-tabular text-text-primary">
                {formatNumber(signal.n_sellers ?? 0, 0)}
                <span className="text-text-tertiary">
                  {' '}
                  (seuil {formatNumber(thresholdSellers, 0)})
                </span>
              </span>
            </div>
          )}
        </div>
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

      <div
        className="border-t border-border mt-3 pt-3 space-y-1 text-xxs text-text-tertiary"
        data-testid="insider-window"
      >
        <div className="flex items-center justify-between gap-3">
          <span>
            Période lue :{' '}
            {effectiveDays !== null
              ? `les ${formatNumber(effectiveDays, 0)} derniers jours de déclarations`
              : '—'}
          </span>
          {signal.window_truncated && (
            <span className="text-semantic-warning">Tronquée · dépôts très nombreux</span>
          )}
        </div>
        {tradeDates && <div>Transactions comptées : {tradeDates}</div>}
      </div>
    </div>
  );
}
