import { useMemo } from 'react';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import { useMorningNote } from '../../hooks/useMorningNote';
import { morningNoteView } from '../../utils/morningNote';
import * as L from './morningNoteLabels';

/**
 * Note du matin (F118) : les six blocs du back, dans l'ordre servi, sans tri ni
 * teinte. Un bloc muet et un bloc vide ne disent pas la même phrase.
 */
export default function MorningNote() {
  const query = useMorningNote();
  const view = useMemo(
    () => morningNoteView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );

  if (view.state === 'pending') {
    return (
      <div className="space-y-3">
        <p className="text-xs text-text-tertiary">{L.WAIT}</p>
        {[1, 2, 3].map((i) => (
          <LoadingSkeleton key={i} className="h-32" />
        ))}
      </div>
    );
  }
  if (view.state === 'failed') return <DataUnavailable reason={L.FAILED} />;
  if (view.state === 'malformed') return <DataUnavailable reason={L.MALFORMED} />;

  return (
    <div className="space-y-4">
      <div className="text-sm text-text-secondary space-y-1">
        <p>{L.INTRO}</p>
        <p className="text-xs text-text-tertiary">
          {view.asOf ? <>Dernière séance des actions : {view.asOf}.</> : <>Séance des actions inconnue : {view.asOfReason}.</>}
          {view.generated && <> Relevé composé le {view.generated}.</>}
        </p>
      </div>

      {view.blocks.map((b) => (
        <section key={b.id} data-block={b.id} className="bg-bg-card border border-border rounded-card p-4 space-y-3">
          <header className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-text-primary">{b.title}</h2>
            {b.session && (
              <span className="text-xxs text-text-tertiary">
                {b.session}
                {b.otherSession && <> — {L.OTHER_SESSION}</>}
              </span>
            )}
          </header>
          <Block block={b} />
        </section>
      ))}

      {view.gaps.length > 0 && (
        <div className="text-xs text-text-tertiary space-y-1">
          <p className="font-medium">{L.GAPS_TITLE}</p>
          {view.gaps.map((g) => (
            <p key={g.id}>
              {g.title} : {g.reason}.
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

function Block({ block }) {
  if (block.state === 'unavailable') return <p className="text-sm text-text-secondary">{block.reason}</p>;
  if (block.id === 'notes_analystes' && block.symbols) return <Notes block={block} />;
  if (block.state === 'empty') return <p className="text-sm text-text-primary">{L.EMPTY}</p>;
  if (block.id === 'marches_secteurs') return <Sectors rows={block.rows} />;
  if (block.id === 'matieres_premieres' || block.id === 'devises') return <Quotes rows={block.rows} missing={block.missing} />;
  if (block.id === 'resultats_a_venir') return <Earnings rows={block.rows} />;
  if (block.id === 'agenda_macro') return <Agenda block={block} />;
  return null;
}

function Table({ headers, children }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-text-tertiary border-b border-border">
            {headers.map((h, i) => (
              <th key={h} className={`py-1 pr-4 font-medium ${i ? 'text-right' : ''}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}

const NUMBER = 'py-1 pr-4 font-mono font-tabular text-text-primary text-right whitespace-nowrap';

function Sectors({ rows }) {
  const H = L.HEADERS;
  return (
    <Table headers={[H.sector, H.day, H.week, H.month]}>
      {rows.map((r) => (
        <tr key={r.key}>
          <td className="py-1 pr-4 text-text-secondary">
            {r.name} <span className="font-mono text-text-tertiary">{r.key}</span>
          </td>
          {[r.day, r.week, r.month].map((h, i) => (
            <td key={i} className={NUMBER} title={h.reason ?? undefined}>
              {h.text}
            </td>
          ))}
        </tr>
      ))}
    </Table>
  );
}

function Quotes({ rows, missing }) {
  const H = L.HEADERS;
  return (
    <>
      <Table headers={[H.name, H.price, H.change, H.date]}>
      {rows
        .filter((r) => r.name)
        .map((r) => (
          <tr key={r.key}>
            <td className="py-1 pr-4 text-text-secondary">{r.name}</td>
            <td className={NUMBER}>
              {r.price} {r.currency && <span className="text-text-tertiary">{r.currency}</span>}
            </td>
            <td className={NUMBER} title={r.changeReason ?? undefined}>
              {r.change}
            </td>
            <td className={NUMBER}>{r.date ?? '—'}</td>
          </tr>
        ))}
    </Table>
      {missing.map((m) => (
        <p key={m.reason} className="text-xxs text-text-tertiary">
          {L.NO_CHANGE(m.labels, m.reason)}
        </p>
      ))}
    </>
  );
}

function Notes({ block }) {
  return (
    <div className="space-y-3">
      {block.symbols.map((s) => (
        <div key={s.symbol}>
          <p className="text-xs font-mono font-semibold text-text-primary">{s.symbol}</p>
          {s.state === 'unavailable' && <p className="text-xs text-text-secondary">{L.SYMBOL_FAILED}</p>}
          {s.state === 'empty' && <p className="text-xs text-text-secondary">{L.NO_NOTE(s.known)}</p>}
          <ul className="text-xs text-text-secondary space-y-0.5">
            {s.notes.map((n, i) => (
              <li key={i}>
                <span className="font-mono text-text-tertiary">{n.day ?? '—'}</span>{' '}
                {[n.firm, n.action, n.grade, n.target && L.TARGET(n.target, n.targetAction)].filter(Boolean).join(' · ')}
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div className="text-xxs text-text-tertiary space-y-0.5">
        {block.skipped.length > 0 && <p>{L.SKIPPED(block.skipped)}</p>}
        {block.months !== null && block.limit !== null && (
          <p>{block.months === 1 ? L.WINDOW_ONE_MONTH(block.limit) : L.WINDOW(block.months, block.limit)}</p>
        )}
      </div>
    </div>
  );
}

function Earnings({ rows }) {
  return (
    <ul className="text-xs divide-y divide-border">
      {rows.map((r) => (
        <li key={r.symbol} className="py-1.5">
          <span className="font-mono font-semibold text-text-primary">{r.symbol}</span>{' '}
          <span className="font-mono text-text-primary">
            {r.dates.map((d) => `${d.dateLabel} (${d.routes.map((x) => x.source).filter(Boolean).join(', ')})`).join(' ou ')}
          </span>
          <span className="block text-xxs text-text-tertiary">
            {[r.status?.label, r.cause, r.reason].filter(Boolean).join(' — ')}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Agenda({ block }) {
  return (
    <>
      {block.start && block.end && (
        <p className="text-xxs text-text-tertiary">{L.AGENDA_WINDOW(block.start, block.end)}</p>
      )}
      <ul className="text-xs divide-y divide-border">
        {block.rows.map((r) => (
          <li key={r.key} className="py-1">
            <span className="font-mono text-text-tertiary">{r.day}</span>{' '}
            <span className="text-text-primary">{r.label}</span>{' '}
            {r.daysAhead !== null && <span className="text-text-tertiary">({L.DAYS_AHEAD(r.daysAhead)})</span>}
          </li>
        ))}
      </ul>
    </>
  );
}
