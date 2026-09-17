import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDateShort } from '../../utils/date';
import { formatByKind, underwaterDomain, yearTicks } from '../../utils/riskMetrics';

// Hex exigés par recharts (exception documentée dans CLAUDE.md). Une seule
// série : le bleu de la série 0 des autres graphiques, validé par le script
// dataviz contre `bg-card` (#131820). PAS de rouge : un recul n'est pas un
// statut d'alerte, et la couleur ne doit pas porter de verdict.
const COLORS = {
  line: '#2D7FF9',
  axis: '#5A6478',
  grid: '#1F2937',
  reference: '#8B95A7',
};

function UnderwaterTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="bg-bg-card border border-border rounded-card px-3 py-2 text-xs space-y-0.5">
      <div className="text-text-secondary">Semaine close le {formatDateShort(row.date)}</div>
      <div className="text-text-primary font-mono font-tabular">
        {formatByKind(row.dd, 'pct')} sous le plus haut antérieur
      </div>
    </div>
  );
}

/**
 * Courbe « sous l'eau » : le recul par rapport au plus haut antérieur, une
 * valeur par semaine ISO (la PIRE de la semaine, servie par le back). Un seul
 * axe, en %, borné à 0 en haut : une courbe collée à 0 est un titre à son
 * plus haut.
 *
 * La ligne pointillée horizontale est le drawdown maximal servi à côté : la
 * courbe doit l'atteindre exactement — c'est ce que garantit le « pire point
 * de la semaine » plutôt que le dernier.
 */
export default function UnderwaterChart({ rows, maxDrawdown }) {
  const domain = underwaterDomain(rows);
  return (
    <div className="h-[260px]" role="img" aria-label="Courbe des reculs hebdomadaires depuis le plus haut antérieur">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={COLORS.grid} vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: COLORS.axis, fontSize: 10 }}
            axisLine={{ stroke: COLORS.grid }}
            tickLine={false}
            ticks={yearTicks(rows)}
            interval="preserveStartEnd"
            minTickGap={24}
            tickFormatter={(v) => String(v).slice(0, 4)}
          />
          <YAxis
            domain={domain}
            tick={{ fill: COLORS.axis, fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            width={52}
            tickFormatter={(v) => `${v} %`}
          />
          <Tooltip content={<UnderwaterTooltip />} cursor={{ stroke: COLORS.grid }} />
          {typeof maxDrawdown === 'number' && (
            <ReferenceLine
              y={maxDrawdown}
              stroke={COLORS.reference}
              strokeDasharray="4 4"
              label={{
                value: `max ${formatByKind(maxDrawdown, 'pct')}`,
                position: 'insideBottomRight',
                fill: COLORS.reference,
                fontSize: 10,
              }}
            />
          )}
          <Area
            type="linear"
            dataKey="dd"
            stroke={COLORS.line}
            strokeWidth={1.5}
            fill={COLORS.line}
            fillOpacity={0.18}
            baseValue={0}
            isAnimationActive={false}
            activeDot={{ r: 4, fill: COLORS.line, stroke: '#131820', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
