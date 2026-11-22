import { useMemo, useState } from 'react';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LineChart as ChartIcon } from 'lucide-react';
import { EmptyState, LoadingSkeleton } from '../ui';
import { useWatchlistChart } from '../../hooks/useWatchlistChart';
import {
  CARRIED_TOKEN,
  chartReasonLabel,
  chartView,
  footnote,
  formatBase100,
  truncationNotice,
} from '../../utils/watchlistChart';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';
import { useThemeColors } from '../../theme/useThemeColors';

/**
 * Le marqueur d'un point REPORTÉ — même forme et même teinte que
 * `PortfolioValueChart`, parce qu'il dit exactement la même chose : la clôture
 * de ce jour-là vient d'un jour antérieur.
 *
 * Le drapeau est LU dans la ligne, où `toRows` l'a posé depuis
 * `carried_forward_dates` servi par le back. Rien n'est redérivé ici.
 */
function CarriedDot({ cx, cy, payload, flag }) {
  const theme = useThemeColors();
  if (!payload?.[flag] || cx === undefined || cy === undefined) return null;
  return (
    <circle
      cx={cx}
      cy={cy}
      r={2.5}
      fill={theme[CARRIED_TOKEN]}
      stroke={theme.border}
      strokeWidth={0.5}
    />
  );
}

/**
 * L'infobulle : la date, puis chaque série VISIBLE avec sa valeur base 100.
 *
 * Les séries masquées n'y figurent pas — les afficher quand même ferait de la
 * bascule un simple effacement visuel, alors qu'elle sert justement à réduire
 * ce qu'on lit.
 */
function ChartTooltip({ active, payload, metas, hidden }) {
  const theme = useThemeColors();
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const visibles = metas.filter((m) => !hidden.has(m.key) && m.hasValues);
  if (visibles.length === 0) return null;

  return (
    <div className="bg-bg-card border border-border rounded-card px-3 py-2 text-xs space-y-1.5 min-w-[200px]">
      <div className="text-text-primary font-mono font-tabular">
        {formatDateShort(row.date)}
      </div>
      <div className="space-y-0.5">
        {visibles.map((meta) => {
          const value = row[meta.key];
          const carried = row[`${meta.key}__carried`] === true;
          return (
            <div key={meta.key} className="space-y-0.5">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-text-secondary">
                  <span
                    className="inline-block w-2 h-0.5"
                    style={{ backgroundColor: meta.color }}
                  />
                  {meta.symbol}
                </span>
                <span className="font-mono font-tabular text-text-primary">
                  {formatBase100(value)}
                </span>
              </div>
              {/* Un point reporté est SIGNALÉ, pas deviné : sans ça, une ligne
                  plate se lit comme un marché calme là où la place était
                  fermée. */}
              {carried && (
                <div className="text-xxs" style={{ color: theme[CARRIED_TOKEN] }}>
                  clôture reportée
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** L'enveloppe : le titre reste, quel que soit l'état du graphe. */
function Shell({ children, subtitle }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm text-text-primary font-medium">
          Comparaison sur 1 an
        </h3>
        {subtitle && (
          <span className="text-xxs text-text-tertiary">{subtitle}</span>
        )}
      </div>
      {children}
    </div>
  );
}

export default function WatchlistChart() {
  const theme = useThemeColors();
  const query = useWatchlistChart();
  const [hidden, setHidden] = useState(() => new Set());

  const view = useMemo(
    () => chartView(query.data, { isLoading: query.isLoading, isError: query.isError }),
    [query.data, query.isLoading, query.isError]
  );

  function toggle(key) {
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  if (view.state === 'pending') {
    return (
      <Shell>
        <LoadingSkeleton className="h-[300px]" />
      </Shell>
    );
  }

  // Un échec du graphe tient dans SA carte. Le tableau en dessous est servi
  // par un autre hook et n'en sait rien.
  if (view.state === 'failed') {
    return (
      <Shell>
        <EmptyState
          icon={ChartIcon}
          title="La comparaison n’a pas pu être chargée"
          description="Le tableau ci-dessous est à jour : les deux viennent de requêtes distinctes."
        />
      </Shell>
    );
  }

  if (view.state === 'empty') {
    return (
      <Shell>
        <EmptyState
          icon={ChartIcon}
          title="Aucun titre à comparer"
          description="Suis un titre ci-dessous : sa courbe apparaîtra ici, ramenée à base 100 face au S&P 500."
        />
      </Shell>
    );
  }

  const notice = truncationNotice(view);
  const traceables = view.metas.filter((m) => m.hasValues);

  return (
    <Shell
      subtitle={
        view.from && view.to
          ? `${formatDateShort(view.from)} – ${formatDateShort(view.to)} · ${view.sessions} séances`
          : null
      }
    >
      {/* --- La légende, et c'est elle qui commande l'affichage ---------- */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {view.metas.map((meta) => {
          const off = hidden.has(meta.key);
          const reason = chartReasonLabel(meta.unavailableReason);
          return (
            <button
              key={meta.key}
              type="button"
              onClick={() => meta.hasValues && toggle(meta.key)}
              disabled={!meta.hasValues}
              title={
                reason
                  ? `${meta.symbol} — ${reason}`
                  : meta.partial
                    ? `${meta.symbol} — série partielle, base au ${meta.baseDateLabel}`
                    : `${meta.symbol} — masquer ou afficher`
              }
              className={`inline-flex items-baseline gap-1.5 text-xxs transition-colors ${
                meta.hasValues
                  ? off
                    ? 'text-text-tertiary hover:text-text-secondary'
                    : 'text-text-primary'
                  : 'text-text-disabled cursor-not-allowed'
              }`}
            >
              <span
                className="inline-block w-3 h-0.5 shrink-0 self-center"
                style={{
                  backgroundColor: off || !meta.hasValues ? theme.textDisabled : meta.color,
                  // La référence est visuellement distincte : trait pointillé,
                  // choisi sur `kind === "index"` et jamais sur le symbole.
                  ...(meta.isIndex
                    ? { backgroundImage: 'none', borderTop: `2px dotted ${off ? theme.textDisabled : meta.color}`, height: 0 }
                    : {}),
                }}
              />
              <span className="font-mono">{meta.symbol}</span>
              {meta.isIndex && <span className="text-text-tertiary">réf.</span>}
              {/* Une série partielle PORTE sa base à l'écran : elle ne démarre
                  pas au même point que les autres, et une comparaison avec
                  elle commence plus tard. */}
              {meta.partial && meta.baseDateLabel && (
                <span className="text-text-tertiary">
                  dès le {meta.baseDateLabel}
                </span>
              )}
              {reason && <span className="text-text-tertiary">indisponible</span>}
            </button>
          );
        })}
      </div>

      {notice && <p className="text-xxs text-semantic-warning">{notice}</p>}

      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={view.rows} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
            <XAxis
              dataKey="date"
              tick={{ fill: theme.textTertiary, fontSize: 10 }}
              axisLine={{ stroke: theme.border }}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={44}
              tickFormatter={(value) => formatDateShort(value)}
            />
            {/* Domaine ajusté, PAS forcé à zéro — une ligne encode la valeur par
                la POSITION. Et surtout : AUCUN format monétaire. L'axe est en
                base 100, le payload dit `fx_converted: false`, et un « € » ou
                un « $ » ici mentirait sur l'unité. */}
            <YAxis
              domain={['auto', 'auto']}
              tick={{ fill: theme.textTertiary, fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              width={48}
              tickFormatter={(value) => formatNumber(value, 0)}
            />
            <Tooltip
              content={<ChartTooltip metas={view.metas} hidden={hidden} />}
              cursor={{ stroke: theme.border }}
            />

            {traceables
              .filter((meta) => !hidden.has(meta.key))
              .map((meta) => (
                /* `connectNulls` reste à son défaut `false` : c'est lui qui
                   BRISE la ligne sur un trou. Le passer à `true` tirerait une
                   droite par-dessus une séance où la place ne cotait pas —
                   c'est-à-dire dessinerait une valeur que personne n'a
                   mesurée. Et un `null` n'est jamais remplacé par 0 en amont :
                   la ligne ne tombe pas sur l'axe. */
                <Line
                  key={meta.key}
                  type="linear"
                  dataKey={meta.key}
                  name={meta.symbol}
                  stroke={meta.color}
                  strokeWidth={meta.isIndex ? 1.3 : 1.6}
                  strokeDasharray={meta.isIndex ? '4 3' : undefined}
                  dot={<CarriedDot flag={`${meta.key}__carried`} />}
                  activeDot={{ r: 3, fill: meta.color }}
                  isAnimationActive={false}
                />
              ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* --- Ce que le graphe est, et ce qu'il n'est pas ----------------- */}
      <p className="text-xxs text-text-tertiary leading-relaxed">
        {footnote(view)}
      </p>
    </Shell>
  );
}
