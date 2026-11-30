/**
 * Chiffre d'affaires par segment et par zone, tel que publié — R35-2.
 *
 * Rendu seul : la logique vit dans `src/utils/revenueSegments.js`, vérifiée par
 * `npm run check:revenue-segments`. Aucune somme, aucune part, aucune
 * conversion, aucune couleur de jugement.
 */

import { DataUnavailable, LoadingSkeleton } from '../ui';
import CoverageRefusal from '../coverage/CoverageRefusal';
import {
  absenceLine,
  groupsView,
  headerLine,
  notListedLine,
  staleLine,
  yearLabel,
} from '../../utils/revenueSegments';
import { LABEL_NOTE, NO_SUM_NOTE } from './revenueSegmentsLabels';

const TITLE = 'Chiffre d’affaires par segment et par zone';

export default function RevenueSegmentsSection({ result, selection, onSelect }) {
  const { data, isLoading, isError, isPlaceholderData } = result;
  const chosen = Boolean(selection.fiscalYearEnd || selection.all);

  if (isLoading) return <LoadingSkeleton className="h-64" />;
  if (data?.unavailable) return <CoverageRefusal view={data.refusal} title={TITLE} />;
  if (isError || !data) {
    return (
      <div className="space-y-2">
        <DataUnavailable reason="Découpage du chiffre d’affaires non lu pour ce ticker" />
        {chosen && (
          <Choice onClick={() => onSelect({ fiscalYearEnd: null, all: false })}>
            Revenir au dernier exercice
          </Choice>
        )}
      </div>
    );
  }
  if (!data.available) {
    return (
      <Shell>
        <p className="text-xs text-text-secondary leading-relaxed">{absenceLine(data)}</p>
      </Shell>
    );
  }

  const stale = staleLine(data);
  const header = (
    <div className="space-y-1 text-xxs text-text-secondary leading-relaxed">
      <p>{headerLine(data)}</p>
      {stale && <p>{stale}</p>}
    </div>
  );

  // Un zéro LU : le dépôt ne découpe pas son chiffre d'affaires.
  if (data.covered === false) {
    return (
      <Shell>
        {header}
        <p className="text-xs text-text-secondary leading-relaxed">
          {data.detail ?? 'Dépôt lu, aucun découpage.'}
        </p>
      </Shell>
    );
  }

  const groups = groupsView(data);
  const notListed = notListedLine(data);

  return (
    <Shell>
      {header}
      <p className="text-xxs text-text-secondary leading-relaxed">{NO_SUM_NOTE}</p>
      {data.years.length > 1 && (
        <div className="flex flex-wrap gap-1" role="group" aria-label="Exercice affiché">
          {data.years.map((end, index) => {
            const value = index === 0 ? null : end;
            const pressed = selection.fiscalYearEnd === value;
            return (
              <Choice
                key={end}
                pressed={pressed}
                onClick={() => onSelect({ ...selection, fiscalYearEnd: value })}
              >
                {yearLabel(end)}
              </Choice>
            );
          })}
        </div>
      )}
      {isPlaceholderData && (
        <p className="text-xxs text-text-tertiary" role="status">
          Lecture en cours… les chiffres affichés sont encore ceux d’avant.
        </p>
      )}
      {groups.length === 0 ? (
        <p className="text-xs text-text-secondary">Aucune ligne affichée pour cet exercice.</p>
      ) : (
        groups.map((group) => <Group key={group.key} group={group} />)
      )}
      <div className="flex flex-wrap items-center gap-2">
        {notListed && (
          <>
            <p className="text-xxs text-text-secondary">{notListed}</p>
            <Choice onClick={() => onSelect({ ...selection, all: true })}>Tout afficher</Choice>
          </>
        )}
        {selection.all && !notListed && (
          <Choice onClick={() => onSelect({ ...selection, all: false })}>
            Revenir à la liste courte
          </Choice>
        )}
      </div>
      <p className="text-xxs text-text-tertiary leading-relaxed">{LABEL_NOTE}</p>
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <section className="bg-bg-card border border-border rounded-card p-4 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-text-primary">{TITLE}</h3>
        <p className="text-xxs text-text-tertiary mt-0.5 leading-relaxed">
          D’où vient le chiffre d’affaires, tel que la société l’écrit dans son dernier rapport
          annuel déposé à la SEC.
        </p>
      </div>
      {children}
    </section>
  );
}

function Choice({ children, onClick, pressed }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`text-xs px-3 py-1 rounded border border-border ${
        pressed ? 'bg-bg text-text-primary font-semibold' : 'text-text-secondary'
      }`}
    >
      {children}
    </button>
  );
}

function Group({ group }) {
  return (
    <div data-group={group.key}>
      <h4 className="text-xs font-semibold text-text-primary mb-1" title={group.concept ?? undefined}>
        {group.title}
      </h4>
      <div className="overflow-x-auto -mx-1 px-1">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-text-tertiary text-xxs uppercase tracking-wider">
              {group.columns.map((c) => (
                <th key={c.axis} className="text-left font-normal py-1.5 pr-3" title={c.axis}>
                  {c.label}
                </th>
              ))}
              <th className="text-right font-normal py-1.5 pl-3">Chiffre d’affaires</th>
            </tr>
          </thead>
          <tbody>
            {group.rows.map((row, index) => (
              <tr key={index} className="border-t border-border align-top">
                {row.members.map((m, i) => (
                  <td key={group.columns[i].axis} className="py-1.5 pr-3 text-text-secondary">
                    <span className="block">{m.label ?? 'Nom non lisible'}</span>
                    <span className="block text-xxs text-text-tertiary font-mono break-all">
                      {m.member}
                    </span>
                  </td>
                ))}
                <td className="py-1.5 pl-3 text-right whitespace-nowrap">
                  <span className="font-mono font-tabular text-text-primary" title={row.exact ?? undefined}>
                    {row.amount}
                  </span>
                  {group.showConcept && (
                    <span className="block text-xxs text-text-tertiary">{row.concept}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
