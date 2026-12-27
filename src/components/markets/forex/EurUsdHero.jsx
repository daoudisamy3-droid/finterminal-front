import { formatNumber, formatPercent } from '../../../utils/format';
import PositionBar from '../shared/PositionBar';
import DiscardedQuoteNote from '../shared/DiscardedQuoteNote';
import YearRangeNote from '../shared/YearRangeNote';
import ClosesBasisNote from './ClosesBasisNote';
import StoppedRowNote from './StoppedRowNote';
import { useMarketColors, pnlTextHex } from '../colors';
import { veil } from '../../../theme/useThemeColors';
import { changeReason, sessionLabel } from '../../../utils/marketSession';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

export default function EurUsdHero({ data }) {
  const C = useMarketColors();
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

  const served = pair?.position_in_52w_pct;
  const position = typeof served === 'number' && Number.isFinite(served)
    ? Math.max(0, Math.min(100, served))
    : null;

  if (!pair) {
    return (
      <div
        style={{
          backgroundColor: C.cardBg,
          border: `0.5px solid ${C.cardBorder}`,
          borderRadius: '12px',
          padding: '20px 24px',
          fontFamily: SANS,
          color: C.textSecondary,
        }}
      >
        Paire EUR/USD indisponible
      </div>
    );
  }

  const pctColor = pnlTextHex(C, pair.percent_change);
  const reason = changeReason(pair);
  const changeArrow = reason ? null : pair.percent_change >= 0 ? '▲' : '▼';

  return (
    <div
      style={{
        backgroundColor: C.cardBg,
        border: `0.5px solid ${C.cardBorder}`,
        borderRadius: '12px',
        padding: '20px 24px',
        fontFamily: SANS,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.08em] font-medium"
        style={{ color: C.textSecondary }}
      >
        Paire de référence · Euro
      </div>

      <div className="mt-2 flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div
            className="text-[18px] font-medium"
            style={{ color: C.textPrimary }}
          >
            EUR / USD
          </div>
          <div className="text-[11px]" style={{ color: C.textTertiary }}>
            {sessionLabel(pair.price_date)}
          </div>
          <div
            className="font-semibold leading-none mt-2"
            style={{
              fontFamily: SANS,
              fontSize: '38px',
              letterSpacing: '-0.025em',
              color: C.textPrimary,
            }}
          >
            {pair.price !== null && pair.price !== undefined
              ? formatNumber(pair.price, 4)
              : '—'}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span
            className="text-[14px] font-medium"
            style={{ color: pctColor, fontFamily: SANS }}
          >
            {pair.change > 0 ? '+' : ''}
            {pair.change !== null && pair.change !== undefined
              ? formatNumber(pair.change, 4)
              : '—'}
          </span>
          <span
            className="text-[13px] font-semibold inline-flex items-center gap-1"
            style={{ color: pctColor, fontFamily: SANS }}
          >
            {changeArrow && <span className="text-[10px]">{changeArrow}</span>}
            {formatPercent(pair.percent_change, { alreadyPercent: true })}
          </span>
          {reason && (
            <span className="text-[11px]" style={{ color: C.textSecondary }}>
              Variation : {reason}
            </span>
          )}
        </div>
      </div>

      {pair.discarded_quote && (
        <div className="mt-2 text-[11px]" style={{ color: C.textSecondary }}>
          <DiscardedQuoteNote items={[{ label: 'EUR / USD', entry: pair }]} />
        </div>
      )}

      <div
        className="mt-5 pt-4 grid grid-cols-1 sm:grid-cols-2 gap-5"
        style={{ borderTop: `0.5px solid ${C.cardBorder}` }}
      >
        <div>
          <div
            className="text-[10px] uppercase tracking-[0.08em] font-medium mb-2"
            style={{ color: C.textSecondary }}
          >
            Plage 52 semaines
          </div>
          <div
            className="relative h-1.5 rounded-full overflow-hidden"
            style={{ backgroundColor: veil(6), width: '100%', maxWidth: '260px' }}
          >
            {/* F167 : position non servie = barre absente, jamais tracée au plus bas */}
            {position !== null && (
              <>
                <div
                  data-testid="plage-remplissage"
                  className="absolute inset-y-0 left-0"
                  style={{ width: `${position}%`, backgroundColor: C.amber }}
                />
                <div
                  data-testid="plage-repere"
                  className="absolute top-1/2 -translate-y-1/2 w-0.5 h-2.5"
                  style={{
                    backgroundColor: C.textPrimary,
                    left: `calc(${position}% - 1px)`,
                  }}
                />
              </>
            )}
          </div>
          <div
            className="mt-2 flex justify-between text-[10px] font-mono"
            style={{ color: C.textTertiary, maxWidth: '260px' }}
          >
            <span>
              {pair.low_52w !== undefined && pair.low_52w !== null
                ? formatNumber(pair.low_52w, 4)
                : '—'}
            </span>
            <span>
              {pair.high_52w !== undefined && pair.high_52w !== null
                ? formatNumber(pair.high_52w, 4)
                : '—'}
            </span>
          </div>
        </div>
        <div>
          <div
            className="text-[10px] uppercase tracking-[0.08em] font-medium mb-2"
            style={{ color: C.textSecondary }}
          >
            Position dans la plage
          </div>
          <div
            className="text-[14px] font-medium"
            style={{ color: C.textPrimary }}
          >
            {/* Le back sert la position depuis le PLUS BAS (0 = plus bas, 100 = plus haut) :
                EUR/USD à 1,0830 pour 1,0821-1,2044 = 0,7, près du bas, pas « du haut ». */}
            {position !== null
              ? `${formatNumber(position, 0)} % de la plage, depuis le plus bas`
              : '—'}
          </div>
        </div>
      </div>

      <div className="mt-3">
        <ClosesBasisNote subject="Plage sur 52 semaines" items={[{ label: 'EUR / USD', entry: pair }]} />
        <StoppedRowNote subject="Plage sur 52 semaines et position" items={[{ label: 'EUR / USD', entry: pair }]} />
        <YearRangeNote items={[{ label: 'EUR / USD', entry: pair }]} />
      </div>
    </div>
  );
}
