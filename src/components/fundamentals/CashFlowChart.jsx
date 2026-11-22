import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
} from 'recharts';
import { formatLargeNumber, currencySymbol as symbolFor } from '../../utils/format';
import { useThemeColors } from '../../theme/useThemeColors';

// Couleurs lues dans le thème (F3-b).
const paletteOf = (c) => ({
  textTertiary: c.textTertiary,
  textSecondary: c.textSecondary,
  textPrimary: c.textPrimary,
  ocf: c.positive,
  capex: c.negative,
  fcf: c.premium,
  tooltipBg: c.bgCard,
  tooltipBorder: c.border,
});

export default function CashFlowChart({ cashflowRows, years, currency = null }) {
  const COLORS = paletteOf(useThemeColors());
  const currencySymbol = symbolFor(currency);

  const chartData = useMemo(() => {
    if (!cashflowRows || !years || years.length === 0) return [];
    const ocfRow = cashflowRows.find((r) => r.label === "Flux d'exploitation (OCF)");
    const capexRow = cashflowRows.find((r) => r.label === 'CapEx');
    const fcfRow = cashflowRows.find((r) => r.label === 'Free Cash Flow');

    const yearsAsc = [...years].reverse();
    return yearsAsc.map((year) => ({
      year,
      ocf: ocfRow?.values[year],
      capex: capexRow?.values[year],
      fcf: fcfRow?.values[year],
    }));
  }, [cashflowRows, years]);

  if (chartData.length === 0) return null;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 h-[280px] flex flex-col">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary mb-2">
        Flux de trésorerie ({years.length} ans)
      </div>
      <div className="flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
              iconType="rect"
            />
            <ReferenceLine y={0} stroke={COLORS.textTertiary} strokeWidth={1} />
            <Bar
              dataKey="ocf"
              name="Cash Flow Opérationnel"
              fill={COLORS.ocf}
              opacity={0.8}
              radius={[2, 2, 0, 0]}
            />
            <Bar
              dataKey="capex"
              name="CapEx"
              fill={COLORS.capex}
              opacity={0.8}
              radius={[2, 2, 0, 0]}
            />
            <Bar
              dataKey="fcf"
              name="Free Cash Flow"
              fill={COLORS.fcf}
              opacity={0.8}
              radius={[2, 2, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
