import { DataUnavailable, LoadingSkeleton } from '../ui';
import { useUnrecordedDividends } from '../../hooks/useUnrecordedDividends';
import { unrecordedView } from '../../utils/unrecordedDividends';

function Line({ row, children }) {
  return (
    <li className="py-0.5">
      <span className="font-mono text-text-primary">{row.ticker}</span>
      <span className="text-text-secondary"> · détaché le {row.exDate} · brut attendu </span>
      <span className="font-mono font-tabular text-text-primary">{row.gross}</span>
      {row.currencyUnknown && <span className="text-text-tertiary"> (deux devises d’ordres : devise non déterminée)</span>}
      {children}
    </li>
  );
}

/**
 * À côté de « Dividendes perçus » (F51) : ce total ne compte que les
 * dividendes SAISIS. Section autonome, son hook et ses états ; lecture seule,
 * rien n'est saisi à la place du lecteur.
 */
export default function UnrecordedDividends() {
  const query = useUnrecordedDividends();
  const view = unrecordedView(query.data, { isLoading: query.isLoading, isError: query.isError });

  if (view.state === 'loading') return <LoadingSkeleton className="h-12" />;
  if (view.state === 'failed') return <DataUnavailable reason="Impossible de vérifier les dividendes non saisis" />;
  if (view.state === 'malformed') return <DataUnavailable reason="Réponse des dividendes non saisis illisible" />;

  return (
    <div className="text-xs space-y-1.5 py-2" data-testid="unrecorded-dividends">
      {view.missing.length > 0 && (
        <div data-testid="unrecorded-missing">
          <div className="text-text-primary">Versés mais pas saisis (absents du total)</div>
          <ul>
            {view.missing.map((row) => (
              <Line key={row.key} row={row} />
            ))}
          </ul>
        </div>
      )}
      {view.awaiting.length > 0 && (
        <div data-testid="unrecorded-awaiting">
          <div className="text-text-secondary">Pas encore en retard</div>
          <ul>
            {view.awaiting.map((row) => (
              <Line key={row.key} row={row}>
                <span className="text-text-tertiary"> · versement attendu au plus tard le {row.paidBy}</span>
              </Line>
            ))}
          </ul>
        </div>
      )}
      {view.unverified.length > 0 && (
        <p className="text-text-secondary">
          Non vérifié : {view.unverified.join(', ')} (la source des dividendes n’a pas répondu).
        </p>
      )}
      {view.allClear && <p className="text-text-secondary">Aucun dividende en retard de saisie.</p>}
      <p className="text-xxs text-text-tertiary leading-relaxed">
        {(view.missing.length > 0 || view.awaiting.length > 0) && 'Montants bruts, avant retenue à la source : le net reçu sera plus faible. '}
        {view.paidWithinDays !== null && `Un versement est tenu pour fait ${view.paidWithinDays} jours après le détachement. `}
        Vérifié le {view.asOf}.
      </p>
    </div>
  );
}
