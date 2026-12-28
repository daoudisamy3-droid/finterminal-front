import { Fragment, useMemo, useState } from 'react';

import { useMarketColors } from '../markets/colors';
import { useMacroOfr } from '../../hooks/useMacroLiquidite';
import { ofrIndicator, ofrView } from '../../utils/macroLiquidite';
import IndicatorTile from './IndicatorTile';
import { OFR_PERIODS, liqUnavailableSentence } from './liquiditeSourcesLabels';
import SectionShell, { Card, SectionFooter } from './SectionShell';
import SeriesDetailPanel, { ClickableTile } from './SeriesDetailPanel';

/** Points demandés par série à l'affichage : un peu plus d'un an de séances. */
export const OFR_SECTION_POINTS = OFR_PERIODS[0].points;

/**
 * Section « Stress financier et financement de court terme (OFR) » —
 * `/macro/ofr/series` (back #1452), dernière du sous-onglet.
 *
 * UNE REQUÊTE à l'affichage (les 18 séries, ~1 an chacune), une de plus par
 * période choisie dans la vue détaillée (la seule série ouverte).
 *
 * Le FSI se lit en trois rangées : l'indice, ses 5 contributions par catégorie,
 * ses 3 contributions par région. Le repo par segment est PRÉLIMINAIRE et la
 * note de la source le dit, verbatim. Aucune teinte, aucun seuil.
 */
export default function OfrSection({ id, title, visible }) {
  const C = useMarketColors();
  const [selected, setSelected] = useState(null);
  const [periodKey, setPeriodKey] = useState(OFR_PERIODS[0].key);
  const query = useMacroOfr(null, OFR_SECTION_POINTS, { enabled: visible });
  const view = useMemo(() => (query.data ? ofrView(query.data) : null), [query.data]);
  const shellView = view?.state === 'malformed' ? { state: 'empty' } : view;

  const period = OFR_PERIODS.find((p) => p.key === periodKey) ?? OFR_PERIODS[0];
  const isDefault = period.key === OFR_PERIODS[0].key;
  const detailQuery = useMacroOfr(selected, period.points, { enabled: visible && !!selected && !isDefault });
  const detailIndicator = useMemo(() => {
    if (!selected) return null;
    if (isDefault) {
      for (const g of view?.groups ?? []) {
        const hit = g.indicators.find((i) => i.key === selected);
        if (hit) return hit;
      }
      return null;
    }
    const block = detailQuery.data?.data?.series?.find((b) => b.series_id === selected);
    return block ? ofrIndicator(block) : null;
  }, [selected, isDefault, view, detailQuery.data]);

  const select = (key) => {
    setSelected(key);
    setPeriodKey(OFR_PERIODS[0].key);
  };

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Indice de stress de l’OFR, repo par segment, fonds monétaires et levier des hedge funds — des mesures publiées, pas un avis"
      visible={visible}
      query={query}
      view={shellView}
      skeletonHeight={620}
      emptyReason="Réponse vide ou illisible : aucune série à montrer."
    >
      {view?.state === 'ready' && (
        <div className="space-y-2.5">
          {view.groups.map((g) => {
            const open = g.indicators.some((i) => i.key === selected);
            return (
              <Fragment key={g.key}>
                <Card padding="12px 16px">
                  <div className="mb-2 flex flex-wrap items-baseline gap-x-2">
                    <span className="text-[10px] uppercase tracking-[0.08em]" style={{ color: C.textSecondary }}>
                      {g.title}
                    </span>
                    {g.unitNote && (
                      <span className="text-[10px]" style={{ color: C.textTertiary }}>
                        unité : {g.unitNote}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5">
                    {g.indicators.map((ind) => (
                      <ClickableTile key={ind.key} indicator={ind} selected={selected === ind.key} onSelect={select}>
                        <IndicatorTile indicator={ind} dense />
                      </ClickableTile>
                    ))}
                  </div>
                  {g.notes.map((n) => (
                    <div key={n} className="mt-2 text-[11px] leading-relaxed" style={{ color: C.textSecondary }}>
                      {g.preliminary && <span style={{ color: C.textPrimary, fontWeight: 500 }}>Préliminaire · </span>}
                      {n}
                    </div>
                  ))}
                </Card>
                {open && (
                  <SeriesDetailPanel
                    indicator={detailIndicator}
                    periods={OFR_PERIODS}
                    periodKey={period.key}
                    onPeriod={setPeriodKey}
                    loading={!isDefault && detailQuery.isLoading}
                    error={
                      !isDefault && detailQuery.isError
                        ? 'La requête n’a pas abouti. Réessayez dans un instant.'
                        : !isDefault && detailQuery.data?.source === 'none'
                          ? liqUnavailableSentence(detailQuery.data.unavailable_reason)
                          : null
                    }
                    onClose={() => setSelected(null)}
                  />
                )}
              </Fragment>
            );
          })}
          <Card padding="12px 16px">
            {view.withoutRows.length > 0 && (
              <div className="mb-1 text-[11px]" style={{ color: C.textSecondary }}>
                Pas encore de donnée pour : {view.withoutRows.join(', ')} (le premier chargement ne les a pas écrites).
              </div>
            )}
            <div className="text-[11px] leading-relaxed" style={{ color: C.textSecondary }}>
              {view.attribution ?? 'Office of Financial Research (Trésor américain).'}
            </div>
            <SectionFooter
              source={null}
              dateText={view.fsiLatestDateText}
              extra={[
                'Source : OFR (Office of Financial Research)',
                view.checkedText ? `table relue le ${view.checkedText}` : null,
                'le FSI paraît avec environ deux jours ouvrés de retard',
                'cliquer une tuile ouvre son historique',
              ]
                .filter(Boolean)
                .join(' · ')}
            />
          </Card>
        </div>
      )}
    </SectionShell>
  );
}
