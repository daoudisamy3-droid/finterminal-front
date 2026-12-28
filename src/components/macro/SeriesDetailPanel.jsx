import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { useMarketColors } from '../markets/colors';
import { useThemeColors } from '../../theme/useThemeColors';
import { formatDateShort } from '../../utils/date';
import { seriesStats, valueText } from '../../utils/macroLiquidite';
import { liqMissingText } from './liquiditeSourcesLabels';
import { Card, SectionSkeleton } from './SectionShell';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';
const TABLE_ROWS = 12;

function PointTooltip({ active, payload, kind }) {
  const C = useMarketColors();
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div
      style={{
        backgroundColor: 'var(--ft-bg-card)',
        border: `0.5px solid ${C.cardBorder}`,
        borderRadius: '8px',
        padding: '6px 8px',
        fontFamily: SANS,
        fontSize: '11px',
        color: C.textSecondary,
      }}
    >
      <div style={{ color: C.textPrimary }}>{formatDateShort(point.date)}</div>
      <div className="font-mono font-tabular">{valueText(point.value, kind)}</div>
    </div>
  );
}

/** Une tuile qui ouvre sa vue détaillée au clic (clavier compris). */
export function ClickableTile({ indicator, selected, onSelect, children }) {
  const C = useMarketColors();
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`${indicator.label} : vue détaillée`}
      onClick={() => onSelect(selected ? null : indicator.key)}
      className="block w-full text-left rounded-[10px]"
      style={{ outline: selected ? `1px solid ${C.textSecondary}` : 'none', outlineOffset: '1px' }}
    >
      {children}
    </button>
  );
}

/**
 * Vue détaillée d'une tuile des sections Trésor et OFR : historique, choix de
 * période, statistiques de la période et dernières observations. Même grammaire
 * que l'explorateur de séries (une teinte neutre, aucune couleur de sens, les
 * absences comptées et jamais tracées à 0).
 *
 * `indicator` : la forme de `seriesIndicator` sur la période choisie.
 */
export default function SeriesDetailPanel({ indicator, periods, periodKey, onPeriod, loading, error, onClose }) {
  const C = useMarketColors();
  const LINE = useThemeColors().info;
  const stats = indicator ? seriesStats(indicator) : null;
  const recent = indicator ? indicator.allPoints.slice(-TABLE_ROWS).reverse() : [];

  let body;
  if (loading) body = <SectionSkeleton height={300} />;
  else if (error) body = <p className="text-[12px]" style={{ color: C.textSecondary }}>{error}</p>;
  else if (!indicator || !stats) {
    body = (
      <p className="text-[12px]" style={{ color: C.textSecondary }}>
        Aucune valeur servie sur cette période.
      </p>
    );
  } else {
    body = (
      <>
        {indicator.history.length > 1 ? (
          <div style={{ height: '240px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={indicator.history} margin={{ top: 6, right: 10, bottom: 0, left: 4 }}>
                <CartesianGrid stroke={C.cardBorder} strokeDasharray="2 4" vertical={false} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: C.textTertiary, fontSize: 10, fontFamily: SANS }}
                  axisLine={{ stroke: C.cardBorder }}
                  tickLine={false}
                  minTickGap={48}
                  tickFormatter={formatDateShort}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  tick={{ fill: C.textTertiary, fontSize: 10, fontFamily: SANS }}
                  axisLine={false}
                  tickLine={false}
                  width={72}
                  tickFormatter={(v) => valueText(v, indicator.kind)}
                />
                <Tooltip content={<PointTooltip kind={indicator.kind} />} />
                <Line type="linear" dataKey="value" stroke={LINE} strokeWidth={1.5} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-[11px]" style={{ color: C.textTertiary }}>
            Un seul point servi sur cette période : pas de courbe.
          </p>
        )}

        <dl className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-2 text-[11px]" data-testid="detail-stats">
          {[
            ['Observations', `${stats.count} du ${formatDateShort(stats.firstDate)} au ${formatDateShort(stats.lastDate)}`],
            ['Minimum', `${stats.minText} (${formatDateShort(stats.minDate)})`],
            ['Maximum', `${stats.maxText} (${formatDateShort(stats.maxDate)})`],
            ['Moyenne', stats.meanText],
            ['Sur la période', stats.changeText ?? '—'],
            ['Absences', stats.missing ? `${stats.missing} point${stats.missing > 1 ? 's' : ''} sans valeur, jamais compté${stats.missing > 1 ? 's' : ''} 0` : 'aucune'],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt style={{ color: C.textTertiary }}>{k}</dt>
              <dd className="font-mono font-tabular" style={{ color: C.textPrimary }}>
                {v}
              </dd>
            </div>
          ))}
        </dl>

        <h4 className="mt-4 mb-1 text-[11px] font-medium" style={{ color: C.textPrimary }}>
          {recent.length} dernières observations servies
        </h4>
        <table className="w-full max-w-md text-[11px]">
          <tbody>
            {recent.map((p) => (
              <tr key={p.date} style={{ borderTop: `0.5px solid ${C.cardBorder}` }}>
                <td className="py-1" style={{ color: C.textSecondary }}>
                  {formatDateShort(p.date)}
                </td>
                <td className="py-1 text-right font-mono font-tabular" style={{ color: C.textPrimary }}>
                  {p.value === null || p.value === undefined ? `— (${liqMissingText(p.reason)})` : valueText(p.value, indicator.kind)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </>
    );
  }

  return (
    <Card padding="14px 16px">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[13px] font-medium" style={{ color: C.textPrimary }}>
          {indicator?.fullLabel ?? indicator?.label ?? 'Série'}
        </h3>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Période de la vue détaillée">
          {periods.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={p.key === periodKey}
              onClick={() => onPeriod(p.key)}
              className="text-[11px] rounded-md px-2.5 py-1"
              style={{
                border: `0.5px solid ${C.cardBorder}`,
                backgroundColor: p.key === periodKey ? C.cardBg : 'transparent',
                color: p.key === periodKey ? C.textPrimary : C.textTertiary,
              }}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={onClose}
            className="text-[11px] rounded-md px-2.5 py-1"
            style={{ border: `0.5px solid ${C.cardBorder}`, color: C.textSecondary }}
          >
            Fermer
          </button>
        </div>
      </div>
      {indicator && (
        <div className="mt-1 text-[10px] leading-relaxed" style={{ color: C.textTertiary }}>
          {indicator.sourceText}
          {indicator.frequencyText ? ` · publication ${indicator.frequencyText}` : ''}
          {indicator.unit ? ` · unité servie : ${indicator.unit}` : ''}
          {indicator.exactText ? ` · dernière valeur au dollar près : ${indicator.exactText}` : ''}
        </div>
      )}
      {indicator?.servedNote && (
        <div className="mt-1 text-[11px] leading-relaxed" style={{ color: C.textSecondary }} data-testid="served-note">
          {indicator.servedNote}
        </div>
      )}
      <div className="mt-3">{body}</div>
    </Card>
  );
}
