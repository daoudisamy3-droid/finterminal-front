import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { SEMANTIC_COLORS } from '../markets/colors';
import { useMacroRevisions } from '../../hooks/useMacroRevisions';
import { revisionsView, statText } from '../../utils/macroRevisions';
import { REV_FLIPS_NULL, REV_SERIES_DEFAULT, REV_STATS, REVISION_SERIES } from './revisionsLabels';
import SectionShell, { Card, SectionFooter } from './SectionShell';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';
const FIRST_ROWS = 24;

/**
 * Section « Chiffres publiés et révisions (ALFRED) » —
 * `/macro/us/revisions/{clé}` (back `#382`), juste après GDPNow : l'estimation
 * du PIB, puis ce que deviennent les PREMIERS chiffres publiés une fois révisés.
 *
 * DES ÉCARTS ENTRE DEUX CHIFFRES PUBLIÉS, SANS VERDICT. Aucune teinte de gain
 * ou de perte : le signe d'une révision est porté par « + » ou « - », les
 * barres ont une seule teinte neutre.
 *
 * L'ORDRE EST LA DÉCISION : la note servie (des mesures, pas le « vrai »
 * chiffre) passe AVANT tout nombre, la fenêtre et ses trous juste après.
 */
export default function RevisionsSection({ id, title, visible }) {
  const [seriesKey, setSeriesKey] = useState(REV_SERIES_DEFAULT);
  const query = useMacroRevisions(seriesKey, { enabled: visible });
  const view = useMemo(() => (query.data ? revisionsView(query.data) : null), [query.data]);
  const shellView = view?.state === 'malformed' ? { state: 'empty' } : view;

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Première valeur publiée contre la dernière, par l’agence elle-même — une mesure, pas un avis"
      visible={visible}
      query={query}
      view={shellView}
      skeletonHeight={640}
      emptyReason="Réponse illisible : la forme servie n’est pas celle attendue."
      toolbar={<SeriesPicker value={seriesKey} onChange={setSeriesKey} />}
    >
      {view?.state === 'ready' && (
        <div className="space-y-2.5">
          <HeaderCard view={view} />
          <StatsCard view={view} />
          <ChartCard view={view} />
          <TableCard view={view} />
        </div>
      )}
    </SectionShell>
  );
}

function SeriesPicker({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Série">
      {REVISION_SERIES.map((s) => {
        const active = s.key === value;
        return (
          <button
            key={s.key}
            type="button"
            onClick={() => onChange(s.key)}
            aria-pressed={active}
            className="text-[11px] shrink-0"
            style={{
              fontFamily: SANS,
              padding: '3px 10px',
              borderRadius: '999px',
              border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
              backgroundColor: active ? SEMANTIC_COLORS.cardBg : 'transparent',
              color: active ? SEMANTIC_COLORS.textPrimary : SEMANTIC_COLORS.textTertiary,
              fontWeight: active ? 600 : 400,
            }}
          >
            {s.short}
          </button>
        );
      })}
    </div>
  );
}

function HeaderCard({ view }) {
  return (
    <Card padding="14px 16px">
      <div className="text-[13px]" style={{ color: SEMANTIC_COLORS.textPrimary, fontWeight: 500 }}>
        {view.label ?? view.series}
        {view.seriesId && (
          <span className="ml-2 font-mono text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            {view.seriesId}
          </span>
        )}
      </div>
      <div className="mt-1 text-[11px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
        Grandeur comparée : {view.quantityText ?? view.quantity ?? '—'}
        {!view.unitKnown && view.unit ? ` · unité servie : ${view.unit}` : ''}
      </div>
      {/* La note servie AVANT tout nombre : des mesures, pas le « vrai » chiffre. */}
      {view.note && (
        <div
          className="mt-2 text-[11px] leading-relaxed"
          style={{
            color: SEMANTIC_COLORS.textSecondary,
            backgroundColor: SEMANTIC_COLORS.amberSoft,
            border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
            borderRadius: '8px',
            padding: '8px 10px',
          }}
        >
          <span style={{ color: SEMANTIC_COLORS.amber, fontWeight: 600 }}>Ce que c’est · </span>
          {view.note}
        </div>
      )}
      <div className="mt-2 text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textSecondary }}>
        Observations de {view.windowFromText} à {view.windowToText}, dont la première publication date d’au moins{' '}
        {view.minAgeDays ?? '—'} jours (publiées au plus tard le {view.cutoffText}) : plus jeunes, elles n’ont pas eu le temps
        d’être révisées. {view.completeCount ?? '—'} comparées sur {view.observationsCount ?? '—'}.
        {view.missing.length > 0 && (
          <span style={{ color: SEMANTIC_COLORS.textTertiary }}>
            {' '}
            Sans première ou dernière valeur lisible : {view.missingText.join(', ')}.
          </span>
        )}
      </div>
      <div className="mt-1 text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
        Dernier millésime lu : {view.latestVintageText}
      </div>
    </Card>
  );
}

function StatsCard({ view }) {
  const cols = [
    { stats: view.stats, maxText: view.maxDateText, title: 'Toute la fenêtre' },
    { stats: view.statsWithout2020, maxText: view.maxDateWithout2020Text, title: 'Sans l’année 2020' },
  ];
  return (
    <Card padding="12px 16px">
      <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
        Ampleur des révisions, dernière valeur moins première
      </div>
      <div className="mt-1 text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textTertiary }}>
        L’année 2020 est servie à part : ses mouvements, hors d’échelle, pèsent sur les moyennes.
      </div>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-[11px]">
          <thead>
            <tr style={{ color: SEMANTIC_COLORS.textTertiary }}>
              <th className="text-left font-normal py-1 pr-3" />
              {cols.map((c) => (
                <th key={c.title} className="text-right font-normal py-1 pr-3">
                  {c.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {REV_STATS.map((row) => (
              <tr key={row.key} style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}>
                <td className="py-1 pr-3" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                  {row.label}
                </td>
                {cols.map((c) => {
                  const text = statText(c.stats, row, view.unit);
                  return (
                    <td
                      key={c.title}
                      className="py-1 pr-3 text-right font-mono font-tabular"
                      style={{ color: SEMANTIC_COLORS.textPrimary }}
                    >
                      {text ?? <span className="font-sans text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>{REV_FLIPS_NULL}</span>}
                      {row.kind === 'revision_max' && c.stats?.max_date && (
                        <span className="font-sans text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                          {' '}
                          ({c.maxText})
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function RevisionTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const o = payload[0].payload;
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
      <div style={{ color: SEMANTIC_COLORS.textPrimary, fontWeight: 600 }}>{o.periodText}</div>
      <div className="font-mono font-tabular">
        {o.firstText} → {o.latestText}
      </div>
      <div className="font-mono font-tabular">révision {o.revisionText}</div>
      <div>première publication le {o.firstReleaseText}</div>
    </div>
  );
}

function ChartCard({ view }) {
  // Axe chronologique : l'ordre servi (les plus récentes d'abord) est
  // simplement lu à l'envers pour l'axe du temps — aucun classement.
  const points = useMemo(() => view.observations.slice().reverse(), [view.observations]);
  if (points.length < 2) return null;
  return (
    <Card padding="12px 16px">
      <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
        Révision par observation
      </div>
      <div className="mt-2" style={{ height: '200px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={points} margin={{ top: 6, right: 10, bottom: 0, left: 4 }}>
            <CartesianGrid stroke={SEMANTIC_COLORS.cardBorder} strokeDasharray="2 4" vertical={false} />
            <XAxis
              dataKey="periodText"
              tick={{ fill: SEMANTIC_COLORS.textTertiary, fontSize: 10, fontFamily: SANS }}
              axisLine={{ stroke: SEMANTIC_COLORS.cardBorder }}
              tickLine={false}
              minTickGap={40}
            />
            <YAxis
              tick={{ fill: SEMANTIC_COLORS.textTertiary, fontSize: 10, fontFamily: SANS }}
              axisLine={false}
              tickLine={false}
              width={52}
            />
            <ReferenceLine y={0} stroke={SEMANTIC_COLORS.textTertiary} />
            <Tooltip content={<RevisionTooltip />} cursor={{ fill: SEMANTIC_COLORS.cardBorder }} />
            <Bar dataKey="revision" fill={SEMANTIC_COLORS.textSecondary} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
        Au-dessus de zéro : la dernière valeur dépasse la première ; en dessous : elle lui est inférieure. Une seule teinte.
      </div>
    </Card>
  );
}

function TableCard({ view }) {
  const [all, setAll] = useState(false);
  const rows = all ? view.observations : view.observations.slice(0, FIRST_ROWS);
  return (
    <Card padding="12px 16px">
      <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
        Première publication et dernière valeur
      </div>
      <div className="mt-1 text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textTertiary }}>
        Ordre servi, les plus récentes d’abord. Une révision de 0 est mesurée : la valeur n’a pas bougé.
      </div>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-[11px]">
          <thead>
            <tr style={{ color: SEMANTIC_COLORS.textTertiary }}>
              <th className="text-left font-normal py-1 pr-3">{view.quarterly ? 'Trimestre' : 'Mois'}</th>
              <th className="text-right font-normal py-1 pr-3">Publiée le</th>
              <th className="text-right font-normal py-1 pr-3">Première valeur</th>
              <th className="text-right font-normal py-1 pr-3">Dernière valeur</th>
              <th className="text-right font-normal py-1">Révision</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.date} style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}>
                <td className="py-1 pr-3" style={{ color: SEMANTIC_COLORS.textPrimary }}>
                  {o.periodText}
                </td>
                <td className="py-1 pr-3 text-right font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                  {o.firstReleaseText}
                </td>
                <td className="py-1 pr-3 text-right font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                  {o.firstText}
                </td>
                <td className="py-1 pr-3 text-right font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textPrimary }}>
                  {o.latestText}
                </td>
                <td className="py-1 text-right font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                  {o.revisionText}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {view.observations.length > FIRST_ROWS && (
        <button
          type="button"
          onClick={() => setAll((x) => !x)}
          className="mt-2 text-[11px]"
          style={{ color: SEMANTIC_COLORS.textSecondary, textDecoration: 'underline', fontFamily: SANS }}
        >
          {all ? `Revenir aux ${FIRST_ROWS} plus récentes` : `Afficher les ${view.observations.length} observations`}
        </button>
      )}
      <SectionFooter
        source={view.source}
        dateText={view.windowToText}
        extra={`millésimes ALFRED (Fed de Saint-Louis) · dernier millésime ${view.latestVintageText}`}
      />
    </Card>
  );
}
