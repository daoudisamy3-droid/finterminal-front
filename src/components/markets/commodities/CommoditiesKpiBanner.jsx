import { formatNumber } from '../../../utils/format';
import { useMarketColors, pnlTextHex } from '../colors';
import { dayCounts, dayCountsFooter, dayCountsValue } from '../../../utils/dayCounts';
import { changeReason, sessionLabel } from '../../../utils/marketSession';
import { commodityQuote } from '../../../utils/commodityUnits';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function pctText(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatNumber(value, 2)} %`;
}

function KpiCard({ label, price, currency, entry, borderColor }) {
  const C = useMarketColors();
  const change = entry?.percent_change;
  const reason = entry ? changeReason(entry) : null;
  return (
    <div
      className="rounded-card p-3.5 px-4 flex flex-col gap-1 transition-colors"
      style={{
        backgroundColor: C.cardBg,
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

  const counts = dayCounts(Object.values(data || {}));

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
      {[
        ['Or', gold],
        ['Pétrole WTI', wti],
        ['Cuivre', copper],
      ].map(([label, entry]) => {
        // Z4-8 : devise et unité servies, plus de « USD » écrit en dur.
        const quote = commodityQuote(entry || {});
        return (
          <KpiCard
            key={label}
            label={label}
            price={quote.price !== null ? formatNumber(quote.price, 2) : '—'}
            currency={entry ? quote.unitText : null}
            entry={entry}
            borderColor={pnlTextHex(C, entry?.percent_change)}
          />
        );
      })}
      <div
        className="rounded-card p-3.5 px-4 flex flex-col gap-1"
        style={{
          backgroundColor: C.cardBg,
          border: `0.5px solid ${C.cardBorder}`,
          borderLeft: `3px solid ${C.textTertiary}`,
        }}
      >
        <div
          className="text-[10px] uppercase tracking-[0.08em] font-medium"
          style={{ color: C.textSecondary, fontFamily: SANS }}
        >
          Matières du jour
        </div>
        <div
          data-testid="day-counts"
          className="text-[20px] font-semibold leading-tight"
          style={{ color: C.textPrimary, fontFamily: SANS }}
        >
          {dayCountsValue(counts)}
        </div>
        <div className="text-[11px]" style={{ color: C.textTertiary, fontFamily: SANS }}>
          {dayCountsFooter(counts, `${counts.total} matières premières`, 'inchangée')}
        </div>
      </div>
    </div>
  );
}
