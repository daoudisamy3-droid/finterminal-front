import { formatNumber, formatPercent } from '../../../utils/format';
import Sparkline from '../shared/Sparkline';
import { COMMODITY_LABELS, USX_KEYS } from '../labels';
import { useMarketColors, pnlTextHex } from '../colors';
import { changeReason, futuresContractLine, sessionLabel } from '../../../utils/marketSession';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function normalize(key, item) {
  const isUsx = USX_KEYS.has(key) || item?.currency === 'USX';
  if (!isUsx) return { ...item, displaySuffix: null, displayCurrency: item?.currency };
  return {
    ...item,
    price: item?.price !== null && item?.price !== undefined ? item.price / 100 : null,
    change: item?.change !== null && item?.change !== undefined ? item.change / 100 : null,
    displaySuffix: '$/bu',
    displayCurrency: null,
  };
}

export default function CommodityCard({ commodityKey, item }) {
  const C = useMarketColors();
  const display = normalize(commodityKey, item || {});
  const label = COMMODITY_LABELS[commodityKey] || commodityKey;
  const hasPrice = display.price !== null && display.price !== undefined && !Number.isNaN(display.price);
  const changeColor = pnlTextHex(C, display.change);
  const reason = item ? changeReason(item) : null;
  const contract = futuresContractLine(item);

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
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div
            className="text-[14px] font-medium"
            style={{ color: C.textPrimary }}
          >
            {label}
          </div>
          <div
            className="text-[10px] font-mono mt-0.5"
            style={{ color: C.textTertiary }}
          >
            {item?.symbol || '—'}
            {item && ` · ${sessionLabel(item.price_date)}`}
          </div>
          {contract && (
            <div
              data-testid="futures-contract"
              className="text-[10px] font-mono mt-0.5"
              style={{ color: item?.futures_contract ? C.textTertiary : C.amber }}
            >
              {contract}
            </div>
          )}
        </div>
        <span
          className="text-[10px] font-medium uppercase tracking-[0.06em]"
          style={{ color: C.textTertiary }}
        >
          {display.displaySuffix || display.displayCurrency || '—'}
        </span>
      </div>

      <div
        className="font-semibold leading-none"
        style={{
          fontFamily: SANS,
          fontSize: '22px',
          letterSpacing: '-0.02em',
          color: C.textPrimary,
        }}
      >
        {hasPrice ? formatNumber(display.price, 2) : '—'}
      </div>

      <div className="text-[12px] font-medium" style={{ color: changeColor }}>
        {display.change !== null && display.change !== undefined ? (
          <>
            {display.change > 0 ? '+' : ''}
            {formatNumber(display.change, 2)}
            {item?.percent_change !== null && item?.percent_change !== undefined && (
              <span className="ml-1">
                ({formatPercent(item.percent_change, { alreadyPercent: true })})
              </span>
            )}
          </>
        ) : reason ? (
          `— (${reason})`
        ) : (
          '—'
        )}
      </div>

      <div className="-mx-1">
        <Sparkline data={item?.sparkline_30d} width={220} height={32} strokeWidth={1.5} />
      </div>

      <div
        className="grid grid-cols-2 gap-2 text-[11px]"
        style={{ color: C.textTertiary }}
      >
        <div>
          Depuis janvier :{' '}
          <span
            className="font-mono font-tabular"
            style={{ color: pnlTextHex(C, item?.perf_ytd_pct) }}
          >
            {formatPercent(item?.perf_ytd_pct, { alreadyPercent: true })}
          </span>
        </div>
        <div>
          52 sem :{' '}
          <span
            className="font-mono font-tabular"
            style={{ color: C.textSecondary }}
          >
            {item?.position_in_52w_pct !== null && item?.position_in_52w_pct !== undefined
              ? `${formatNumber(item.position_in_52w_pct, 0)} %`
              : '—'}
          </span>
        </div>
      </div>
    </div>
  );
}
