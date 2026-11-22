import { useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { formatLargeNumber, currencySymbol as symbolFor } from '../../utils/format';
import { useThemeColors } from '../../theme/useThemeColors';

// Couleurs lues dans le thème (F3-b).
const paletteOf = (c) => ({
  textTertiary: c.textTertiary,
  textSecondary: c.textSecondary,
  textPrimary: c.textPrimary,
  debt: c.negative,
  cash: c.positive,
  equity: c.info,
  tooltipBg: c.bgCard,
  tooltipBorder: c.border,
});

export default function DebtEquityChart({ balanceRows, years, currency = null }) {
  const COLORS = paletteOf(useThemeColors());
  const currencySymbol = symbolFor(currency);

  const chartData = useMemo(() => {
    if (!balanceRows || !years || years.length === 0) return [];
    const debtRow = balanceRows.find((r) => r.label === 'Dette totale');
    const cashRow = balanceRows.find((r) => r.label === 'Cash & équivalents');
    const equityRow = balanceRows.find((r) => r.label === 'Capitaux propres');

    const yearsAsc = [...years].reverse();
    return yearsAsc.map((year) => ({
      year,
      debt: debtRow?.values[year],
      cash: cashRow?.values[year],
      equity: equityRow?.values[year],
    }));
  }, [balanceRows, years]);

  if (chartData.length === 0) return null;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 h-[280px] flex flex-col">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
        Dette, Cash & Capitaux propres ({years.length} ans)
      </div>
      <div className="flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <XAxis
              dataKey="year"
              tick={{ fill: COLORS.textTertiary, fontSize: 11, fontFamily: 'JetBrains Mono' }}
              axisLine={{ stroke: COLORS.tooltipBorder }}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: COLORS.textTertiary, fontSize: 10, fontFamily: 'JetBrains Mono' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => formatLargeNumber(v, currencySymbol)}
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
              formatter={(value, name) => [formatLargeNumber(value, currencySymbol), name]}
            />
            <Legend
              wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono', paddingTop: '8px' }}
              iconType="line"
            />
            <Line
              type="monotone"
              dataKey="debt"
              name="Dette totale"
              stroke={COLORS.debt}
              strokeWidth={2}
              dot={{ fill: COLORS.debt, r: 3 }}
            />
            <Line
              type="monotone"
              dataKey="cash"
              name="Cash"
              stroke={COLORS.cash}
              strokeWidth={2}
              dot={{ fill: COLORS.cash, r: 3 }}
            />
            <Line
              type="monotone"
              dataKey="equity"
              name="Capitaux propres"
              stroke={COLORS.equity}
              strokeWidth={2}
              dot={{ fill: COLORS.equity, r: 3 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
