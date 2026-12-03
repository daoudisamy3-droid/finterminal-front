import { useMemo, useState } from 'react';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import CoverageRefusal from '../coverage/CoverageRefusal';
import { useTickerFailsToDeliver } from '../../hooks/useTickerFailsToDeliver';
import { failsView } from '../../utils/failsToDeliver';
import { formatDateShort } from '../../utils/date';
import * as L from './failsToDeliverLabels';

const RECENT = 10;

/**
 * Défauts de livraison (R40-2), sous les positions courtes. Sa propre requête :
 * un refus ou une panne n'enlève pas le bloc FINRA au-dessus. Aucune couleur :
 * un solde publié n'est ni bon ni mauvais.
 */
export default function FailsToDeliverCard({ symbol }) {
  const query = useTickerFailsToDeliver(symbol);
  const view = useMemo(
    () => failsView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );

  if (view.state === 'pending') {
    return (
      <Frame>
        <LoadingSkeleton className="h-24" />
      </Frame>
    );
  }
  if (view.state === 'refused') return <CoverageRefusal view={view} title={L.TITLE} />;
  if (view.state === 'failed' || view.state === 'malformed') {
    return (
      <Frame>
        <DataUnavailable reason={view.state === 'failed' ? L.FAILED_REASON : L.MALFORMED_REASON} />
      </Frame>
    );
  }
  if (view.state === 'absent') {
    return (
      <Frame>
        <p className="text-sm text-text-primary">{view.reason}</p>
      </Frame>
    );
  }
  return (
    <Frame>
      <Content view={view} />
    </Frame>
  );
}

function Content({ view }) {
  const [scope, setScope] = useState('recent');
  const { covered, latest, lineDays, allDays, withLines } = view;
  const from = formatDateShort(covered.from);
  const to = formatDateShort(covered.to);
  const days = scope === 'all' ? allDays : scope === 'lines' ? lineDays : lineDays.slice(-RECENT);

  return (
    <>
      <p className="text-xs text-text-secondary leading-relaxed">{L.INTRO}</p>
      {lineDays.length === 0 ? (
        <p className="text-sm text-text-primary">{L.NONE(covered.count ?? '—', from, to)}</p>
      ) : (
        <>
          <p className="text-sm text-text-primary">
            {L.LATEST(formatDateShort(latest.date), latest.line && latest.records.length === 0 ? L.SHARES(latest.quantity) : latest.quantity)}
          </p>
          <p className="text-xs text-text-secondary">{L.COVERAGE(withLines ?? '—', covered.count ?? '—', from, to)}</p>
          {scope === 'recent' && lineDays.length > RECENT && (
            <p className="text-xxs text-text-tertiary">{L.SHOWN_RECENT}</p>
          )}
          <DaysTable days={days} />
          <div className="flex flex-wrap gap-4 text-xs">
            {scope !== 'lines' && lineDays.length > RECENT && (
              <ScopeButton onClick={() => setScope('lines')}>{L.SEE_LINES(lineDays.length)}</ScopeButton>
            )}
            {scope !== 'all' && <ScopeButton onClick={() => setScope('all')}>{L.SEE_ALL(allDays.length)}</ScopeButton>}
            {scope !== 'recent' && <ScopeButton onClick={() => setScope('recent')}>{L.SEE_RECENT}</ScopeButton>}
          </div>
        </>
      )}
      <p className="text-xxs text-text-tertiary leading-relaxed">{L.ZERO_NOTE}</p>
      <Cusips cusips={view.cusips} />
      <Provenance view={view} />
    </>
  );
}

function DaysTable({ days }) {
  return (
    <div className="overflow-x-auto max-h-96 overflow-y-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-text-tertiary border-b border-border">
            <th className="py-1 pr-4 font-medium">{L.DATE_HEADER}</th>
            <th className="py-1 pr-4 font-medium">{L.QUANTITY_HEADER}</th>
            <th className="py-1 font-medium">{L.PRICE_HEADER}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {days.map((d) => (
            <tr key={d.date} className="align-top">
              <td className="py-1 pr-4 font-mono font-tabular text-text-secondary">{formatDateShort(d.date)}</td>
              <td className="py-1 pr-4 text-text-primary font-mono font-tabular">
                {d.quantity}
                {d.records.map((r) => (
                  <span key={r.cusip} className="block text-text-secondary">
                    {L.CUSIP(r.cusip)} : {r.quantity}
                  </span>
                ))}
              </td>
              <td className="py-1 font-mono font-tabular text-text-secondary">
                {d.records.length === 0 ? (d.price ?? '—') : null}
                {d.records.map((r) => (
                  <span key={r.cusip} className="block">
                    {r.price}
                  </span>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ScopeButton({ onClick, children }) {
  return (
    <button type="button" onClick={onClick} className="underline text-text-secondary hover:text-text-primary">
      {children}
    </button>
  );
}

// Un seul code : rien à dire. Plusieurs : chacun avec le nom que le fichier lui donne.
function Cusips({ cusips }) {
  if (cusips.length < 2) return null;
  return (
    <div className="text-xxs text-text-tertiary">
      <p>{L.CUSIPS_HEADER}</p>
      {cusips.map((c) => (
        <p key={c.cusip} className="font-mono">
          {L.CUSIP_LINE(
            c.cusip,
            c.description ?? '—',
            formatDateShort(c.first_settlement_date),
            formatDateShort(c.last_settlement_date)
          )}
        </p>
      ))}
    </div>
  );
}

function Provenance({ view }) {
  return (
    <div className="space-y-1 text-xxs text-text-tertiary leading-relaxed">
      {view.notes.length > 0 && (
        <>
          <p>{L.NOTES_HEADER}</p>
          {view.notes.map((n) => (
            <p key={n} lang="en">
              « {n} »
            </p>
          ))}
        </>
      )}
      <p>
        {view.checked.on && <>{L.CHECKED(formatDateShort(view.checked.on))}. </>}
        {view.checked.staleDays !== null && <>{L.STALE_NOTE(view.checked.staleDays)}. </>}
        {L.DELAY}{' '}
        {view.sourcePage && (
          <a
            href={view.sourcePage}
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-text-secondary hover:text-text-primary"
          >
            {L.SOURCE_LINK}
          </a>
        )}
      </p>
    </div>
  );
}

function Frame({ children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <h3 className="text-sm font-semibold text-text-primary">{L.TITLE}</h3>
      {children}
    </div>
  );
}
