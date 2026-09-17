import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { SEMANTIC_COLORS } from '../markets/colors';
import { useEnergyGasStorage } from '../../hooks/useEnergy';
import { gasStorageView } from '../../utils/energy';
import SectionShell, { Card, SectionFooter } from './SectionShell';
import { FreshnessCard, NoSumNote, PortfolioLinkCard, Row } from './EnergyShared';
import { GAS_NO_SUM_NOTE } from './energyLabels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Section « Gaz » — Weekly Natural Gas Storage Report de l'EIA.
 *
 * L'ÉCART À LA MOYENNE 5 ANS EST LA LECTURE UTILE, ET C'EST L'EIA QUI LE
 * PUBLIE. Le rapport porte sa propre colonne « 5-Year Average », en NIVEAU et
 * en POURCENTAGE : on relaie les deux, on ne recalcule ni la moyenne, ni
 * l'écart, ni sa fenêtre. C'est l'asymétrie qui a dessiné tout le chantier —
 * côté pétrole cet écart n'existe pas dans le rapport, donc il exige une clé.
 *
 * `five_year_window` EST AFFICHÉE parce que la fenêtre est GLISSANTE :
 * « 2021-25 » aujourd'hui, « 2022-26 » l'an prochain. Un écart à une moyenne
 * dont on ne connaît pas les années est un écart à rien.
 *
 * LA HIÉRARCHIE DES HUIT LIGNES EST DANS LA MISE EN PAGE, PAS SEULEMENT DANS
 * UNE NOTE. Mesuré au 2026-09-17, les deux identités tiennent exactement :
 *
 *   salines (222) + hors-salines (817) = Centre-Sud (1 039)
 *   Est + Midwest + Rocheuses + Pacifique + Centre-Sud (3 298) = 48 États
 *
 * Donc trois des huit lignes servies sont les totaux de trois autres, et une
 * grille de huit tuiles sommée donnerait 6 635 Bcf, soit le double du stock
 * réel. Les cinq régions de premier niveau sont donc dans la grille, les deux
 * composantes du Centre-Sud EN RETRAIT sous elles, et le total des 48 États
 * seul en pied — celui que l'EIA publie, jamais une somme calculée ici.
 *
 * AUCUN SIGNAL, AUCUNE COULEUR DIRECTIONNELLE. Les barres du graphique
 * encodent le signe par leur POSITION de part et d'autre du zéro, dans une
 * seule teinte neutre : un stockage au-dessus de sa normale saisonnière n'est
 * ni bon ni mauvais, et il n'existe pas de convention qui vaille pour huit
 * régions. `check:energy` greppe `FORBIDDEN_ENERGY_WORDS` dans ce fichier.
 */
export default function GasStorageSection({ id, title, visible }) {
  const query = useEnergyGasStorage({ enabled: visible });
  const view = useMemo(() => (query.data ? gasStorageView(query.data) : null), [query.data]);

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Stockage souterrain par région — écart à la moyenne 5 ans publiée par l’EIA"
      visible={visible}
      query={query}
      view={view}
      skeletonHeight={520}
      emptyReason="Aucune région servie par le rapport gazier de l’EIA."
    >
      {view && (
        <div className="space-y-2.5">
          <NoSumNote>{GAS_NO_SUM_NOTE}</NoSumNote>

          {/* Les cinq régions additives entre elles. */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {view.groups.topLevel.map((region) => (
              <RegionCard key={region.key} region={region} window={view.fiveYearWindow} />
            ))}
          </div>

          {/* Les DEUX COMPOSANTES du Centre-Sud, en retrait pour que la
              hiérarchie se voie à l'œil et pas seulement dans la note. */}
          {view.groups.southCentralComponents.length > 0 && (
            <div className="pl-3" style={{ borderLeft: `2px solid ${SEMANTIC_COLORS.cardBorder}` }}>
              <div
                className="mb-1.5 text-[10px] uppercase tracking-[0.08em]"
                style={{ color: SEMANTIC_COLORS.textMuted, fontFamily: SANS }}
              >
                Composantes du Centre-Sud — déjà comprises dans la ligne ci-dessus
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {view.groups.southCentralComponents.map((region) => (
                  <RegionCard key={region.key} region={region} window={view.fiveYearWindow} dense />
                ))}
              </div>
            </div>
          )}

          {/* Le total, SERVI par l'EIA et jamais recalculé. */}
          {view.groups.total && (
            <RegionCard region={view.groups.total} window={view.fiveYearWindow} emphasis />
          )}

          <DeviationChart view={view} />

          <FreshnessCard freshness={view.freshness} kind="gas" />

          <PortfolioLinkCard links={view.portfolioLinks} noSignal={view.noSignal} />

          <Card padding="12px 16px">
            <SectionFooter
              source={view.source}
              dateText={view.freshness?.periodEndText}
              extra={`${view.servedCount} lignes servies dont 3 totaux · moyenne 5 ans ${
                view.fiveYearWindow ?? '—'
              } publiée par l’EIA`}
            />
          </Card>
        </div>
      )}
    </SectionShell>
  );
}

/**
 * Une région : le stock, la variation hebdomadaire, et l'ÉCART À LA MOYENNE
 * 5 ANS EN NIVEAU ET EN POURCENTAGE — les deux, parce que ni l'un ni l'autre ne
 * suffit. Un écart de −2 Bcf sur le Centre-Sud (−0,2 %) et de +17 Bcf sur les
 * Rocheuses (+7,6 %) : le niveau seul ferait croire que le second est moindre,
 * le pourcentage seul effacerait l'ordre de grandeur.
 */
function RegionCard({ region, window: fiveYearWindow, dense = false, emphasis = false }) {
  if (!region) return null;
  return (
    <Card padding={dense ? '12px' : '14px'}>
      <div className="flex items-baseline justify-between gap-2">
        <div
          className={`uppercase tracking-[0.06em] font-medium ${emphasis ? 'text-[12px]' : 'text-[11px]'}`}
          style={{ color: emphasis ? SEMANTIC_COLORS.textPrimary : SEMANTIC_COLORS.textSecondary }}
          title={region.fullLabel ?? undefined}
        >
          {region.label ?? region.key}
        </div>
        <span className="font-mono text-[9px] shrink-0" style={{ color: SEMANTIC_COLORS.textMuted }}>
          {region.unitSuffix}
          {region.eiaLabel ? ` · ${region.eiaLabel}` : ''}
        </span>
      </div>

      {region.status !== 'ok' ? (
        <div className="mt-3 text-[11px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
          {region.unavailableReasonLabel ?? 'Région non servie par le rapport de cette semaine.'}
        </div>
      ) : (
        <>
          <div
            className={`mt-2 font-mono font-tabular font-semibold leading-none ${
              emphasis ? 'text-[28px]' : 'text-[22px]'
            }`}
            style={{ color: SEMANTIC_COLORS.textPrimary, letterSpacing: '-0.02em' }}
          >
            {region.stocksText}
          </div>

          <div className="mt-2.5 pt-2.5" style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}>
            <Row label="Variation sur une semaine" value={region.netChange1wText} />
            {/* L'écart à la moyenne 5 ans, DANS LES DEUX LECTURES. */}
            <Row
              label={`Écart à la moyenne 5 ans${fiveYearWindow ? ` (${fiveYearWindow})` : ''}`}
              value={
                region.deviationPctText
                  ? `${region.deviationText} (${region.deviationPctText})`
                  : region.deviationText
              }
              title="Moyenne et écart publiés par l’EIA, non recalculés. Fenêtre glissante."
            />
            <Row label="Moyenne 5 ans" value={region.fiveYearAverageText} dim />
            <Row
              label="Il y a un an"
              value={
                region.change1yPctText
                  ? `${region.yearAgoText} (${region.change1yPctText})`
                  : region.yearAgoText
              }
              dim
            />
          </div>
        </>
      )}
    </Card>
  );
}

/**
 * Écart à la moyenne 5 ans, en POURCENTAGE, par région.
 *
 * NE MONTRE QUE LES LIGNES ADDITIVES ENTRE ELLES plus le total, jamais les huit
 * d'un coup : mettre les composantes du Centre-Sud dans les mêmes barres que
 * leur propre total ferait lire trois fois la même région. Le total est inclus
 * parce qu'il est la seule barre qui répond à « et au global ? ».
 *
 * UNE SEULE TEINTE, et le signe par la POSITION. `pnlTextHex` et
 * `heatmapColors` sont les deux fonctions du dépôt qui peignent un signe en
 * vert ou en rouge ; ni l'une ni l'autre n'a sa place ici, parce qu'un stockage
 * au-dessus de sa normale n'est pas une bonne nouvelle en soi. La ligne de
 * référence à zéro est la moyenne 5 ans elle-même.
 */
function DeviationChart({ view }) {
  const rows = useMemo(() => {
    const regions = [...view.groups.topLevel];
    if (view.groups.total) regions.push(view.groups.total);
    return regions
      .filter((region) => region.status === 'ok' && region.deviationPct !== null)
      .map((region) => ({
        name: region.label ?? region.key,
        pct: region.deviationPct,
        level: region.deviationText,
      }));
  }, [view]);

  if (rows.length < 2) return null;

  return (
    <Card padding="14px 16px">
      <div
        className="text-[10px] uppercase tracking-[0.08em]"
        style={{ color: SEMANTIC_COLORS.textSecondary, fontFamily: SANS }}
      >
        Écart à la moyenne 5 ans {view.fiveYearWindow ? `(${view.fiveYearWindow})` : ''} — en pourcentage
      </div>
      <div className="mt-1 text-[10px]" style={{ color: SEMANTIC_COLORS.textMuted }}>
        Cinq régions et le total des 48 États. Les composantes du Centre-Sud sont exclues du graphique : elles sont
        déjà dans la barre « Centre-Sud ».
      </div>

      <div className="mt-2" style={{ height: '200px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
            <CartesianGrid stroke={SEMANTIC_COLORS.cardBorder} strokeDasharray="2 4" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 10, fill: SEMANTIC_COLORS.textTertiary }}
              stroke={SEMANTIC_COLORS.cardBorder}
              interval={0}
            />
            <YAxis
              tick={{ fontSize: 10, fill: SEMANTIC_COLORS.textTertiary }}
              stroke={SEMANTIC_COLORS.cardBorder}
              width={44}
              tickFormatter={(value) => `${value} %`}
            />
            {/* Le zéro EST la moyenne 5 ans : la ligne de référence le dit. */}
            <ReferenceLine y={0} stroke={SEMANTIC_COLORS.textTertiary} strokeWidth={1} />
            <Tooltip
              contentStyle={{
                backgroundColor: SEMANTIC_COLORS.cardBg,
                border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
                borderRadius: '8px',
                fontSize: '11px',
                fontFamily: SANS,
              }}
              labelStyle={{ color: SEMANTIC_COLORS.textPrimary }}
              formatter={(value, _name, entry) => [
                `${value} % (${entry?.payload?.level ?? '—'})`,
                'Écart à la moyenne 5 ans',
              ]}
            />
            <Bar dataKey="pct" radius={[2, 2, 2, 2]} maxBarSize={44}>
              {rows.map((row) => (
                // Une seule teinte : le signe se lit à la position, pas à la
                // couleur. Aucun vert, aucun rouge.
                <Cell key={row.name} fill={SEMANTIC_COLORS.amber} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
