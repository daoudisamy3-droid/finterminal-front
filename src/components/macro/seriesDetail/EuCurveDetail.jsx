import { useMemo } from 'react';

import { LoadingSkeleton } from '../../ui';
import { useMacroEuCurveDetail } from '../../../hooks/useMacroEuCurveDetail';
import { formatDateShort } from '../../../utils/date';
import { formatUnitValue } from '../../../utils/macroExtended';
import { detailKeyLabel, euCurveDetailView } from '../../../utils/macroEuCurveDetail';
import { EU_CURVE_VARIANT_SHORT } from '../euCurveLabels';
import { Block, Curve } from '../../markets/sectorPerformance/SectorDetail';

const dayAxis = (d) => (d ? formatDateShort(d).slice(6) : '');
const dayLabel = (d) => (d ? formatDateShort(d) : '');

/**
 * Une maturité (ou un écart) de la courbe zone euro, dans UNE variante : une
 * requête, au clic seulement, sur tout l'historique BCE depuis 2004 (back
 * R89-5c). La variante est écrite dans le titre et ne change jamais d'elle-même :
 * la valeur de l'autre variante n'est pas un remplaçant. Aucun verdict, aucune
 * teinte.
 */
export default function EuCurveDetail({ variant, keyName, onClose }) {
  const query = useMacroEuCurveDetail(variant, keyName);
  const view = useMemo(
    () => euCurveDetailView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );
  const title = `${detailKeyLabel(keyName)} · ${EU_CURVE_VARIANT_SHORT[variant] ?? variant}`;

  return (
    <section className="space-y-3" aria-label={`Détail de la courbe zone euro ${title}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-text-primary">{title} en détail</h3>
        <button type="button" onClick={onClose} className="px-2 py-0.5 text-xs rounded-card border border-border text-text-secondary">
          Fermer
        </button>
      </div>
      {view.state === 'pending' && <LoadingSkeleton className="h-48" />}
      {view.state === 'failed' && (
        <p className="text-xs text-text-secondary">
          Le détail de cette maturité n’a pas pu être chargé. Les courbes ci-dessus ne sont pas concernées.
        </p>
      )}
      {view.state === 'none' && (
        <p className="text-xs text-text-secondary">
          {view.reasonLabel ?? 'Aucune valeur servie.'}
          {!view.reasonLabel && view.reason && <span className="font-mono"> ({view.reason})</span>}
        </p>
      )}
      {view.state === 'ready' && (
        <>
          <p className="text-xs text-text-secondary">
            {view.label && <>{view.label} · </>}
            du <span className="font-mono font-tabular">{view.firstDate}</span> au{' '}
            <span className="font-mono font-tabular">{view.lastDate}</span> ({view.values} séances)
          </p>
          {view.methodSentence && (
            <p className="text-xs text-text-secondary">
              Modèle de Svensson, taux zéro-coupon, pas des points cotés. {view.methodSentence}
              {view.model && <span className="text-text-tertiary"> Modèle : {view.model}.</span>}
            </p>
          )}
          {view.notComparableTo && (
            <p className="text-xxs text-text-tertiary">Pas directement comparable avec : {view.notComparableTo}.</p>
          )}

          <Block title="Niveau" line={view.sampling}>
            <p className="text-xs text-text-secondary">
              <span className="font-mono font-tabular text-base text-text-primary">{view.lastValue}</span> au {view.lastDate}
            </p>
            <Curve
              data={view.points}
              xKey="date"
              label={view.keyLabel}
              formatX={dayAxis}
              formatLabel={dayLabel}
              formatY={(v) => formatUnitValue(v, view.unit)}
            />
            {view.gaps.length > 0 && (
              <ul className="text-xs text-text-secondary space-y-0.5" aria-label="Trous de l’historique">
                {view.gaps.map((g) => (
                  <li key={g.key}>{g.text}</li>
                ))}
              </ul>
            )}
          </Block>

          <div className="grid gap-3 lg:grid-cols-2">
            <Block
              title="Variations, en points"
              line="Écart entre la dernière valeur et celle de la date de départ, toutes deux publiées."
            >
              <dl className="text-xxs space-y-1" aria-label="Variations">
                {view.changes.map((c) => (
                  <div key={c.key} className="flex flex-wrap justify-between gap-x-3 border-t border-border pt-1">
                    <dt className="text-text-secondary">{c.label}</dt>
                    <dd className="text-text-tertiary">
                      <span className="font-mono font-tabular text-text-primary">{c.text}</span> {c.since}
                    </dd>
                  </div>
                ))}
              </dl>
            </Block>

            <Block title="Où se situe la dernière valeur" line="Part des valeurs publiées inférieures ou égales, sur tout l’historique.">
              {view.rank ? (
                <div aria-label="Rang du jour">
                  <div className="font-mono font-tabular text-base text-text-primary">{view.rank.text}</div>
                  <div className="text-xxs text-text-tertiary">{view.rank.base}</div>
                </div>
              ) : (
                <p className="text-xs text-text-secondary">Aucun rang servi pour cette maturité.</p>
              )}
              {view.rankNote && <p className="text-xxs text-text-tertiary">{view.rankNote}</p>}
              <dl className="text-xxs space-y-1">
                {[
                  ['Plus haut', view.extremes.max],
                  ['Plus bas', view.extremes.min],
                ].map(([name, e]) => (
                  <div key={name} className="flex justify-between gap-2 border-t border-border pt-1">
                    <dt className="text-text-secondary">{name}</dt>
                    <dd className="text-text-tertiary">
                      <span className="font-mono font-tabular text-text-primary">{e?.value ?? '—'}</span>
                      {e ? ` ${e.date}` : ''}
                    </dd>
                  </div>
                ))}
              </dl>
            </Block>
          </div>

          {view.episodes && (
            <Block title="Épisodes sous zéro" line={view.episodes.rule}>
              {view.episodes.items.length === 0 ? (
                <p className="text-xs text-text-secondary">Aucun épisode d’au moins 20 séances sous zéro sur la série servie.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xxs" aria-label="Épisodes sous zéro">
                    <thead>
                      <tr>
                        <th className="py-1 text-left font-normal text-text-tertiary">Début</th>
                        <th className="py-1 pl-2 text-left font-normal text-text-tertiary">Fin</th>
                        <th className="py-1 pl-2 text-right font-normal text-text-tertiary">Séances sous zéro</th>
                      </tr>
                    </thead>
                    <tbody>
                      {view.episodes.items.map((it) => (
                        <tr key={it.key} className="border-t border-border">
                          <td className="py-1 font-mono font-tabular text-text-primary whitespace-nowrap">{it.start}</td>
                          <td className="py-1 pl-2 text-text-primary whitespace-nowrap" title={it.endNote ?? undefined}>
                            {it.end}
                          </td>
                          <td className="py-1 pl-2 text-right font-mono font-tabular text-text-primary">{it.sessions}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {view.episodes.note && <p className="text-xxs text-text-tertiary">{view.episodes.note}</p>}
            </Block>
          )}
          {view.cached != null && (
            <p className="text-xxs text-text-tertiary">
              Source BCE{view.cached ? ' · réponse en cache du serveur' : ''}.
            </p>
          )}
        </>
      )}
    </section>
  );
}
