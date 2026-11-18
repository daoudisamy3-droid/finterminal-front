import { useMemo } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { SEMANTIC_COLORS } from '../markets/colors';
import { useMacroFedHoldings } from '../../hooks/useMacroFedHoldings';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';
import { fedHoldingsView } from '../../utils/macroFedHoldings';
import { SOMA_CADENCE, SOMA_DISPLAY_UNIT } from './fedHoldingsLabels';
import SectionShell, { Card, SectionFooter } from './SectionShell';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Section « Titres détenus par la Fed (SOMA) » — `/macro/soma/holdings`
 * (back `#386`), juste après « Liquidité Fed ».
 *
 * UN STOCK PUBLIÉ, SANS LECTURE DE POLITIQUE. La section montre ce que la Fed
 * détient à la dernière date publiée, poste par poste, et ce qui a bougé sur
 * une semaine et sur un an — sans qualifier le mouvement.
 *
 * L'ORDRE EST LA DÉCISION : le total et son identité d'abord (c'est elle qui
 * autorise à ranger les sept postes dessous), puis les postes, la
 * compensation d'inflation des TIPS À PART (hors du total publié), puis le
 * profil d'échéances du Trésor seul, et la note de la fenêtre.
 */
export default function FedHoldingsSection({ id, title, visible }) {
  const query = useMacroFedHoldings({ enabled: visible });
  const view = useMemo(() => (query.data ? fedHoldingsView(query.data) : null), [query.data]);
  const shellView = view?.state === 'malformed' ? { state: 'empty' } : view;

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Portefeuille de titres de la Réserve fédérale (NY Fed) — un stock publié, pas un avis"
      visible={visible}
      query={query}
      view={shellView}
      skeletonHeight={560}
      emptyReason="Réponse illisible : la forme servie n’est pas celle attendue."
    >
      {view?.state === 'ready' && (
        <div className="space-y-2.5">
          <TotalCard view={view} />
          <ComponentsCard view={view} />
          <ProfileCard profile={view.profile} />
          <Card padding="12px 16px">
            <div className="text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textSecondary }}>
              {view.window.chosenAfterMeasurement && (
                <span style={{ color: SEMANTIC_COLORS.textPrimary, fontWeight: 500 }}>
                  Fenêtre choisie après la mesure ·{' '}
                </span>
              )}
              {view.window.note}
            </div>
            <SectionFooter
              source={view.source}
              dateText={view.asOfText}
              extra={[
                view.ageText,
                SOMA_CADENCE,
                view.window.weeks ? `${view.window.weeks} dates depuis le ${view.window.fromText}` : null,
                view.units ? `unité servie : ${view.units}` : null,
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
      <div style={{ color: SEMANTIC_COLORS.textPrimary, fontWeight: 600 }}>Au {formatDateShort(point.date)}</div>
      <div className="font-mono font-tabular">
        {point.total === null ? '—' : `${formatNumber(point.total, 2)} Md$`}
      </div>
    </div>
  );
}

function TotalCard({ view }) {
  const t = view.total;
  const id = view.identity;
  return (
    <Card padding="14px 16px">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div>
          <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            {t.label}, au {view.asOfText}
          </div>
          {t.value !== null ? (
            <>
              <div
                className="font-mono font-tabular text-[24px] font-semibold"
                style={{ color: SEMANTIC_COLORS.textPrimary, letterSpacing: '-0.02em' }}
                title={t.exactText}
              >
                {t.valueText}
              </div>
              <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                Sur une semaine{view.previousDateText ? ` (depuis le ${view.previousDateText})` : ''} :{' '}
                <span className="font-mono font-tabular">{t.change1wText}</span>
                {t.change1wMissing && <span style={{ color: SEMANTIC_COLORS.textTertiary }}> (date d’avant non publiée)</span>}
              </div>
              <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                Sur un an{view.yearAgoDateText ? ` (depuis le ${view.yearAgoDateText})` : ''} :{' '}
                <span className="font-mono font-tabular">{t.change1yText}</span>
                {t.change1yMissing && <span style={{ color: SEMANTIC_COLORS.textTertiary }}> (date d’il y a un an non publiée)</span>}
              </div>
            </>
          ) : (
            <div className="mt-2 text-[12px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
              {t.unavailableLabel ?? `Total non servi (raison : ${t.unavailableReason ?? '—'}).`}
            </div>
          )}

          {/* L'identité AVANT les postes : c'est elle qui autorise à les
              ranger sous le total. */}
          {id && (
            <div
              className="mt-3 pt-2.5 text-[11px] leading-relaxed"
              style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`, color: SEMANTIC_COLORS.textSecondary }}
            >
              <div style={{ color: SEMANTIC_COLORS.textPrimary, fontWeight: 500 }}>
                {id.label ?? `Statut de la décomposition servi : ${id.status ?? '—'}`}
              </div>
              {id.status === 'not_checkable' ? (
                <div>Postes sans valeur : {id.missing.length ? id.missing.join(', ') : '—'}.</div>
              ) : (
                <div>
                  Somme des postes <span className="font-mono font-tabular">{id.sumText}</span>, écart (total − somme){' '}
                  <span className="font-mono font-tabular">{id.gapText}</span>, tolérance relative{' '}
                  <span className="font-mono font-tabular">{id.toleranceText}</span>.
                </div>
              )}
              {id.rule && <div style={{ color: SEMANTIC_COLORS.textTertiary }}>Postes : {id.rule}.</div>}
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          {view.history.length > 1 ? (
            <>
              <div style={{ height: '200px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={view.history} margin={{ top: 6, right: 10, bottom: 0, left: 4 }}>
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
                      tickFormatter={(v) => formatNumber(v, 0)}
                    />
                    <Tooltip content={<HistoryTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="total"
                      stroke={SEMANTIC_COLORS.textSecondary}
                      strokeWidth={1.4}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-1 text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                Total du portefeuille, en milliards de dollars · {view.history.length} dates du {view.historyFirstText} au{' '}
                {view.historyLastText}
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

function ComponentsCard({ view }) {
  const decomposed = view.identity?.decomposes === true;
  const tips = view.tips;
  return (
    <Card padding="12px 16px">
      <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
        Les sept postes du total
      </div>
      <div className="mt-1 text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textTertiary }}>
        {SOMA_DISPLAY_UNIT}
        {!decomposed && ' Les postes ne sont pas rangés sous le total : sa décomposition n’est pas établie à cette date.'}
      </div>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-[11px]">
          <thead>
            <tr style={{ color: SEMANTIC_COLORS.textTertiary }}>
              <th className="text-left font-normal py-1 pr-3">Poste</th>
              <th className="text-right font-normal py-1 pr-3">Montant</th>
              <th className="text-right font-normal py-1 pr-3">Sur une semaine</th>
              <th className="text-right font-normal py-1">Sur un an</th>
            </tr>
          </thead>
          <tbody>
            {view.components.map((c) => (
              <tr key={c.key} style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}>
                <td
                  className="py-1 pr-3"
                  style={{ color: SEMANTIC_COLORS.textSecondary, paddingLeft: decomposed ? '14px' : 0 }}
                >
                  {c.label}
                </td>
                {c.value !== null ? (
                  <>
                    <td
                      className="py-1 pr-3 text-right font-mono font-tabular"
                      style={{ color: SEMANTIC_COLORS.textPrimary }}
                      title={c.exactText}
                    >
                      {c.valueText}
                    </td>
                    <td
                      className="py-1 pr-3 text-right font-mono font-tabular"
                      style={{ color: SEMANTIC_COLORS.textSecondary }}
                      title={c.change1wMissing ? 'Date d’avant non publiée' : undefined}
                    >
                      {c.change1wText}
                    </td>
                    <td
                      className="py-1 text-right font-mono font-tabular"
                      style={{ color: SEMANTIC_COLORS.textSecondary }}
                      title={c.change1yMissing ? 'Date d’il y a un an non publiée' : undefined}
                    >
                      {c.change1yText}
                    </td>
                  </>
                ) : (
                  <td colSpan={3} className="py-1" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                    {c.unavailableLabel ?? `Non servi (raison : ${c.unavailableReason ?? '—'}).`}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* La compensation d'inflation des TIPS est HORS du total publié :
          servie à part, jamais additionnée, sous un trait. */}
      {tips && (
        <div
          className="mt-3 pt-2.5 text-[11px] leading-relaxed"
          style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`, color: SEMANTIC_COLORS.textSecondary }}
        >
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span style={{ color: SEMANTIC_COLORS.textPrimary, fontWeight: 500 }}>{tips.label}</span>
            <span className="font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textPrimary }} title={tips.exactText}>
              {tips.value !== null ? tips.valueText : tips.unavailableLabel ?? '—'}
            </span>
            {tips.value !== null && (
              <span className="font-mono font-tabular">
                semaine {tips.change1wText} · an {tips.change1yText}
              </span>
            )}
          </div>
          {tips.outsideTotal && <div style={{ color: SEMANTIC_COLORS.textTertiary }}>{tips.note}</div>}
        </div>
      )}
    </Card>
  );
}

function ProfileCard({ profile }) {
  if (!profile) return null;
  return (
    <Card padding="12px 16px">
      <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
        Profil d’échéances du Trésor
      </div>
      {profile.scope && (
        <div className="mt-1 text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textTertiary }}>
          {profile.scope}.
        </div>
      )}
      {profile.ok ? (
        <>
          {profile.barDrawable && (
            <div className="mt-2.5 flex h-[10px] w-full overflow-hidden" style={{ borderRadius: '3px' }} aria-hidden="true">
              {profile.buckets.map((b, i) => (
                <span
                  key={b.key}
                  style={{
                    flexGrow: b.par,
                    flexBasis: 0,
                    backgroundColor: SEMANTIC_COLORS.textSecondary,
                    opacity: 0.35 + (0.65 * i) / Math.max(1, profile.buckets.length - 1),
                    borderRight: `1px solid ${SEMANTIC_COLORS.cardBg}`,
                  }}
                />
              ))}
            </div>
          )}
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr style={{ color: SEMANTIC_COLORS.textTertiary }}>
                  <th className="text-left font-normal py-1 pr-3">Échéance restante</th>
                  <th className="text-right font-normal py-1 pr-3">Nominal</th>
                  <th className="text-right font-normal py-1">Part</th>
                </tr>
              </thead>
              <tbody>
                {profile.buckets.map((b) => (
                  <tr key={b.key} style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}>
                    <td className="py-1 pr-3" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                      {b.label}
                    </td>
                    <td
                      className="py-1 pr-3 text-right font-mono font-tabular"
                      style={{ color: SEMANTIC_COLORS.textPrimary }}
                      title={b.exactText}
                    >
                      {b.parText}
                    </td>
                    <td className="py-1 text-right font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                      {b.shareText}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2 text-[10px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            {profile.rows ?? '—'} lignes du détail au {profile.asOfText}, {profile.totalParText} au total ; le détail se
            rapproche du résumé poste par poste (tolérance {profile.toleranceText}) :{' '}
            {profile.reconciliation.map((r) => `${r.field} ${r.relDiffText}`).join(', ')}.
          </div>
        </>
      ) : (
        <div className="mt-2 text-[12px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
          {profile.unavailableLabel ?? `Profil non servi (raison : ${profile.unavailableReason ?? '—'}).`}
          {profile.unknownTypes.length > 0 && ` Types : ${profile.unknownTypes.join(', ')}.`}
          {profile.reconciliation.length > 0 && (
            <div className="mt-1 text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
              Détail contre résumé :{' '}
              {profile.reconciliation
                .map((r) => `${r.field} ${r.detailText} contre ${r.summaryText} (${r.relDiffText})`)
                .join(' ; ')}
              .
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
