import { useState } from 'react';
import { ExternalLink, Landmark } from 'lucide-react';

import { LoadingSkeleton } from '../ui';
import { useFomcDocuments, useFomcMeetings } from '../../hooks/useFomc';
import { fomcDocumentsView, fomcMeetingsView } from '../../utils/fomcDocuments';
import {
  FOMC_DOCS_NETWORK,
  FOMC_FEED_ONLY_TITLE,
  FOMC_FROM_FEED,
  FOMC_MALFORMED,
  FOMC_NETWORK,
  FOMC_SUBTITLE,
  FOMC_TITLE,
} from './fomcLabels';

// Réunions tenues montrées d'emblée ; le reste se déplie, dans l'ordre servi.
const FIRST_HELD = 6;

/**
 * Section « Réunions du FOMC » de la page Actualités (R63-2, back `#391`).
 *
 * Une requête au chargement (la liste) ; le texte d'une réunion ne se lit qu'au
 * clic. Les documents de la Fed sont rendus TELS QUELS, en anglais, avec leur
 * lien vers la Fed — jamais dans un cadre intégré, jamais résumés. La source
 * est citée (Board of Governors), comme ses conditions le demandent.
 */
export default function FomcSection() {
  const { data, isLoading, isError } = useFomcMeetings();
  const view = isError ? null : fomcMeetingsView(data);

  return (
    <section className="mb-6" aria-labelledby="fomc-title">
      <header className="mb-3 flex items-start gap-2">
        <Landmark size={18} strokeWidth={1.5} className="text-text-tertiary mt-1 shrink-0" />
        <div className="min-w-0">
          <h2 id="fomc-title" className="text-lg font-semibold">
            {FOMC_TITLE}
          </h2>
          <p className="text-sm text-text-secondary mt-0.5">{FOMC_SUBTITLE}</p>
        </div>
      </header>

      {isLoading && <LoadingSkeleton className="h-40" />}
      {!isLoading && isError && <Notice text={FOMC_NETWORK} />}
      {!isLoading && !isError && view.state === 'malformed' && <Notice text={FOMC_MALFORMED} />}
      {!isLoading && !isError && view.state === 'unavailable' && (
        <Notice text={view.unavailableLabel} code={view.unavailableReason} />
      )}
      {!isLoading && !isError && view.state === 'ready' && <Meetings view={view} />}
    </section>
  );
}

function Notice({ text, code }) {
  return (
    <div className="border border-dashed border-border rounded-card p-4 text-sm text-text-secondary">
      {text && <p>{text}</p>}
      {code && <p className="text-xxs font-mono text-text-tertiary mt-1 break-all">{code}</p>}
    </div>
  );
}

function ExtLink({ href, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-xs text-text-secondary underline decoration-dotted hover:text-text-primary"
    >
      {children}
      <ExternalLink size={11} strokeWidth={1.5} />
    </a>
  );
}

function Meetings({ view }) {
  const [selected, setSelected] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? view.held : view.held.slice(0, FIRST_HELD);
  const hidden = view.held.length - shown.length;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-4">
      {/* Deux horloges : la page (3 h de cache) et le flux, témoin du jour de décision. */}
      <p className="text-xs text-text-tertiary">
        {view.count} réunions sur la page de la Fed{view.yearsText ? ` (${view.yearsText})` : ''}, de la plus récente à la
        plus ancienne. Page du calendrier lue le {view.calendarReadText ?? '—'} ;{' '}
        {view.feed.ok ? (
          <>flux de la Fed lu le {view.feed.readText ?? '—'}, pour reprendre un communiqué tout juste publié.</>
        ) : (
          <>
            {view.feed.reasonLabel ?? 'flux de la Fed non lu'} : un communiqué publié depuis la dernière lecture de la page
            peut manquer.
            {view.feed.reason && !view.feed.reasonLabel && (
              <span className="font-mono"> ({view.feed.reason})</span>
            )}
          </>
        )}
      </p>

      {view.nextMeetingText && (
        <p className="text-sm">
          Prochaine réunion : <span className="font-mono font-tabular">{view.nextMeetingText}</span>
          {view.nextMeeting?.monthDays && (
            <span className="text-text-secondary"> — {view.nextMeeting.monthDays}</span>
          )}
          {view.nextMeeting?.projections && <span className="text-text-secondary"> · avec projections</span>}
        </p>
      )}

      {view.feedOnly.length > 0 && (
        <div className="border border-border rounded-card p-3">
          <p className="text-xs font-semibold text-text-secondary mb-1">{FOMC_FEED_ONLY_TITLE}</p>
          <ul className="space-y-1 list-none p-0 m-0">
            {view.feedOnly.map((s) => (
              <li key={s.key} className="text-xs text-text-secondary break-words">
                <span className="font-mono font-tabular">{s.dateText}</span> — {s.title ?? '—'}{' '}
                {s.url && <ExtLink href={s.url}>sur le site de la Fed</ExtLink>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {view.upcoming.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-text-secondary mb-1.5">
            À venir ({view.upcoming.length})
            <span className="font-normal text-text-tertiary"> — la plus lointaine d’abord, dans l’ordre de la Fed</span>
          </p>
          <ul className="flex flex-wrap gap-1.5 list-none p-0 m-0">
            {view.upcoming.map((m) => (
              <li
                key={m.key}
                className="text-xxs border border-border rounded px-2 py-1 text-text-secondary"
                title={m.monthDays ?? undefined}
              >
                <span className="font-mono font-tabular">{m.dateText}</span>
                {m.projections && ' · projections'}
                {m.unscheduled && ' · non programmée'}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <p className="text-xs font-semibold text-text-secondary mb-1.5">Tenues ({view.held.length})</p>
        <ul className="divide-y divide-border list-none p-0 m-0">
          {shown.map((m) => (
            <li key={m.key} className="py-2">
              <MeetingRow
                meeting={m}
                open={selected === m.meetingDate}
                onToggle={() => setSelected(selected === m.meetingDate ? null : m.meetingDate)}
              />
              {selected === m.meetingDate && <Documents meetingDate={m.meetingDate} />}
            </li>
          ))}
        </ul>
        {hidden > 0 && (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="mt-2 text-xs text-text-secondary underline decoration-dotted hover:text-text-primary"
          >
            Afficher les {hidden} autres réunions tenues
          </button>
        )}
      </div>

      <p className="text-xxs text-text-tertiary leading-relaxed">
        Source : {view.citation ?? 'Federal Reserve'} (domaine public).{' '}
        {view.calendarUrl && <ExtLink href={view.calendarUrl}>page du calendrier</ExtLink>}{' '}
        {view.termsUrl && <ExtLink href={view.termsUrl}>conditions d’utilisation</ExtLink>}
      </p>
    </div>
  );
}

function MeetingRow({ meeting: m, open, onToggle }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 min-w-0">
      <div className="min-w-0 sm:w-56 shrink-0">
        <span className="font-mono font-tabular text-sm">{m.dateText}</span>
        {m.monthDays && <span className="text-xxs text-text-tertiary ml-2">{m.monthDays}</span>}
        <div className="text-xxs text-text-tertiary">
          {[m.projections && 'avec projections', m.unscheduled && 'non programmée', m.statementFromFeed && 'communiqué repris du flux']
            .filter(Boolean)
            .join(' · ')}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0 flex-1">
        {m.links.map((l) => (
          <ExtLink key={l.kind} href={l.url}>
            {l.label}
            {l.kind === 'minutes' && m.minutesReleasedText ? ` (publiées le ${m.minutesReleasedText})` : ''}
          </ExtLink>
        ))}
        {m.minutesMissing && <span className="text-xxs text-text-tertiary">minutes : pas encore de lien</span>}
      </div>
      {m.readable && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="self-start sm:self-auto text-xs border border-border rounded px-2 py-1 text-text-secondary hover:bg-bg-hover shrink-0"
        >
          {open ? 'Fermer les textes' : 'Lire les textes'}
        </button>
      )}
    </div>
  );
}

// Exporté pour le rendu de contrôle de la PR ; la page ne le monte qu'au clic.
export function Documents({ meetingDate }) {
  const { data, isLoading, isError } = useFomcDocuments(meetingDate);
  if (isLoading) return <LoadingSkeleton className="h-24 mt-2" />;
  if (isError) return <div className="mt-2"><Notice text={FOMC_DOCS_NETWORK} /></div>;
  const v = fomcDocumentsView(data);
  if (v.state === 'not_found') return <div className="mt-2"><Notice text={v.detail} /></div>;
  if (v.state === 'unavailable') {
    return <div className="mt-2"><Notice text={v.unavailableLabel} code={v.unavailableReason} /></div>;
  }
  if (v.state !== 'ready') return <div className="mt-2"><Notice text={FOMC_MALFORMED} /></div>;

  return (
    <div className="mt-2 space-y-3 border-l border-border pl-3">
      {v.textNote && <p className="text-xxs text-text-tertiary">{v.textNote}</p>}
      <DocBlock doc={v.statement} title="Communiqué" />
      <DocBlock doc={v.minutes} title="Minutes" collapsed />
    </div>
  );
}

function DocBlock({ doc, title, collapsed = false }) {
  const head = (
    <>
      <span className="font-semibold text-text-primary">{title}</span>
      {doc.charsText && <span className="text-text-tertiary"> · {doc.charsText}</span>}
      {doc.releasedText && <span className="text-text-tertiary"> · publiées le {doc.releasedText}</span>}
    </>
  );

  if (!doc.text) {
    return (
      <div className="text-xs">
        <p>{head}</p>
        <p className="text-text-secondary mt-0.5">
          {doc.unavailableLabel ?? 'Texte non servi.'}
          {doc.unavailableReason && !doc.unavailableLabel && (
            <span className="font-mono"> ({doc.unavailableReason})</span>
          )}
        </p>
        {doc.url && <ExtLink href={doc.url}>sur le site de la Fed</ExtLink>}
      </div>
    );
  }

  const body = (
    <>
      {doc.fromFeed && <p className="text-xxs text-text-tertiary mb-1">{FOMC_FROM_FEED}</p>}
      <div lang="en" className="max-h-80 overflow-y-auto text-sm text-text-secondary leading-relaxed break-words bg-bg border border-border rounded p-3">
        {doc.text}
      </div>
      {doc.url && (
        <div className="mt-1">
          <ExtLink href={doc.url}>texte sur le site de la Fed</ExtLink>
        </div>
      )}
    </>
  );

  if (collapsed) {
    return (
      <details className="text-xs">
        <summary className="cursor-pointer">{head}</summary>
        <div className="mt-1.5">{body}</div>
      </details>
    );
  }
  return (
    <div className="text-xs">
      <p className="mb-1">{head}</p>
      {body}
    </div>
  );
}
