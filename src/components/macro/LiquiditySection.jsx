import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { useMarketColors } from '../markets/colors';
import { DataUnavailable } from '../ui';
import { useMacroExtendedGroup, useMacroNetLiquidity } from '../../hooks/useMacroExtended';
import { formatNumber } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import { groupView, netLiquidityHeadline, netLiquidityView } from '../../utils/macroExtended';
import { detailKeyOf } from '../../utils/macroSeriesDetail';
import { SECTION_INDICATORS } from './extendedLabels';
import IndicatorTile from './IndicatorTile';
import MacroSeriesDetail, { useOpenSeries } from './seriesDetail/MacroSeriesDetail';
import SectionShell, { Card, SectionFooter, SectionSkeleton } from './SectionShell';
import { useThemeColors } from '../../theme/useThemeColors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function LongSeriesTooltip({ active, payload }) {
  const C = useMarketColors();
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div
      style={{
        backgroundColor: 'var(--ft-bg-card)',
        border: `0.5px solid ${C.cardBorder}`,
        borderRadius: '8px',
        padding: '8px 10px',
        fontFamily: SANS,
        fontSize: '11px',
        color: C.textSecondary,
      }}
    >
      <div style={{ color: C.textPrimary, fontWeight: 600 }}>{formatDateShort(point.date)}</div>
      <div>Liquidité nette : {formatNumber(point.trillions, 3)} Bn $</div>
      {/* Chaque point porte ses trois composantes, TOUTES EN MILLIONS — l'ON
          RRP y est déjà converti par le back depuis les milliards de
          `RRPONTSYD`. La soustraction se vérifie sans rien reconvertir. */}
      <div style={{ color: C.textTertiary }}>
        Bilan {formatNumber(point.balanceSheet / 1000, 0)} Md$ − TGA {formatNumber(point.tga / 1000, 0)} Md$ − ON RRP{' '}
        {formatNumber(point.rrp / 1000, 2)} Md$
      </div>
    </div>
  );
}

/**
 * Section « Liquidité Fed ».
 *
 * L'UNITÉ EST LE PIÈGE DE CETTE SECTION, ET IL SE JOUE DEUX FOIS.
 *
 * 1. `net_liquidity` est servie en MILLIONS de dollars (5 896 482) et se lit
 *    en milliers de milliards : 5,90 Bn $. La rendre avec le formateur des
 *    autres séries `millions_usd` donnerait « 5 896,5 Md$ », juste mais
 *    illisible pour la grandeur que ce chiffre mesure. Le libellé long
 *    « milliers de milliards de dollars » accompagne l'abréviation, qui se lit
 *    « billion » à l'anglaise une fois sur deux.
 * 2. `rrp_on` est en MILLIARDS quand ses quatre voisins du même groupe sont en
 *    millions. C'est exactement l'écart qui aurait fait servir 8 125 579 M$ au
 *    lieu de 5 898 267 M$ au 2023-01-04 côté back. Le formateur lit l'`unit`
 *    servie par série, jamais celle du groupe.
 *
 * `dates_skipped` EST DIT. Un mercredi sans les trois composantes est écarté,
 * jamais complété par report de la veille — et la liste du groupe couvre tout
 * l'historique (353 dates au 2026-09-17, presque toutes d'avant la facilité ON
 * RRP permanente), d'où un compte plus les plus récentes plutôt que la liste
 * entière.
 *
 * LA SÉRIE LONGUE EST À LA DEMANDE. Trois appels FRED de plus pour un
 * graphique que la section ne montre pas d'emblée : le lecteur l'ouvre, la
 * requête part à ce moment-là.
 */
export default function LiquiditySection({ id, title, visible }) {
  const C = useMarketColors();
  // Ligne et grille lues dans le thème (F3-b).
  const theme = useThemeColors();
  const query = useMacroExtendedGroup('liquidity', { enabled: visible });
  const [longOpen, setLongOpen] = useState(false);
  const longQuery = useMacroNetLiquidity(undefined, { enabled: visible && longOpen });

  const view = useMemo(
    () => (query.data ? groupView(query.data, 'liquidity', SECTION_INDICATORS[id]) : null),
    [query.data, id]
  );
  const headline = useMemo(
    () => netLiquidityHeadline(query.data?.data?.liquidity?.indicators?.net_liquidity),
    [query.data]
  );
  const longSeries = useMemo(() => (longQuery.data ? netLiquidityView(longQuery.data) : null), [longQuery.data]);

  // F184 : une tuile ouvre sa série en détail (back R89-5b), sous la grille.
  const openable = (view?.indicators ?? []).map((i) => detailKeyOf(i.key, 'liquidity')).filter(Boolean);
  const [openKey, openSeries] = useOpenSeries(openable);
  const openLabel = view?.indicators.find((i) => detailKeyOf(i.key, 'liquidity') === openKey)?.label ?? null;

  return (
    <SectionShell id={id} title={title} visible={visible} query={query} view={view} skeletonHeight={340}>
      {view && (
        <div className="space-y-2.5">
          {headline && (
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                <div>
                  <div
                    className="text-[10px] uppercase tracking-[0.08em] font-medium"
                    style={{ color: C.textSecondary }}
                  >
                    {headline.label}
                  </div>
                  <div
                    className="mt-1 font-mono font-tabular text-[30px] font-semibold leading-none"
                    style={{ color: C.textPrimary, letterSpacing: '-0.02em' }}
                  >
                    {headline.valueText}
                  </div>
                  <div className="mt-1 text-[11px]" style={{ color: C.textTertiary }}>
                    {headline.unitText} · mercredi du {headline.dateText}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                    {headline.changes.map((change) => (
                      <span key={change.key} className="text-[11px]" style={{ color: C.textTertiary }}>
                        {change.label}{' '}
                        <span className="font-mono font-tabular" style={{ color: C.textSecondary }}>
                          {change.text ?? '—'}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="min-w-[200px]">
                  <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: C.textSecondary }}>
                    Composantes
                  </div>
                  {headline.components.map((component) => (
                    <div key={component.key} className="flex items-baseline justify-between gap-4 py-0.5">
                      <span className="text-[11px]" style={{ color: C.textSecondary }}>
                        <span style={{ color: C.textMuted }}>{component.sign} </span>
                        {component.label}
                      </span>
                      <span
                        className="font-mono font-tabular text-[11px]"
                        style={{ color: C.textPrimary }}
                        title={component.seriesId ? `FRED ${component.seriesId}` : undefined}
                      >
                        {component.text}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {headline.method && (
                <div
                  className="mt-3 pt-3 text-[10px] leading-relaxed"
                  style={{ borderTop: `0.5px solid ${C.cardBorder}`, color: C.textTertiary }}
                >
                  {headline.method}
                </div>
              )}
              {headline.skippedText && (
                <div className="mt-1.5 text-[10px]" style={{ color: C.amber }}>
                  {headline.skippedText}
                </div>
              )}

              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => setLongOpen((open) => !open)}
                  className="text-[11px] underline underline-offset-2"
                  style={{ color: C.textSecondary }}
                  aria-expanded={longOpen}
                >
                  {longOpen ? 'Masquer la série longue' : 'Voir la série longue (deux ans, un point par mercredi)'}
                </button>
              </div>

              {longOpen && (
                <div className="mt-3">
                  {longQuery.isLoading ? (
                    <SectionSkeleton height={220} />
                  ) : longQuery.isError || !longSeries || longSeries.state !== 'ok' ? (
                    <DataUnavailable reason="La série longue n’a pas pu être chargée." />
                  ) : (
                    <>
                      <div style={{ height: '220px' }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={longSeries.points} margin={{ top: 6, right: 10, bottom: 0, left: -6 }}>
                            <CartesianGrid stroke={theme.border} strokeDasharray="2 4" vertical={false} />
                            <XAxis
                              dataKey="date"
                              tick={{ fill: C.textTertiary, fontSize: 10, fontFamily: SANS }}
                              axisLine={{ stroke: C.cardBorder }}
                              tickLine={false}
                              minTickGap={48}
                              tickFormatter={(value) => formatDateShort(value).slice(3)}
                            />
                            <YAxis
                              domain={['auto', 'auto']}
                              tick={{ fill: C.textTertiary, fontSize: 10, fontFamily: SANS }}
                              axisLine={false}
                              tickLine={false}
                              width={56}
                              tickFormatter={(value) => `${formatNumber(value, 2)} Bn`}
                            />
                            <Tooltip content={<LongSeriesTooltip />} />
                            <Line
                              type="monotone"
                              dataKey="trillions"
                              stroke={theme.info}
                              strokeWidth={1.6}
                              dot={false}
                              isAnimationActive={false}
                              connectNulls={false}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="mt-1 text-[10px]" style={{ color: C.textTertiary }}>
                        Axe en milliers de milliards de dollars · {longSeries.count} mercredis du {longSeries.firstText}{' '}
                        au {longSeries.lastText}
                        {longSeries.skippedText ? ` · ${longSeries.skippedText}` : ''}
                      </div>
                    </>
                  )}
                </div>
              )}
            </Card>
          )}

          {view.status === 'partial' && (
            <div className="text-[11px]" style={{ color: C.amber }}>
              {view.statusLabel}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5">
            {view.indicators.map((indicator) => {
              const detailKey = detailKeyOf(indicator.key, 'liquidity');
              return (
                <IndicatorTile
                  key={indicator.key}
                  indicator={indicator}
                  dense
                  onOpen={detailKey ? () => openSeries(detailKey) : null}
                  open={detailKey !== null && detailKey === openKey}
                />
              );
            })}
          </div>

          {openable.length > 0 && (
            <div className="text-xxs text-text-tertiary">
              Un clic sur le nom d’une série ouvre son détail sur tout son historique FRED, ici même.
            </div>
          )}

          {openKey && (
            <MacroSeriesDetail key={openKey} seriesKey={openKey} label={openLabel} onClose={() => openSeries(null)} />
          )}

          <SectionFooter
            source={view.source}
            cached={view.cached}
            extra="ON RRP est servi en milliards, les autres composantes en millions — chaque tuile lit l’unité de sa propre série"
          />
        </div>
      )}
    </SectionShell>
  );
}
