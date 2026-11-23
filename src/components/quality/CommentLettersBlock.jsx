import { useMemo, useState } from 'react';
import { Mail } from 'lucide-react';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import CoverageRefusal from '../coverage/CoverageRefusal';
import { useTickerCommentLetters } from '../../hooks/useTickerCommentLetters';
import { commentLettersView } from '../../utils/commentLetters';
import { formatDateShort } from '../../utils/date';
import {
  AGE_TEXT,
  COMPLETE_NOTE,
  COMPLETENESS_UNKNOWN_NOTE,
  EMPTY_NO_WINDOW,
  EMPTY_WINDOW,
  FAILED_REASON,
  INCOMPLETE_NOTE,
  INTRO,
  LATEST_LABEL,
  LETTERS_TITLE,
  LINK_TEXT,
  MALFORMED_REASON,
  PUBLICATION_NOTE,
  SHOW_MORE,
  TOTAL_LABEL,
  UNKNOWN_FORM,
  VISIBLE_LETTERS,
  WINDOW_LABEL,
} from './commentLettersLabels';

/**
 * Lettres de commentaires de la SEC (R39-2), sur `/comment-letters` (back
 * #350). Sa propre requête : un refus ou une panne de ce bloc n'enlève aucun
 * score de l'onglet.
 *
 * Des lignes datées, jamais des échanges, et aucune qualification. Le cas
 * courant est un bloc vide (rien depuis 708 jours sur tout le panel de la
 * Phase 0) : il se lit « rien dans la fenêtre lue depuis <date> », jamais
 * « rien à signaler » — l'index est une fenêtre, pas l'histoire entière.
 *
 * Cinq états : chargement → refus hors US (phrase du serveur, avant l'erreur)
 * → erreur → corps sans liste → contenu.
 */
export default function CommentLettersBlock({ symbol }) {
  const query = useTickerCommentLetters(symbol);
  const view = useMemo(
    () => commentLettersView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );

  if (view.state === 'pending') {
    return (
      <Frame>
        <LoadingSkeleton className="h-24" />
      </Frame>
    );
  }
  if (view.state === 'refused') {
    return <CoverageRefusal view={view} title={LETTERS_TITLE} />;
  }
  if (view.state === 'failed') {
    return (
      <Frame>
        <DataUnavailable reason={FAILED_REASON} />
      </Frame>
    );
  }
  if (view.state === 'malformed') {
    return (
      <Frame>
        <DataUnavailable reason={MALFORMED_REASON} />
      </Frame>
    );
  }

  const w = view.window;
  const windowText = w.from && w.to ? WINDOW_LABEL(formatDateShort(w.from), formatDateShort(w.to)) : null;
  const completeness =
    w.complete === true
      ? COMPLETE_NOTE
      : w.complete === false
        ? INCOMPLETE_NOTE(w.extraPages ?? '—', w.extraFilings ?? '—')
        : COMPLETENESS_UNKNOWN_NOTE;

  return (
    <Frame subtitle={windowText}>
      <p className="text-xs text-text-secondary leading-relaxed">{INTRO}</p>

      {view.empty ? (
        <p className="text-sm text-text-primary">
          {w.from ? EMPTY_WINDOW(formatDateShort(w.from)) : EMPTY_NO_WINDOW}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {view.counts.map((c) => (
              <div key={c.form} className="border border-border/50 rounded-card p-3 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs text-text-secondary">{c.label}</span>
                  <span className="text-sm text-text-primary font-mono font-tabular">{c.count ?? '—'}</span>
                </div>
                <p className="text-xxs text-text-tertiary leading-relaxed">{c.note}</p>
              </div>
            ))}
            <div className="border border-border/50 rounded-card p-3 space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs text-text-secondary">{TOTAL_LABEL}</span>
                <span className="text-sm text-text-primary font-mono font-tabular">{view.total ?? '—'}</span>
              </div>
              <p className="text-xxs text-text-tertiary">
                {LATEST_LABEL} :{' '}
                <span className="font-mono font-tabular">
                  {view.latestFilingDate ? formatDateShort(view.latestFilingDate) : '—'}
                </span>
                {view.latestAgeDays !== null && <> ({AGE_TEXT(view.latestAgeDays)})</>}
              </p>
            </div>
          </div>
          <LetterList letters={view.letters} />
        </>
      )}

      <p className="text-xxs text-text-tertiary leading-relaxed">{completeness}</p>
      <p className="text-xxs text-text-tertiary leading-relaxed">{PUBLICATION_NOTE}</p>
    </Frame>
  );
}

function LetterList({ letters }) {
  const [open, setOpen] = useState(false);
  const shown = open ? letters : letters.slice(0, VISIBLE_LETTERS);
  const hidden = letters.length - shown.length;
  return (
    <div className="space-y-2">
      <ul className="divide-y divide-border/40" aria-label={LETTERS_TITLE}>
        {shown.map((l) => (
          <li key={l.key} className="py-1 flex items-baseline gap-3 flex-wrap text-xs">
            <span className="font-mono font-tabular text-text-primary">
              {l.filingDate ? formatDateShort(l.filingDate) : '—'}
            </span>
            {l.formLabel ? (
              <span className="text-text-secondary">{l.formLabel}</span>
            ) : (
              <span className="text-text-tertiary">
                {UNKNOWN_FORM} <span className="font-mono">{l.form ?? '—'}</span>
              </span>
            )}
            {l.url ? (
              <a
                href={l.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-text-secondary underline hover:text-text-primary"
              >
                {LINK_TEXT}
                {l.accession && <span className="font-mono"> · {l.accession}</span>}
              </a>
            ) : (
              l.accession && <span className="font-mono text-text-tertiary">{l.accession}</span>
            )}
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="text-xxs text-text-secondary underline hover:text-text-primary"
        >
          {SHOW_MORE(hidden)}
        </button>
      )}
    </div>
  );
}

function Frame({ subtitle, children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Mail size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{LETTERS_TITLE}</h3>
        {subtitle && <span className="text-xxs text-text-tertiary font-mono">· {subtitle}</span>}
      </div>
      {children}
    </div>
  );
}
