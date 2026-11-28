import { formatNumber, formatPercent } from '../../../utils/format';
import { TICKER_INDUSTRY_LABELS } from '../labels';
import { useMarketColors, pnlTextHex } from '../colors';
import { sessionLabel } from '../../../utils/marketSession';
import MissingChangeNote from './MissingChangeNote';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function formatPriceFR(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const decimals = Math.abs(value) >= 1000 ? 2 : value < 10 ? 4 : 2;
  return formatNumber(value, decimals);
}

function TickerBadge({ ticker }) {
  const C = useMarketColors();
  return (
    <span
      className="inline-block text-[11px] font-semibold tracking-[0.04em]"
      style={{
        backgroundColor: C.amberSoft,
        color: C.amber,
        padding: '3px 8px',
        borderRadius: '4px',
        fontFamily: SANS,
      }}
    >
      {ticker}
    </span>
  );
}

function Card({ children }) {
  const C = useMarketColors();
  return (
    <div
      className="flex flex-col gap-2.5"
      style={{
        backgroundColor: C.cardBg,
        border: `0.5px solid ${C.cardBorder}`,
        borderRadius: '10px',
        padding: '14px 16px',
        fontFamily: SANS,
      }}
    >
      {children}
    </div>
  );
}

function HeaderRow({ ticker, company, currency }) {
  const C = useMarketColors();
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <TickerBadge ticker={ticker} />
        <span
          className="text-[12px] truncate"
          style={{ color: C.textSecondary }}
        >
          {company}
        </span>
      </div>
      {currency && (
        <span
          className="text-[10px] font-medium uppercase tracking-[0.06em]"
          style={{ color: C.textTertiary }}
        >
          {currency}
        </span>
      )}
    </div>
  );
}

function IndexCard({ position }) {
  const C = useMarketColors();
  const idx = position.index_ref;
  return (
    <Card>
      <HeaderRow ticker={position.ticker} company={position.company} currency={position.currency} />
      <div style={{ borderTop: `0.5px solid ${C.cardBorder}`, paddingTop: '10px' }}>
        <div className="text-[11px]" style={{ color: C.textTertiary }}>
          <span>{idx.name}</span> <span>· {sessionLabel(idx.price_date)}</span>
        </div>
        <div className="flex items-baseline justify-between gap-3 mt-1">
          <span
            className="text-[16px] font-semibold font-mono font-tabular"
            style={{ color: C.textPrimary }}
          >
            {formatPriceFR(idx.price)}
          </span>
          <span
            className="text-[13px] font-semibold font-mono font-tabular"
            style={{ color: pnlTextHex(C, idx.percent_change) }}
          >
            {formatPercent(idx.percent_change, { alreadyPercent: true })}
          </span>
        </div>
      </div>
    </Card>
  );
}

function CommoditiesCard({ position }) {
  const C = useMarketColors();
  const industry = TICKER_INDUSTRY_LABELS[position.ticker];
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <TickerBadge ticker={position.ticker} />
          <span className="text-[12px] truncate" style={{ color: C.textSecondary }}>
            {position.company}
          </span>
        </div>
        {industry && (
          <span
            className="text-[10px] font-medium uppercase tracking-[0.06em]"
            style={{ color: C.textTertiary }}
          >
            {industry}
          </span>
        )}
      </div>
      <div
        className="space-y-1.5"
        style={{ borderTop: `0.5px solid ${C.cardBorder}`, paddingTop: '10px' }}
      >
        {position.commodities.map((c) => (
          <div key={c.symbol} className="flex items-baseline justify-between gap-3">
            <span className="text-[11px]" style={{ color: C.textTertiary }}>
              <span>{c.name}</span> <span>· {sessionLabel(c.price_date)}</span>
            </span>
            <div className="flex items-baseline gap-3">
              <span
                className="text-[12px] font-mono font-tabular font-medium"
                style={{ color: C.textPrimary }}
              >
                {formatPriceFR(c.price)}
              </span>
              <span
                className="text-[12px] font-mono font-tabular font-semibold"
                style={{ color: pnlTextHex(C, c.percent_change) }}
              >
                {formatPercent(c.percent_change, { alreadyPercent: true })}
              </span>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function PortfolioConnections({ data, linkType, title }) {
  const C = useMarketColors();
  const positions = (data?.positions_with_index ?? []).filter((p) => {
    if (linkType === 'index') return p.index_ref;
    if (linkType === 'commodities') return Array.isArray(p.commodities) && p.commodities.length > 0;
    return false;
  });

  if (positions.length === 0) return null;

  return (
    <section>
      <h2
        className="text-[10px] uppercase tracking-[0.08em] font-medium mb-2.5"
        style={{ color: C.textSecondary, fontFamily: SANS }}
      >
        {title}
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {positions.map((p) =>
          linkType === 'index' ? (
            <IndexCard key={p.ticker} position={p} />
          ) : (
            <CommoditiesCard key={p.ticker} position={p} />
          )
        )}
      </div>
      <MissingChangeNote
        items={positions
          .flatMap((p) => (linkType === 'index' ? [p.index_ref] : p.commodities))
          .map((e) => ({ label: e.name, entry: e }))}
      />
    </section>
  );
}
