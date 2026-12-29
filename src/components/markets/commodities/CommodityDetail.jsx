import { useMemo } from 'react';

import { LoadingSkeleton } from '../../ui';
import { useMarketsCommodityDetail } from '../../../hooks/useMarketsCommodityDetail';
import { commodityDetailView, referenceNumber } from '../../../utils/commodityDetail';
import { monthDisplay } from '../../../utils/sectorDetail';
import { Block, Curve, Distribution, Drawdown, Level, Months, Rolling } from '../sectorPerformance/SectorDetail';

// Une phrase servie en minuscule, sans point final, devient une phrase.
const sentence = (s) => `${s.charAt(0).toUpperCase()}${s.slice(1)}${/[.!?]$/.test(s) ? '' : '.'}`;

/**
 * La moyenne mensuelle de la Banque mondiale : un NIVEAU dans son unité, sur
 * son propre graphique, jamais sur l'axe de la base 100 ni raccordé à elle.
 */
function Reference({ r }) {
  if (!r) {
    return (
      <Block title="Référence mensuelle de la Banque mondiale">
        <p className="text-xs text-text-secondary">Non servie par cette réponse.</p>
      </Block>
    );
  }
  const title = `Référence mensuelle de la Banque mondiale${r.label ? ` — ${r.label}` : ''}${r.available && r.unit ? ` ${r.unit}` : ''}`;
  return (
    <Block title={title} line={r.available ? r.line : null}>
      {r.definition && <p className="text-xxs text-text-tertiary">Ce bloc : {r.definition}.</p>}
      {r.price && <p className="text-xs text-text-secondary">{sentence(r.price)}</p>}
      {!r.available ? (
        <p className="text-xs text-text-secondary">
          {r.reasonLabel ?? 'Référence non lue.'}
          {!r.reasonLabel && r.reason && <span className="font-mono"> ({r.reason})</span>}
        </p>
      ) : (
        <>
          <p className="text-xs text-text-secondary">
            {r.latest ? (
              <>
                <span className="font-mono font-tabular text-base text-text-primary">{r.latest.value}</span> {r.unit ?? 'unité non servie'} en{' '}
                {r.latest.month ?? '—'}
              </>
            ) : (
              'Aucun mois servi.'
            )}
            {r.vintage && <> · classeur du {r.vintage}</>}
            {r.sourceUrl && (
              <>
                {' · '}
                <a href={r.sourceUrl} target="_blank" rel="noreferrer" className="underline decoration-dotted underline-offset-2">
                  classeur source
                </a>
              </>
            )}
          </p>
          <Curve
            data={r.points}
            xKey="month"
            label={`Moyenne du mois ${r.unit ?? ''}`.trim()}
            formatX={(m) => monthDisplay(m) ?? ''}
            formatY={referenceNumber}
          />
        </>
      )}
    </Block>
  );
}

/**
 * Détail d'une matière première sous les cartes (F180) : une requête, au clic
 * seulement (back R89-3b). Quatre contrats ont la vue quotidienne, sur le même
 * moteur que le détail d'un secteur (F128) ; les cinq autres affichent le refus
 * servi, daté, et jamais une courbe vide. Les neuf ont la référence mensuelle de
 * la Banque mondiale, en niveau seul, à part. Aucun verdict, aucune teinte.
 */
export default function CommodityDetail({ code, label, onClose }) {
  const query = useMarketsCommodityDetail(code);
  const view = useMemo(
    () => commodityDetailView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );
  const name = view.name ?? label ?? code;

  return (
    <section className="space-y-3" aria-label={`Détail de ${name}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-text-primary">
          {name} en détail
          {view.symbol && <span className="font-mono font-normal text-text-secondary"> · {view.symbol}</span>}
          {view.state === 'ready' && view.contract && (
            <span className="font-normal text-text-secondary"> · {view.contract}</span>
          )}
        </h3>
        <button type="button" onClick={onClose} className="px-2 py-0.5 text-xs rounded-card border border-border text-text-secondary">
          Fermer
        </button>
      </div>
      {view.state === 'pending' && <LoadingSkeleton className="h-48" />}
      {view.state === 'failed' && (
        <p className="text-xs text-text-secondary">
          Le détail de cette matière première n’a pas pu être chargé. Les cartes ci-dessus ne sont pas concernées.
        </p>
      )}
      {view.state === 'none' && (
        <p className="text-xs text-text-secondary">
          {view.reasonLabel ?? 'Aucune séance servie.'}
          {!view.reasonLabel && view.reason && <span className="font-mono"> ({view.reason})</span>}
          {(view.referenceReasonLabel || view.referenceReason) && (
            <>
              {' '}Référence mensuelle : {view.referenceReasonLabel ?? <span className="font-mono">{view.referenceReason}</span>}
            </>
          )}
        </p>
      )}
      {view.state === 'refused' && (
        <>
          <div className="rounded-card border border-border bg-bg-card p-3 space-y-1">
            <h4 className="text-xs font-semibold text-text-primary">Pas de vue quotidienne pour ce contrat</h4>
            <p className="text-xs text-text-secondary">
              La série quotidienne de la source a été mesurée, puis écartée. Ce que la mesure a relevé :
            </p>
            <p className="text-xs text-text-secondary">{view.refusal ?? 'Raison non servie.'}</p>
          </div>
          <Reference r={view.reference} />
        </>
      )}
      {view.state === 'reference' && (
        <>
          <p className="text-xs text-text-secondary">
            {view.reasonLabel ?? 'La vue quotidienne n’a pas été servie.'}
            {!view.reasonLabel && view.reason && <span className="font-mono"> ({view.reason})</span>}
          </p>
          <Reference r={view.reference} />
        </>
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
          <p className="text-xs text-text-secondary">Base : {view.basis ?? 'non servie'}.</p>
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
            <Level view={view} />
            <Drawdown d={view.drawdown} />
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
            <Months view={view} />
            <Distribution d={view.distribution} line={view.returnsLine} />
          </div>
          {view.monthDefinition && <p className="text-xxs text-text-tertiary">Un mois : {view.monthDefinition}.</p>}
          <Reference r={view.reference} />
        </>
      )}
    </section>
  );
}
