import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { SEMANTIC_COLORS } from '../markets/colors';
import { useMacroChokepoints } from '../../hooks/useMacroChokepoints';
import { formatDateShort } from '../../utils/date';
import { chokepointsView, formatChange, formatCount, formatTonnes } from '../../utils/macroChokepoints';
import { CP_WINDOW_MEANING } from './chokepointsLabels';
import SectionShell, { Card, SectionFooter } from './SectionShell';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Section « Détroits et canaux — passages de navires » —
 * `/macro/portwatch/chokepoints` (back `#378`, FMI PortWatch), juste après le
 * gaz : les stocks d'énergie, puis les routes par lesquelles elle passe.
 *
 * DES COMPTES DE NAVIRES, SANS VERDICT. Aucune teinte de gain ou de perte, le
 * signe d'une variation est porté par « + » ou « - », aucun détroit n'est mis
 * en avant ni retrié.
 *
 * L'ORDRE EST LA DÉCISION : la note du tonnage ESTIMÉ et la règle de
 * décomposition passent AVANT le tableau, la citation demandée par la source
 * reste visible sous lui.
 */
export default function ChokepointsSection({ id, title, visible }) {
  const query = useMacroChokepoints({ enabled: visible });
  const view = useMemo(() => (query.data ? chokepointsView(query.data) : null), [query.data]);
  const shellView = view?.state === 'malformed' ? { state: 'empty' } : view;

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Navires comptés par PortWatch (FMI) dans 28 détroits et canaux — une mesure, pas un avis"
      visible={visible}
      query={query}
      view={shellView}
      skeletonHeight={620}
      emptyReason="Réponse illisible : la forme servie n’est pas celle attendue."
    >
      {view?.state === 'ready' && (
        <div className="space-y-2.5">
          <HeaderCard view={view} />
          <TableCard view={view} />
          <Card padding="12px 16px">
            <div className="text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textSecondary }}>
              {view.citation}
              {view.termsUrl && (
                <>
                  {' · '}
                  <a
                    href={view.termsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: SEMANTIC_COLORS.textSecondary, textDecoration: 'underline' }}
                  >
                    conditions d’utilisation du FMI
                  </a>
                </>
              )}
            </div>
            <SectionFooter
              source={view.source}
              dateText={view.asOfText}
              extra={[view.ageText, view.cadenceText, view.readFromText !== '—' ? `fenêtre lue depuis le ${view.readFromText}` : null]
                .filter(Boolean)
                .join(' · ')}
            />
          </Card>
        </div>
      )}
    </SectionShell>
  );
}

function WeeklyTooltip({ active, payload }) {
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
      <div style={{ color: SEMANTIC_COLORS.textPrimary, fontWeight: 600 }}>7 jours au {formatDateShort(point.date)}</div>
      <div className="font-mono font-tabular">{formatCount(point.passages)} passages</div>
    </div>
  );
}

function HeaderCard({ view }) {
  const [selectedId, setSelectedId] = useState(null);
  const selected = view.chokepoints.find((c) => c.id === selectedId) ?? view.chokepoints[0];
  return (
    <Card padding="14px 16px">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="text-[11px] leading-relaxed space-y-2" style={{ color: SEMANTIC_COLORS.textSecondary }}>
          <div style={{ color: SEMANTIC_COLORS.textPrimary, fontWeight: 500 }}>
            Dernière date publiée : {view.asOfText}
            {view.ageText ? ` (${view.ageText})` : ''}
          </div>
          <div>{CP_WINDOW_MEANING(view.sumDays, view.offsetDays)}</div>
          {view.decomposition && (
            <div>
              Cargo et pétroliers forment le total : <span className="font-mono">{view.decomposition}</span>.
            </div>
          )}
          {/* La note du tonnage AVANT le tableau : c'est une estimation. */}
          {view.tonnageNote && (
            <div
              style={{
                backgroundColor: SEMANTIC_COLORS.amberSoft,
                border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
                borderRadius: '8px',
                padding: '8px 10px',
              }}
            >
              <span style={{ color: SEMANTIC_COLORS.amber, fontWeight: 600 }}>Tonnage · </span>
              {view.tonnageNote}
            </div>
          )}
          {!view.countMatches && (
            <div style={{ color: SEMANTIC_COLORS.textTertiary }}>
              Le compte servi ({view.count ?? '—'}) diffère du nombre de détroits reçus ({view.chokepoints.length}).
            </div>
          )}
        </div>

        <div className="lg:col-span-2 min-w-0">
          <label className="text-[11px] flex flex-wrap items-center gap-2" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            Passages par semaine de 7 jours :
            <select
              value={selected.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="bg-bg text-[11px]"
              style={{
                color: SEMANTIC_COLORS.textPrimary,
                border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
                borderRadius: '6px',
                padding: '2px 6px',
              }}
            >
              {view.chokepoints.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          {selected.weekly.length > 1 ? (
            <>
              <div className="mt-2" style={{ height: '200px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={selected.weekly} margin={{ top: 6, right: 10, bottom: 0, left: 4 }}>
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
                      width={48}
                      tickFormatter={(v) => formatCount(v)}
                    />
                    <Tooltip content={<WeeklyTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="passages"
                      stroke={SEMANTIC_COLORS.textSecondary}
                      strokeWidth={1.4}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-1 text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                {selected.name} · {selected.weekly.length} semaines servies
                {selected.weeklyMissing
                  ? ` · ${selected.weeklyMissing} semaine${selected.weeklyMissing > 1 ? 's' : ''} sans somme (un jour manque), courbe coupée`
                  : ''}
              </div>
            </>
          ) : (
            <div className="mt-2 text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
              Historique hebdomadaire non servi pour ce détroit.
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function ChangeCell({ cmp }) {
  return (
    <td
      className="py-1 pr-3 text-right font-mono font-tabular"
      style={{ color: SEMANTIC_COLORS.textSecondary }}
      title={cmp.changeReasonLabel ?? undefined}
    >
      {formatChange(cmp.change)}
      {cmp.changeReasonLabel && (
        <div className="text-[10px] font-sans" style={{ color: SEMANTIC_COLORS.textTertiary }}>
          {cmp.changeReasonLabel}
        </div>
      )}
    </td>
  );
}

function TableCard({ view }) {
  return (
    <Card padding="12px 16px">
      <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
        Passages par détroit, sur {view.sumDays ?? '—'} jours
      </div>
      <div className="mt-1 text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textTertiary }}>
        Ordre servi par PortWatch, sans classement. « — » : un jour manque dans la somme, jamais un zéro ; un 0 est un zéro publié.
      </div>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-[11px]">
          <thead>
            <tr style={{ color: SEMANTIC_COLORS.textTertiary }}>
              <th className="text-left font-normal py-1 pr-3">Détroit ou canal</th>
              <th className="text-right font-normal py-1 pr-3">Passages</th>
              <th className="text-right font-normal py-1 pr-3">Il y a un an</th>
              <th className="text-right font-normal py-1 pr-3">Variation</th>
              <th className="text-right font-normal py-1 pr-3">dont cargo</th>
              <th className="text-right font-normal py-1 pr-3">dont pétroliers</th>
              <th className="text-right font-normal py-1 pr-3">Tonnage estimé</th>
              <th className="text-right font-normal py-1">Jours sans passage</th>
            </tr>
          </thead>
          <tbody>
            {view.chokepoints.map((c) => (
              <tr key={c.id} style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}>
                <td className="py-1 pr-3" style={{ color: SEMANTIC_COLORS.textPrimary }} title={c.id}>
                  {c.name}
                  {c.lastDateDiffers && (
                    <div className="text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                      arrêté au {c.lastDateText}
                    </div>
                  )}
                </td>
                <td className="py-1 pr-3 text-right font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textPrimary }}>
                  {formatCount(c.total.last)}
                </td>
                <td className="py-1 pr-3 text-right font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                  {formatCount(c.total.ago)}
                </td>
                <ChangeCell cmp={c.total} />
                <td className="py-1 pr-3 text-right font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                  {formatCount(c.cargo.last)}
                </td>
                <td className="py-1 pr-3 text-right font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                  {formatCount(c.tanker.last)}
                </td>
                <td
                  className="py-1 pr-3 text-right font-mono font-tabular"
                  style={{ color: SEMANTIC_COLORS.textSecondary }}
                  title={`Il y a un an : ${formatTonnes(c.tonnage.ago)} · variation ${formatChange(c.tonnage.change)}`}
                >
                  {formatTonnes(c.tonnage.last)}
                </td>
                <td className="py-1 text-right font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                  {c.zeroDays ?? '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
