import { useMemo } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatLargeNumber, formatNumber } from '../../utils/format';

// Les libs de graphique veulent des hex, pas des classes Tailwind : c'est
// l'exception documentée dans CLAUDE.md.
const COLORS = {
  // Deux teintes du même bleu : « attribuée » et « versée » sont deux
  // lectures d'une même grandeur, pas deux grandeurs différentes.
  granted: '#1B4F91',
  paid: '#2D7FF9',
  // La ligne doit trancher sur les barres : c'est un autre axe.
  tsr: '#FFB800',
  axis: '#5A6478',
  grid: '#1F2937',
  tooltipBg: '#131820',
  tooltipBorder: '#1F2937',
  tooltipText: '#E5E9F0',
};

const CURRENCY = '$';

const KEYS = {
  granted: 'Rémunération attribuée',
  paid: 'Rémunération effectivement versée',
  tsr: 'TSR (base 100 $)',
};

/**
 * ATTENTION — le TSR n'est PAS un pourcentage. Ne pas « corriger » vers
 * `formatPercent`.
 *
 * `total_shareholder_return` est la valeur, imposée par la SEC, de 100 $
 * investis à l'ouverture de la période : AAPL va de 131,69 à 233,88, NVDA
 * jusqu'à 1 445,67. Le passer dans `formatPercent` afficherait
 * « +1 445,67 % » — faux d'un ordre de grandeur. D'où `formatNumber` et un
 * axe explicitement intitulé « base 100 $ ».
 */
function tsrLabel(value) {
  return `${formatNumber(value, 0)} $`;
}

export default function PayVsPerformanceChart({ payVsPerformance }) {
  const years = payVsPerformance?.years ?? [];

  const chartData = useMemo(
    () =>
      years.map((y) => ({
        // Seule l'année est lisible sur un axe ; la date complète reste dans
        // l'infobulle via `fiscalYearEnd`.
        year: y.fiscalYearEnd ? String(y.fiscalYearEnd).slice(0, 4) : '—',
        fiscalYearEnd: y.fiscalYearEnd,
        [KEYS.granted]: y.peoTotalComp,
        [KEYS.paid]: y.peoActuallyPaidComp,
        [KEYS.tsr]: y.totalShareholderReturn,
      })),
    [years]
  );

  if (chartData.length === 0) return null;

  const peoName = payVsPerformance?.peoName ?? null;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
        <h3 className="text-sm font-semibold text-text-primary">
          Rémunération vs performance
          {peoName ? ` — ${peoName}` : ''}
        </h3>
        {/* Profondeur réelle du dépôt : 5 exercices chez les émetteurs
            établis, 2 chez Reddit. Jamais de profondeur affichée d'office. */}
        <span className="text-xxs text-text-tertiary">
          {chartData.length} exercice{chartData.length > 1 ? 's' : ''} publiés
        </span>
      </div>
      <p className="text-xxs text-text-tertiary mb-3 leading-relaxed">
        L'écart entre rémunération attribuée et effectivement versée reflète la
        variation de valeur des actions non acquises. Le TSR est la valeur de
        100 $ investis au début de la période — pas un pourcentage.
      </p>

      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 4, right: 8, left: 8, bottom: 0 }}
          >
            <CartesianGrid stroke={COLORS.grid} vertical={false} />
            <XAxis
              dataKey="year"
              tick={{ fill: COLORS.axis, fontSize: 10 }}
              axisLine={{ stroke: COLORS.grid }}
              tickLine={false}
            />
            <YAxis
              yAxisId="left"
              tick={{ fill: COLORS.axis, fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              width={72}
              tickFormatter={(v) => formatLargeNumber(v, CURRENCY)}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              tick={{ fill: COLORS.axis, fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              width={56}
              tickFormatter={(v) => formatNumber(v, 0)}
            />
            <Tooltip
              cursor={{ fill: COLORS.grid, opacity: 0.4 }}
              contentStyle={{
                backgroundColor: COLORS.tooltipBg,
                border: `1px solid ${COLORS.tooltipBorder}`,
                borderRadius: 6,
                fontSize: 12,
              }}
              labelStyle={{ color: COLORS.tooltipText }}
              formatter={(value, name) => [
                name === KEYS.tsr
                  ? tsrLabel(value)
                  : formatLargeNumber(value, CURRENCY),
                name,
              ]}
            />
            <Legend
              wrapperStyle={{ fontSize: 11, color: COLORS.axis }}
              iconType="square"
            />
            <Bar
              yAxisId="left"
              dataKey={KEYS.granted}
              fill={COLORS.granted}
              radius={[2, 2, 0, 0]}
            />
            <Bar
              yAxisId="left"
              dataKey={KEYS.paid}
              fill={COLORS.paid}
              radius={[2, 2, 0, 0]}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey={KEYS.tsr}
              stroke={COLORS.tsr}
              strokeWidth={2}
              dot={{ r: 3, fill: COLORS.tsr }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
