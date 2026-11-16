import { useMemo } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { SEMANTIC_COLORS } from '../markets/colors';
import { useMacroRegimeStress } from '../../hooks/useMacroRegime';
import { formatProbability, stressView } from '../../utils/macroRegime';
import { formatDateShort } from '../../utils/date';
import { formatPercent } from '../../utils/format';
import SectionShell, { Card, SectionFooter } from './SectionShell';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Section « Régime de stress » — `/macro/us/regime/stress`.
 *
 * LA ROUTE RELIT UN CALCUL HEBDOMADAIRE, ELLE NE CALCULE RIEN. Tant que le
 * calcul n'a jamais tourné, elle sert `no_rows` en 200 : c'est l'état de la
 * production au 2026-11-16, et la section le dit comme une absence nommée, pas
 * comme une panne.
 *
 * DEUX DATES, TOUJOURS CÔTE À CÔTE : la date du calcul (le calcul tourne-t-il ?)
 * et celle de la dernière semaine observée (de quand date la donnée ?). En
 * servir une seule ferait passer la probabilité d'il y a dix jours pour celle
 * du jour.
 *
 * AUCUNE COULEUR DIRECTIONNELLE, AUCUNE CONSIGNE. La probabilité est tracée
 * d'une seule teinte neutre ; le seuil servi est une ligne de référence, pas
 * une zone colorée. Les noms « calme » / « agité » sont ceux des deux états du
 * modèle, lus contre le seuil servi.
 */
export default function RegimeStressSection({ id, title, visible }) {
  const query = useMacroRegimeStress({ enabled: visible });
  const view = useMemo(() => (query.data ? stressView(query.data) : null), [query.data]);
  const shellView = view?.state === 'malformed' ? { state: 'empty' } : view;

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Probabilité d’être dans le régime agité de l’indice NFCI (Fed de Chicago) — calcul hebdomadaire"
      visible={visible}
      query={query}
      view={shellView}
      skeletonHeight={360}
      emptyReason="Réponse illisible : la forme servie n’est pas celle attendue."
    >
      {view?.state === 'ready' && (
        <div className="space-y-2.5">
          <Card padding="14px 16px">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                  Probabilité du régime agité
                </div>
                {view.probability === null ? (
                  <div className="mt-2 text-[12px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                    {view.noProbabilityLabel ?? `Aucune probabilité servie (raison : ${view.noProbabilityReason ?? '—'}).`}
                    {view.fitError && (
                      <div className="mt-1 font-mono text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                        {view.fitError}
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div
                      className="mt-2 font-mono font-tabular text-[28px] font-semibold leading-none"
                      style={{ color: SEMANTIC_COLORS.textPrimary, letterSpacing: '-0.02em' }}
                    >
                      {view.probabilityText}
                    </div>
                    {view.regimeLabel && (
                      <div className="mt-2 text-[11px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                        {view.regimeLabel} · seuil {view.thresholdText}
                      </div>
                    )}
                  </>
                )}
              </div>
              <div className="text-[11px] space-y-1.5" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                <div>
                  <span style={{ color: SEMANTIC_COLORS.textTertiary }}>Calcul du : </span>
                  <span className="font-mono font-tabular">{view.computedText}</span>
                </div>
                <div>
                  <span style={{ color: SEMANTIC_COLORS.textTertiary }}>Dernière semaine observée : </span>
                  <span className="font-mono font-tabular">{view.lastObservationText}</span>
                </div>
                {view.historyText && (
                  <div>
                    <span style={{ color: SEMANTIC_COLORS.textTertiary }}>Historique : </span>
                    {view.historyText}
                  </div>
                )}
              </div>
            </div>
            {view.basisLabel && (
              <div className="mt-3 text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                {view.basisLabel}
              </div>
            )}
          </Card>

          <StressChart view={view} />

          <Card padding="12px 16px">
            <SectionFooter
              source={view.source}
              dateText={view.lastObservation ? formatDateShort(view.lastObservation) : null}
              extra={`modèle à deux régimes sur ${view.seriesId ?? '—'} · aucune consigne, une mesure`}
            />
          </Card>
        </div>
      )}
    </SectionShell>
  );
}

/** La série filtrée servie (52 semaines par défaut), une seule teinte. */
function StressChart({ view }) {
  const rows = view.points;
  if (rows.length < 2) return null;
  return (
    <Card padding="14px 16px">
      <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: SEMANTIC_COLORS.textSecondary, fontFamily: SANS }}>
        Probabilité semaine par semaine — {view.pointsServed}
        {view.pointsTotal !== null ? ` semaines servies sur ${view.pointsTotal}` : ' semaines'}
      </div>
      <div className="mt-2" style={{ height: '200px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
            <CartesianGrid stroke={SEMANTIC_COLORS.cardBorder} strokeDasharray="2 4" vertical={false} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10, fill: SEMANTIC_COLORS.textTertiary }}
              stroke={SEMANTIC_COLORS.cardBorder}
              tickFormatter={(d) => formatDateShort(d)}
              minTickGap={40}
            />
            <YAxis
              domain={view.pointsInBounds ? [0, 1] : ['auto', 'auto']}
              tick={{ fontSize: 10, fill: SEMANTIC_COLORS.textTertiary }}
              stroke={SEMANTIC_COLORS.cardBorder}
              width={52}
              // Graduations en entiers : « 100,00 % » passait à la ligne à 48 px.
              tickFormatter={(v) => formatPercent(v, { withSign: false, decimals: 0 })}
            />
            {view.threshold !== null && (
              <ReferenceLine
                y={view.threshold}
                stroke={SEMANTIC_COLORS.textTertiary}
                strokeDasharray="4 4"
                label={{ value: `seuil ${view.thresholdText}`, fill: SEMANTIC_COLORS.textTertiary, fontSize: 10, position: 'insideTopRight' }}
              />
            )}
            <Tooltip
              contentStyle={{
                backgroundColor: SEMANTIC_COLORS.cardBg,
                border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
                borderRadius: '8px',
                fontSize: '11px',
                fontFamily: SANS,
              }}
              labelStyle={{ color: SEMANTIC_COLORS.textPrimary }}
              labelFormatter={(d) => formatDateShort(d)}
              formatter={(v) => [formatProbability(v), 'Probabilité du régime agité']}
            />
            <Line
              type="linear"
              dataKey="probability"
              stroke={SEMANTIC_COLORS.textSecondary}
              strokeWidth={1.5}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
