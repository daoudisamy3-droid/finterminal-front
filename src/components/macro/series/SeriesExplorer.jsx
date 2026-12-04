import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { useMarketColors } from '../../markets/colors';
import { DataUnavailable } from '../../ui';
import { useMacroSeries } from '../../../hooks/useMacroSeries';
import { formatDateShort } from '../../../utils/date';
import {
  AGGREGATION_OPTIONS,
  FREQUENCY_OPTIONS,
  SERIES_MENU,
  UNITS_OPTIONS,
  ZONE_GROUP_LABELS,
  formatSeriesValue,
  optionLabel,
  parseSeriesSearch,
  readSeries,
  seriesErrorText,
  seriesLabel,
  servedFrequencyLabel,
  servedUnitLabel,
} from '../../../utils/macroSeries';
import { formatObservationDate } from '../labels';
import { Card, SectionSkeleton } from '../SectionShell';
import SeriesSearch from './SeriesSearch';
import { useThemeColors } from '../../../theme/useThemeColors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';
const TABLE_ROWS = 12;
// Une seule teinte neutre (celle de la liquidité, le bleu d'information du
// thème, F3-b) : une série n'a pas de sens de gain ou de perte.

// Les US servent des jours (AAAA-MM-JJ), la BCE des mois (AAAA-MM) ou des
// trimestres (AAAA-Qn) : chaque forme garde sa précision.
const formatSeriesDate = (date) => (/^\d{4}-\d{2}-\d{2}$/.test(date) ? formatDateShort(date) : formatObservationDate(date));

const US_ONLY = ['fin', 'unites', 'frequence', 'agregation'];

const controlStyleOf = (C) => ({
  backgroundColor: C.cardBg,
  border: `0.5px solid ${C.cardBorder}`,
  borderRadius: '8px',
  color: C.textPrimary,
  fontFamily: SANS,
  fontSize: '12px',
  padding: '6px 8px',
});
const labelStyleOf = (C) => ({ color: C.textSecondary, fontFamily: SANS });

function Field({ id, label, children }) {
  const C = useMarketColors();
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <label htmlFor={id} className="text-[10px] uppercase tracking-[0.08em]" style={labelStyleOf(C)}>
        {label}
      </label>
      {children}
    </div>
  );
}

function PointTooltip({ active, payload }) {
  const C = useMarketColors();
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div
      style={{
        backgroundColor: 'var(--ft-bg-card)',
        border: `0.5px solid ${C.cardBorder}`,
        borderRadius: '8px',
        padding: '6px 8px',
        fontFamily: SANS,
        fontSize: '11px',
        color: C.textSecondary,
      }}
    >
      <div style={{ color: C.textPrimary }}>{formatSeriesDate(point.date)}</div>
      <div className="font-mono font-tabular">{formatSeriesValue(point.value)}</div>
    </div>
  );
}

/**
 * Macro › Séries (F2-e) — une série FRED ou BCE à la fois, choisie dans l'adresse.
 *
 * `/macro/series?serie=us:CPI&debut=…&fin=…&unites=pc1&frequence=q&agregation=avg`
 * (défaut `us:CPI`, sans début : les 120 derniers points servis). UNE requête à
 * l'affichage, une de plus par question posée.
 *
 * Ce que l'écran ne fait pas : aucune transformation locale. Les unités, la
 * fréquence et l'agrégation sont DEMANDÉES à FRED ; un « . » FRED est une
 * donnée absente, retirée de la courbe et du tableau, jamais un zéro, et
 * l'écran dit combien. L'unité et la fréquence affichées sont celles de la
 * FICHE servie par le back — avec `units=pc1`, l'unité servie reste celle de
 * la série brute, et l'écran le dit au lieu de la réécrire.
 */
export default function SeriesExplorer() {
  const C = useMarketColors();
  const controlStyle = controlStyleOf(C);
  const LINE = useThemeColors().info;
  const [search, setSearch] = useSearchParams();
  const { zone, key, params } = useMemo(() => parseSeriesSearch(search), [search]);
  const query = useMacroSeries(zone, key, params);
  const view = useMemo(() => (query.data ? readSeries(zone, query.data) : null), [zone, query.data]);

  const update = (changes) => {
    const next = new URLSearchParams(search);
    for (const [name, value] of Object.entries(changes)) {
      if (value === null || value === '') next.delete(name);
      else next.set(name, value);
    }
    if (next.get('serie')?.startsWith('eu:')) US_ONLY.forEach((name) => next.delete(name));
    if (!next.get('frequence')) next.delete('agregation');
    setSearch(next, { replace: true });
  };

  const isUs = zone === 'us';
  const title = view?.label?.trim() ? view.label : seriesLabel(zone, key);

  let body;
  if (query.isLoading) body = <SectionSkeleton height={360} />;
  else if (view?.state === 'unavailable') {
    body = (
      <Card>
        <p className="text-[13px]" style={{ color: C.textSecondary }}>
          Source non configurée ou injoignable : aucune observation n’est servie pour cette série (source : {query.data?.source ?? 'non servie'}).
        </p>
      </Card>
    );
  } else if (query.isError) {
    body = (
      <Card>
        <p className="text-[13px]" style={{ color: C.textSecondary }} data-testid="series-error">
          {seriesErrorText(query.error)}
        </p>
      </Card>
    );
  } else if (view?.state === 'malformed') {
    body = <DataUnavailable reason="Réponse illisible : les observations servies n’ont pas pu être lues." />;
  } else if (view?.state === 'empty') {
    body = <DataUnavailable reason="Aucune observation numérique servie sur cette période." />;
  } else if (view) {
    const first = view.points[0];
    const last = view.points.at(-1);
    const recent = view.points.slice(-TABLE_ROWS).reverse();
    body = (
      <Card>
        <div style={{ height: '260px' }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={view.points} margin={{ top: 6, right: 10, bottom: 0, left: -6 }}>
              <CartesianGrid stroke={C.cardBorder} strokeDasharray="2 4" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: C.textTertiary, fontSize: 10, fontFamily: SANS }}
                axisLine={{ stroke: C.cardBorder }}
                tickLine={false}
                minTickGap={48}
                tickFormatter={formatSeriesDate}
              />
              <YAxis
                domain={['auto', 'auto']}
                tick={{ fill: C.textTertiary, fontSize: 10, fontFamily: SANS }}
                axisLine={false}
                tickLine={false}
                width={56}
                tickFormatter={formatSeriesValue}
              />
              <Tooltip content={<PointTooltip />} />
              <Line type="monotone" dataKey="value" stroke={LINE} strokeWidth={1.6} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-1 text-[10px]" style={{ color: C.textTertiary }}>
          {view.points.length} observations du {formatSeriesDate(first.date)} au {formatSeriesDate(last.date)}
        </p>
        {view.absent > 0 && (
          <p className="mt-1 text-[10px]" style={{ color: C.textTertiary }} data-testid="series-absent">
            {view.absent === 1
              ? '1 observation servie sans valeur (jour sans publication, période pas encore close) : retirée, jamais comptée comme 0.'
              : `${view.absent} observations servies sans valeur (jours sans publication, période pas encore close) : retirées, jamais comptées comme 0.`}
          </p>
        )}

        <h3 className="mt-4 mb-1 text-[12px] font-medium" style={{ color: C.textPrimary }}>
          {recent.length} dernières observations
        </h3>
        <table className="w-full max-w-md text-[12px]" style={{ fontFamily: SANS }}>
          <thead>
            <tr style={{ color: C.textTertiary }}>
              <th className="text-left font-normal py-1">Date</th>
              <th className="text-right font-normal py-1">Valeur</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((p) => (
              <tr key={p.date} style={{ borderTop: `0.5px solid ${C.cardBorder}` }}>
                <td className="py-1" style={{ color: C.textSecondary }}>
                  {formatSeriesDate(p.date)}
                </td>
                <td className="py-1 text-right font-mono font-tabular" style={{ color: C.textPrimary }}>
                  {formatSeriesValue(p.value)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    );
  }

  const transformation = optionLabel(UNITS_OPTIONS, params.units ?? 'lin');
  const unitsTransformed = isUs && params.units && params.units !== 'lin';

  return (
    <section data-testid="series-explorer" aria-labelledby="series-title" style={{ fontFamily: SANS }}>
      <SeriesSearch />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
        <div className="sm:col-span-2 lg:col-span-3">
          <Field id="series-key" label="Série">
            <select
              id="series-key"
              value={`${zone}:${key}`}
              onChange={(e) => update({ serie: e.target.value })}
              style={controlStyle}
              className="w-full min-w-0"
            >
              {['us', 'eu'].map((z) => (
                <optgroup key={z} label={ZONE_GROUP_LABELS[z]}>
                  {SERIES_MENU.filter((e) => e.zone === z).map((e) => (
                    <option key={`${e.zone}:${e.key}`} value={`${e.zone}:${e.key}`}>
                      {e.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
        </div>
        <Field id="series-start" label="Début">
          <input
            id="series-start"
            type="date"
            value={params.observation_start ?? params.start_period ?? ''}
            onChange={(e) => update({ debut: e.target.value })}
            style={controlStyle}
          />
        </Field>
        {isUs && (
          <>
            <Field id="series-end" label="Fin">
              <input
                id="series-end"
                type="date"
                value={params.observation_end ?? ''}
                onChange={(e) => update({ fin: e.target.value })}
                style={controlStyle}
              />
            </Field>
            <Field id="series-units" label="Unités">
              <select
                id="series-units"
                value={params.units ?? 'lin'}
                onChange={(e) => update({ unites: e.target.value === 'lin' ? null : e.target.value })}
                style={controlStyle}
              >
                {UNITS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="series-frequency" label="Fréquence">
              <select
                id="series-frequency"
                value={params.frequency ?? ''}
                onChange={(e) => update({ frequence: e.target.value })}
                style={controlStyle}
              >
                <option value="">Celle de la série</option>
                {FREQUENCY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="series-aggregation" label="Agrégation">
              <select
                id="series-aggregation"
                value={params.aggregation_method ?? ''}
                onChange={(e) => update({ agregation: e.target.value })}
                disabled={!params.frequency}
                title={params.frequency ? undefined : 'L’agrégation n’a d’effet qu’avec une fréquence.'}
                style={controlStyle}
              >
                <option value="">Par défaut de FRED</option>
                {AGGREGATION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
          </>
        )}
      </div>

      <div className="mb-3">
        <h2 id="series-title" className="text-[16px] font-medium" style={{ color: C.textPrimary }}>
          {title}
        </h2>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px]" style={{ color: C.textTertiary }}>
          <span data-testid="series-source">
            Source : {isUs ? 'FRED' : 'BCE'}
            {view?.seriesId ? ` · ${view.seriesId}` : ''}
          </span>
          {isUs && view && view.state !== 'unavailable' && view.state !== 'malformed' && (
            <>
              <span>Unité de la fiche : {servedUnitLabel(view.unit)}</span>
              <span>Fréquence de la fiche : {servedFrequencyLabel(view.frequency)}</span>
              <span>Transformation : {transformation}</span>
            </>
          )}
        </div>
        {unitsTransformed && view?.unit && (
          <p className="mt-1 text-[11px]" style={{ color: C.textTertiary }}>
            L’unité de la fiche décrit la série avant transformation.
          </p>
        )}
        {view?.note && (
          <div
            className="mt-2 text-[11px] leading-relaxed"
            style={{
              color: C.textSecondary,
              backgroundColor: C.amberSoft,
              border: `0.5px solid ${C.cardBorder}`,
              borderRadius: '8px',
              padding: '8px 10px',
            }}
          >
            <p>{view.note}</p>
          </div>
        )}
      </div>

      {body}
    </section>
  );
}
