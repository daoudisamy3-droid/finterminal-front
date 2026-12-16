import { Vote } from 'lucide-react';
import { formatNumber, formatPercent } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import { withGroupHeaders } from '../../utils/meetingVotes';
import {
  COLUMN_LABELS,
  FILING_LINE,
  FREQUENCY_LABELS,
  FREQUENCY_TITLE,
  GROUP_NONE,
  GROUP_PREFIX,
  LABEL_COLUMN,
  LABEL_FROM_TEXT,
  LABEL_NULL,
  LINK_DOCUMENT,
  LINK_INDEX,
  PCT_NOTE,
  reasonSentence,
  RESULTS_COUNT,
  ROWS_NOT_READ,
  TABLES_NOT_READ,
  TABLES_ONLY,
  UNKNOWN_REASON,
  VOTES_INTRO,
  VOTES_TITLE,
} from './meetingVotesLabels';

/**
 * Résultats des votes en assemblée (R43-2), sur le bloc `meeting_votes` que le
 * back #530 ajoute à `/governance`. Aucune requête de plus : la vue arrive
 * avec le reste de l'onglet (`data.meetingVotes`, `meetingVotesView`).
 *
 * Recopie, jamais jugement : une ligne par résultat dans l'ordre servi, voix
 * telles que publiées, pourcentage seulement s'il est publié, aucune issue,
 * aucune teinte. Un corps d'avant #530 (`served: false`) ne rend rien.
 */
export default function MeetingVotesBlock({ votes }) {
  if (!votes?.served) return null;

  const { filing, reason, reasonKnown, results, frequency } = votes;
  const hasContent = results.length > 0 || frequency.length > 0;

  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Vote size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-sm font-semibold text-text-primary">{VOTES_TITLE}</h3>
      </div>
      <p className="text-xs text-text-secondary leading-relaxed">{VOTES_INTRO}</p>

      {filing && <FilingLine filing={filing} />}

      {reason !== null && (
        <p className="text-sm text-text-secondary">
          {reasonKnown ? (
            reasonSentence(votes)
          ) : (
            <>
              {UNKNOWN_REASON} <span className="font-mono">{reason}</span>
            </>
          )}
        </p>
      )}

      {hasContent && <VotesContent votes={votes} />}

      {/* Hors de la liste : ce qui a été refusé se dit aussi quand elle est vide. */}
      {votes.tablesNotRead > 0 && (
        <p className="text-xxs text-text-tertiary">{TABLES_NOT_READ(votes.tablesNotRead)}</p>
      )}
      {votes.rowsNotRead > 0 && <p className="text-xxs text-text-tertiary">{ROWS_NOT_READ(votes.rowsNotRead)}</p>}
    </div>
  );
}

function FilingLine({ filing }) {
  return (
    <p className="text-xxs text-text-tertiary flex flex-wrap gap-x-3 gap-y-1">
      <span title={filing.accessionNumber ?? undefined}>
        {FILING_LINE(filing.form, filing.filingDate ? formatDateShort(filing.filingDate) : '—')}
      </span>
      {filing.documentUrl && (
        <a href={filing.documentUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-text-secondary">
          {LINK_DOCUMENT}
        </a>
      )}
      {filing.edgarUrl && (
        <a href={filing.edgarUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-text-secondary">
          {LINK_INDEX}
        </a>
      )}
    </p>
  );
}

function cell(column, value) {
  if (column === 'pct_published') return formatPercent(value, { alreadyPercent: true, withSign: false });
  return formatNumber(value, 0);
}

function VotesContent({ votes }) {
  const { results, resultsTotal, frequency, columns, frequencyColumns, tablesOnly, note } = votes;
  const rows = withGroupHeaders(results);

  return (
    <>
      {tablesOnly === true && <p className="text-xs text-text-secondary leading-relaxed">{TABLES_ONLY}</p>}

      {results.length > 0 && (
        <section className="space-y-2">
          <p className="text-xxs text-text-tertiary">{RESULTS_COUNT(results.length, resultsTotal)}</p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-text-tertiary text-xxs uppercase tracking-wider">
                  <th className="py-1.5 pr-3 font-medium text-left">{LABEL_COLUMN}</th>
                  {columns.map((c) => (
                    <th key={c} className="py-1.5 pl-3 font-medium text-right">
                      {COLUMN_LABELS[c] ?? c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) =>
                  r.kind === 'group' ? (
                    <tr key={r.key} className="border-t border-border/40">
                      <td colSpan={columns.length + 1} className="pt-3 pb-1 text-xxs uppercase tracking-wider text-text-tertiary">
                        {r.group !== null ? `${GROUP_PREFIX} ${r.group}` : GROUP_NONE}
                      </td>
                    </tr>
                  ) : (
                    <tr key={r.key} className="border-t border-border/40 align-top">
                      <td className="py-1.5 pr-3">
                        {r.label !== null ? (
                          <span className="text-text-primary">{r.label}</span>
                        ) : (
                          <span className="text-text-tertiary">{LABEL_NULL}</span>
                        )}
                        {r.label !== null && r.labelSource === 'text_before_table' && (
                          <span className="block text-xxs text-text-tertiary">{LABEL_FROM_TEXT}</span>
                        )}
                      </td>
                      {columns.map((c) => (
                        <td key={c} className="py-1.5 pl-3 text-right font-mono font-tabular text-text-primary whitespace-nowrap">
                          {cell(c, r[c])}
                        </td>
                      ))}
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
          {columns.includes('pct_published') && <p className="text-xxs text-text-tertiary">{PCT_NOTE}</p>}
        </section>
      )}

      {frequency.length > 0 && (
        <section className="space-y-2">
          <h4 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{FREQUENCY_TITLE}</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-text-tertiary text-xxs uppercase tracking-wider">
                  <th className="py-1.5 pr-3 font-medium text-left">{LABEL_COLUMN}</th>
                  {frequencyColumns.map((c) => (
                    <th key={c} className="py-1.5 pl-3 font-medium text-right">
                      {FREQUENCY_LABELS[c] ?? c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {frequency.map((r) => (
                  <tr key={r.key} className="border-t border-border/40 align-top">
                    <td className={`py-1.5 pr-3 ${r.label !== null ? 'text-text-primary' : 'text-text-tertiary'}`}>
                      {r.label ?? LABEL_NULL}
                    </td>
                    {frequencyColumns.map((c) => (
                      <td key={c} className="py-1.5 pl-3 text-right font-mono font-tabular text-text-primary whitespace-nowrap">
                        {formatNumber(r[c], 0)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {note && <p className="text-xxs text-text-tertiary leading-relaxed">{note}</p>}
    </>
  );
}
