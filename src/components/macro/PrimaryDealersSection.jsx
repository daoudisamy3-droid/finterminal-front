import { useMemo } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { SEMANTIC_COLORS } from '../markets/colors';
import { useMacroPrimaryDealers } from '../../hooks/useMacroPrimaryDealers';
import { formatDateShort } from '../../utils/date';
import { formatMusd, primaryDealersView } from '../../utils/macroPrimaryDealers';
import { PD_CADENCE, PD_PERCENTILE_MEANING } from './primaryDealersLabels';
import SectionShell, { Card, SectionFooter } from './SectionShell';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Section « Primary dealers — positions nettes » — `/macro/primary-dealers/positions`
 * (back `#365`), juste après le positionnement CFTC.
 *
 * UN CINQUIÈME VOCABULAIRE, SANS VERDICT. Le COT compte des contrats nets d'une
 * catégorie de déclarants ; ceci est le stock net de titres que portent les
 * banques teneuses de marché du Trésor, en millions de dollars. Une position
 * d'intermédiaire n'est pas un pari : aucune teinte de gain ou de perte, le
 * signe est porté par « + » ou « - », un centile est une marque de POSITION.
 *
 * L'ORDRE EST LA DÉCISION : le total « y compris TIPS » et son identité d'abord
 * (c'est ce qui autorise à ranger les tranches dessous), puis le tableau.
 */
export default function PrimaryDealersSection({ id, title, visible }) {
  const query = useMacroPrimaryDealers({ enabled: visible });
  const view = useMemo(() => (query.data ? primaryDealersView(query.data) : null), [query.data]);
  const shellView = view?.state === 'malformed' ? { state: 'empty' } : view;

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Titres portés par les banques teneuses de marché du Trésor (NY Fed) — une mesure, pas un avis"
      visible={visible}
      query={query}
      view={shellView}
      skeletonHeight={520}
      emptyReason="Réponse illisible : la forme servie n’est pas celle attendue."
    >
      {view?.state === 'ready' && (
        <div className="space-y-2.5">
          <TotalCard view={view} />
          <LinesCard view={view} />
          <Card padding="12px 16px">
            <div className="text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textSecondary }}>
              {view.window.note}
            </div>
            <SectionFooter
              source={view.source}
              dateText={view.asOfText}
              extra={[
                view.ageText,
                PD_CADENCE,
                view.units ? `unité : ${view.units}` : null,
                view.unavailableCount
                  ? `${view.unavailableCount} ligne${view.unavailableCount > 1 ? 's' : ''} non servie${view.unavailableCount > 1 ? 's' : ''}`
                  : null,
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

function HistoryTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div
      className="bg-bg"
      style={{
        border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
        borderRadius: '8px',
        padding: '8px 10px',
        fontFamily: SANS,
        fontSize: '11px',
        color: SEMANTIC_COLORS.textSecondary,
      }}
    >
      <div style={{ color: SEMANTIC_COLORS.textPrimary, fontWeight: 600 }}>Semaine du {formatDateShort(point.date)}</div>
      <div className="font-mono font-tabular">{formatMusd(point.net)}</div>
    </div>
  );
}

function TotalCard({ view }) {
  const t = view.total;
  const line = t.line;
  const id = t.identity;
  return (
    <Card padding="14px 16px">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div>
          <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            {t.label ?? line?.label}, semaine du {view.asOfText}
          </div>
          {line?.ok ? (
            <>
              <div
                className="font-mono font-tabular text-[24px] font-semibold"
                style={{ color: SEMANTIC_COLORS.textPrimary, letterSpacing: '-0.02em' }}
              >
                {line.netText}
              </div>
              <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                Sur une semaine : <span className="font-mono font-tabular">{line.changeText}</span>
                {line.changeMissing && <span style={{ color: SEMANTIC_COLORS.textTertiary }}> (semaine d’avant non publiée)</span>}
              </div>
              <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                Centile <span className="font-mono font-tabular">{line.percentileText}</span> sur {line.weeks ?? '—'} semaines
                (du {view.window.fromText} au {view.window.toText})
              </div>
            </>
          ) : (
            <div className="mt-2 text-[12px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
              {line?.unavailableLabel ?? `Total non servi (raison : ${line?.unavailableReason ?? '—'}).`}
            </div>
          )}

          {/* L'identité AVANT le tableau : c'est elle qui autorise à ranger
              les tranches sous le total. */}
          {id && (
            <div
              className="mt-3 pt-2.5 text-[11px] leading-relaxed"
              style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`, color: SEMANTIC_COLORS.textSecondary }}
            >
              <div style={{ color: SEMANTIC_COLORS.textPrimary, fontWeight: 500 }}>
                {id.label ?? `Statut de la décomposition servi : ${id.status ?? '—'}`}
              </div>
              {id.status === 'not_checkable' ? (
                <div>Séries manquantes : {id.missing.length ? id.missing.join(', ') : '—'}.</div>
              ) : (
                <div>
                  Somme des composantes <span className="font-mono font-tabular">{id.sumText}</span>, écart (total − somme){' '}
                  <span className="font-mono font-tabular">{id.gapText}</span>, tolérance{' '}
                  <span className="font-mono font-tabular">{id.toleranceText}</span>.
                </div>
              )}
              {id.rule && <div style={{ color: SEMANTIC_COLORS.textTertiary }}>Composantes : {id.rule}.</div>}
            </div>
          )}
          {t.nyfedLabel && (
            <div className="mt-2 text-[10px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textTertiary }}>
              Libellé d’origine : {t.nyfedLabel}
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          {t.history.length > 1 ? (
            <>
              <div style={{ height: '200px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={t.history} margin={{ top: 6, right: 10, bottom: 0, left: 4 }}>
                    <CartesianGrid stroke={SEMANTIC_COLORS.cardBorder} strokeDasharray="2 4" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: SEMANTIC_COLORS.textTertiary, fontSize: 10, fontFamily: SANS }}
                      axisLine={{ stroke: SEMANTIC_COLORS.cardBorder }}
                      tickLine={false}
                      tickFormatter={(d) => formatDateShort(d).slice(3)}
                      minTickGap={40}
                    />
                    <YAxis
                      domain={['auto', 'auto']}
                      tick={{ fill: SEMANTIC_COLORS.textTertiary, fontSize: 10, fontFamily: SANS }}
                      axisLine={false}
                      tickLine={false}
                      width={64}
                      tickFormatter={(v) => formatMusd(v).replace(' M$', '')}
                    />
                    <Tooltip content={<HistoryTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="net"
                      stroke={SEMANTIC_COLORS.textSecondary}
                      strokeWidth={1.4}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-1 text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                Total y compris TIPS, en millions de dollars · {t.history.length} semaines du {t.historyFirstText} au{' '}
                {t.historyLastText} (fenêtre {view.window.breakName ?? '—'})
              </div>
            </>
          ) : (
            <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
              Historique du total non servi.
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function PercentileMark({ left }) {
  if (left === null) return null;
  return (
    <div
      className="relative mt-0.5"
      style={{ height: '4px', borderRadius: '2px', backgroundColor: SEMANTIC_COLORS.cardBorder }}
      aria-hidden="true"
    >
      <span
        className="absolute top-[-2px]"
        style={{
          left: `calc(${left}% - 1px)`,
          width: '2px',
          height: '8px',
          backgroundColor: SEMANTIC_COLORS.textSecondary,
        }}
      />
    </div>
  );
}

function LinesCard({ view }) {
  const decomposed = view.total.identity?.decomposes === true;
  return (
    <Card padding="12px 16px">
      <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
        Positions nettes par catégorie de titres
      </div>
      <div className="mt-1 text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textTertiary }}>
        {PD_PERCENTILE_MEANING}
        {!decomposed && ' Les tranches du Trésor ne sont pas rangées sous le total : sa décomposition n’est pas établie cette semaine.'}
      </div>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-[11px]">
          <thead>
            <tr style={{ color: SEMANTIC_COLORS.textTertiary }}>
              <th className="text-left font-normal py-1 pr-3">Catégorie</th>
              <th className="text-right font-normal py-1 pr-3">Position nette</th>
              <th className="text-right font-normal py-1 pr-3">Sur une semaine</th>
              <th className="text-left font-normal py-1 pr-3" style={{ minWidth: '110px' }}>
                Centile
              </th>
              <th className="text-right font-normal py-1">Semaines</th>
            </tr>
          </thead>
          {view.groups.map((g) => (
            <tbody key={g.key ?? g.label}>
              <tr>
                <td colSpan={5} className="pt-3 pb-1 text-[10px] uppercase tracking-[0.06em]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                  {g.label}
                </td>
              </tr>
              {g.lines.map((l) => {
                const indent = decomposed && g.key === 'treasury' && !l.isTotal;
                return (
                  <tr key={l.key} style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}>
                    <td
                      className="py-1 pr-3"
                      style={{
                        color: l.isTotal ? SEMANTIC_COLORS.textPrimary : SEMANTIC_COLORS.textSecondary,
                        fontWeight: l.isTotal ? 600 : 400,
                        paddingLeft: indent ? '14px' : 0,
                      }}
                      title={l.keyid ?? undefined}
                    >
                      {l.label ?? l.keyid}
                    </td>
                    {l.ok ? (
                      <>
                        <td className="py-1 pr-3 text-right font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textPrimary }}>
                          {l.netText}
                          {l.asOfDiffers && (
                            <div className="text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                              semaine du {l.asOfText}
                            </div>
                          )}
                        </td>
                        <td
                          className="py-1 pr-3 text-right font-mono font-tabular"
                          style={{ color: SEMANTIC_COLORS.textSecondary }}
                          title={l.changeMissing ? 'Semaine d’avant non publiée' : undefined}
                        >
                          {l.changeText}
                        </td>
                        <td className="py-1 pr-3">
                          <span className="font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textPrimary }}>
                            {l.percentileText}
                          </span>
                          <PercentileMark left={l.percentileLeft} />
                        </td>
                        <td className="py-1 text-right font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                          {l.weeks ?? '—'}
                          {l.nonNumeric ? ` (+${l.nonNumeric} sans valeur)` : ''}
                        </td>
                      </>
                    ) : (
                      <td colSpan={4} className="py-1" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                        {l.unavailableLabel ?? `Non servie (raison : ${l.unavailableReason ?? '—'}).`}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
    </Card>
  );
}
