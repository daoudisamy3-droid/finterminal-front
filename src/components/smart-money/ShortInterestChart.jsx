import {
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatLargeNumber, formatNumber, formatPercent } from '../../utils/format';
import { formatDateShort } from '../../utils/date';
import { CHANGE_UNAVAILABLE_LABELS } from './labels';
import { useThemeColors } from '../../theme/useThemeColors';

// Les libs de graphique veulent des couleurs résolues, pas des classes
// Tailwind : elles sont lues dans le thème (F3-b).
const paletteOf = (c) => ({
  line: c.warning,
  break: c.textSecondary,
  axis: c.textTertiary,
  grid: c.border,
});

const isMissing = (value) =>
  value === null || value === undefined || Number.isNaN(value);

// Un point de rupture porte le nouveau nom d'émetteur ; l'ancien vit sur le
// point précédent. Afficher les deux dit POURQUOI la série avant et après
// n'est pas comparable — « changement d'émetteur » seul obligerait à le
// deviner.
function breakLabel(brk) {
  if (brk.previousIssueName && brk.issueName) {
    return `${brk.previousIssueName} → ${brk.issueName}`;
  }
  return brk.issueName ?? "Changement d'émetteur";
}

function truncate(text, max = 34) {
  if (!text || text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

// Rend un point UNIQUEMENT sur les cycles isolés entre deux trous, que la
// ligne ne peut pas relier et qui seraient donc invisibles. Partout ailleurs
// il ne dessine rien : la série est dense, un point par cycle la noierait.
function IsolatedDot({ cx, cy, payload, dotColor }) {
  if (!payload?.isIsolated || cx === undefined || cy === undefined) return null;
  return <circle cx={cx} cy={cy} r={2.5} fill={dotColor} />;
}

function ShortInterestTooltip({ active, payload }) {
  // Recharts écarte du payload les points dont la valeur est nulle : un cycle
  // sans déclaration n'ouvre donc jamais d'infobulle, et il n'y a pas de
  // branche à écrire pour lui. Le trou se lit à la coupure de la courbe, et
  // l'en-tête en donne le compte.
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  const reasonLabel = point.changeUnavailableReason
    ? CHANGE_UNAVAILABLE_LABELS[point.changeUnavailableReason] ?? null
    : null;

  return (
    <div className="bg-bg-card border border-border rounded-card px-3 py-2 text-xs space-y-1">
      <div className="text-text-primary font-mono font-tabular">
        {formatDateShort(point.settlementDate)}
      </div>
      <div className="text-text-secondary font-mono font-tabular">
        {isMissing(point.shortInterest)
          ? '—'
          : formatLargeNumber(point.shortInterest, 'act.')}
      </div>
      {/* Le tooltip porte la nuance point par point, que l'en-tête ne peut pas
          donner : un point de la série peut être clampé ou porter une
          variation neutralisée sans que le dernier point le soit. */}
      {!isMissing(point.daysToCover) && (
        <div className="text-text-tertiary font-mono font-tabular">
          {formatNumber(point.daysToCover, 2)} j de couverture
          {point.daysToCoverIsClamped && !isMissing(point.daysToCoverFinra) && (
            <span> · FINRA {formatNumber(point.daysToCoverFinra, 2)}</span>
          )}
        </div>
      )}
      {isMissing(point.changePercent) ? (
        reasonLabel && <div className="text-text-tertiary">{reasonLabel}</div>
      ) : (
        <div className="text-text-tertiary font-mono font-tabular">
          {formatPercent(point.changePercent, {
            alreadyPercent: true,
            decimals: 2,
          })}
        </div>
      )}
      {point.seriesBreak && (
        <div className="text-semantic-warning">Rupture de série</div>
      )}
    </div>
  );
}

export default function ShortInterestChart({ axis, coverage }) {
  const COLORS = paletteOf(useThemeColors());
  if (!axis || axis.length === 0) return null;

  const breaks = coverage?.seriesBreaks ?? [];
  const gapCount = coverage?.gaps?.length ?? 0;

  return (
    <div className="bg-bg-card border border-border rounded-card p-4 h-[320px] flex flex-col">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="text-xxs uppercase tracking-wider text-text-tertiary">
          Évolution · {formatNumber(axis.length, 0)} cycles
          {gapCount > 0 && (
            <span className="text-text-tertiary">
              {' '}
              · {formatNumber(gapCount, 0)} sans déclaration
            </span>
          )}
        </div>
        {breaks.length > 0 && (
          <div
            className="text-xxs text-semantic-warning text-right max-w-[60%]"
            title={breaks.map(breakLabel).join(' · ')}
          >
            {breaks.map((brk) => (
              <div key={brk.settlementDate}>
                {truncate(breakLabel(brk))}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={axis}
            margin={{ top: 4, right: 8, left: 8, bottom: 0 }}
          >
            {/* L'axe porte TOUS les cycles attendus, trous inclus (injectés par
                le normalizer avec `shortInterest: null`). Ne passer que les
                cycles déclarés produirait un espacement régulier là où il
                manque des dates — ABIT afficherait 39 pas égaux pour 46 cycles
                réels, un mensonge d'espacement en plus d'une droite tirée
                par-dessus les trous. */}
            <XAxis
              dataKey="settlementDate"
              tick={{ fill: COLORS.axis, fontSize: 10 }}
              axisLine={{ stroke: COLORS.grid }}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={40}
              tickFormatter={(value) => formatDateShort(value)}
            />
            {/* Domaine ajusté aux données, pas forcé à zéro. Une LIGNE encode
                la valeur par la position, pas par l'aire — la règle du zéro
                obligatoire vaut pour les barres. Forcé à 0, le +40 % d'EOG
                (12 M -> 17 M) se lisait comme une droite, et la série que ce
                bloc existe pour montrer devenait illisible. `auto` conserve des
                graduations rondes et englobe le zéro là où il est réel (ABIT
                touche 0 au 31/12/2025). */}
            <YAxis
              domain={['auto', 'auto']}
              tick={{ fill: COLORS.axis, fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              width={72}
              tickFormatter={(value) => formatLargeNumber(value, '')}
            />
            <Tooltip
              content={<ShortInterestTooltip />}
              cursor={{ stroke: COLORS.grid }}
            />
            {breaks.map((brk) => (
              <ReferenceLine
                key={brk.settlementDate}
                x={brk.settlementDate}
                stroke={COLORS.break}
                strokeDasharray="3 3"
              />
            ))}
            {/* `connectNulls` reste à son défaut `false` : c'est lui qui brise
                la courbe sur les trous. Le passer à `true` relierait deux
                cycles distants d'un mois par une droite qui n'a jamais existé. */}
            <Line
              type="linear"
              dataKey="shortInterest"
              stroke={COLORS.line}
              strokeWidth={1.5}
              dot={<IsolatedDot dotColor={COLORS.line} />}
              activeDot={{ r: 3, fill: COLORS.line }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
