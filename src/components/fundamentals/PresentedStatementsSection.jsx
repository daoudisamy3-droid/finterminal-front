/**
 * États tels que l'émetteur les présente, une colonne par dépôt annuel — R34-2.
 *
 * Rendu seul : la logique vit dans `src/utils/presentedStatements.js`, vérifiée
 * par `npm run check:presented-statements`. Aucune valeur recalculée ni
 * retournée, aucune devise devinée, aucune couleur de jugement.
 */

import { useState } from 'react';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import CoverageRefusal from '../coverage/CoverageRefusal';
import { absenceLine, headerLine, staleLine, statementView } from '../../utils/presentedStatements';
import { COMPUTED_LEGEND, COMPUTED_MARK, STATEMENTS } from './presentedStatementsLabels';

const TITLE = 'Comptes tels que publiés';

export default function PresentedStatementsSection({ result }) {
  const { data, isLoading, isError } = result;
  const [selected, setSelected] = useState(STATEMENTS[0].key);

  if (isLoading) return <LoadingSkeleton className="h-64" />;
  if (data?.unavailable) return <CoverageRefusal view={data.refusal} title={TITLE} />;
  if (isError || !data) {
    return <DataUnavailable reason="États tels que publiés non lus pour ce ticker" />;
  }
  if (!data.available) {
    return (
      <Shell>
        <p className="text-xs text-text-secondary leading-relaxed">{absenceLine(data)}</p>
      </Shell>
    );
  }

  const view = statementView(data, selected);
  const stale = staleLine(data);

  return (
    <Shell>
      <div className="space-y-1 text-xxs text-text-secondary leading-relaxed">
        <p>{headerLine(data)}</p>
        {stale && <p>{stale}</p>}
        {view.rows.some((r) => r.cells?.some((c) => c.computed)) && <p>{COMPUTED_LEGEND}</p>}
      </div>
      <div className="flex flex-wrap gap-1" role="group" aria-label="État affiché">
        {STATEMENTS.map((s) => (
          <button
            key={s.key}
            type="button"
            aria-pressed={s.key === selected}
            onClick={() => setSelected(s.key)}
            className={`text-xs px-3 py-1 rounded border border-border ${
              s.key === selected ? 'bg-bg text-text-primary font-semibold' : 'text-text-secondary'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
      {view.columns.length === 0 ? (
        <p className="text-xs text-text-secondary">Aucun exercice lisible pour cet état.</p>
      ) : (
        <>
          <p className="text-xxs text-text-secondary">{view.currencyLine}</p>
          <StatementTable view={view} />
        </>
      )}
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <section className="bg-bg-card border border-border rounded-card p-4 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-text-primary">{TITLE}</h3>
        <p className="text-xxs text-text-tertiary mt-0.5 leading-relaxed">
          Les lignes et les libellés de l'émetteur, dans la langue du dépôt, sur ses derniers
          rapports annuels. Montants et monnaie lus dans les dépôts, sans conversion. Quand un
          exercice est repris par un rapport plus récent, c'est le chiffre récent qui est écrit.
        </p>
      </div>
      {children}
    </section>
  );
}

function StatementTable({ view }) {
  return (
    <div className="overflow-x-auto -mx-1 px-1">
      <table className="w-full text-xs min-w-[44rem]">
        <thead>
          <tr className="text-text-tertiary text-xxs uppercase tracking-wider">
            <th className="text-left font-normal py-1.5 pr-3">Exercice clos le</th>
            {view.columns.map((c) => (
              <th
                key={c.key}
                className="text-right font-normal py-1.5 px-3 whitespace-nowrap"
                title={`Rapport déposé le ${c.filed} (${c.accession})`}
              >
                {c.end}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {view.rows.map((row, index) => (
            <Line key={`${row.concept}-${index}`} row={row} columns={view.columns.length} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

const indent = (level) => ({ paddingLeft: `${Math.min(level, 6) * 0.5}rem` });

function Line({ row, columns }) {
  if (row.heading) {
    return (
      <tr data-concept={row.concept} className="border-t border-border">
        <td colSpan={columns + 1} className="py-1.5 font-semibold text-text-primary">
          <div style={indent(row.level)}>{row.label}</div>
        </td>
      </tr>
    );
  }
  return (
    <tr data-concept={row.concept} className="border-t border-border align-top">
      <td className="py-1.5 pr-3 text-text-secondary">
        <div style={indent(row.level)} className={row.total ? 'font-semibold' : undefined}>
          <span title={row.concept}>{row.label}</span>
          {row.unitNote && <Note>{row.unitNote}</Note>}
          {row.deducted && <Note>présentée en déduction</Note>}
          {row.recodedAs.length > 0 && (
            <Note title={row.recodedAs.join(', ')}>
              même libellé sous un autre code : les deux lignes restent séparées
            </Note>
          )}
          {row.signFlipDates.length > 0 && (
            <Note>
              signe publié différent d’un dépôt à l’autre (clos le {row.signFlipDates.join(', ')})
            </Note>
          )}
        </div>
      </td>
      {row.cells.map((cell) => (
        <td key={cell.key} className="py-1.5 px-3 text-right whitespace-nowrap">
          <span className="font-mono font-tabular text-text-primary" title={cell.origin ?? undefined}>
            {cell.text}
          </span>
          {cell.unit && <span className="block text-xxs text-text-tertiary">{cell.unit}</span>}
          {cell.computed && (
            <span className="block text-xxs text-text-tertiary">{COMPUTED_MARK}</span>
          )}
          {cell.restated && (
            <span className="block text-xxs text-text-tertiary" title={cell.restated.source}>
              retraité · publié d’abord <span className="font-mono font-tabular">{cell.restated.first}</span>
            </span>
          )}
        </td>
      ))}
    </tr>
  );
}

function Note({ children, title }) {
  return (
    <span className="block text-xxs text-text-tertiary font-normal" title={title}>
      {children}
    </span>
  );
}
