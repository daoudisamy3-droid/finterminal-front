import { DataUnavailable, LoadingSkeleton } from '../../ui';
import { useDividendsCalendar } from '../../../hooks/useDividendsCalendar';
import { calendarView } from '../../../utils/dividendsCalendar';

/**
 * Dividendes à venir des lignes ouvertes (F2-c). Des dates annoncées par une
 * source, jamais un revenu promis : aucun montant, aucune somme, ordre servi.
 * Monté au défilement : `enabled` vient de la `LazySection` qui l'enveloppe.
 */
export default function DividendsCalendarCard({ enabled = true }) {
  const query = useDividendsCalendar({ enabled });
  const view = calendarView(query.data, { isLoading: !enabled || query.isLoading, isError: query.isError });

  if (view.state === 'loading') return <LoadingSkeleton className="h-40" />;
  if (view.state === 'failed') return <DataUnavailable reason="Impossible de charger le calendrier des dividendes" />;
  if (view.state === 'malformed') return <DataUnavailable reason="Réponse du calendrier illisible" />;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3" data-testid="dividends-calendar">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary">Dividendes à venir</div>
      {view.state === 'empty' ? (
        <p className="text-sm text-text-secondary">Aucune ligne ouverte : aucun calendrier à lire.</p>
      ) : (
        <>
          <p className="text-xs text-text-secondary">
            {view.count} ligne{view.count > 1 ? 's' : ''} ouverte{view.count > 1 ? 's' : ''}
            {view.upcomingCount !== null && (
              <> · {view.upcomingCount} détachement{view.upcomingCount > 1 ? 's' : ''} à venir</>
            )}
            . Des dates annoncées par la source, pas des sommes touchées ; aucun montant n’est servi.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xxs uppercase tracking-wider text-text-tertiary text-left">
                  <th className="py-1 pr-4 font-medium">Titre</th>
                  <th className="py-1 pr-4 font-medium">Situation</th>
                  <th className="py-1 pr-4 font-medium">Détachement</th>
                  <th className="py-1 font-medium">Paiement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {view.rows.map((r) => (
                  <tr key={r.ticker} className="align-top">
                    <td className="py-1.5 pr-4">
                      <span className="font-mono text-text-primary">{r.ticker}</span>
                      {r.quoteShown && <span className="text-xxs text-text-tertiary"> coté {r.quoteShown}</span>}
                      {r.shared && (
                        <div className="text-xxs text-text-tertiary">même cotation qu’une autre ligne : une seule date, pas deux dividendes</div>
                      )}
                    </td>
                    <td className="py-1.5 pr-4 text-text-secondary">{r.timingLabel}</td>
                    <td className="py-1.5 pr-4 font-mono font-tabular text-text-primary">
                      {r.exDate ?? '—'}
                      {r.exWhen && <span className="font-sans text-xxs text-text-tertiary"> {r.exWhen}</span>}
                    </td>
                    <td className="py-1.5 font-mono font-tabular text-text-primary">
                      {r.payDate ?? '—'}
                      {r.payWhen && <span className="font-sans text-xxs text-text-tertiary"> {r.payWhen}</span>}
                      {!r.payDate && r.timing && <div className="font-sans text-xxs text-text-tertiary">{r.payReason}</div>}
                      {r.pairInverted && (
                        <div className="font-sans text-xxs text-text-tertiary">paiement servi avant le détachement : les deux dates ne décrivent pas le même versement</div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {view.note && (
        <details className="text-xxs text-text-tertiary">
          <summary className="cursor-pointer">Lire la note de la source</summary>
          <p className="mt-1">{view.note}</p>
        </details>
      )}
      <div className="text-xxs text-text-tertiary">Calendrier au {view.asOf}.</div>
    </div>
  );
}
