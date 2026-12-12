import { DataUnavailable } from '../ui';
import { debtMaturitiesView } from '../../utils/debtMaturities';
import * as L from './debtMaturitiesLabels';

/**
 * Échéancier de la dette (F116). Lit la réponse de l'historique long, déjà
 * chargée par la vue : chargement, refus et panne sont tenus au-dessus.
 */
export default function DebtMaturitiesCard({ block, debtByYear }) {
  const view = debtMaturitiesView(block, debtByYear);

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <h3 className="text-sm font-semibold text-text-primary">{L.TITLE}</h3>
      {view.state === 'absent' && <DataUnavailable reason={view.reason} />}
      {view.state === 'none' && <p className="text-sm text-text-secondary leading-relaxed">{view.reason}</p>}
      {view.state === 'content' && <Content view={view} />}
    </div>
  );
}

function Content({ view }) {
  return (
    <>
      <p className="text-xs text-text-secondary leading-relaxed">{L.INTRO(view.end)}</p>
      {view.lagYears > 0 && (
        <p className="text-sm text-text-primary">
          {L.LAG(view.lagYears, view.latestEnd)}
          {view.latestDebt && ` ${L.LATEST_DEBT(view.latestEnd, view.latestDebt)}`}
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full max-w-lg text-xs">
          <thead>
            <tr className="text-left text-text-tertiary border-b border-border">
              <th className="py-1 pr-4 font-medium">{L.PERIOD_HEADER}</th>
              <th className="py-1 pr-4 font-medium">{L.UNTIL_HEADER}</th>
              <th className="py-1 font-medium text-right">{L.AMOUNT_HEADER}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {view.rows.map((r) => (
              <tr key={r.key}>
                <td className="py-1 pr-4 text-text-secondary">{r.label}</td>
                <td className="py-1 pr-4 font-mono font-tabular text-text-secondary">{r.until ?? '—'}</td>
                <td className="py-1 font-mono font-tabular text-text-primary text-right">{r.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-1 text-xxs text-text-tertiary leading-relaxed">
        {L.FAMILY[view.family] && <p>{L.FAMILY[view.family]}</p>}
        <p>{L.FILED(view.form, view.filed)}</p>
        <p>{L.SOURCE}</p>
      </div>
    </>
  );
}
