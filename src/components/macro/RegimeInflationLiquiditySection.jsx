import { useMemo } from 'react';

import { SEMANTIC_COLORS } from '../markets/colors';
import { veil } from '../../theme/useThemeColors';
import { useMacroRegimeInflationLiquidity } from '../../hooks/useMacroRegime';
import { inflationLiquidityView } from '../../utils/macroRegime';
import SectionShell, { Card, SectionFooter } from './SectionShell';

/**
 * Section « Inflation et liquidité — positions historiques » —
 * `/macro/us/regime/inflation-liquidity`.
 *
 * AUCUN SEUIL, AUCUN RÉGIME ÉTIQUETÉ : c'est la décision du back (arbitrage
 * `#204`, option A). Un percentile de 89 n'est pas un jugement sur l'inflation,
 * c'est une coordonnée dans un passé NOMMÉ. D'où trois règles d'écran :
 *
 * 1. **Un percentile ne s'affiche jamais sans sa base** (date de départ, nombre
 *    d'observations). Mesuré côté back : la base déplace le même chiffre de
 *    30 points.
 * 2. **La phrase de base précède les lignes** de chaque axe : l'inflation
 *    partage une fenêtre commune, la liquidité non — ses quatre percentiles ne
 *    se comparent pas entre eux, et l'écran le dit avant de les montrer.
 * 3. **La position est une MARQUE, pas une largeur** : un point sur une piste
 *    0-100, d'une seule teinte, posé seulement si la valeur servie est dans
 *    ses bornes.
 *
 * Une série non lue à cet appel reste sur sa ligne avec sa raison ; une
 * position plus ancienne que la dernière observation dit les deux dates.
 */
export default function RegimeInflationLiquiditySection({ id, title, visible }) {
  const query = useMacroRegimeInflationLiquidity({ enabled: visible });
  const view = useMemo(() => (query.data ? inflationLiquidityView(query.data) : null), [query.data]);
  const shellView = view?.state === 'malformed' ? { state: 'empty' } : view;

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Où se situe chaque série dans son propre historique — un percentile, sans seuil ni étiquette"
      visible={visible}
      query={query}
      view={shellView}
      skeletonHeight={520}
      emptyReason="Réponse illisible : la forme servie n’est pas celle attendue."
    >
      {view?.state === 'ready' && (
        <div className="space-y-2.5">
          {view.notReadText && (
            <Card padding="10px 14px">
              <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                {view.notReadText}
              </div>
            </Card>
          )}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
            {view.axes.map((axis) => (
              <AxisCard key={axis.name} axis={axis} />
            ))}
          </div>
          <Card padding="12px 16px">
            <SectionFooter
              source={view.source}
              extra="séries au dernier millésime publié (révisions non suivies) · percentile = rang dans l’historique, 0 au plus bas, 100 au plus haut"
            />
          </Card>
        </div>
      )}
    </SectionShell>
  );
}

function AxisCard({ axis }) {
  return (
    <Card padding="14px 16px">
      <div className="text-[12px] uppercase tracking-[0.06em] font-medium" style={{ color: SEMANTIC_COLORS.textPrimary }}>
        {axis.label}
      </div>
      {axis.baseSentence && (
        <div className="mt-1.5 text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textSecondary }}>
          {axis.baseSentence}
        </div>
      )}
      <div className="mt-2">
        {axis.rows.map((row) => (
          <SeriesRow key={row.key} row={row} />
        ))}
      </div>
    </Card>
  );
}

function SeriesRow({ row }) {
  return (
    <div className="py-2.5" style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div className="text-[12px] min-w-0" style={{ color: SEMANTIC_COLORS.textPrimary }}>
          {row.label}
          {row.quantityLabel && (
            <span className="ml-1.5 text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
              {row.quantityLabel}
            </span>
          )}
        </div>
        {row.read && (
          <div className="font-mono font-tabular text-[12px] shrink-0" style={{ color: SEMANTIC_COLORS.textPrimary }}>
            {row.valueText}
            <span className="ml-1.5 text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
              au {row.dateText}
            </span>
          </div>
        )}
      </div>

      {!row.read ? (
        <div className="mt-1 text-[11px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
          {row.unavailableText}
        </div>
      ) : (
        <>
          <div className="mt-1.5 flex items-center gap-3">
            <PositionTrack mark={row.percentileMark} />
            <span className="font-mono font-tabular text-[11px] shrink-0" style={{ color: SEMANTIC_COLORS.textSecondary }}>
              percentile {row.percentileText}
            </span>
          </div>
          {row.baseText && (
            <div className="mt-1 text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
              Base : {row.baseText}
            </div>
          )}
          {row.fewEpisodesText && (
            <div className="mt-1 text-[10px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
              {row.fewEpisodesText}
            </div>
          )}
          {row.latestNote && (
            <div className="mt-1 text-[10px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textSecondary }}>
              {row.latestNote}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Piste 0-100 et une marque de POSITION ; hors bornes, aucune marque. */
function PositionTrack({ mark }) {
  return (
    <div
      className="relative flex-1 min-w-0"
      style={{ height: '6px', borderRadius: '3px', backgroundColor: veil(7) }}
      aria-hidden="true"
    >
      {mark !== null && (
        <div
          style={{
            position: 'absolute',
            left: `calc(${mark * 100}% - 5px)`,
            top: '-2px',
            width: '10px',
            height: '10px',
            borderRadius: '5px',
            backgroundColor: SEMANTIC_COLORS.textSecondary,
          }}
        />
      )}
    </div>
  );
}
