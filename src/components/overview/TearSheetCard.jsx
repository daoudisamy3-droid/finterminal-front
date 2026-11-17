import { FileText } from 'lucide-react';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { useTickerTearSheet } from '../../hooks/useTickerTearSheet';
import { tearSheetView } from '../../utils/tearSheet';
import {
  COVERAGE_TEXT,
  PROVENANCE_HINT,
  TEAR_SHEET_TITLE,
  TEAR_SHEET_UNKNOWN,
  TEAR_SHEET_UNREACHABLE,
  TOOLS_UNAVAILABLE_PREFIX,
  UNKNOWN_REASON_PREFIX,
} from './tearSheetLabels';

/**
 * Fiche synthèse (R31-2) : six rubriques, 26 chiffres relus par le back dans
 * huit routes, sans recalcul (`/tear-sheet`, back #331). Pas de note globale
 * ni de couleur de jugement : un chiffre absent montre sa raison servie, et
 * chaque chiffre garde sa provenance au survol.
 *
 * Quatre états, dans l'ordre du dépôt : chargement, refus servi, erreur,
 * contenu.
 */
export default function TearSheetCard({ symbol }) {
  const query = useTickerTearSheet(symbol);
  if (query.isLoading) return <LoadingSkeleton className="h-64" />;
  const view = tearSheetView(query.data, query);

  if (view.state === 'refused') {
    return (
      <Frame>
        <DataUnavailable reason={view.detail ?? TEAR_SHEET_UNKNOWN} />
      </Frame>
    );
  }
  if (view.state !== 'ready') {
    return (
      <Frame>
        <DataUnavailable reason={TEAR_SHEET_UNREACHABLE} />
      </Frame>
    );
  }

  const coverage =
    view.served !== null && view.total !== null ? COVERAGE_TEXT(view.served, view.total) : null;

  return (
    <Frame subtitle={coverage}>
      {view.toolsUnavailable.length > 0 && (
        <p className="text-xs text-text-secondary">
          {TOOLS_UNAVAILABLE_PREFIX}{' '}
          {view.toolsUnavailable
            .map((t) => (t.httpStatus !== null ? `${t.label} (${t.httpStatus})` : t.label))
            .join(', ')}
        </p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-4">
        {view.rubrics.map((r) => (
          <section key={r.key} className="min-w-0">
            <h4 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium mb-1">{r.label}</h4>
            <dl>
              {r.rows.map((row) => (
                <div key={row.key} className="py-1.5 border-b border-border/50 min-w-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-xs text-text-secondary min-w-0">{row.label}</dt>
                    <dd
                      className={`text-sm text-right font-mono font-tabular ${
                        row.served ? 'text-text-primary' : 'text-text-tertiary'
                      }`}
                      title={row.provenance ?? undefined}
                    >
                      {row.served ? row.text : '—'}
                    </dd>
                  </div>
                  {!row.served && (
                    <p className="text-xxs text-text-tertiary leading-relaxed mt-0.5">
                      {row.reasonText ?? (
                        <>
                          {UNKNOWN_REASON_PREFIX} <span className="font-mono">{row.reasonCode ?? '—'}</span>
                        </>
                      )}
                      {row.toolDetail && <> {row.toolDetail}</>}
                    </p>
                  )}
                  {row.notes.length > 0 && (
                    <p className="text-xxs text-text-tertiary leading-relaxed mt-0.5">{row.notes.join(' · ')}</p>
                  )}
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      {view.notice && <p className="text-xxs text-text-tertiary leading-relaxed">{view.notice}</p>}
      <p className="text-xxs text-text-tertiary">{PROVENANCE_HINT}</p>
    </Frame>
  );
}

function Frame({ subtitle, children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <FileText size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{TEAR_SHEET_TITLE}</h3>
        {subtitle && <span className="text-xxs text-text-tertiary font-mono">· {subtitle}</span>}
      </div>
      {children}
    </div>
  );
}
