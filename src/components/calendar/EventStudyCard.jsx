import { useState } from 'react';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import { useTickerEventStudy } from '../../hooks/useTickerEventStudy';
import { eventStudyView } from '../../utils/eventStudy';
import { formatCurrency } from '../../utils/format';
import * as L from './eventStudyLabels';

const FIRST = 12;

/**
 * Événements › Réactions (F129). Une seule teinte : ni hausse ni baisse ne sont
 * colorées, une réaction n'est pas un verdict.
 */
export default function EventStudyCard({ symbol, currency }) {
  const [type, setType] = useState('earnings');
  const [all, setAll] = useState(false);
  const query = useTickerEventStudy(symbol, type);
  const view = eventStudyView(query.data, { isLoading: query.isLoading, isError: query.isError });

  let body;
  if (view.state === 'pending') body = <LoadingSkeleton className="h-48" />;
  else if (view.state === 'refused') body = <DataUnavailable reason={view.reason ?? L.FAILED_REASON} />;
  else if (view.state === 'failed') body = <DataUnavailable reason={L.FAILED_REASON} />;
  else body = <Study view={view} currency={currency} all={all} onToggle={() => setAll(!all)} />;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <h3 className="text-sm font-semibold text-text-primary">{L.TITLE}</h3>
      <p className="text-xs text-text-secondary leading-relaxed">{L.INTRO}</p>
      <div className="flex flex-wrap gap-2">
        {L.TYPES.map((t) => (
          <button
            key={t.key}
            type="button"
            aria-pressed={t.key === type}
            onClick={() => {
              setType(t.key);
              setAll(false);
            }}
            className={`text-xs px-2 py-1 rounded border ${
              t.key === type
                ? 'border-text-secondary text-text-primary'
                : 'border-border text-text-secondary hover:text-text-primary'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {body}
    </div>
  );
}

function Figure({ label, value, hint }) {
  return (
    <div>
      <p className="text-xxs text-text-tertiary">{label}</p>
      <p className="text-lg font-mono font-tabular text-text-primary">{value}</p>
      {hint && <p className="text-xxs text-text-tertiary">{hint}</p>}
    </div>
  );
}

function Study({ view, currency, all, onToggle }) {
  const { summary, without, ordinary } = view;
  const rows = all ? view.rows : view.rows.slice(0, FIRST);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Figure label={L.MEAN} value={summary.mean} hint={L.ERROR(summary.error)} />
        <Figure label={L.MAGNITUDE} value={summary.magnitude} hint={L.EVENTS(summary.events ?? 0)} />
        <Figure
          label={L.ORDINARY}
          value={ordinary.magnitude}
          hint={ordinary.sessions === null ? null : L.ORDINARY_HINT(ordinary.sessions)}
        />
      </div>
      {summary.reason && <p className="text-xs text-text-primary">{summary.reason}</p>}
      {view.earningsReason && <p className="text-xs text-text-primary">{view.earningsReason}</p>}
      {without && !view.earningsReason && (
        <p className="text-xs text-text-secondary">
          {without.reason ? L.WITHOUT_NONE : L.WITHOUT(without.events, without.mean, without.error)}
        </p>
      )}
      <p className="text-xxs text-text-tertiary">{L.HOW_TO_READ}</p>

      {view.rows.length === 0 ? (
        <p className="text-sm text-text-primary">{L.NO_ROWS}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-xxs text-text-tertiary text-right">
                <th className="text-left font-normal py-1">{L.COLUMNS.day}</th>
                <th className="text-left font-normal">{L.COLUMNS.what}</th>
                <th className="font-normal px-2">{L.COLUMNS.before}</th>
                <th className="font-normal px-2">{L.COLUMNS.zero}</th>
                <th className="font-normal px-2">{L.COLUMNS.after}</th>
                <th className="font-normal px-2">{L.COLUMNS.total}</th>
                <th className="font-normal px-2">{L.COLUMNS.beta}</th>
                <th className="font-normal px-2">{L.COLUMNS.estimation}</th>
                {view.type !== 'earnings' && <th className="font-normal">{L.COLUMNS.near}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {rows.map((r) => (
                <tr key={r.key} data-testid="evenement" className="text-right text-text-primary">
                  <td className="text-left py-1 font-mono font-tabular">{r.day}</td>
                  <td className="text-left text-text-secondary">
                    <What row={r} type={view.type} currency={currency} />
                  </td>
                  <td className="px-2 font-mono font-tabular">{r.before}</td>
                  <td className="px-2 font-mono font-tabular">{r.zero}</td>
                  <td className="px-2 font-mono font-tabular">{r.after}</td>
                  <td className="px-2 font-mono font-tabular font-semibold">{r.total}</td>
                  <td className="px-2 font-mono font-tabular">{r.beta}</td>
                  <td className="px-2 font-mono font-tabular">
                    {r.used ?? '—'}
                    {r.excluded > 0 && <span className="text-text-tertiary"> (−{r.excluded})</span>}
                  </td>
                  {view.type !== 'earnings' && <td>{r.nearEarnings}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {view.rows.length > FIRST && (
        <button
          type="button"
          aria-pressed={all}
          onClick={onToggle}
          className="text-xs underline text-text-secondary hover:text-text-primary"
        >
          {all ? L.SHOW_LESS : L.SHOW_ALL(view.rows.length)}
        </button>
      )}

      <div className="text-xxs text-text-tertiary space-y-1">
        <p>{L.METHOD(view.method, view.benchmark)}</p>
        <p>{L.SERIES(view.from, view.to)}</p>
        {view.eventsFrom && <p>{L.EVENTS_FROM(view.eventsFrom)}</p>}
        {view.notMeasured.length > 0 && <p>{L.NOT_MEASURED(view.notMeasured)}</p>}
        {view.overlapping > 0 && <p>{L.OVERLAP(view.overlapping)}</p>}
      </div>
    </div>
  );
}

function What({ row, type, currency }) {
  if (type === 'dividends') {
    return `${L.DIVIDEND} ${row.amounts.map((a) => formatCurrency(a, currency)).join(', ') || '—'}`;
  }
  if (type === 'filings') {
    return row.items.map((i) => (
      <span key={i.key} className="block">
        {i.label}
        {i.url && (
          <>
            {' · '}
            <a href={i.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-text-primary">
              {L.FILING_LINK}
            </a>
          </>
        )}
      </span>
    ));
  }
  return L.KIND_EVENT[type] ?? '—';
}
