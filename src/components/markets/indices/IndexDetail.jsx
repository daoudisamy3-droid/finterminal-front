import { useMemo } from 'react';

import { LoadingSkeleton } from '../../ui';
import { useMarketsIndexDetail } from '../../../hooks/useMarketsIndexDetail';
import { indexDetailView } from '../../../utils/indexDetail';
import { Distribution, Drawdown, Level, Months, Rolling } from '../sectorPerformance/SectorDetail';

/**
 * Détail d'un indice sous le tableau de Marchés › Indices (F192) : une requête,
 * au clic seulement, sur tout l'historique servi (^GSPC depuis 1928, back
 * R89-1c). Mêmes blocs que le détail d'un secteur (F128), servis par le même
 * moteur ; la base diffère et s'écrit à côté de la courbe : cours de l'indice,
 * dividendes NON réinvestis. Aucune prévision, aucun verdict, aucune teinte.
 */
export default function IndexDetail({ code, label, onClose }) {
  const query = useMarketsIndexDetail(code);
  const view = useMemo(
    () => indexDetailView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );
  const name = (view.state === 'ready' && view.indexName) || label || code;

  return (
    <section className="space-y-3" aria-label={`Détail de l’indice ${name}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-text-primary">
          {name} <span className="font-normal text-text-secondary">· <span className="font-mono">^{code}</span></span> sur tout son historique
        </h3>
        <button type="button" onClick={onClose} className="px-2 py-0.5 text-xs rounded-card border border-border text-text-secondary">
          Fermer
        </button>
      </div>
      {view.state === 'pending' && <LoadingSkeleton className="h-48" />}
      {view.state === 'failed' && (
        <p className="text-xs text-text-secondary">
          Le détail de cet indice n’a pas pu être chargé. Le tableau des indices ci-dessus n’est pas concerné.
        </p>
      )}
      {view.state === 'none' && (
        <p className="text-xs text-text-secondary">
          {view.reasonLabel ?? 'Aucune séance servie.'}
          {!view.reasonLabel && view.reason && <span className="font-mono"> ({view.reason})</span>}
        </p>
      )}
      {view.state === 'ready' && (
        <>
          <p className="text-xs text-text-secondary">
            Séances du <span className="font-mono font-tabular">{view.firstSession ?? '—'}</span> au{' '}
            <span className="font-mono font-tabular">{view.asOf ?? '—'}</span>
            {view.sessions != null && <> ({view.sessions.toLocaleString('fr-FR')} séances)</>}
            {view.excludedPartial && <> · séance du {view.excludedPartial} en cours, écartée</>}
            {view.droppedRows ? <> · {view.droppedRows} séance(s) sans clôture écartée(s)</> : null}
          </p>
          {view.running && (
            <p className="text-xs text-text-secondary">
              Mois en cours ({view.running.month}, au {view.running.asOf}) :{' '}
              <span className="font-mono font-tabular text-text-primary">{view.running.value}</span>, hors de tous les tableaux ci-dessous.
            </p>
          )}
          {view.missingMonths.length > 0 && (
            <p className="text-xs text-text-secondary">Mois sans rendement : {view.missingMonths.join(', ')}.</p>
          )}
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="space-y-1 min-w-0">
              <Level view={view} />
              <p className="text-xxs text-text-secondary">
                Base : {view.basis ?? 'non servie'}.
              </p>
            </div>
            <div className="space-y-1 min-w-0">
              <Drawdown d={view.drawdown} />
              {view.recoveryDays && (
                <p className="text-xxs text-text-tertiary">
                  Du plus haut d’avant la pire baisse au niveau retrouvé : {view.recoveryDays} jours.
                </p>
              )}
            </div>
          </div>
          <Rolling
            rows={view.rolling}
            note={
              view.rollingSampled
                ? 'Le tableau porte sur toutes les fins de mois ; la courbe n’en garde qu’une par fin d’année, plus le dernier mois. Les fenêtres se chevauchent : ce ne sont pas des observations indépendantes.'
                : null
            }
          />
          <div className="grid gap-3 lg:grid-cols-2">
            <Months view={view} />
            <Distribution d={view.distribution} line={view.returnsLine} />
          </div>
          {view.monthDefinition && <p className="text-xxs text-text-tertiary">Un mois : {view.monthDefinition}.</p>}
        </>
      )}
    </section>
  );
}
