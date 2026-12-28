/**
 * Lecture de `/macro/world-bank/country/{code}` et `/macro/world-bank/compare`
 * (Banque mondiale, WDI — back #1451, R131 / lot P24). Pur.
 *
 * Règles :
 * - une case vide de la source est servie `null` avec `unavailable_reason` :
 *   elle reste une absence (trou dans la courbe, « — » et sa raison), jamais 0 ;
 * - une réponse `source: "none"` porte sa raison (`no_rows`,
 *   `store_unreachable`, `unknown_entity`…) : elle est dite en clair ;
 * - la variation n'est calculée que d'une année publiée à l'année d'avant
 *   publiée elle aussi ; sinon « — ». Un taux varie en POINTS, une population
 *   en POURCENTAGE ;
 * - aucun verdict : les valeurs se lisent, l'écran ne les juge pas.
 */
import { formatLargeNumber, formatNumber, formatPercent } from './format.js';
import { formatDateShort } from './date.js';
import {
  WB_INDICATORS,
  WB_KIND_LABELS,
  wbMissingSentence,
  wbResponseReasonSentence,
  wbValueReasonSentence,
} from '../components/macro/worldBankLabels.js';

const DASH = '—';
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const SPARK_YEARS = 15;

export const WB_SOURCE_TEXT = 'Banque mondiale (WDI)';

/** Une valeur dans son unité : taux signé en %, population en habitants. */
export function wbValueText(value, unit, { exact = false } = {}) {
  if (!isNum(value)) return DASH;
  if (unit === 'percent') return formatPercent(value, { alreadyPercent: true });
  if (unit === 'persons') return `${exact ? formatNumber(value, 0) : formatLargeNumber(value)} hab.`;
  return formatNumber(value, 2);
}

/** Un écart : en points pour un taux, en % pour une population. */
function changeText(current, previous, unit) {
  if (!isNum(current) || !isNum(previous)) return null;
  if (unit === 'percent') {
    const diff = current - previous;
    const rounded = Math.round(diff * 100) / 100;
    const sign = rounded > 0 ? '+' : '';
    return `${sign}${formatNumber(rounded === 0 ? 0 : diff, 2)} pt`;
  }
  if (previous === 0) return null;
  return formatPercent((current / previous - 1) * 100, { alreadyPercent: true });
}

const pointsOf = (series) => (Array.isArray(series?.points) ? series.points : []);

/** La variation d'une année sur l'autre, depuis la dernière valeur publiée. */
export function yearOverYear(series) {
  const latest = series?.latest;
  if (!latest || !isNum(latest.value)) return { text: null, reason: 'aucune dernière valeur' };
  const prevPeriod = String(Number(latest.period) - 1);
  const prev = pointsOf(series).find((p) => p.period === prevPeriod);
  if (!prev) return { text: null, reason: `${prevPeriod} non servie` };
  if (!isNum(prev.value)) {
    return { text: null, reason: `${prevPeriod} : ${wbValueReasonSentence(prev.unavailable_reason ?? 'null_in_source')}` };
  }
  return { text: changeText(latest.value, prev.value, series.unit), reason: null };
}

function tileOf(series, spec) {
  const latest = series.latest && isNum(series.latest.value) ? series.latest : null;
  const yoy = yearOverYear(series);
  const points = pointsOf(series);
  const history = points.slice(-SPARK_YEARS).map((p) => ({ date: p.period, value: isNum(p.value) ? p.value : null }));
  const empty = points.filter((p) => !isNum(p.value)).length;
  const published = latest?.published_on ? ` · publié le ${formatDateShort(latest.published_on)}` : '';
  return {
    key: spec?.key ?? series.key,
    label: spec?.short ?? series.label,
    fullLabel: series.label ?? null,
    unit: series.unit,
    value: latest ? latest.value : null,
    valueText: latest ? wbValueText(latest.value, series.unit) : DASH,
    latestReason: latest ? null : wbValueReasonSentence(series.latest_unavailable_reason ?? 'no_value_in_window'),
    dateText: latest ? `Année ${latest.period}${published}` : wbValueReasonSentence(series.latest_unavailable_reason ?? 'no_value_in_window'),
    frequencyText: series.frequency === 'annual' ? 'annuelle' : null,
    changes: [{ key: 'yoy', label: 'Sur un an', text: yoy.text, reason: yoy.reason }],
    history,
    historyLegend: `${history.length} dernières années servies, une valeur par an${empty ? ` · ${empty} case${empty > 1 ? 's' : ''} vide${empty > 1 ? 's' : ''} sur l’historique` : ''}`,
    sourceText: `Source : ${WB_SOURCE_TEXT}`,
    momentum: null,
    observations: series.observations ?? points.length,
    observationsWithValue: series.observations_with_value ?? points.length - empty,
    points,
  };
}

function unavailable(body) {
  const reason = body?.unavailable_reason ?? null;
  return { state: 'unavailable', unavailableReason: reason, unavailableReasonLabel: wbResponseReasonSentence(reason) };
}

/** La fiche d'une entité. */
export function countryView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  if (body.source === 'none' || body.data === null) return unavailable(body);
  const data = body.data;
  if (!data || !Array.isArray(data.series)) return { state: 'malformed' };
  const byKey = new Map(data.series.map((s) => [s.key, s]));
  const tiles = [];
  for (const spec of WB_INDICATORS) {
    const series = byKey.get(spec.key);
    if (series) tiles.push(tileOf(series, spec));
  }
  const missing = Object.entries(data.missing_indicators ?? {}).map(([code, reason]) => {
    const spec = WB_INDICATORS.find((i) => i.code === code);
    return { code, label: spec?.short ?? code, sentence: wbMissingSentence(reason) };
  });
  if (!tiles.length && !missing.length) return { state: 'empty' };
  const entity = data.entity ?? {};
  return {
    state: 'ready',
    source: body.source,
    entity: { code: entity.code ?? null, name: entity.name ?? null, kind: entity.kind ?? null },
    kindLabel: WB_KIND_LABELS[entity.kind] ?? null,
    tiles,
    missing,
    attribution: attributionOf(data.attribution),
    excluded: Object.entries(data.excluded_indicators ?? {}).map(([code, why]) => ({ code, why })),
  };
}

function attributionOf(a) {
  if (!a) return null;
  const producers = a.original_producers
    ? Object.entries(a.original_producers).map(([code, who]) => ({
        code,
        label: WB_INDICATORS.find((i) => i.code === code)?.short ?? code,
        who,
      }))
    : a.original_producer
      ? [{ code: null, label: null, who: a.original_producer }]
      : [];
  return {
    citation: a.citation ?? null,
    license: a.license ?? null,
    licenseUrl: a.license_url ?? null,
    producers,
    transformation: a.transformation ?? null,
  };
}

/**
 * La vue détaillée d'une série sur une fenêtre de `years` années civiles
 * (comptées depuis la dernière année SERVIE, publiée ou non) ; `null` : tout.
 */
export function detailView(tile, years) {
  const all = tile?.points ?? [];
  if (!all.length) return { state: 'empty' };
  const lastYear = Number(all[all.length - 1].period);
  const from = years ? lastYear - years + 1 : -Infinity;
  const points = all.filter((p) => Number(p.period) >= from);
  const filled = points.filter((p) => isNum(p.value));
  const gaps = points
    .filter((p) => !isNum(p.value))
    .map((p) => ({ period: p.period, reason: wbValueReasonSentence(p.unavailable_reason ?? 'null_in_source') }));
  const unit = tile.unit;
  const chart = points.map((p) => ({ period: p.period, value: isNum(p.value) ? p.value : null }));
  if (!filled.length) return { state: 'ready', unit, chart, rows: [], gaps, stats: null, firstPeriod: points[0]?.period ?? null, lastPeriod: points.at(-1)?.period ?? null };
  let min = filled[0];
  let max = filled[0];
  for (const p of filled) {
    if (p.value < min.value) min = p;
    if (p.value > max.value) max = p;
  }
  const first = filled[0];
  const last = filled[filled.length - 1];
  const stats = {
    first: { period: first.period, text: wbValueText(first.value, unit, { exact: true }) },
    last: { period: last.period, text: wbValueText(last.value, unit, { exact: true }) },
    min: { period: min.period, text: wbValueText(min.value, unit, { exact: true }) },
    max: { period: max.period, text: wbValueText(max.value, unit, { exact: true }) },
    // Une moyenne de taux annuels n'est pas un taux sur la période : elle est
    // nommée « moyenne simple des taux annuels », et non servie pour un niveau.
    meanText:
      unit === 'percent'
        ? formatPercent(filled.reduce((s, p) => s + p.value, 0) / filled.length, { alreadyPercent: true })
        : null,
    changeText: first === last ? null : changeText(last.value, first.value, unit),
    filled: filled.length,
    empty: gaps.length,
  };
  const rows = [...points].reverse().map((p) => ({
    period: p.period,
    text: wbValueText(p.value, unit, { exact: true }),
    reason: isNum(p.value) ? null : wbValueReasonSentence(p.unavailable_reason ?? 'null_in_source'),
  }));
  return { state: 'ready', unit, chart, rows, gaps, stats, firstPeriod: points[0].period, lastPeriod: points.at(-1).period };
}

/** Le comparateur : un indicateur, plusieurs entités, dans l'ordre servi. */
export function compareView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  const data = body.data;
  if (body.source === 'none' || data === null) {
    const view = unavailable(body);
    view.unknown = Array.isArray(data?.unknown_entities) ? data.unknown_entities : [];
    if (view.unknown.length) view.unavailableReasonLabel += ` Codes demandés : ${view.unknown.join(', ')}.`;
    return view;
  }
  if (!data || !Array.isArray(data.series)) return { state: 'malformed' };
  const spec = WB_INDICATORS.find((i) => i.key === data.key);
  const rows = data.series.map((s) => {
    const latest = s.latest && isNum(s.latest.value) ? s.latest : null;
    return {
      code: s.entity_code,
      name: s.entity_name ?? s.entity_code,
      kind: s.entity_kind ?? null,
      kindLabel: WB_KIND_LABELS[s.entity_kind] ?? null,
      latestText: latest ? wbValueText(latest.value, s.unit) : DASH,
      latestPeriod: latest?.period ?? null,
      latestReason: latest ? null : wbValueReasonSentence(s.latest_unavailable_reason ?? 'no_value_in_window'),
      yoy: yearOverYear(s),
      chart: pointsOf(s).map((p) => ({ period: p.period, value: isNum(p.value) ? p.value : null })),
      empty: pointsOf(s).filter((p) => !isNum(p.value)).length,
    };
  });
  // Les taux partagent une échelle (c'est la comparaison) ; une population
  // garde la sienne : sur une échelle commune, la Malaisie serait un trait plat.
  let domain = null;
  if (data.unit === 'percent') {
    const values = rows.flatMap((r) => r.chart.map((p) => p.value)).filter(isNum);
    if (values.length) domain = [Math.min(...values), Math.max(...values)];
  }
  return {
    state: rows.length ? 'ready' : 'empty',
    indicatorKey: data.key,
    label: spec?.short ?? data.label,
    fullLabel: data.label ?? null,
    unit: data.unit,
    rows,
    unknown: Array.isArray(data.unknown_entities) ? data.unknown_entities : [],
    sharedScale: domain !== null,
    domain,
    attribution: attributionOf(data.attribution),
  };
}

/** Codes saisis à la main : lettres seules, en capitales, sans doublon. */
export function parseCodes(raw) {
  const out = [];
  for (const part of String(raw ?? '').split(/[\s,;]+/)) {
    const code = part.trim().toUpperCase();
    if (/^[A-Z0-9]{2,3}$/.test(code) && !out.includes(code)) out.push(code);
  }
  return out;
}
