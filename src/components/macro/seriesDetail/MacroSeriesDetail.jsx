import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import { LoadingSkeleton } from '../../ui';
import { useMacroSeriesDetail } from '../../../hooks/useMacroSeriesDetail';
import { formatDateShort } from '../../../utils/date';
import { monthText } from '../../../utils/macroMomentum';
import { formatUnitValue } from '../../../utils/macroExtended';
import { seriesDetailView } from '../../../utils/macroSeriesDetail';
import { Block, Curve } from '../../markets/sectorPerformance/SectorDetail';

/**
 * La série ouverte vit dans l'adresse (`?serie=TREASURY_10Y`) : un lien la
 * rouvre. `allowed` : les clés de route de la section ; une clé hors d'elles
 * n'est pas ouverte ici (une autre section peut la porter), et une clé
 * inventée ne part jamais au back.
 */
export function useOpenSeries(allowed) {
  const [params, setParams] = useSearchParams();
  const asked = params.get('serie');
  const selected = asked && allowed.includes(asked) ? asked : null;
  const select = (key) => {
    const next = new URLSearchParams(params);
    if (key && key !== asked) next.set('serie', key);
    else next.delete('serie');
    setParams(next, { replace: true });
  };
  return [selected, select, asked];
}

/** Une ligne de boutons pour les séries de la section qui n'ont pas de tuile. */
export function SeriesPicker({ items, openKey, onOpen, label = 'En détail' }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Séries à ouvrir en détail">
      <span className="text-xxs text-text-tertiary mr-1">{label} :</span>
      {items.map((it) => (
        <button
          key={it.key}
          type="button"
          aria-pressed={it.key === openKey}
          onClick={() => onOpen(it.key)}
          title={it.title ?? undefined}
          className={`px-2 py-0.5 text-xxs rounded-card border ${
            it.key === openKey ? 'border-text-secondary text-text-primary' : 'border-border text-text-secondary'
          }`}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

const dayAxis = (d) => (d ? formatDateShort(d).slice(6) : '');
const dayLabel = (d) => (d ? formatDateShort(d) : '');

function Episodes({ e }) {
  return (
    <Block title="Épisodes sous zéro, et la récession qui a suivi" line={e.rule}>
      {e.recessionsMissing && <p className="text-xs text-text-secondary">{e.recessionsMissing}</p>}
      {e.items.length === 0 ? (
        <p className="text-xs text-text-secondary">Aucun épisode d’au moins 20 séances sous zéro sur la série servie.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xxs" aria-label="Épisodes sous zéro">
            <thead>
              <tr>
                <th className="py-1 text-left font-normal text-text-tertiary">Début</th>
                <th className="py-1 pl-2 text-left font-normal text-text-tertiary">Fin</th>
                <th className="py-1 pl-2 text-right font-normal text-text-tertiary">Séances sous zéro</th>
                <th className="py-1 pl-2 text-left font-normal text-text-tertiary">Récession suivante (NBER)</th>
              </tr>
            </thead>
            <tbody>
              {e.items.map((it) => (
                <tr key={it.key} className="border-t border-border">
                  <td className="py-1 font-mono font-tabular text-text-primary whitespace-nowrap">{it.start}</td>
                  <td className="py-1 pl-2 text-text-primary whitespace-nowrap" title={it.endNote ?? undefined}>
                    {it.end}
                  </td>
                  <td className="py-1 pl-2 text-right font-mono font-tabular text-text-primary">{it.sessions}</td>
                  <td className="py-1 pl-2 text-text-secondary">
                    {it.next}
                    {it.duringRecession && <> · épisode commencé pendant une récession : celle-ci est la suivante</>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {e.note && <p className="text-xxs text-text-tertiary">{e.note}</p>}
    </Block>
  );
}

// Au-delà, la liste des trous se replie : la confiance du Michigan en a 91
// (publiée par trimestre avant 1978, mesuré le 2026-12-30).
const GAPS_SHOWN = 5;

function Gaps({ gaps }) {
  return (
    <ul className="text-xs text-text-secondary space-y-0.5" aria-label="Trous de l’historique">
      {gaps.map((g) => (
        <li key={g.key}>{g.text}</li>
      ))}
    </ul>
  );
}

/** Révisions (F184) : la publication de la dernière valeur, puis la mesure, sans rien corriger. */
function Revisions({ r }) {
  return (
    <Block title="Une valeur récente peut encore changer" line={r.note}>
      <p className="text-xs text-text-secondary">
        {r.firstPublished ? (
          <>
            Dernière valeur publiée pour la première fois le{' '}
            <span className="font-mono font-tabular text-text-primary">{r.firstPublished}</span>
            {r.publishedValues ? ` · ${r.publishedValues}` : ''}.
          </>
        ) : (
          r.lastMissing
        )}
      </p>
      {r.measured && <p className="text-xs text-text-secondary">{r.measured}</p>}
      {r.largest && <p className="text-xxs text-text-tertiary">{r.largest}</p>}
    </Block>
  );
}

function MonthlyBlock({ b, title, emptyTitle }) {
  if (!b) return null;
  if (b.state === 'none') {
    return (
      <Block title={emptyTitle}>
        <p className="text-xs text-text-secondary">
          {b.reason ?? 'Bloc absent de cette réponse.'}
          {!b.reason && b.code && <span className="font-mono"> ({b.code})</span>}
        </p>
      </Block>
    );
  }
  return (
    <Block
      title={title(b)}
      line={`FRED ${b.seriesIds.join(', ')} · ${b.firstMonth} à ${b.lastMonth} (${b.months} mois)`}
    >
      {b.note && <p className="text-xxs text-text-tertiary">{b.note}</p>}
      <p className="text-xs text-text-secondary">
        Dernier mois du bloc ({b.lastMonth}) :{' '}
        <span className="font-mono font-tabular text-text-primary">{b.lastValue}</span>
      </p>
      <Curve
        data={b.points}
        xKey="date"
        label={title(b)}
        formatX={(m) => (m ? m.slice(0, 4) : '')}
        formatLabel={(m) => monthText(m) ?? ''}
        formatY={(v) => formatUnitValue(v, b.unit)}
      />
    </Block>
  );
}

/**
 * Une série macro en détail (F183 pour les taux, F184 pour l'emploi, la
 * liquidité et le stress) : une requête,
 * au clic seulement, sur tout l'historique FRED de la série (back R89-4b, R89-5b).
 * Variations en points datées, plus haut et plus bas datés, les deux rangs du
 * jour côte à côte, trous nommés ; pour les deux écarts de courbe, les
 * épisodes sous zéro datés ; moyenne mensuelle longue et calcul approché en
 * blocs séparés. Aucun verdict, aucune teinte, aucun mot de prévision.
 */
export default function MacroSeriesDetail({ seriesKey, label, onClose }) {
  const query = useMacroSeriesDetail(seriesKey);
  const view = useMemo(
    () => seriesDetailView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );
  const title = view.state === 'ready' ? view.shortLabel : label ?? seriesKey;

  return (
    <section className="space-y-3" aria-label={`Détail de la série ${title}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-text-primary">
          {title} en détail
          {view.state === 'ready' && view.seriesId && (
            <span className="font-normal text-text-secondary">
              {' '}
              · FRED <span className="font-mono">{view.seriesId}</span>
            </span>
          )}
        </h3>
        <button type="button" onClick={onClose} className="px-2 py-0.5 text-xs rounded-card border border-border text-text-secondary">
          Fermer
        </button>
      </div>
      {view.state === 'pending' && <LoadingSkeleton className="h-48" />}
      {view.state === 'failed' && (
        <p className="text-xs text-text-secondary">
          Le détail de cette série n’a pas pu être chargé. Les tuiles ci-dessus ne sont pas concernées.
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
            <span className="font-mono font-tabular">{view.lastDate}</span> ({view.values} valeurs
            {view.frequencyText ? `, publication ${view.frequencyText}` : ''})
          </p>
          {view.note && <p className="text-xs text-text-secondary">{view.note}</p>}

          <Block title="Niveau" line={view.sampling}>
            <p className="text-xs text-text-secondary">
              <span className="font-mono font-tabular text-base text-text-primary">{view.lastValue}</span> au {view.lastDate}
            </p>
            <Curve
              data={view.points}
              xKey="date"
              label={view.shortLabel}
              formatX={dayAxis}
              formatLabel={dayLabel}
              formatY={(v) => formatUnitValue(v, view.unit)}
            />
            {view.gaps.length > 0 && view.gaps.length <= GAPS_SHOWN && <Gaps gaps={view.gaps} />}
            {view.gaps.length > GAPS_SHOWN && (
              <details className="text-xs text-text-secondary">
                <summary className="cursor-pointer">
                  {view.gaps.length} trous dans l’historique, aucun relié sur la courbe
                </summary>
                <Gaps gaps={view.gaps} />
              </details>
            )}
            {view.missingValues && (
              <p className="text-xxs text-text-tertiary" title={view.missingNote ?? undefined}>
                {view.missingValues}
              </p>
            )}
          </Block>

          <div className="grid gap-3 lg:grid-cols-2">
            <Block
              title={view.changeTitle}
              line="Écart entre la dernière valeur et celle de la date de départ, toutes deux publiées."
            >
              <dl className="text-xxs space-y-1" aria-label="Variations">
                {view.changes.map((c) => (
                  <div key={c.key} className="flex flex-wrap justify-between gap-x-3 border-t border-border pt-1">
                    <dt className="text-text-secondary">{c.label}</dt>
                    <dd className="text-text-tertiary">
                      <span className="font-mono font-tabular text-text-primary">{c.text}</span>
                      {c.pct && <span className="font-mono font-tabular text-text-secondary"> ({c.pct})</span>} {c.since}
                    </dd>
                  </div>
                ))}
              </dl>
              {view.pctReason && (
                <p className="text-xxs text-text-tertiary">
                  <span title={view.pctReason} className="underline decoration-dotted underline-offset-2">
                    Pourquoi pas de variation en % ?
                  </span>
                </p>
              )}
            </Block>

            <Block
              title="Où se situe la dernière valeur"
              line={
                view.percentile.count === 2
                  ? 'Part des valeurs publiées inférieures ou égales, deux bases.'
                  : view.percentile.count === 1
                    ? 'Part des valeurs publiées inférieures ou égales, sur tout l’historique.'
                    : null
              }
            >
              {view.percentile.count === 0 ? (
                <p className="text-xs text-text-secondary">{view.percentile.note ?? 'Aucun rang servi pour cette série.'}</p>
              ) : (
                <div className={`grid gap-3 ${view.percentile.count === 2 ? 'grid-cols-2' : 'grid-cols-1'}`} aria-label="Rangs du jour">
                  {(view.percentile.count === 2 ? [view.percentile.full, view.percentile.recent] : [view.percentile.full]).map((r, i) =>
                    r ? (
                      <div key={i}>
                        <div className="font-mono font-tabular text-base text-text-primary">{r.rank}</div>
                        <div className="text-xxs text-text-tertiary">{r.base}</div>
                      </div>
                    ) : (
                      <div key={i} className="text-xxs text-text-tertiary">
                        {i === 1 ? view.percentile.recentMissing ?? '—' : '—'}
                      </div>
                    )
                  )}
                </div>
              )}
              {view.percentile.count === 1 && view.percentile.note && (
                <p className="text-xxs text-text-tertiary">{view.percentile.note}</p>
              )}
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

          {view.revisions && <Revisions r={view.revisions} />}

          {view.episodes && <Episodes e={view.episodes} />}

          <MonthlyBlock
            b={view.monthlyLong}
            title={(b) => `${b.label ? b.label.charAt(0).toUpperCase() + b.label.slice(1) : 'Moyenne mensuelle'}, avant la série quotidienne`}
            emptyTitle="Moyenne mensuelle, avant la série quotidienne"
          />
          <MonthlyBlock
            b={view.approxRealRate}
            title={(b) => b.label ?? '10 ans moins inflation sur un an, calcul'}
            emptyTitle="10 ans moins inflation sur un an, calcul"
          />
          {view.cached != null && (
            <p className="text-xxs text-text-tertiary">
              Source FRED{view.cached ? ' · réponse en cache du serveur' : ''}.
            </p>
          )}
        </>
      )}
    </section>
  );
}
