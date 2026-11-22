import { useMemo, useState } from 'react';
import { LineChart as LineChartIcon } from 'lucide-react';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DataUnavailable, EmptyState, LoadingSkeleton, TimeframeToggle } from '../ui';
import { useTickerEstimateRevisions } from '../../hooks/useTickerEstimateRevisions';
import { formatDateShort } from '../../utils/date';
import { formatNumber } from '../../utils/format';
import { useThemeColors } from '../../theme/useThemeColors';
import {
  changeText,
  formatAxisValue,
  formatLargeAmount,
  isMissing,
  REVISION_WINDOWS,
  REVISIONS_DEFAULT_DAYS,
  revisionChart,
} from '../../utils/analysts';
import { REVISION_METRICS } from './labels';

// Palette CATÉGORIELLE, la même dans les deux thèmes (liste blanche de
// check:theme-colors). Ordre fixe, validé par le script dataviz sur la surface
// `bg-card` (#131820) : bande de luminance, chroma, séparation daltonisme et
// contraste passent tous. Axes, grille et contour du point actif suivent le
// thème (F3-b).
const COLORS = {
  series: ['#2D7FF9', '#E07000', '#8B5CF6', '#1FA89A'],
};

const WINDOW_LABELS = REVISION_WINDOWS.map((w) => w.label);
const METRIC_KEYS = Object.keys(REVISION_METRICS);

const SELECT_CLASS =
  'h-8 px-2 rounded-btn bg-bg border border-border text-xs text-text-primary focus:outline-none focus:border-border-hover';

// L'historique ne porte PAS de devise : les valeurs sont dans la devise de
// publication de chaque source, que la table de captures ne stocke pas. Aucun
// symbole n'est donc affiché — en inventer un serait le défaut RIO.L.
function formatValue(value, kind) {
  if (isMissing(value)) return '—';
  return kind === 'amount' ? formatLargeAmount(value, null) : formatNumber(value, 4);
}

function RevisionsTooltip({ active, payload, label, chart }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-bg-card border border-border rounded-card px-3 py-2 text-xs space-y-1">
      <div className="text-text-primary font-mono font-tabular">
        Capture du {formatDateShort(label)}
      </div>
      {chart.lines.map((line) => {
        const entry = payload.find((p) => p.dataKey === line.dataKey);
        return (
          <div key={line.dataKey} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-text-secondary">
              <span
                className="inline-block w-3 h-0.5"
                style={{ backgroundColor: COLORS.series[line.colorIndex % COLORS.series.length] }}
              />
              {line.label}
            </span>
            <span className="text-text-primary font-mono font-tabular">
              {entry ? formatValue(entry.value, chart.kind) : 'pas de capture'}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function Legend({ chart }) {
  return (
    <ul className="space-y-1">
      {chart.lines.map((line) => {
        const color = COLORS.series[line.colorIndex % COLORS.series.length];
        const change = changeText(line.change, chart.kind);
        return (
          <li key={line.dataKey} className="flex flex-wrap items-center gap-x-2 text-xxs">
            <svg width="18" height="6" aria-hidden="true">
              <line
                x1="0"
                y1="3"
                x2="18"
                y2="3"
                stroke={color}
                strokeWidth="2"
                strokeDasharray={line.dash}
              />
            </svg>
            <span className="text-text-primary">{line.label}</span>
            <span className="text-text-tertiary">
              · {formatNumber(line.points, 0)} capture{line.points > 1 ? 's' : ''} du{' '}
              {formatDateShort(line.firstDate)} au {formatDateShort(line.lastDate)}
            </span>
            {change && <span className="text-text-secondary font-mono font-tabular">· {change}</span>}
            {line.mismatchDates.length > 0 && (
              <span className="text-semantic-warning">
                · symbole renvoyé différent le {line.mismatchDates.map(formatDateShort).join(', ')}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function CapturesNote({ captures }) {
  if (!captures || captures.total === 0) return null;
  return (
    <div className="text-xxs text-text-tertiary space-y-1">
      <p>
        {formatNumber(captures.total, 0)} tentative{captures.total > 1 ? 's' : ''} de capture sur{' '}
        {formatNumber(captures.days, 0)} jour{captures.days > 1 ? 's' : ''}, du{' '}
        {formatDateShort(captures.first)} au {formatDateShort(captures.last)}
        {captures.notOk.length === 0
          ? ', toutes réussies.'
          : ` · ${formatNumber(captures.notOk.length, 0)} sans estimation écrite :`}
      </p>
      {captures.notOk.length > 0 && (
        <ul className="pl-3 space-y-0.5">
          {captures.notOk.map((c) => (
            <li key={c.key} className="font-mono font-tabular">
              {formatDateShort(c.day)} · {c.source} · {c.symbol} · {c.status}
              {c.httpStatus !== null ? ` (HTTP ${c.httpStatus})` : ''}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RevisionsContent({ view }) {
  const [periodKey, setPeriodKey] = useState(view.defaultPeriodKey);
  const [metric, setMetric] = useState('eps_avg');
  // La période choisie peut disparaître quand la fenêtre change : on retombe
  // alors sur la période par défaut de la nouvelle réponse.
  const activeKey = view.periods.some((p) => p.key === periodKey)
    ? periodKey
    : view.defaultPeriodKey;
  const chart = useMemo(() => revisionChart(view, activeKey, metric), [view, activeKey, metric]);
  const theme = useThemeColors();
  const axis = theme.textTertiary;
  const grid = theme.border;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        <label className="flex items-center gap-2 text-xs text-text-secondary">
          Période
          <select
            value={activeKey}
            onChange={(e) => setPeriodKey(e.target.value)}
            className={SELECT_CLASS}
          >
            {view.periods.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-xs text-text-secondary">
          Indicateur
          <select value={metric} onChange={(e) => setMetric(e.target.value)} className={SELECT_CLASS}>
            {METRIC_KEYS.map((key) => (
              <option key={key} value={key}>
                {REVISION_METRICS[key].label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {chart && chart.rows.length > 0 && (
        <>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chart.rows} margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
                <XAxis
                  dataKey="date"
                  tick={{ fill: axis, fontSize: 10 }}
                  axisLine={{ stroke: grid }}
                  tickLine={false}
                  interval="preserveStartEnd"
                  minTickGap={40}
                  tickFormatter={(value) => formatDateShort(value)}
                />
                {/* Domaine ajusté aux données : une ligne encode par la
                    position, et une révision de 0,2 % serait invisible sur un
                    axe partant de zéro (même règle que `ShortInterestChart`).
                    Seule une série plate reçoit un domaine explicite. */}
                <YAxis
                  domain={chart.yDomain}
                  tick={{ fill: axis, fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  width={84}
                  tickFormatter={(value) => formatAxisValue(value, chart.kind, chart.ySpan)}
                />
                <Tooltip
                  content={<RevisionsTooltip chart={chart} />}
                  cursor={{ stroke: grid }}
                />
                {/* `connectNulls` reste à `false` : un jour sans capture brise
                    la courbe au lieu d'être interpolé. */}
                {chart.lines.map((line) => {
                  const color = COLORS.series[line.colorIndex % COLORS.series.length];
                  return (
                    <Line
                      key={line.seriesKey}
                      type="linear"
                      dataKey={line.dataKey}
                      name={line.label}
                      stroke={color}
                      strokeWidth={2}
                      strokeDasharray={line.dash}
                      dot={(props) => {
                        const { cx, cy, payload, value, key } = props;
                        if (value === null || cx === undefined || cy === undefined) {
                          return <g key={key} />;
                        }
                        if (!chart.showAllDots && !line.isolated.has(payload.date)) {
                          return <g key={key} />;
                        }
                        return <circle key={key} cx={cx} cy={cy} r={2.5} fill={color} />;
                      }}
                      activeDot={{ r: 4, fill: color, stroke: theme.bgCard, strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  );
                })}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <Legend chart={chart} />
        </>
      )}

      {view.duplicateStoredNote && (
        <p className="text-xxs text-text-tertiary">{view.duplicateStoredNote}</p>
      )}
      <CapturesNote captures={view.captures} />
    </div>
  );
}

export default function EstimateRevisionsChart({ symbol }) {
  const [windowLabel, setWindowLabel] = useState(
    REVISION_WINDOWS.find((w) => w.days === REVISIONS_DEFAULT_DAYS).label
  );
  const days = REVISION_WINDOWS.find((w) => w.label === windowLabel).days;
  const { data: view, isLoading, isError, isPlaceholderData } = useTickerEstimateRevisions(
    symbol,
    days
  );

  let body;
  if (isLoading) {
    body = <LoadingSkeleton className="h-64" />;
  } else if (view?.state === 'unavailable') {
    body = <DataUnavailable reason={view.reason} />;
  } else if (isError || !view) {
    body = (
      <DataUnavailable reason="L’historique des estimations n’a pas pu être chargé. Réessaie plus tard." />
    );
  } else if (view.state === 'empty') {
    body = (
      <div className="space-y-3">
        <EmptyState
          icon={LineChartIcon}
          title="Aucune estimation capturée sur cette fenêtre"
          description={view.reason}
        />
        <CapturesNote captures={view.captures} />
      </div>
    );
  } else {
    body = <RevisionsContent view={view} />;
  }

  return (
    <div className="bg-bg-card border border-border rounded-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-sm font-semibold text-text-primary">Révisions du consensus</h3>
          <p className="text-xxs text-text-tertiary">
            Captures quotidiennes FinTerminal (22 h UTC) · une courbe par source et par symbole
            stocké, jamais fusionnées
          </p>
        </div>
        <div className={isPlaceholderData ? 'opacity-60' : undefined}>
          <TimeframeToggle options={WINDOW_LABELS} value={windowLabel} onChange={setWindowLabel} />
        </div>
      </div>
      <div className="p-4">{body}</div>
      <p className="px-4 py-2 border-t border-border text-xxs text-text-tertiary leading-relaxed">
        Valeurs dans la devise de publication de chaque source, que l’historique ne précise pas.
        Variation calculée par le serveur entre la première et la dernière capture connues de la
        fenêtre.
      </p>
    </div>
  );
}
