import { formatNumber } from '../../../utils/format';
import { useMarketColors, pnlTextHex } from '../colors';
import { tintOf } from '../../../theme/useThemeColors';
import { changeReason, sessionLabel } from '../../../utils/marketSession';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function pctText(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatNumber(value, 2)} %`;
}

function KpiCard({ label, price, currency, entry, borderColor, accent = false }) {
  const C = useMarketColors();
  const change = entry?.percent_change;
  const reason = entry ? changeReason(entry) : null;
  return (
    <div
      className="rounded-card p-3.5 px-4 flex flex-col gap-1 transition-colors"
      style={{
        backgroundColor: accent ? tintOf('positive', 8) : C.cardBg,
        border: `0.5px solid ${C.cardBorder}`,
        borderLeft: `3px solid ${borderColor}`,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.08em] font-medium"
        style={{ color: C.textSecondary, fontFamily: SANS }}
      >
        {label}
      </div>
      <div
        className="text-[20px] font-semibold leading-tight"
        style={{ color: C.textPrimary, fontFamily: SANS }}
      >
        {price}
        {currency && (
          <span
            className="text-[12px] font-normal ml-1.5"
            style={{ color: C.textTertiary }}
          >
            {currency}
          </span>
        )}
      </div>
      <div
        className="text-[12px]"
        style={{ color: pnlTextHex(C, change), fontFamily: SANS }}
      >
        {pctText(change)}
      </div>
      {entry && (
        <div className="text-[11px]" style={{ color: C.textTertiary, fontFamily: SANS }}>
          {sessionLabel(entry.price_date)}
          {reason && ` · ${reason}`}
        </div>
      )}
    </div>
  );
}

export default function CommoditiesKpiBanner({ data }) {
  const C = useMarketColors();
  const gold = data?.GOLD;
  const wti = data?.WTI;
  const copper = data?.COPPER;

  const entries = Object.entries(data || {}).filter(
    ([, v]) => v && typeof v.percent_change === 'number'
  );
  const total = entries.length;
  const upCount = entries.filter(([, v]) => v.percent_change >= 0).length;
  const ratio = total > 0 ? upCount / total : 0;
  let sentimentLabel = total > 0 ? 'Mitigé' : '—';
  let sentimentColor = C.textSecondary;
  if (ratio > 0.6) {
    sentimentLabel = 'Demande forte';
    sentimentColor = C.greenMid;
  } else if (total > 0 && ratio < 0.4) {
    sentimentLabel = 'Demande faible';
    sentimentColor = C.redMid;
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
      <KpiCard
        label="Or"
        price={gold?.price !== undefined ? formatNumber(gold.price, 2) : '—'}
        currency="USD"
        entry={gold}
        borderColor={pnlTextHex(C, gold?.percent_change)}
      />
      <KpiCard
        label="Pétrole WTI"
        price={wti?.price !== undefined ? formatNumber(wti.price, 2) : '—'}
        currency="USD"
        entry={wti}
        borderColor={pnlTextHex(C, wti?.percent_change)}
      />
      <KpiCard
        label="Cuivre"
        price={copper?.price !== undefined ? formatNumber(copper.price, 2) : '—'}
        currency="USD"
        entry={copper}
        borderColor={pnlTextHex(C, copper?.percent_change)}
      />
      <div
        className="rounded-card p-3.5 px-4 flex flex-col gap-1"
        style={{
          backgroundColor: C.cardBg,
          border: `0.5px solid ${C.cardBorder}`,
          borderLeft: `3px solid ${C.amber}`,
        }}
      >
        <div
          className="text-[10px] uppercase tracking-[0.08em] font-medium"
          style={{ color: C.textSecondary, fontFamily: SANS }}
        >
          Sentiment
        </div>
        <div
          className="text-[20px] font-semibold leading-tight"
          style={{ color: sentimentColor, fontFamily: SANS }}
        >
          {sentimentLabel}
        </div>
        <div className="text-[11px]" style={{ color: C.textTertiary, fontFamily: SANS }}>
          {upCount}/{total} en hausse
        </div>
      </div>
    </div>
  );
}
