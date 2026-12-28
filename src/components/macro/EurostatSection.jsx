import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { useMarketColors } from '../markets/colors';
import { useThemeColors } from '../../theme/useThemeColors';
import { DataUnavailable } from '../ui';
import { useMacroEurostat } from '../../hooks/useMacroEurostat';
import {
  DETAIL_RANGES,
  EURO_ZONE_CODE,
  EUROSTAT_INDICATORS,
  TILE_HISTORY_MONTHS,
  eurostatView,
  formatEurostatValue,
  historyStats,
  periodText,
  sortRows,
  startParam,
  tileView,
} from '../../utils/macroEurostat';
import { Card, SectionSkeleton } from './SectionShell';
import Sparkline from './Sparkline';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/** Une requête par indicateur : les dernières valeurs de chaque zone ET l'historique de la zone euro. */
function useIndicator(key, visible) {
  const start = useMemo(() => startParam(new Date(), TILE_HISTORY_MONTHS), []);
  const query = useMacroEurostat(key, { geo: EURO_ZONE_CODE, start, enabled: visible });
  const view = useMemo(() => (query.data ? eurostatView(query.data, key) : null), [query.data, key]);
  return { query, view };
}

function StateText({ query, view }) {
  const C = useMarketColors();
  if (query.isLoading) return null;
  if (view?.state === 'unavailable') {
    return (
      <span style={{ color: C.textSecondary }}>
        {view.unavailableReasonLabel ?? `Indisponible (raison servie : ${view.unavailableReason}).`}
      </span>
    );
  }
  if (query.isError) return <span style={{ color: C.textSecondary }}>La requête n’a pas abouti.</span>;
  return <span style={{ color: C.textSecondary }}>Aucune zone servie.</span>;
}

function Tile({ meta, query, view, selected, onSelect }) {
  const C = useMarketColors();
  const tile = tileView(view, meta.key);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className="flex flex-col text-left"
      style={{
        backgroundColor: selected ? C.cardBgHover : C.cardBg,
        border: `${selected ? '1px' : '0.5px'} solid ${selected ? C.textTertiary : C.cardBorder}`,
        borderRadius: '10px',
        padding: '12px 14px',
        fontFamily: SANS,
      }}
    >
      <span className="text-[10px] uppercase tracking-[0.06em] font-medium" style={{ color: C.textSecondary }}>
        {meta.short}
      </span>
      {query.isLoading ? (
        <span className="mt-2 text-[11px]" style={{ color: C.textTertiary }}>Chargement…</span>
      ) : !tile ? (
        <span className="mt-2 text-[11px]">
          <StateText query={query} view={view} />
        </span>
      ) : (
        <>
          <span className="mt-1 text-[10px]" style={{ color: C.textTertiary }}>
            {tile.zone}
            {tile.zoneLabel ? ` · ${tile.zoneLabel}` : ''}
          </span>
          <span
            className="mt-1.5 font-mono font-tabular text-[19px] font-semibold leading-none"
            style={{ color: tile.absent ? C.textTertiary : C.textPrimary, letterSpacing: '-0.02em' }}
          >
            {tile.valueText}
          </span>
          <span className="mt-1 text-[10px]" style={{ color: C.textTertiary }}>
            {tile.absent ? `${tile.zone} absente de ce jeu` : tile.periodText}
            {tile.statusText ? ` · ${tile.statusText}` : ''}
          </span>
          {tile.history.length >= 2 && (
            <span className="mt-2 block w-full">
              <Sparkline points={tile.history} ariaLabel={`Historique ${tile.zone} — ${meta.short}`} />
            </span>
          )}
          {tile.change && (
            <span className="mt-2 pt-2 text-[10px]" style={{ borderTop: `0.5px solid ${C.cardBorder}`, color: C.textTertiary }}>
              <span style={{ color: C.textMuted }}>Variation </span>
              <span className="font-mono font-tabular" style={{ color: tile.change.text ? C.textSecondary : C.textMuted }}>
                {tile.change.text ?? '—'}
              </span>
              {tile.change.text ? ` ${tile.change.against}` : ` · ${tile.change.reason}`}
            </span>
          )}
          <span className="mt-1.5 text-[9px]" style={{ color: C.textMuted }}>
            {view.attribution ?? 'Source : Eurostat'}
          </span>
        </>
      )}
    </button>
  );
}

const thStyleOf = (C) => ({ color: C.textTertiary, borderBottom: `0.5px solid ${C.cardBorder}` });

function Comparator({ view, selectedGeo, onSelectGeo }) {
  const C = useMarketColors();
  const [sort, setSort] = useState({ by: 'value', dir: 'desc' });
  const rows = useMemo(() => sortRows(view.rows, sort), [view.rows, sort]);
  const toggle = (by) =>
    setSort((s) => (s.by === by ? { by, dir: s.dir === 'desc' ? 'asc' : 'desc' } : { by, dir: by === 'geo' ? 'asc' : 'desc' }));
  const arrow = (by) => (sort.by === by ? (sort.dir === 'desc' ? ' ↓' : ' ↑') : '');
  const behind = view.rows.filter((r) => r.behind).length;

  return (
    <Card padding="14px 16px">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-[13px] font-medium" style={{ color: C.textPrimary }}>
          {view.label}
        </span>
        <span className="text-[11px]" style={{ color: C.textTertiary }}>
          {view.rows.length} zone{view.rows.length > 1 ? 's' : ''} · période la plus récente : {view.lastPeriodText}
        </span>
      </div>
      {view.notices.map((n) => (
        <p key={n} className="mt-2 text-[11px]" style={{ color: C.textSecondary, backgroundColor: C.amberSoft, borderRadius: '6px', padding: '6px 8px' }}>
          {n}
        </p>
      ))}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-[12px]" style={{ borderCollapse: 'collapse', minWidth: '420px' }}>
          <thead>
            <tr className="text-[10px] uppercase tracking-[0.06em]">
              <th className="text-left py-1.5 pr-3 font-medium" style={thStyleOf(C)} aria-sort={sort.by === 'geo' ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                <button type="button" onClick={() => toggle('geo')} style={{ color: 'inherit' }}>
                  Zone{arrow('geo')}
                </button>
              </th>
              <th className="text-right py-1.5 pr-3 font-medium" style={thStyleOf(C)} aria-sort={sort.by === 'value' ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                <button type="button" onClick={() => toggle('value')} style={{ color: 'inherit' }}>
                  Valeur{arrow('value')}
                </button>
              </th>
              <th className="text-left py-1.5 pr-3 font-medium" style={thStyleOf(C)}>Période</th>
              <th className="text-left py-1.5 font-medium" style={thStyleOf(C)}>Drapeau</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const active = r.geo === selectedGeo;
              return (
                <tr
                  key={r.geo}
                  data-testid="eurostat-ligne"
                  onClick={() => onSelectGeo(active ? null : r.geo)}
                  className="cursor-pointer"
                  style={{ backgroundColor: active ? C.cardBgHover : 'transparent', borderBottom: `0.5px solid ${C.cardBorder}` }}
                >
                  <td className="py-1.5 pr-3">
                    <button
                      type="button"
                      aria-expanded={active}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectGeo(active ? null : r.geo);
                      }}
                      className="text-left"
                    >
                      <span className="font-mono" style={{ color: C.textPrimary }}>{r.geo}</span>
                      {r.label && <span style={{ color: C.textTertiary }}> · {r.label}</span>}
                    </button>
                  </td>
                  <td className="py-1.5 pr-3 text-right font-mono font-tabular" style={{ color: r.value === null ? C.textMuted : C.textPrimary }}>
                    {r.valueText}
                  </td>
                  <td className="py-1.5 pr-3" style={{ color: r.behind ? C.textSecondary : C.textTertiary }}>
                    {r.periodText}
                    {r.behind && <span style={{ color: C.textMuted }}> · antérieure</span>}
                  </td>
                  <td className="py-1.5" style={{ color: C.textTertiary }}>{r.statusText ?? ''}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-3 text-[10px] leading-relaxed" style={{ color: C.textTertiary }}>
        {behind > 0 && (
          <p>
            {behind} zone{behind > 1 ? 's' : ''} publie{behind > 1 ? 'nt' : ''} une période antérieure à {view.lastPeriodText} : chaque ligne garde sa propre période.
          </p>
        )}
        {view.unknownGeos.length > 0 && <p>Absente{view.unknownGeos.length > 1 ? 's' : ''} de ce jeu : {view.unknownGeos.join(', ')}.</p>}
        {view.zoneNote && <p>{view.zoneNote}</p>}
        <p>
          {[
            view.attribution ?? 'Source : Eurostat',
            view.unitLabel ? `unité servie : ${view.unitLabel}` : null,
            view.updatedText ? `jeu mis à jour le ${view.updatedText}` : null,
            view.capturedText ? `chargé le ${view.capturedText}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <p>Cliquez une zone pour son historique.</p>
      </div>
    </Card>
  );
}

function PointTooltip({ active, payload, indicator }) {
  const C = useMarketColors();
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div style={{ backgroundColor: 'var(--ft-bg-card)', border: `0.5px solid ${C.cardBorder}`, borderRadius: '8px', padding: '6px 8px', fontFamily: SANS, fontSize: '11px', color: C.textSecondary }}>
      <div style={{ color: C.textPrimary }}>{periodText(p.period)}</div>
      <div className="font-mono font-tabular">{formatEurostatValue(p.value, indicator)}</div>
    </div>
  );
}

function Detail({ indicator, geo, label, onClose }) {
  const C = useMarketColors();
  const LINE = useThemeColors().info;
  const [range, setRange] = useState('3a');
  const months = DETAIL_RANGES.find((r) => r.key === range)?.months ?? null;
  const start = useMemo(() => startParam(new Date(), months), [months]);
  const query = useMacroEurostat(indicator, { geo, start });
  const view = useMemo(() => (query.data ? eurostatView(query.data, indicator) : null), [query.data, indicator]);
  const points = view?.state === 'ready' ? (view.history?.[geo] ?? []) : [];
  const served = points.filter((p) => Number.isFinite(p.value));
  const stats = historyStats(points, indicator);

  let body;
  if (query.isLoading) body = <SectionSkeleton height={220} />;
  else if (view?.state === 'unavailable' || query.isError || !view || view.state !== 'ready') {
    body = (
      <p className="text-[12px]">
        <StateText query={query} view={view} />
      </p>
    );
  } else if (view.unknownGeos.includes(geo) || served.length === 0) {
    body = (
      <p className="text-[12px]" style={{ color: C.textSecondary }}>
        Aucune valeur servie pour {geo} sur cette période.
      </p>
    );
  } else {
    body = (
      <>
        <div style={{ height: '220px' }} role="img" aria-label={`Historique ${geo} — ${view.label}`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={served} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={C.cardBorder} vertical={false} />
              <XAxis dataKey="period" tickFormatter={periodText} tick={{ fontSize: 10, fill: C.textTertiary }} minTickGap={28} />
              <YAxis domain={['auto', 'auto']} width={44} tick={{ fontSize: 10, fill: C.textTertiary }} tickFormatter={(v) => formatEurostatValue(v, indicator)} />
              <Tooltip content={<PointTooltip indicator={indicator} />} />
              <Line type="monotone" dataKey="value" stroke={LINE} strokeWidth={1.5} dot={served.length < 3} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        {stats && (
          <dl className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px]">
            {[
              ['Dernière', stats.lastValue],
              ['Plus haut', stats.max],
              ['Plus bas', stats.min],
              ['Moyenne', stats.mean],
              ['Observations', String(stats.count)],
              ['Période', `${stats.first} → ${stats.last}`],
            ].map(([k, v]) => (
              <div key={k}>
                <dt style={{ color: C.textTertiary }}>{k}</dt>
                <dd className="font-mono font-tabular" style={{ color: C.textPrimary }}>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="mt-2 text-[10px]" style={{ color: C.textTertiary }}>
          {view.attribution ?? 'Source : Eurostat'} · les périodes sans valeur publiée sont absentes de la courbe, jamais mises à zéro.
        </p>
      </>
    );
  }

  return (
    <Card padding="14px 16px">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-[13px] font-medium" style={{ color: C.textPrimary }}>
          <span className="font-mono">{geo}</span>
          {label ? ` · ${label}` : ''}
        </span>
        <div className="flex gap-1" role="group" aria-label="Période affichée">
          {DETAIL_RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              aria-pressed={range === r.key}
              onClick={() => setRange(r.key)}
              className="text-[11px] px-2 py-0.5"
              style={{
                borderRadius: '6px',
                border: `0.5px solid ${C.cardBorder}`,
                backgroundColor: range === r.key ? C.cardBgHover : 'transparent',
                color: range === r.key ? C.textPrimary : C.textTertiary,
              }}
            >
              {r.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={onClose} className="ml-auto text-[11px]" style={{ color: C.textTertiary }}>
          Fermer
        </button>
      </div>
      <div className="mt-3">{body}</div>
    </Card>
  );
}

/**
 * Europe par pays (Eurostat, back #1448) — un comparateur des zones par indicateur.
 *
 * Quatre tuiles (une par indicateur, la zone euro `EA21` en tête de chacune),
 * chacune une requête à l'affichage qui sert aussi le tableau de toutes les
 * zones. Le clic sur une tuile choisit l'indicateur du tableau ; le clic sur une
 * zone ouvre son historique (une requête de plus). Aucune couleur de sens,
 * aucun avis : des valeurs publiées, leur période et leur drapeau.
 */
export default function EurostatSection({ id, title, visible }) {
  const C = useMarketColors();
  const [selected, setSelected] = useState(EUROSTAT_INDICATORS[0].key);
  const [geo, setGeo] = useState(null);
  const inflation = useIndicator('inflation', visible);
  const unemployment = useIndicator('unemployment', visible);
  const gdp = useIndicator('gdp', visible);
  const production = useIndicator('industrial_production', visible);
  const byKey = { inflation, unemployment, gdp, industrial_production: production };
  const current = byKey[selected];
  const geoLabel = current.view?.state === 'ready' ? (current.view.rows.find((r) => r.geo === geo)?.label ?? null) : null;

  let table;
  if (!visible || current.query.isLoading) table = <SectionSkeleton height={260} />;
  else if (current.view?.state === 'unavailable') {
    table = (
      <Card>
        <p className="text-[13px]" style={{ color: C.textSecondary }}>
          <StateText query={current.query} view={current.view} />
        </p>
      </Card>
    );
  } else if (current.query.isError || current.view?.state !== 'ready') {
    table = (
      <DataUnavailable
        reason={current.query.isError ? 'La requête n’a pas abouti. Réessayez dans un instant.' : 'Aucune zone servie pour cet indicateur.'}
      />
    );
  } else {
    table = <Comparator view={current.view} selectedGeo={geo} onSelectGeo={setGeo} />;
  }

  return (
    <section id={id} aria-labelledby={`${id}-title`} style={{ scrollMarginTop: '84px' }}>
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={`${id}-title`} className="text-[16px] font-medium" style={{ color: C.textPrimary, fontFamily: SANS }}>
          {title}
        </h2>
        <span className="text-[11px]" style={{ color: C.textTertiary }}>
          Valeurs publiées par Eurostat, chaque zone à sa dernière période
        </span>
      </div>
      {visible ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {EUROSTAT_INDICATORS.map((meta) => (
            <Tile
              key={meta.key}
              meta={meta}
              query={byKey[meta.key].query}
              view={byKey[meta.key].view}
              selected={selected === meta.key}
              onSelect={() => {
                setSelected(meta.key);
                setGeo(null);
              }}
            />
          ))}
        </div>
      ) : (
        <SectionSkeleton height={150} />
      )}
      <div className="mt-2.5 space-y-2.5">
        {table}
        {geo && visible && <Detail key={`${selected}-${geo}`} indicator={selected} geo={geo} label={geoLabel} onClose={() => setGeo(null)} />}
      </div>
    </section>
  );
}
