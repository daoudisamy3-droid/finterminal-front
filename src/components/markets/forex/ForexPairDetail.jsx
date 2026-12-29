import { useMemo } from 'react';

import { LoadingSkeleton } from '../../ui';
import { useMarketsForexDetail } from '../../../hooks/useMarketsForexDetail';
import { fxDetailView } from '../../../utils/fxDetail';
import { Block, Distribution, Drawdown, Level, Months, Rolling } from '../sectorPerformance/SectorDetail';
import { JUMP_THRESHOLD_PCT } from './forexDetailLabels';

function Jumps({ jumps, since }) {
  return (
    <Block title={`Variations d’un fixing au suivant au-delà de ${JUMP_THRESHOLD_PCT} %`}>
      <p className="text-xxs text-text-tertiary">
        Montrées telles quelles, avec leur date. Aucun point n’est retiré de la courbe pour autant.
      </p>
      {jumps.items.length === 0 ? (
        <p className="text-xs text-text-secondary">Aucune depuis le {since ?? '—'}.</p>
      ) : (
        <ul className="text-xs text-text-secondary space-y-0.5" aria-label="Variations au-delà du seuil">
          {jumps.items.map((j) => (
            <li key={`${j.previous}-${j.date}`}>
              Du {j.previous ?? '—'} au {j.date ?? '—'} :{' '}
              <span className="font-mono font-tabular text-text-primary">{j.change}</span>
            </li>
          ))}
        </ul>
      )}
    </Block>
  );
}

function StaleRuns({ runs, since }) {
  return (
    <Block title="Fixings identiques à la suite">
      {runs.rule && <p className="text-xxs text-text-tertiary">Règle : {runs.rule}.</p>}
      {runs.items.length === 0 ? (
        <p className="text-xs text-text-secondary">Aucune suite depuis le {since ?? '—'}.</p>
      ) : (
        <ul className="text-xs text-text-secondary space-y-0.5" aria-label="Suites de fixings identiques">
          {runs.items.map((r) => (
            <li key={`${r.first}-${r.last}`}>
              Du {r.first ?? '—'} au {r.last ?? '—'} : {r.fixings ?? '—'} fixings à{' '}
              <span className="font-mono font-tabular text-text-primary">{r.value}</span>
            </li>
          ))}
        </ul>
      )}
    </Block>
  );
}

/**
 * Détail d'une paire sous « Toutes les paires » (F179) : une requête, au clic
 * seulement, sur les fixings BCE depuis 1999 (back R89-2d). Même moteur et
 * mêmes blocs que le détail d'un secteur (F128), plus ce qu'une paire a en
 * propre : les baisses dans les DEUX sens, côte à côte, les variations au-delà
 * du seuil et les suites de fixings identiques. Aucun verdict, aucune teinte.
 */
export default function ForexPairDetail({ pair, label, onClose }) {
  const query = useMarketsForexDetail(pair);
  const view = useMemo(
    () => fxDetailView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );

  return (
    <section className="space-y-3" aria-label={`Détail de la paire ${label ?? pair}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-text-primary">
          <span className="font-mono">{view.state === 'ready' ? (view.pair ?? label ?? pair) : (label ?? pair)}</span> en détail
          {view.state === 'ready' && view.quoteUnit && (
            <span className="font-normal text-text-secondary"> · {view.quoteUnit}</span>
          )}
        </h3>
        <button type="button" onClick={onClose} className="px-2 py-0.5 text-xs rounded-card border border-border text-text-secondary">
          Fermer
        </button>
      </div>
      {view.state === 'pending' && <LoadingSkeleton className="h-48" />}
      {view.state === 'failed' && (
        <p className="text-xs text-text-secondary">
          Le détail de cette paire n’a pas pu être chargé. Le tableau des paires ci-dessus n’est pas concerné.
        </p>
      )}
      {view.state === 'none' && (
        <p className="text-xs text-text-secondary">
          {view.reasonLabel ?? 'Aucun fixing servi.'}
          {!view.reasonLabel && view.reason && <span className="font-mono"> ({view.reason})</span>}
          {view.missingLeg && <> Devise non lue : <span className="font-mono">{view.missingLeg}</span>.</>}
        </p>
      )}
      {view.state === 'ready' && (
        <>
          <p className="text-xs text-text-secondary">
            Fixings du <span className="font-mono font-tabular">{view.firstSession ?? '—'}</span> au{' '}
            <span className="font-mono font-tabular">{view.asOf ?? '—'}</span>
            {view.sessions != null && <> ({view.sessions.toLocaleString('fr-FR')} fixings)</>}
            {' · '}
            {view.basis ?? 'base non servie'}
          </p>
          <p className="text-xs text-text-secondary">
            {view.construction ?? 'Construction non servie'}
            {view.crossed && view.oneLegDates != null && (
              view.oneLegDates === 0
                ? ' · aucune date où une seule des deux devises est publiée'
                : ` · ${view.oneLegDates.toLocaleString('fr-FR')} date(s) où une seule des deux devises est publiée, écartée(s)`
            )}
            {view.droppedRows ? <> · {view.droppedRows} fixing(s) sans valeur écarté(s)</> : null}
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
          <Level view={view} title="Courbe (100 au premier fixing)" />
          <p className="text-xxs text-text-tertiary">
            Une paire se lit dans les deux sens : la baisse d’une devise contre l’autre et celle de l’autre en retour ne sont pas la même
            question, ni le même chiffre.
          </p>
          <div className="grid gap-3 lg:grid-cols-2">
            {view.drawdown && (
              <Drawdown d={view.drawdown} title={`Baisses depuis le plus haut — ${view.drawdown.of ?? 'sens non servi'}`} />
            )}
            {view.drawdownInverse ? (
              <Drawdown d={view.drawdownInverse} title={`Baisses depuis le plus haut — ${view.drawdownInverse.of ?? 'sens non servi'}`} />
            ) : (
              <Block title="Baisses depuis le plus haut — sens inverse">
                <p className="text-xs text-text-secondary">Non servies par cette réponse.</p>
              </Block>
            )}
          </div>
          <Rolling
            rows={view.rolling}
            note={
              view.rollingSampled
                ? 'Le tableau porte sur toutes les fins de mois ; la courbe n’en garde qu’une par fin d’année, plus le dernier mois.'
                : null
            }
          />
          <div className="grid gap-3 lg:grid-cols-2">
            <Jumps jumps={view.jumps} since={view.firstSession} />
            <StaleRuns runs={view.staleRuns} since={view.firstSession} />
          </div>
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
