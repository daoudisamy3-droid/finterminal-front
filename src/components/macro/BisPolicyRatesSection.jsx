import { Fragment, useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { useMarketColors } from '../markets/colors';
import { useBisPolicyRates } from '../../hooks/useMacroBis';
import { formatNumber } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import { POLICY_PERIODS, policyHistoryView, policyRatesView, rateText } from '../../utils/macroBis';
import SectionShell, { Card } from './SectionShell';
import IndicatorTile from './IndicatorTile';
import { BisFreshness, DetailState, PeriodButtons, ServedNote } from './BisParts';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';
const REFERENCE = 'Référence ailleurs';

/**
 * Section « Taux directeurs (BRI) » — `/macro/bis/policy-rates` (back #1450),
 * sous-onglet Taux. Un tableau de toutes les zones servies (taux en vigueur,
 * écart au taux précédent en points, date du dernier changement, dernier
 * point du fichier) ; au clic sur une zone, son historique de changements.
 * Pour les États-Unis et la zone euro, la phrase servie qui renvoie à FRED et
 * à la BCE est sous la ligne : la BRI n'y est pas la référence. Aucune teinte
 * de hausse ou de baisse : un taux se lit, l'écran ne le juge pas.
 */
export default function BisPolicyRatesSection({ id, title, visible }) {
  const C = useMarketColors();
  const query = useBisPolicyRates(null, { enabled: visible });
  const view = useMemo(() => (query.data ? policyRatesView(query.data) : null), [query.data]);
  const [area, setArea] = useState(null);

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Taux directeurs des banques centrales, tels que la BRI les compile — une valeur vaut jusqu’au changement suivant"
      visible={visible}
      query={query}
      view={view}
      skeletonHeight={420}
      emptyReason="Aucune zone servie par la BRI."
    >
      {view?.state === 'ready' && (
        <div className="space-y-2.5">
          {area && <PolicyDetail area={area} visible={visible} onClose={() => setArea(null)} />}
          <Card padding="12px 16px">
            {!area && (
              <div className="mb-2 text-[11px]" style={{ color: C.textTertiary }}>
                Choisissez une zone pour voir l’historique de ses changements de taux.
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]" style={{ fontFamily: SANS, minWidth: '560px' }}>
                <thead>
                  <tr style={{ color: C.textTertiary }} className="text-[10px] uppercase tracking-[0.06em]">
                    <th className="text-left font-medium py-1.5 pr-3">Zone</th>
                    <th className="text-right font-medium py-1.5 px-3">Taux</th>
                    <th className="text-right font-medium py-1.5 px-3">Écart au précédent</th>
                    <th className="text-right font-medium py-1.5 px-3">En vigueur depuis</th>
                    <th className="text-right font-medium py-1.5 pl-3">Dernier point</th>
                  </tr>
                </thead>
                <tbody>
                  {view.rows.map((r) => (
                    <Fragment key={r.area}>
                      <tr style={{ borderTop: `0.5px solid ${C.cardBorder}` }}>
                        <td className="py-1.5 pr-3">
                          <button
                            type="button"
                            onClick={() => setArea(r.area)}
                            aria-pressed={area === r.area}
                            aria-label={`Historique — ${r.name}`}
                            className="text-left underline-offset-2 hover:underline"
                            style={{ color: area === r.area ? C.textPrimary : C.textSecondary }}
                          >
                            {r.name}
                          </button>
                          {r.isAggregate && (
                            <span className="ml-1.5 text-[10px]" style={{ color: C.textTertiary }}>
                              agrégat
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono font-tabular" style={{ color: C.textPrimary }}>
                          {r.valueText}
                        </td>
                        <td
                          className="py-1.5 px-3 text-right font-mono font-tabular"
                          style={{ color: r.changeText ? C.textSecondary : C.textTertiary }}
                          title={r.changeText ? undefined : 'Un seul taux servi : pas de précédent'}
                        >
                          {r.changeText ?? '—'}
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono font-tabular" style={{ color: C.textSecondary }}>
                          {r.inForceSinceText}
                        </td>
                        <td className="py-1.5 pl-3 text-right font-mono font-tabular" style={{ color: C.textTertiary }}>
                          {r.lastValueText}
                          {r.lastValueAgeDays !== null && r.lastValueAgeDays > 31 && (
                            <span className="block text-[10px]">il y a {formatNumber(r.lastValueAgeDays, 0)} j</span>
                          )}
                        </td>
                      </tr>
                      {(r.referenceElsewhere || r.areaNote) && (
                        <tr>
                          <td colSpan={5} className="pb-2 space-y-1">
                            <ServedNote prefix={REFERENCE} text={r.referenceElsewhere} />
                            <ServedNote prefix="Note" text={r.areaNote} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            <BisFreshness freshness={view.freshness} />
          </Card>
        </div>
      )}
    </SectionShell>
  );
}

function PolicyDetail({ area, visible, onClose }) {
  const C = useMarketColors();
  const [period, setPeriod] = useState('5a');
  const query = useBisPolicyRates(area, { enabled: visible });
  const view = useMemo(() => (query.data ? policyHistoryView(query.data, period) : null), [query.data, period]);

  return (
    <DetailState query={query} view={view}>
      {view?.state === 'ready' && (
        <Card padding="14px 16px">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <PeriodButtons
              periods={POLICY_PERIODS}
              value={period}
              onChange={setPeriod}
              label={`Période de l’historique — ${view.name}`}
            />
            <button type="button" onClick={onClose} className="text-[11px]" style={{ color: C.textTertiary }}>
              Fermer
            </button>
          </div>
          {view.referenceElsewhere && (
            <div className="mt-2.5">
              <ServedNote prefix={REFERENCE} text={view.referenceElsewhere} />
            </div>
          )}
          <div className="mt-2.5 grid gap-2.5 md:grid-cols-[minmax(0,240px)_1fr]">
            <IndicatorTile
              indicator={{
                label: `${view.name} · taux directeur`,
                value: view.value,
                valueText: view.valueText,
                dateText: `En vigueur depuis le ${view.inForceSinceText} · dernier point ${view.lastValueText} · Source : BRI`,
                changes: [
                  { key: 'prev', label: view.previousDateText ? `depuis le ${view.previousDateText}` : 'précédent', text: view.changeText },
                  { key: 'window', label: `depuis le ${view.windowStartText}`, text: view.windowChangeText },
                  { key: 'min', label: 'plus bas', text: view.minText },
                  { key: 'max', label: 'plus haut', text: view.maxText },
                ],
                history: [],
                seriesId: null,
                note: null,
              }}
            />
            <div>
              <div style={{ height: '220px' }} role="img" aria-label={`Historique du taux directeur — ${view.name}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={view.points} margin={{ top: 6, right: 10, bottom: 0, left: 4 }}>
                    <CartesianGrid stroke={C.cardBorder} strokeDasharray="2 4" vertical={false} />
                    <XAxis
                      dataKey="t"
                      type="number"
                      scale="time"
                      domain={['dataMin', 'dataMax']}
                      tick={{ fill: C.textTertiary, fontSize: 10, fontFamily: SANS }}
                      axisLine={{ stroke: C.cardBorder }}
                      tickLine={false}
                      tickFormatter={(t) => formatDateShort(new Date(t).toISOString().slice(0, 10)).slice(3)}
                      minTickGap={40}
                    />
                    <YAxis
                      domain={['auto', 'auto']}
                      tick={{ fill: C.textTertiary, fontSize: 10, fontFamily: SANS }}
                      axisLine={false}
                      tickLine={false}
                      width={44}
                      tickFormatter={(v) => formatNumber(v, 2)}
                    />
                    <Tooltip
                      contentStyle={{ backgroundColor: C.cardBg, border: `0.5px solid ${C.cardBorder}`, fontSize: 11 }}
                      labelFormatter={(t) => formatDateShort(new Date(t).toISOString().slice(0, 10))}
                      formatter={(v) => [rateText(v), 'Taux']}
                    />
                    <Line
                      type="stepAfter"
                      dataKey="value"
                      stroke={C.textPrimary}
                      strokeWidth={1.5}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-1 text-[10px]" style={{ color: C.textTertiary }}>
                {view.changesInWindow} changement{view.changesInWindow > 1 ? 's' : ''} sur la période
                {view.changesTotal !== null ? `, ${view.changesTotal} depuis le ${view.firstPeriodText}` : ''} · la
                valeur vaut jusqu’au {view.lastValueText}, dernier point du fichier, pas au-delà
              </div>
            </div>
          </div>
          {view.methodNote && (
            <div className="mt-2.5 text-[10px] leading-relaxed" style={{ color: C.textTertiary }}>
              Définition publiée par la BRI (en anglais) : {view.methodNote}
            </div>
          )}
          {view.areaNote && (
            <div className="mt-2">
              <ServedNote prefix="Note" text={view.areaNote} />
            </div>
          )}
        </Card>
      )}
    </DetailState>
  );
}
