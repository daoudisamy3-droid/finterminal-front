import { useMemo, useState } from 'react';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import CoverageRefusal from '../coverage/CoverageRefusal';
import { useTickerForeignReports } from '../../hooks/useTickerForeignReports';
import { foreignReportsView } from '../../utils/foreignReports';
import { formatDateShort } from '../../utils/date';
import {
  CHECKED,
  COUNT,
  FAILED_REASON,
  IMAGES,
  INDEX_LINK,
  INTRO,
  MAIN_LINK,
  MALFORMED_REASON,
  NONE,
  NO_SUBJECT,
  PIECES,
  SHOWN,
  SHOW_ALL,
  SHOW_LESS,
  STALE_NOTE,
  TITLE,
} from './foreignReportsLabels';

const FIRST = 5;

/**
 * Communiqués 6-K (R45-2), en bas d'Événements › Calendrier. Sa propre requête :
 * un refus ou une panne n'enlève rien au reste de l'écran.
 */
export default function ForeignReportsCard({ symbol }) {
  const [all, setAll] = useState(false);
  const query = useTickerForeignReports(symbol, all);
  const view = useMemo(
    // La liste complète en échec garde les lignes déjà lues.
    () => foreignReportsView(query.data, { isLoading: query.isLoading, isError: query.isError && !query.data }),
    [query.data, query.isLoading, query.isError]
  );

  if (view.state === 'unserved') return null;
  if (view.state === 'pending') {
    return (
      <Frame>
        <LoadingSkeleton className="h-24" />
      </Frame>
    );
  }
  if (view.state === 'refused') return <CoverageRefusal view={view} title={TITLE} />;
  if (view.state === 'failed' || view.state === 'malformed') {
    return (
      <Frame>
        <DataUnavailable reason={view.state === 'failed' ? FAILED_REASON : MALFORMED_REASON} />
      </Frame>
    );
  }
  if (view.state === 'absent') {
    return (
      <Frame>
        {view.detailServed && <p className="text-sm font-semibold text-text-primary">Non relu</p>}
        <p className="text-sm text-text-primary">{view.reason}</p>
      </Frame>
    );
  }
  if (view.state === 'none') {
    return (
      <Frame>
        <p className="text-sm text-text-primary">{NONE(date(view.since))}</p>
        <Checked checked={view.checked} />
      </Frame>
    );
  }

  const rows = all ? view.reports : view.reports.slice(0, FIRST);
  return (
    <Frame>
      <p className="text-xs text-text-secondary leading-relaxed">{INTRO}</p>
      <p className="text-xs text-text-primary">
        {COUNT(view.total, date(view.since))}
        {rows.length < view.total && <> · {SHOWN(rows.length, view.total)}</>}
      </p>
      <ul className="divide-y divide-border/40">
        {rows.map((r) => (
          <Report key={r.id} report={r} />
        ))}
      </ul>
      {view.total > FIRST && (
        <button
          type="button"
          aria-pressed={all}
          onClick={() => setAll(!all)}
          className="text-xs underline text-text-secondary hover:text-text-primary"
        >
          {all ? SHOW_LESS : SHOW_ALL(view.total)}
        </button>
      )}
      <Checked checked={view.checked} />
    </Frame>
  );
}

function Report({ report }) {
  return (
    <li className="py-2 text-xs space-y-1">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-mono font-tabular text-text-primary">{date(report.filed)}</span>
        <span className="font-mono text-text-secondary">{report.form}</span>
        <span className="text-text-tertiary">{NO_SUBJECT}</span>
        {report.mainUrl && <ExtLink href={report.mainUrl}>{MAIN_LINK}</ExtLink>}
        {report.indexUrl && <ExtLink href={report.indexUrl}>{INDEX_LINK}</ExtLink>}
        {report.graphics > 0 && <span className="text-text-tertiary">{IMAGES(report.graphics)}</span>}
      </div>
      {report.pieces.length > 0 && (
        <details>
          <summary className="cursor-pointer text-text-secondary">{PIECES(report.pieces.length)}</summary>
          <ul className="pl-4 pt-1 flex flex-wrap gap-x-3 gap-y-1">
            {report.pieces.map((p) => (
              <li key={p.key}>{p.url ? <ExtLink href={p.url}>{p.label}</ExtLink> : p.label}</li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

function ExtLink({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline text-text-secondary hover:text-text-primary">
      {children}
    </a>
  );
}

function date(iso) {
  return iso ? formatDateShort(iso) : '—';
}

function Checked({ checked }) {
  if (!checked.on) return null;
  return (
    <p className="text-xxs text-text-tertiary">
      {CHECKED(date(checked.on))}
      {checked.staleDays !== null && <> · {STALE_NOTE(checked.staleDays)}</>}
    </p>
  );
}

function Frame({ children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <h3 className="text-sm font-semibold text-text-primary">{TITLE}</h3>
      {children}
    </div>
  );
}
