import { useTickerQuote } from '../../hooks/useTickerQuote';
import { useTickerTechnicals } from '../../hooks/useTickerTechnicals';
import { LoadingSkeleton, DataUnavailable, MetricRow } from '../ui';
import { formatCurrency } from '../../utils/format';
import {
  basisNotes,
  closeBasisText,
  statsRows,
  technicalsView,
} from '../../utils/technicals';
import { TECHNICALS_ERROR, TECHNICALS_MALFORMED } from './technicalsLabels';
import YearRangeLine from './YearRangeLine';

// Les moyennes, le RSI, le MACD et l'ATR sont LUS dans `/technicals` (back
// #334), plus calculés ici : l'ancien bloc prenait les moyennes de `/quote`
// (cours de prix) et un ATR calculé dans le navigateur, et les comparait au
// cours en vert ou rouge. Les valeurs servies sont en rendement total : un
// écart au cours affiché mélangerait deux bases, il n'est donc plus écrit.
export default function TechnicalStats({ symbol, currency = null }) {
  const { data: quote, isLoading: quoteLoading } = useTickerQuote(symbol);
  const tech = useTickerTechnicals(symbol);
  const view = technicalsView(tech.data, tech);

  if (quoteLoading || view.state === 'loading') {
    return (
      <div className="bg-bg-card border border-border rounded-card p-4">
        <LoadingSkeleton className="h-48" />
      </div>
    );
  }

  const rows = statsRows(view, currency);
  const notes = basisNotes(view);
  const basis = closeBasisText(view);

  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-3">
        Stats techniques
      </div>
      {quote ? (
        <>
          <MetricRow label="Plus haut 52S" value={formatCurrency(quote.yearHigh, currency)} />
          <MetricRow label="Plus bas 52S" value={formatCurrency(quote.yearLow, currency)} />
          <YearRangeLine basis={quote.yearRangeBasis} reason={quote.yearRangeBasisReason} className="my-1" />
        </>
      ) : null}

      {view.state === 'unavailable' && <DataUnavailable reason={view.detail ?? TECHNICALS_ERROR} />}
      {view.state === 'error' && <DataUnavailable reason={TECHNICALS_ERROR} />}
      {view.state === 'malformed' && <DataUnavailable reason={TECHNICALS_MALFORMED} />}

      {view.state === 'ready' && (
        <>
          {rows.map((r) => (
            <div key={r.key} className="py-2 border-b border-border last:border-b-0">
              <div className="flex justify-between items-center">
                <span className="text-text-secondary text-sm">{r.label}</span>
                <span className="font-mono text-text-primary font-tabular">{r.text}</span>
              </div>
              {r.reasonText && (
                <div className="text-xxs text-text-tertiary mt-1 text-right">{r.reasonText}</div>
              )}
            </div>
          ))}
          <div className="mt-3 space-y-1 text-xxs text-text-tertiary">
            {notes.map((n) => (
              <div key={n}>{n}</div>
            ))}
            {basis && <div>{basis}</div>}
          </div>
        </>
      )}
    </div>
  );
}
