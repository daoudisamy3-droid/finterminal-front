import { Shield } from 'lucide-react';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import CoverageRefusal from '../coverage/CoverageRefusal';
import { solvencyView } from '../../utils/solvency';
import {
  CURRENT_DEBT_LABEL,
  QUALITY_EMPTY,
  QUALITY_UNREACHABLE,
  SOLVENCY_SOURCE_NOTE,
  SOLVENCY_TITLE,
} from './solvencyLabels';

/**
 * Solidité financière sur les comptes publiés (R3-2) : couverture des
 * intérêts, dette nette et brute / EBITDA, ROIC — dernier exercice de
 * `/quality`. Quatre états, dans l'ordre du dépôt : chargement, refus servi
 * (AVANT l'erreur : une limite de couverture n'est pas une panne), erreur,
 * contenu. Aucune couleur de jugement : la valeur, sa formule, son statut.
 */
export default function SolvencyBlock({ query }) {
  const { data, isLoading, isError } = query;
  if (isLoading) return <LoadingSkeleton className="h-56" />;

  const view = solvencyView(data);
  if (view?.state === 'unavailable') {
    return <CoverageRefusal view={view} title={SOLVENCY_TITLE} />;
  }
  if (isError || !view) {
    return (
      <Frame>
        <DataUnavailable reason={QUALITY_UNREACHABLE} />
      </Frame>
    );
  }
  if (view.state === 'empty') {
    return (
      <Frame>
        <p className="text-xs text-text-secondary">{QUALITY_EMPTY}</p>
      </Frame>
    );
  }

  return (
    <Frame
      subtitle={`Exercice ${view.fiscalYear ?? '—'}${
        view.periodEndText ? `, clos le ${view.periodEndText}` : ''
      }${view.currency ? ` · montants en ${view.currency}` : ''}`}
    >
      {view.notApplicable && view.notApplicableText && (
        <p className="text-xs text-text-secondary leading-relaxed border border-border rounded-card bg-bg-hover px-3 py-2">
          {view.notApplicableText}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
        {[...view.rows, view.roic].map((r) => (
          <Measure key={r.key} row={r} />
        ))}
      </div>

      {!view.notApplicable && (
        <div className="space-y-1 text-xs text-text-secondary">
          <p>
            {view.amounts.map((a, i) => (
              <span key={a.key}>
                {i > 0 && ' · '}
                {a.label} <span className="font-mono font-tabular text-text-primary">{a.text}</span>
              </span>
            ))}
          </p>
          {view.debt.text && (
            <p>
              {CURRENT_DEBT_LABEL} : {view.debt.text}
            </p>
          )}
        </div>
      )}

      <p className="text-xxs text-text-tertiary">
        {SOLVENCY_SOURCE_NOTE}
        {view.sourceLine ? ` Source : ${view.sourceLine}.` : ''}
      </p>
    </Frame>
  );
}

function Frame({ subtitle, children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Shield size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">
          {SOLVENCY_TITLE}
        </h3>
        {subtitle && <span className="text-xxs text-text-tertiary">· {subtitle}</span>}
      </div>
      {children}
    </div>
  );
}

function Measure({ row }) {
  return (
    <div className="py-2 border-b border-border/50 min-w-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs text-text-secondary">{row.label}</span>
        <span className="font-mono font-tabular text-sm text-text-primary" title={row.full ?? undefined}>
          {row.text}
        </span>
      </div>
      {row.formula && <p className="text-xxs text-text-tertiary font-mono break-words">{row.formula}</p>}
      {!row.shown && (
        <p className="text-xxs text-text-tertiary">
          {row.statusText ? `${row.statusText}` : ''}
          {row.statusText && row.absenceText ? ' — ' : ''}
          {row.absenceText ?? ''}
        </p>
      )}
      {row.note && <p className="text-xxs text-text-tertiary">{row.note}</p>}
    </div>
  );
}
