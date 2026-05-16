import { useTickerQuote } from '../../hooks/useTickerQuote';
import { useTickerOHLCV } from '../../hooks/useTickerOHLCV';
import { LoadingSkeleton, DataUnavailable, MetricRow } from '../ui';
import { calculateATR } from '../../utils/technicalIndicators';
import { formatCurrency, formatPercent } from '../../utils/format';

export default function TechnicalStats({ symbol, currency = 'USD' }) {
  const { data: quote, isLoading: quoteLoading } = useTickerQuote(symbol);
  const { data: ohlcv, isLoading: ohlcvLoading } = useTickerOHLCV(symbol);

  if (quoteLoading || ohlcvLoading) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4">
        <LoadingSkeleton className="h-48" />
      </div>
    );
  }

  if (!quote || !ohlcv) {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4">
        <DataUnavailable reason="Stats indisponibles" />
      </div>
    );
  }

  const atr14 = calculateATR(ohlcv, 14);
  const vsMa50 =
    quote.price && quote.priceAvg50
      ? (quote.price - quote.priceAvg50) / quote.priceAvg50
      : null;
  const vsMa200 =
    quote.price && quote.priceAvg200
      ? (quote.price - quote.priceAvg200) / quote.priceAvg200
      : null;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-3">
        Stats techniques
      </div>
      <MetricRow
        label="Plus haut 52S"
        value={formatCurrency(quote.yearHigh, currency)}
      />
      <MetricRow
        label="Plus bas 52S"
        value={formatCurrency(quote.yearLow, currency)}
      />
      <MetricRow
        label="MA 50"
        value={formatCurrency(quote.priceAvg50, currency)}
      />
      <MetricRow
        label="MA 200"
        value={formatCurrency(quote.priceAvg200, currency)}
      />
      <MetricRow
        label="vs MA 50"
        value={
          vsMa50 !== null ? (
            <span
              className={
                vsMa50 >= 0
                  ? 'text-semantic-positive'
                  : 'text-semantic-negative'
              }
            >
              {formatPercent(vsMa50, {
                alreadyPercent: false,
                withSign: true,
              })}
            </span>
          ) : (
            '—'
          )
        }
      />
      <MetricRow
        label="vs MA 200"
        value={
          vsMa200 !== null ? (
            <span
              className={
                vsMa200 >= 0
                  ? 'text-semantic-positive'
                  : 'text-semantic-negative'
              }
            >
              {formatPercent(vsMa200, {
                alreadyPercent: false,
                withSign: true,
              })}
            </span>
          ) : (
            '—'
          )
        }
      />
      <MetricRow
        label="ATR 14"
        value={atr14 !== null ? formatCurrency(atr14, currency) : '—'}
      />
    </div>
  );
}
