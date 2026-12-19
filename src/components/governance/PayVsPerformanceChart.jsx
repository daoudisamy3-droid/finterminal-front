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
import { useThemeColors, withAlpha } from '../../theme/useThemeColors';
import { peoYearsView } from '../../utils/proxyPeos';
import { withheldView } from '../../utils/scaleErrors';
import { correctedDatesView } from '../../utils/correctedDates';
import PeoYearsBlock from './PeoYearsBlock';
import { DATES_CORRECTED, PAY_IN_TABLE, SCALE_WITHHELD } from './labels';

// Les libs de graphique veulent des couleurs résolues, pas des classes
// Tailwind : elles sont lues dans le thème (F3-b).
const paletteOf = (c) => ({
  // Deux teintes du même bleu : « attribuée » et « versée » sont deux
  // lectures d'une même grandeur, pas deux grandeurs différentes. La plus
  // sourde est le même bleu à 40 % d'opacité, lisible sur les deux fonds.
  granted: withAlpha(c.info, '66'),
  paid: c.info,
  // La ligne doit trancher sur les barres : c'est un autre axe.
  tsr: c.warning,
  axis: c.textTertiary,
  grid: c.border,
  tooltipBg: c.bgCard,
  tooltipBorder: c.border,
  tooltipText: c.textPrimary,
});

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

export default function PayVsPerformanceChart({ payVsPerformance, payTableServed = false }) {
  const COLORS = paletteOf(useThemeColors());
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
  const withheld = withheldView(payVsPerformance);
  const corrected = correctedDatesView(payVsPerformance);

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
      {/* Tout retiré (LMAT) : un cadre vide se lirait comme une panne. */}
      {!withheld.nothingLeft && (
        <>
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
        </>
      )}
      {withheld.groups.length > 0 && (
        <p className="mt-3 text-xxs text-text-secondary leading-relaxed">
          {SCALE_WITHHELD(withheld.groups)}
          {withheld.payWithheld && payTableServed && <span> {PAY_IN_TABLE}</span>}
        </p>
      )}
      {corrected.items.length > 0 && (
        <p className="mt-3 text-xxs text-text-secondary leading-relaxed">
          {DATES_CORRECTED(corrected.items)}
        </p>
      )}
      <PeoYearsBlock years={peoYearsView(payVsPerformance)} />
    </div>
  );
}
