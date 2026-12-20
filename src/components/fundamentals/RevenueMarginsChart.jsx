import { useMemo } from 'react';
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { formatLargeNumber, formatPercent, currencySymbol as symbolFor } from '../../utils/format';
import { useThemeColors } from '../../theme/useThemeColors';

// Couleurs lues dans le thème (F3-b).
const paletteOf = (c) => ({
  textTertiary: c.textTertiary,
  textSecondary: c.textSecondary,
  textPrimary: c.textPrimary,
  bar: c.info,
  grossMargin: c.positive,
  opMargin: c.warning,
  netMargin: c.premium,
  tooltipBg: c.bgCard,
  tooltipBorder: c.border,
});

export default function RevenueMarginsChart({ incomeRows, years, currency = null }) {
  const COLORS = paletteOf(useThemeColors());
  const currencySymbol = symbolFor(currency);

  const chartData = useMemo(() => {
    if (!incomeRows || !years || years.length === 0) return [];
    const revenueRow = incomeRows.find((r) => r.label === "Chiffre d'affaires");
    const grossRow = incomeRows.find((r) => r.label === 'Marge brute');
    const opRow = incomeRows.find((r) => r.label === 'Résultat opérationnel');
    const netRow = incomeRows.find((r) => r.label === 'Résultat net');

    // F160 : la ligne peut rester affichée SANS valeur (Yahoo ne la sert plus) ;
    // sans chiffre d'affaires, pas de graphique, et jamais une barre à zéro.
    if (!revenueRow || Object.keys(revenueRow.values).length === 0) return [];

    const yearsAsc = [...years].reverse();
    return yearsAsc.map((year) => {
      const revenue = revenueRow.values[year];
      const gross = grossRow?.values[year];
      const op = opRow?.values[year];
      const net = netRow?.values[year];
      return {
        year,
        revenue: revenue ?? null,
        grossMargin: revenue && gross ? (gross / revenue) * 100 : null,
        opMargin: revenue && op ? (op / revenue) * 100 : null,
        netMargin: revenue && net ? (net / revenue) * 100 : null,
      };
    });
  }, [incomeRows, years]);

  if (chartData.length === 0) return null;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 h-[320px] flex flex-col">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
        CA & Marges ({years.length} ans)
      </div>
      <div className="flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <XAxis
              dataKey="year"
              tick={{ fill: COLORS.textTertiary, fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={{ stroke: COLORS.tooltipBorder }}
              tickLine={false}
            />
            <YAxis
              yAxisId="left"
              tick={{ fill: COLORS.textTertiary, fontSize: 10, fontFamily: 'JetBrains Mono' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => formatLargeNumber(v, currencySymbol)}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              tick={{ fill: COLORS.textTertiary, fontSize: 10, fontFamily: 'JetBrains Mono' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `${v.toFixed(0)}%`}
              domain={[0, 100]}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: COLORS.tooltipBg,
                border: `1px solid ${COLORS.tooltipBorder}`,
                borderRadius: '6px',
                fontSize: '12px',
                fontFamily: 'JetBrains Mono',
              }}
              labelStyle={{ color: COLORS.textSecondary }}
              itemStyle={{ color: COLORS.textPrimary }}
              formatter={(value, name) => {
                if (name === "Chiffre d'affaires")
                  return [formatLargeNumber(value, currencySymbol), name];
                return [
                  formatPercent(value, { alreadyPercent: true, withSign: false, decimals: 1 }),
                  name,
                ];
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono', paddingTop: '8px' }}
              iconType="line"
            />
            <Bar
              yAxisId="left"
              dataKey="revenue"
              name="Chiffre d'affaires"
              fill={COLORS.bar}
              opacity={0.7}
              radius={[2, 2, 0, 0]}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="grossMargin"
              name="Marge brute"
              stroke={COLORS.grossMargin}
              strokeWidth={2}
              dot={{ fill: COLORS.grossMargin, r: 3 }}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="opMargin"
              name="Marge op."
              stroke={COLORS.opMargin}
              strokeWidth={2}
              dot={{ fill: COLORS.opMargin, r: 3 }}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="netMargin"
              name="Marge nette"
              stroke={COLORS.netMargin}
              strokeWidth={2}
              dot={{ fill: COLORS.netMargin, r: 3 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
