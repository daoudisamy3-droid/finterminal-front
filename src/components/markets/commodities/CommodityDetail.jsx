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
          {/* F207 : la définition servie dit déjà « aucune série appariée » ; la raison servie suffit. */}
          {r.notPaired ? sentence(r.notPaired) : (r.reasonLabel ?? 'Référence non lue.')}
          {!r.notPaired && !r.reasonLabel && r.reason && <span className="font-mono"> ({r.reason})</span>}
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
 * Les séances que la série porte et que la mesure a nommées (back R89-3d, F181) :
 * servies telles quelles sous la courbe, rien n'est coupé ni recalculé. Aucun
 * mot de jugement : une date, deux variations, une règle citée.
 */
function NamedSessions({ view }) {
  const { roundTrips, nonPositive, noTrade } = view;
  if (!roundTrips && !nonPositive && !noTrade) return null;
  return (
    <Block title="Séances nommées par la mesure">
      {roundTrips && (
        <div className="space-y-1">
          <h5 className="text-xs text-text-primary" title={roundTrips.definition ?? undefined}>
            Allers-retours au-delà de {roundTrips.threshold ?? '—'} %
          </h5>
          {roundTrips.events.length === 0 ? (
            <p className="text-xs text-text-secondary">Aucun sur la série servie.</p>
          ) : (
            <ul className="space-y-1">
              {roundTrips.events.map((e) => (
                <li key={e.date} className="text-xs text-text-secondary">
                  <span className="font-mono font-tabular text-text-primary">{e.date}</span> :{' '}
                  <span className="font-mono font-tabular">{e.move}</span>, puis{' '}
                  <span className="font-mono font-tabular">{e.next}</span> la séance suivante
                  {e.expiry ? (
                    <>
                      {' '}— <span className="text-text-primary">{e.expiry.qualification ?? 'qualification non servie'}</span>
                      {e.expiry.rule && <> ({e.expiry.rule})</>}
                      {e.expiry.assumption && <span className="text-text-tertiary"> ; hypothèse : {e.expiry.assumption}</span>}
                    </>
                  ) : (
                    e.note && <> — {e.note}</>
                  )}
                  .
                </li>
              ))}
            </ul>
          )}
          {roundTrips.definition && <p className="text-xxs text-text-tertiary">Règle : {roundTrips.definition}.</p>}
        </div>
      )}
      {nonPositive && (
        <div className="space-y-1">
          <h5 className="text-xs text-text-primary">Clôtures nulles ou négatives</h5>
          <ul className="space-y-1">
            {nonPositive.sessions.map((s) => (
              <li key={s.date} className="text-xs text-text-secondary">
                <span className="font-mono font-tabular text-text-primary">{s.date}</span> : clôture à{' '}
                <span className="font-mono font-tabular">{s.close}</span>
              </li>
            ))}
          </ul>
          {nonPositive.rule && <p className="text-xxs text-text-tertiary">Règle : {nonPositive.rule}.</p>}
        </div>
      )}
      {noTrade && (
        <div className="space-y-1">
          <h5
            className="text-xs text-text-primary"
            title={[noTrade.definition, noTrade.measured].filter(Boolean).join('\n') || undefined}
          >
            Séances sans échange, par année
          </h5>
          <p className="text-xs text-text-secondary">
            Une information, pas un refus : chaque séance reste dans les calculs ci-dessus.
          </p>
          {noTrade.reason ? (
            <p className="text-xs text-text-secondary">
              {noTrade.reasonLabel ?? <span className="font-mono">{noTrade.reason}</span>}
            </p>
          ) : (
            <table className="text-xs text-text-secondary">
              <thead>
                <tr className="text-text-tertiary">
                  <th className="pr-4 text-left font-normal">Année</th>
                  <th className="pr-4 text-right font-normal">Sans échange</th>
                  <th className="pr-4 text-right font-normal">Séances</th>
                  <th className="text-right font-normal">Part</th>
                </tr>
              </thead>
              <tbody className="font-mono font-tabular">
                {noTrade.years.map((y) => (
                  <tr key={y.year}>
                    <td className="pr-4">{y.year}</td>
                    <td className="pr-4 text-right">{y.flat}</td>
                    <td className="pr-4 text-right">{y.sessions}</td>
                    <td className="text-right">{y.share}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </Block>
  );
}

/**
 * Détail d'une matière première sous les cartes (F180, F181) : une requête, au
 * clic seulement (back R89-3b, R89-3d). Les neuf contrats ont la vue
 * quotidienne, sur le même moteur que le détail d'un secteur (F128), et les
 * séances que la mesure a nommées s'écrivent sous la courbe. Les neuf ont la
 * référence mensuelle de la Banque mondiale, en niveau seul, à part. F207 : les
 * treize contrats de R164 passent par la même vue — cacao et coton en
 * référence seule, cinq sans référence appariée (raison servie). Aucun
 * verdict, aucune teinte.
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
          {(view.state === 'ready' || view.state === 'reference') && view.contract && (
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
      {view.state === 'reference' && (
        <>
          <p className="text-xs text-text-secondary">
            {view.reasonLabel ?? 'La vue quotidienne n’a pas été servie.'}
            {!view.reasonLabel && view.reason && <span className="font-mono"> ({view.reason})</span>}
          </p>
          {view.datedContracts && (
            <p className="text-xxs text-text-tertiary">Échéances datées : {view.datedContracts}.</p>
          )}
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
          <NamedSessions view={view} />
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
