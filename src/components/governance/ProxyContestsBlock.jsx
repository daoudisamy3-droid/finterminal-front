import { Users } from 'lucide-react';
import { formatNumber } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import {
  BY_ISSUER,
  COLUMNS,
  CONTESTS_INTRO,
  CONTESTS_TITLE,
  COUNT_TEXT,
  FILER_UNNAMED,
  STALE_TEXT,
  TRUNCATED_TEXT,
  UNREAD_TEXT,
  UNREAD_UNKNOWN,
  ZERO_TEXT,
} from './proxyContestsLabels';

const day = (value) => (value ? formatDateShort(value) : '—');

/**
 * Courses aux procurations (R42-3). Aucune requête de plus : la vue arrive avec
 * le reste de l'onglet (`data.contests`, `proxyContestsView`). Chargement et
 * erreur sont ceux de l'onglet ; ici les trois états de la donnée : des dépôts,
 * un zéro relu et daté, ou un titre non relu.
 */
export default function ProxyContestsBlock({ contests }) {
  if (!contests?.served) return null;

  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-3">
      <div className="flex items-center gap-2">
        <Users size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-sm font-semibold text-text-primary">{CONTESTS_TITLE}</h3>
      </div>
      <p className="text-xs text-text-secondary leading-relaxed">{CONTESTS_INTRO}</p>

      {contests.state === 'unread' ? (
        <p className="text-sm text-text-secondary">
          {contests.reasonKnown ? UNREAD_TEXT[contests.reason] : UNREAD_UNKNOWN}
          {!contests.reasonKnown && contests.reason && <span className="font-mono"> {contests.reason}</span>}
        </p>
      ) : (
        <>
          <p className="text-sm text-text-primary">
            {contests.state === 'zero'
              ? ZERO_TEXT(day(contests.windowStart), day(contests.checkedOn))
              : COUNT_TEXT(formatNumber(contests.total, 0), day(contests.windowStart), day(contests.checkedOn))}
          </p>
          {contests.stale && (
            <p className="text-xs text-text-secondary">
              {STALE_TEXT(formatNumber(contests.checkedAgeDays, 0), formatNumber(contests.staleAfterDays, 0))}
            </p>
          )}
          {contests.state === 'filings' && <Filings contests={contests} />}
        </>
      )}
    </div>
  );
}

function Filings({ contests }) {
  const { byForm, filings, truncated, total } = contests;
  return (
    <>
      <p className="text-xxs text-text-tertiary flex flex-wrap gap-x-3 gap-y-1">
        {byForm.map((f) => (
          <span key={f.form}>
            {f.form} : {formatNumber(f.count, 0)}
          </span>
        ))}
      </p>
      {truncated && (
        <p className="text-xxs text-text-tertiary">
          {TRUNCATED_TEXT(formatNumber(filings.length, 0), formatNumber(total, 0))}
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-text-tertiary text-xxs uppercase tracking-wider">
              {COLUMNS.map((c) => (
                <th key={c} className="py-1.5 pr-3 font-medium text-left">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filings.map((f) => (
              <tr key={f.key} className="border-t border-border/40 align-top">
                <td className="py-1.5 pr-3 font-mono font-tabular text-text-primary whitespace-nowrap">{day(f.filingDate)}</td>
                <td className="py-1.5 pr-3 font-mono text-text-primary whitespace-nowrap">{f.form ?? '—'}</td>
                <td className="py-1.5 text-text-primary">
                  {f.filers.length > 0 ? f.filers.map((p) => p.name ?? FILER_UNNAMED(p.cik)).join(' · ') : '—'}
                  {f.byIssuer && <span className="text-text-tertiary"> ({BY_ISSUER})</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
