import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatLargeNumber, formatNumber, currencySymbol as symbolFor } from '../../utils/format';
import { CHART_CONCEPTS, CONCEPT_LABELS } from './longHistoryLabels';
import { useThemeColors } from '../../theme/useThemeColors';

// Les libs de graphique veulent des couleurs résolues, pas des classes
// Tailwind : elles sont lues dans le thème (F3-b).
const paletteOf = (c) => ({
  bar: c.info,
  barNegative: c.negative,
  axis: c.textTertiary,
  tooltipBg: c.bgCard,
  tooltipBorder: c.border,
  tooltipText: c.textPrimary,
});

export default function LongHistoryChart({ data, currency = null }) {
  const COLORS = paletteOf(useThemeColors());
  const currencySymbol = symbolFor(currency);
  const depth = data?.depth ?? null;
  const byKey = useMemo(
    () => Object.fromEntries((data?.concepts ?? []).map((c) => [c.key, c])),
    [data]
  );

  const available = CHART_CONCEPTS.filter((key) => byKey[key]);
  const firstNonEmpty =
    available.find((key) => byKey[key].count > 0) ?? available[0];
  const [selected, setSelected] = useState('revenues');
  const active = byKey[selected]?.count ? selected : firstNonEmpty;

  const concept = byKey[active];
  const chartData = useMemo(() => {
    if (!concept) return [];
    return Object.entries(concept.byYear)
      .map(([year, point]) => ({ year: Number(year), value: point.value }))
      .filter((row) => row.value !== null && row.value !== undefined)
      .sort((a, b) => a.year - b.year);
  }, [concept]);

  if (!data || available.length === 0) return null;

  const formatValue = (value) =>
    concept?.unit === 'shares'
      ? formatNumber(value, 0)
      : formatLargeNumber(value, currencySymbol);

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 h-[340px] flex flex-col">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary">
          Historique long ·{' '}
          {chartData.length > 0
            ? `${chartData.length} exercices`
            : 'aucune donnée'}
        </div>
        {/* QUATRE BARRES ET VINGT BARRES SE DESSINENT PAREIL.
            Le graphique d'ASML.AS était visuellement indiscernable de celui
            d'AAPL : même style, même axe, quatre points au lieu de vingt. Le
            régime de profondeur est donc nommé À CÔTÉ du titre, là où le regard
            se pose, et pas seulement dans le bandeau de provenance. Muet sur le
            chemin SEC et sur une profondeur longue. */}
        {depth?.shown && depth.allowsDistribution === false && depth.regimeText && (
          <span
            className="text-xxs text-text-secondary border border-border rounded-badge px-2 py-0.5 whitespace-nowrap"
            title={depth.regimeSentence ?? undefined}
          >
            {depth.regimeText}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-1 mb-3">
        {available.map((key) => {
          const isEmpty = byKey[key].count === 0;
          const isActive = key === active;
          return (
            <button
              key={key}
              type="button"
              disabled={isEmpty}
              onClick={() => setSelected(key)}
              title={isEmpty ? 'Non publié par cet émetteur' : undefined}
              className={`px-2.5 py-1 rounded-btn text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-bg-hover text-text-primary'
                  : isEmpty
                  ? 'text-text-disabled cursor-not-allowed'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {CONCEPT_LABELS[key] ?? key}
            </button>
          );
        })}
      </div>

      {chartData.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm text-text-tertiary">
          Concept non publié par cet émetteur
        </div>
      ) : (
        <div className="flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
              <XAxis
                dataKey="year"
                tick={{ fill: COLORS.axis, fontSize: 10 }}
                axisLine={{ stroke: COLORS.tooltipBorder }}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={{ fill: COLORS.axis, fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                width={72}
                tickFormatter={(value) => formatValue(value)}
              />
              <Tooltip
                cursor={{ fill: COLORS.tooltipBorder, opacity: 0.4 }}
                contentStyle={{
                  backgroundColor: COLORS.tooltipBg,
                  border: `1px solid ${COLORS.tooltipBorder}`,
                  borderRadius: 6,
                  fontSize: 12,
                }}
                labelStyle={{ color: COLORS.tooltipText }}
                formatter={(value) => [
                  formatValue(value),
                  CONCEPT_LABELS[active] ?? active,
                ]}
              />
              <Bar dataKey="value" radius={[2, 2, 0, 0]}>
                {/* Les pertes doivent se lire au premier coup d'oeil : Reddit
                    et CrowdStrike ont des exercices negatifs. */}
                {chartData.map((row) => (
                  <Cell
                    key={row.year}
                    fill={row.value < 0 ? COLORS.barNegative : COLORS.bar}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
