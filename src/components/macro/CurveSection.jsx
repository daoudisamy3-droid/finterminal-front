import { useMemo } from 'react';

import { SEMANTIC_COLORS } from '../markets/colors';
import { DataUnavailable } from '../ui';
import { useMacroCurve, useMacroExtendedGroup } from '../../hooks/useMacroExtended';
import {
  alignCurve,
  fedTargetRange,
  groupView,
  missingTenorsText,
  spreadRows,
} from '../../utils/macroExtended';
import { SECTION_INDICATORS } from './extendedLabels';
import CurveChart from './CurveChart';
import IndicatorTile from './IndicatorTile';
import SectionShell, { Card, SectionFooter, SectionSkeleton } from './SectionShell';
import TermPremiumBlock from './TermPremiumBlock';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function Tile({ label, value, sub, mono = true }) {
  return (
    <div
      className="flex flex-col"
      style={{
        backgroundColor: SEMANTIC_COLORS.cardBg,
        border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
        borderRadius: '10px',
        padding: '12px 14px',
        fontFamily: SANS,
      }}
    >
      <div
        className="text-[10px] uppercase tracking-[0.06em] font-medium"
        style={{ color: SEMANTIC_COLORS.textSecondary }}
      >
        {label}
      </div>
      <div
        className={`mt-1.5 text-[19px] font-semibold leading-none ${mono ? 'font-mono font-tabular' : ''}`}
        style={{ color: SEMANTIC_COLORS.textPrimary, letterSpacing: '-0.02em' }}
      >
        {value}
      </div>
      {sub && (
        <div className="mt-1 text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
          {sub}
        </div>
      )}
    </div>
  );
}

/**
 * Section « Courbe des taux ».
 *
 * DEUX REQUÊTES, ET C'EST LE SEUL ENDROIT DE LA PAGE OÙ IL Y EN A DEUX :
 * `/macro/us/curve` pour le graphique et `?groups=rates` pour les taux
 * directeurs. Elles ne se remplacent pas — la courbe est une séance sur onze
 * maturités, le groupe est une série par maturité avec son historique — et
 * elles ne se doublent pas non plus : elles PARTAGENT leurs entrées de cache
 * d'observations côté back (DGS2, DGS10, DGS30, T10Y2Y). La courbe coûte
 * 14 appels FRED à froid et ZÉRO quand `rates` est déjà chaud.
 *
 * `spreads` est recalculé par le back SUR LA COURBE SERVIE, donc sur la même
 * séance que le graphique ; `spread_10y_2y` du groupe est la série T10Y2Y de
 * FRED, qui peut porter une date différente. Les deux sont affichés et
 * nommés : au 2026-09-17, 0,33 pt sur la courbe du 15/09 contre 0,27 pt sur
 * T10Y2Y au 16/09. Ce n'est pas une incohérence, ce sont deux séances.
 */
export default function CurveSection({ id, title, visible }) {
  const curveQuery = useMacroCurve(undefined, { enabled: visible });
  const ratesQuery = useMacroExtendedGroup('rates', { enabled: visible });

  const curve = useMemo(() => (curveQuery.data ? alignCurve(curveQuery.data) : null), [curveQuery.data]);
  const rates = useMemo(
    () => (ratesQuery.data ? groupView(ratesQuery.data, 'rates', SECTION_INDICATORS[id]) : null),
    [ratesQuery.data, id]
  );
  const targetRange = useMemo(
    () => fedTargetRange(ratesQuery.data?.data?.rates?.indicators),
    [ratesQuery.data]
  );

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Une séance, onze maturités cotées — aucune interpolation"
      visible={visible}
      query={curveQuery}
      view={curve ? { state: 'ok' } : null}
      skeletonHeight={420}
      emptyReason="La courbe n’a pas pu être construite."
    >
      {curve && (
        <div className="space-y-2.5">
          <Card>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <div className="text-[12px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                Séance du {curve.asOfText}
                <span style={{ color: SEMANTIC_COLORS.textTertiary }}>
                  {' '}
                  · date lue sur le {curve.referenceTenor === '10Y' ? '10 ans' : curve.referenceTenor}, puis chaque
                  maturité à cette date exacte
                </span>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {spreadRows(curve.spreads).map((spread) => (
                  <span key={spread.key} className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                    {spread.label}{' '}
                    <span className="font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textPrimary }}>
                      {spread.text}
                    </span>
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-2">
              <CurveChart rows={curve.rows} curves={curve.curves} hasReal={curve.hasReal} />
            </div>

            {/* `missing_tenors` est DIT, par courbe. Une maturité absente n'est
                pas un défaut d'affichage : le 1 mois n'existe qu'après 2001 et
                le 20 ans a un trou de 1987 à 1993. */}
            {curve.curves.map((c) => {
              const text = missingTenorsText(c);
              if (!text) return null;
              return (
                <div key={c.key} className="mt-2 text-[11px]" style={{ color: SEMANTIC_COLORS.amber }}>
                  {text}
                </div>
              );
            })}

            {/* Le back cale la séance sur le 10 ans : la date servie peut ne pas
                être la date visée (2026-08-14 pour un −1 mois au 2026-08-15). */}
            {curve.curves.filter((c) => c.shifted).length > 0 && (
              <div className="mt-2 text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                {curve.curves
                  .filter((c) => c.shifted)
                  .map((c) => `${c.label} : séance du ${c.dateText} (la plus proche du ${c.targetDate})`)
                  .join(' · ')}
              </div>
            )}

            <SectionFooter source={curve.source} dateText={curve.asOfText} />
          </Card>

          {/* Taux directeurs : un appel de plus, sur le groupe `rates`. */}
          {ratesQuery.isLoading ? (
            <SectionSkeleton height={140} />
          ) : ratesQuery.isError || !rates || rates.state !== 'ok' ? (
            <DataUnavailable reason="Les taux directeurs n’ont pas pu être chargés." />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                {targetRange && (
                  <Tile
                    label={targetRange.label}
                    value={targetRange.text}
                    sub={`${targetRange.dateText}${
                      targetRange.seriesIds.length ? ` · FRED ${targetRange.seriesIds.join(', ')}` : ''
                    }`}
                  />
                )}
                {rates.indicators.map((indicator) => (
                  <IndicatorTile key={indicator.key} indicator={indicator} />
                ))}
              </div>
              <SectionFooter
                source={rates.source}
                cached={rates.cached}
                extra="Les deux écarts ci-dessus viennent de la courbe servie ; les tuiles d’écart sont les séries T10Y2Y et T10Y3M de FRED, qui peuvent porter une autre séance"
              />
            </>
          )}

          {/* Prime de terme (R58-2) : une ligne du MÊME groupe `rates`, aucune
              requête de plus. Bloc à part, avec ses propres états : une série
              muette ne retire pas les taux directeurs, et l'inverse. */}
          <TermPremiumBlock query={ratesQuery} />
        </div>
      )}
    </SectionShell>
  );
}
