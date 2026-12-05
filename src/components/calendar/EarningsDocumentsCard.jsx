import { useMemo, useState } from 'react';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import CoverageRefusal from '../coverage/CoverageRefusal';
// La même route et la même clé que la carte des 6-K : une seule requête.
import { useTickerForeignReports } from '../../hooks/useTickerForeignReports';
import { useTickerEarningsDocument } from '../../hooks/useTickerEarningsDocument';
import { documentTextView, earningsDocumentsView } from '../../utils/earningsDocuments';
import { formatDateShort } from '../../utils/date';
import {
  AFTER_NOTE,
  AFTER_TITLE,
  CLOSE,
  EDGAR_LINK,
  FAILED_REASON,
  FILED,
  INTRO,
  ITEM_202,
  MALFORMED_REASON,
  NEXT,
  NO_EXHIBIT,
  OTHERS_NOTE,
  OTHERS_TITLE,
  PART,
  PERIOD,
  PREVIOUS,
  READ_EXHIBIT,
  READ_MDNA,
  READ_RELEASE,
  RELEASE,
  RETRY,
  SOURCE,
  TEXT_FAILED,
  TEXT_MALFORMED,
  TITLE,
} from './earningsDocumentsLabels';

const BUTTON = 'underline text-text-secondary hover:text-text-primary';

/**
 * Rapports et communiqués 10-Q / 10-K (F63), Événements › Calendrier. Un seul
 * texte ouvert à la fois, lu au clic seulement.
 */
export default function EarningsDocumentsCard({ symbol }) {
  const [open, setOpen] = useState(null);
  const query = useTickerForeignReports(symbol);
  const view = useMemo(
    () => earningsDocumentsView(query.data, { isLoading: query.isLoading, isError: query.isError && !query.data }),
    [query.data, query.isLoading, query.isError]
  );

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
  if (view.state === 'none') {
    return (
      <Frame>
        <p className="text-sm text-text-primary">{view.reason}</p>
      </Frame>
    );
  }

  // La route ne lit que les rapports servis et les 2.02 d'après le dernier
  // (404 sinon) : les « autres » 2.02 n'offrent aucune lecture.
  // Un bouton par texte : rouvrir le même le ferme.
  const reader = { symbol, open, setOpen };

  return (
    <Frame>
      <p className="text-xs text-text-secondary leading-relaxed">{INTRO}</p>
      {view.after.length > 0 && (
        <div data-testid="apres-dernier-rapport" className="border border-border rounded-card p-3 space-y-2">
          <h4 className="text-xs font-semibold text-text-primary">{AFTER_TITLE}</h4>
          <p className="text-xxs text-text-tertiary leading-relaxed">{AFTER_NOTE}</p>
          <ItemList entries={view.after} readable {...reader} />
        </div>
      )}
      <ul className="divide-y divide-border/40">
        {view.reports.map((r) => (
          <Row
            key={r.accession}
            accession={r.accession}
            actions={[
              ...(r.release ? [{ document: 'release', label: READ_RELEASE }] : []),
              { document: 'mdna', label: READ_MDNA },
            ]}
            {...reader}
          >
            <span className="font-mono text-text-primary">{r.form}</span>
            <span className="text-text-primary">{PERIOD(date(r.period))}</span>
            <span className="text-text-secondary">{FILED(date(r.filed))}</span>
            <span className="text-text-tertiary">
              {r.release ? RELEASE(r.release.form, date(r.release.filed)) : r.releaseReason}
            </span>
          </Row>
        ))}
      </ul>
      {view.others.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-text-secondary">{OTHERS_TITLE}</summary>
          <div className="pt-2">
            <ItemList entries={view.others} {...reader} />
            <p className="text-xxs text-text-tertiary">{OTHERS_NOTE}</p>
          </div>
        </details>
      )}
    </Frame>
  );
}

function ItemList({ entries, readable = false, ...reader }) {
  return (
    <ul className="divide-y divide-border/40">
      {entries.map((e) => (
        <Row
          key={e.accession}
          accession={e.accession}
          actions={readable && !e.noExhibit ? [{ document: 'release', label: READ_EXHIBIT }] : []}
          {...reader}
        >
          <span className="text-text-primary">{ITEM_202(e.form, date(e.filed))}</span>
          {e.noExhibit && <span className="text-text-tertiary">{NO_EXHIBIT}</span>}
        </Row>
      ))}
    </ul>
  );
}

function Row({ accession, actions, children, symbol, open, setOpen }) {
  const current = open?.accession === accession ? open.document : null;
  return (
    <li className="py-2 text-xs space-y-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        {children}
        {actions.map((a) => (
          <button
            key={a.document}
            type="button"
            aria-expanded={current === a.document}
            onClick={() => setOpen(current === a.document ? null : { accession, document: a.document })}
            className={BUTTON}
          >
            {a.label}
          </button>
        ))}
      </div>
      {current && (
        <DocumentText
          key={`${accession}-${current}`}
          symbol={symbol}
          accession={accession}
          document={current}
          onClose={() => setOpen(null)}
        />
      )}
    </li>
  );
}

function DocumentText({ symbol, accession, document, onClose }) {
  const [part, setPart] = useState(1);
  const query = useTickerEarningsDocument(symbol, { accession, document, part });
  const view = documentTextView(query.data, { isLoading: query.isLoading, isError: query.isError });

  return (
    <div className="border border-border rounded-card p-3 space-y-2">
      {view.source && (
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          {view.source.filed && (
            <span className="text-text-secondary">
              {SOURCE(view.source.form, date(view.source.filed), view.source.type)}
            </span>
          )}
          {view.source.url && (
            <a href={view.source.url} target="_blank" rel="noopener noreferrer" className={BUTTON}>
              {EDGAR_LINK}
            </a>
          )}
        </div>
      )}
      {view.state === 'pending' && <LoadingSkeleton className="h-24" />}
      {view.state === 'failed' && (
        <p className="text-text-primary">
          {TEXT_FAILED}{' '}
          <button type="button" onClick={() => query.refetch()} className={BUTTON}>
            {RETRY}
          </button>
        </p>
      )}
      {view.state === 'malformed' && <DataUnavailable reason={TEXT_MALFORMED} />}
      {view.state === 'absent' && <p className="text-text-primary">{view.reason}</p>}
      {view.state === 'content' && (
        <pre
          lang="en"
          tabIndex={0}
          className="max-h-[60vh] overflow-auto whitespace-pre font-mono text-xxs leading-relaxed text-text-primary"
        >
          {view.text}
        </pre>
      )}
      <div className="flex flex-wrap items-baseline gap-x-3">
        {view.state === 'content' && view.parts > 1 && (
          <>
            <span className="text-text-secondary">{PART(view.part, view.parts)}</span>
            {view.part > 1 && (
              <button type="button" onClick={() => setPart(view.part - 1)} className={BUTTON}>
                {PREVIOUS}
              </button>
            )}
            {view.part < view.parts && (
              <button type="button" onClick={() => setPart(view.part + 1)} className={BUTTON}>
                {NEXT}
              </button>
            )}
          </>
        )}
        <button type="button" onClick={onClose} className={BUTTON}>
          {CLOSE}
        </button>
      </div>
    </div>
  );
}

function date(iso) {
  return iso ? formatDateShort(iso) : '—';
}

function Frame({ children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <h3 className="text-sm font-semibold text-text-primary">{TITLE}</h3>
      {children}
    </div>
  );
}
