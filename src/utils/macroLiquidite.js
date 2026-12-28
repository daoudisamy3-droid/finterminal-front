/**
 * Lecture des deux routes ajoutées au sous-onglet « Liquidité et stress » le
 * 28/12/2026. Pur : aucune requête, aucun rendu.
 *
 * - `/macro/us/treasury/{debt|interest}` (back #1449) : dette fédérale
 *   quotidienne et charge d'intérêts mensuelle du Trésor américain. Le TOTAL
 *   mensuel des intérêts est CALCULÉ PAR FINTERMINAL (le jeu n'en publie pas) :
 *   la tuile et la vue détaillée le disent.
 * - `/macro/ofr/series` (back #1452) : FSI de l'OFR, ses 5 catégories et 3
 *   régions, repo par segment (préliminaire), repo des fonds monétaires,
 *   levier et actif brut des hedge funds.
 *
 * Règles : une valeur `null` reste une absence avec sa raison, jamais 0 ; rien
 * n'est recalculé sauf la variation entre deux points servis, et elle est
 * nommée ; aucune couleur ni aucun mot de jugement.
 */
import { formatNumber } from './format.js';
import { formatDateShort } from './date.js';
import {
  FREQUENCY_TEXT,
  OFR_GROUPS,
  OFR_LABELS,
  PREVIOUS_LABEL,
  SOURCE_NAMES,
  TREASURY_COMPUTED_NOTE,
  TREASURY_DEBT_LABELS,
  TREASURY_INTEREST_CATEGORIES,
  liqMissingText,
  liqUnavailableSentence,
} from '../components/macro/liquiditeSourcesLabels.js';

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const BILLION = 1e9;

/** Le genre d'unité décide du format et de la forme de la variation. */
export function unitKind(unit) {
  if (unit === 'USD') return 'usd';
  if (unit === '%') return 'rate';
  if (unit === 'ratio') return 'ratio';
  if (typeof unit === 'string' && unit.startsWith('points d')) return 'index';
  return 'other';
}

/** Valeur affichée. Dollars en milliards (Md$), au dollar près au survol. */
export function valueText(v, kind) {
  const x = num(v);
  if (x === null) return '—';
  if (kind === 'usd') return `${formatNumber(x / BILLION, 1)} Md$`;
  if (kind === 'rate') return `${formatNumber(x, 2)} %`;
  if (kind === 'index') return formatNumber(x, 3);
  return formatNumber(x, 2);
}

export const exactUsdText = (v) => (num(v) === null ? null : `${formatNumber(v, 2)} $`);

/** Signe posé sur la valeur ARRONDIE : jamais « +0,00 » ni « -0,0 ». */
function signed(x, decimals, suffix = '') {
  const rounded = Math.round(x * 10 ** decimals);
  if (rounded === 0) return `${formatNumber(0, decimals)}${suffix}`;
  return `${rounded > 0 ? '+' : ''}${formatNumber(x, decimals)}${suffix}`;
}

/** Variation entre deux valeurs servies. Taux en points, dollars en Md$ et %. */
export function changeText(from, to, kind) {
  const a = num(from);
  const b = num(to);
  if (a === null || b === null) return null;
  const d = b - a;
  if (kind === 'usd') {
    const pct = a !== 0 ? ` (${signed((d / Math.abs(a)) * 100, 2, ' %')})` : '';
    return `${signed(d / BILLION, 1, ' Md$')}${pct}`;
  }
  if (kind === 'rate') return signed(d, 2, ' pt');
  if (kind === 'index') return signed(d, 3);
  return signed(d, 2);
}

/** Tolérance pour trouver le point « il y a un an », selon la fréquence. */
const YEAR_TOLERANCE_DAYS = { daily: 7, daily_business_days: 7, monthly: 20, quarterly: 50 };

const dayMs = 24 * 3600 * 1000;
const toDay = (iso) => Date.parse(`${iso}T00:00:00Z`) / dayMs;

/** Le dernier point non nul à une date ≤ (dernière − 365 j), s'il est assez proche. */
export function yearAgoPoint(points, frequency) {
  if (points.length < 2) return null;
  const last = points.at(-1);
  const target = toDay(last.date) - 365;
  const tol = YEAR_TOLERANCE_DAYS[frequency] ?? 7;
  for (let i = points.length - 2; i >= 0; i -= 1) {
    const d = toDay(points[i].date);
    if (d <= target) return target - d <= tol ? points[i] : null;
  }
  return null;
}

/**
 * La tuile d'une série : la forme qu'attend `IndicatorTile`, plus ce que la
 * vue détaillée lit (`allPoints`, `kind`, `missing`).
 *
 * `points` : `[{date, value, reason}]`, valeurs `null` comprises, ordre servi.
 */
export function seriesIndicator({ id, label, fullLabel, unit, frequency, points, source, note = null, computed = false }) {
  const kind = unitKind(unit);
  const valid = points.filter((p) => num(p.value) !== null);
  const latest = valid.at(-1) ?? null;
  const prev = valid.at(-2) ?? null;
  const yearAgo = yearAgoPoint(valid, frequency);
  const lastServed = points.at(-1) ?? null;
  const lastIsHole = lastServed && num(lastServed.value) === null;
  const missing = points.filter((p) => num(p.value) === null);
  const dateText = latest
    ? `au ${formatDateShort(latest.date)}${lastIsHole ? ` · ${formatDateShort(lastServed.date)} : ${liqMissingText(lastServed.reason)}` : ''}`
    : 'aucune valeur servie dans la période';
  return {
    key: id,
    seriesId: null,
    label,
    fullLabel: fullLabel ?? label,
    unit,
    kind,
    frequency,
    frequencyText: FREQUENCY_TEXT[frequency] ?? frequency ?? null,
    value: latest ? latest.value : null,
    valueText: latest ? valueText(latest.value, kind) : '—',
    exactText: latest && kind === 'usd' ? exactUsdText(latest.value) : null,
    latestDate: latest?.date ?? null,
    dateText,
    changes: [
      {
        key: 'prev',
        label: PREVIOUS_LABEL[frequency] ?? 'Préc.',
        text: prev ? changeText(prev.value, latest.value, kind) : null,
      },
      { key: 'year', label: 'Sur 1 an', text: yearAgo ? changeText(yearAgo.value, latest.value, kind) : null },
    ],
    history: valid.map((p) => ({ date: p.date, value: p.value })),
    historyLegend: `${valid.length} point${valid.length > 1 ? 's' : ''} servi${valid.length > 1 ? 's' : ''} dans la période`,
    allPoints: points,
    missing,
    sourceText: `Source : ${SOURCE_NAMES[source] ?? source ?? '—'}${computed ? ' · total calculé par FinTerminal' : ''}`,
    computed,
    // `note` est lu par `IndicatorTile` comme « historique limité » : la note
    // servie vit donc sous un autre nom, rendue par la vue détaillée.
    note: null,
    servedNote: note,
    momentum: null,
  };
}

/** Statistiques de la vue détaillée, sur les valeurs servies de la période. */
export function seriesStats(indicator) {
  const pts = indicator.history;
  if (!pts.length) return null;
  let min = pts[0];
  let max = pts[0];
  let sum = 0;
  for (const p of pts) {
    if (p.value < min.value) min = p;
    if (p.value > max.value) max = p;
    sum += p.value;
  }
  const first = pts[0];
  const last = pts.at(-1);
  return {
    count: pts.length,
    missing: indicator.missing.length,
    firstDate: first.date,
    lastDate: last.date,
    minText: valueText(min.value, indicator.kind),
    minDate: min.date,
    maxText: valueText(max.value, indicator.kind),
    maxDate: max.date,
    meanText: valueText(sum / pts.length, indicator.kind),
    changeText: pts.length > 1 ? changeText(first.value, last.value, indicator.kind) : null,
  };
}

function unavailable(body) {
  return {
    state: 'unavailable',
    unavailableReason: body?.unavailable_reason ?? null,
    unavailableReasonLabel: liqUnavailableSentence(body?.unavailable_reason),
  };
}

// --- Trésor --------------------------------------------------------------

/** Le `start` ISO d'une période du Trésor (`days` avant aujourd'hui, ou `start` fixe). */
export function treasuryStart(period, now = Date.now()) {
  if (!period) return undefined;
  if (period.start) return period.start;
  return new Date(now - period.days * dayMs).toISOString().slice(0, 10);
}

function treasuryMeta(data) {
  return {
    lastDateText: formatDateShort(data.last_value_date),
    ageDays: num(data.last_value_age_days),
    stale: data.stale === true,
    staleAfterDays: num(data.stale_after_days),
    windowStartText: formatDateShort(data.window_start),
    firstDateText: formatDateShort(data.first_value_date),
    license: data.license ?? null,
  };
}

/** `/macro/us/treasury/debt` → trois tuiles. */
export function treasuryDebtView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  if (body.source === 'none' || body.data === null) return unavailable(body);
  const data = body.data;
  if (!data || !Array.isArray(data.series)) return { state: 'malformed' };
  if (!data.series.length) return { ...unavailable(data), meta: treasuryMeta(data) };
  const indicators = data.series.map((s) =>
    seriesIndicator({
      id: s.series_id,
      label: TREASURY_DEBT_LABELS[s.series_id] ?? s.label ?? s.series_id,
      fullLabel: s.label ? `${TREASURY_DEBT_LABELS[s.series_id] ?? s.label} (« ${s.label} »)` : null,
      unit: s.unit,
      frequency: s.frequency,
      source: s.source ?? body.source,
      points: (s.points ?? []).map((p) => ({ date: p.date, value: p.value, reason: p.absent_reason ?? null })),
    })
  );
  return { state: 'ready', source: body.source, indicators, meta: treasuryMeta(data) };
}

/**
 * `/macro/us/treasury/interest` → le total CALCULÉ par nous, puis une tuile par
 * catégorie publiée (sous-totaux calculés aussi). Les ~38 lignes publiées sont
 * comptées, pas tuilées.
 */
export function treasuryInterestView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  if (body.source === 'none' || body.data === null) return unavailable(body);
  const data = body.data;
  if (!data || !Array.isArray(data.series)) return { state: 'malformed' };
  if (!data.series.length) return { ...unavailable(data), meta: treasuryMeta(data) };
  const computed = data.computed_totals;
  if (!computed || !Array.isArray(computed.points)) return { state: 'malformed' };
  const isOurs = computed.computed_by === 'finterminal' && computed.published_by_source === false;
  const total = seriesIndicator({
    id: computed.series_id ?? 'interest_total',
    label: 'Charge d’intérêts du mois — total calculé',
    unit: computed.unit,
    frequency: computed.frequency,
    source: computed.source ?? body.source,
    points: computed.points.map((p) => ({ date: p.date, value: p.value })),
    computed: isOurs,
    note: isOurs ? TREASURY_COMPUTED_NOTE : null,
  });
  const categories = [...new Set(computed.points.flatMap((p) => Object.keys(p.by_category ?? {})))];
  const byCategory = categories.map((cat) =>
    seriesIndicator({
      id: `cat:${cat}`,
      label: TREASURY_INTEREST_CATEGORIES[cat] ?? cat,
      fullLabel: `${TREASURY_INTEREST_CATEGORIES[cat] ?? cat} (« ${cat} »), somme calculée par FinTerminal`,
      unit: computed.unit,
      frequency: computed.frequency,
      source: computed.source ?? body.source,
      points: computed.points.map((p) => ({ date: p.date, value: p.by_category?.[cat] ?? null })),
      computed: isOurs,
    })
  );
  const lastPoint = computed.points.at(-1);
  return {
    state: 'ready',
    source: body.source,
    indicators: [total, ...byCategory],
    computedByUs: isOurs,
    method: computed.method ?? null,
    linesSummed: num(lastPoint?.lines_summed),
    publishedSeries: data.series.length,
    meta: treasuryMeta(data),
  };
}

// --- OFR -----------------------------------------------------------------

/** Un bloc de `/macro/ofr/series` → les points `[{date, value, reason}]`. */
export function ofrPoints(block) {
  const missing = block.missing ?? {};
  return (block.points ?? []).map(([date, value]) => ({ date, value, reason: missing[date] ?? null }));
}

export function ofrIndicator(block) {
  return seriesIndicator({
    id: block.series_id,
    label: OFR_LABELS[block.series_id] ?? block.label ?? block.series_id,
    fullLabel: block.label ?? null,
    unit: block.unit,
    frequency: block.frequency,
    source: block.source,
    points: ofrPoints(block),
    note: block.note ?? null,
  });
}

/** `/macro/ofr/series` → groupes de tuiles dans l'ordre de `OFR_GROUPS`. */
export function ofrView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  if (body.source === 'none' || body.data === null) return unavailable(body);
  const data = body.data;
  if (!data || !Array.isArray(data.series)) return { state: 'malformed' };
  if (!data.series.length) return { state: 'empty' };
  const blocks = new Map(data.series.map((b) => [b.series_id, b]));
  const placed = new Set(OFR_GROUPS.flatMap((g) => g.ids));
  const groups = OFR_GROUPS.map((g) => {
    const present = g.ids.filter((id) => blocks.has(id));
    const notes = [...new Set(present.map((id) => blocks.get(id).note).filter(Boolean))];
    return {
      key: g.key,
      title: g.title,
      preliminary: present.some((id) => blocks.get(id).preliminary === true),
      notes,
      unitNote: g.key.startsWith('fsi') ? blocks.get(present[0])?.unit ?? null : null,
      indicators: present.map((id) => ofrIndicator(blocks.get(id))),
    };
  }).filter((g) => g.indicators.length);
  // Une série servie que la table ne range pas : montrée à part, jamais perdue.
  const others = data.series.filter((b) => !placed.has(b.series_id));
  if (others.length) {
    groups.push({ key: 'autres', title: 'Autres séries servies', preliminary: false, notes: [], unitNote: null, indicators: others.map(ofrIndicator) });
  }
  const withoutRows = (data.series_without_rows ?? []).map((id) => OFR_LABELS[id] ?? id);
  const checked = data.series.map((b) => b.checked_on).filter(Boolean).sort().at(-1) ?? null;
  return {
    state: 'ready',
    source: body.source,
    attribution: body.attribution ?? null,
    groups,
    withoutRows,
    checkedText: checked ? formatDateShort(checked) : null,
    fsiLatestDateText: blocks.get('OFR_FSI') ? formatDateShort(blocks.get('OFR_FSI').last_date) : null,
  };
}
