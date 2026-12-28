/**
 * Lecture de `/macro/bis/policy-rates` et `/macro/bis/credit` (BRI, back #1450). Pur.
 *
 * - Les taux directeurs sont servis en CHANGEMENTS : une valeur vaut d'un point
 *   au suivant, et jusqu'à `last_value_date`, pas au-delà. L'historique d'une
 *   période garde donc la valeur EN VIGUEUR à son début.
 * - La variation d'un taux ou d'un ratio au PIB est en POINTS, jamais en %.
 * - États-Unis et zone euro : `reference_elsewhere` dit que FRED et la BCE
 *   restent la référence ; la phrase servie est rendue telle quelle.
 * - Une mesure que la BRI ne publie pas pour une zone est nommée
 *   (`missing_measures`), jamais remplacée par 0.
 */
import { formatNumber } from './format.js';
import { formatDateShort } from './date.js';

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export const BIS_UNAVAILABLE = {
  no_rows: 'Pas encore de donnée : le premier chargement du jeu BRI n’a pas tourné.',
  store_unreachable: 'La base de FinTerminal est injoignable : le jeu BRI ne peut pas être lu pour l’instant.',
  area_not_in_dataset: 'Cette zone n’est pas dans le jeu BRI.',
};

export const bisUnavailableSentence = (reason) => BIS_UNAVAILABLE[reason] ?? null;

export const BIS_UNITS = {
  percent_per_year: '% par an',
  percent_of_gdp: '% du PIB',
  percent_of_gdp_ppp: '% du PIB (PPA)',
  percentage_points_of_gdp: 'pts de PIB',
};

/** Les mesures de crédit, dans l'ordre de lecture ; la PPA ne sert que les agrégats. */
export const CREDIT_MEASURES = [
  { key: 'credit_private_all_lenders', label: 'Crédit privé, tous prêteurs' },
  { key: 'credit_private_banks', label: 'Crédit privé, banques' },
  { key: 'credit_to_gdp_ratio', label: 'Ratio crédit/PIB' },
  { key: 'credit_to_gdp_trend_hp', label: 'Tendance du ratio (filtre HP)' },
  { key: 'credit_to_gdp_gap', label: 'Écart crédit/PIB' },
  { key: 'credit_private_all_lenders_ppp', label: 'Crédit privé, tous prêteurs (PIB en PPA)' },
  { key: 'credit_private_banks_ppp', label: 'Crédit privé, banques (PIB en PPA)' },
];

export const NOT_PUBLISHED = 'Non publié par la BRI pour cette zone';

/** Décimales lues dans la valeur servie (4,125 garde ses trois), entre 2 et 4. */
function decimalsOf(v) {
  const s = String(Math.round(Math.abs(v) * 1e4) / 1e4);
  const d = s.includes('.') ? s.split('.')[1].length : 0;
  return Math.min(4, Math.max(2, d));
}

export const rateText = (v) => (num(v) === null ? '—' : `${formatNumber(v, decimalsOf(v))} %`);

/** Une différence en points, signée sur la valeur ARRONDIE (« 0,00 pt », jamais « +0,00 »). */
export function pointsText(diff, decimals = null) {
  if (num(diff) === null) return null;
  const r = Math.round(diff * 1e4) / 1e4;
  const d = decimals ?? decimalsOf(r);
  if (Math.round(Math.abs(r) * 10 ** d) === 0) return `${formatNumber(0, d)} pt`;
  return `${r > 0 ? '+' : ''}${formatNumber(r, d)} pt`;
}

export function measureValueText(v, unit) {
  if (num(v) === null) return '—';
  return `${formatNumber(v, unit === 'percentage_points_of_gdp' ? 2 : 1)} ${BIS_UNITS[unit] ?? unit ?? ''}`.trim();
}

/** « 2026-Q2 » → « T2 2026 ». */
export function quarterText(period) {
  const m = /^(\d{4})-Q([1-4])$/.exec(period ?? '');
  return m ? `T${m[2]} ${m[1]}` : period ?? '—';
}

function unavailable(body) {
  return {
    state: 'unavailable',
    unavailableReason: body.unavailable_reason ?? null,
    unavailableReasonLabel: bisUnavailableSentence(body.unavailable_reason),
  };
}

/** Fraîcheur du jeu : date du fichier BRI, date de relecture, et `stale` servi. */
export function freshnessView(body) {
  const age = num(body.checked_age_days);
  return {
    published: body.file_last_modified ? formatDateShort(body.file_last_modified.slice(0, 10)) : null,
    checked: body.checked_on ? formatDateShort(body.checked_on) : null,
    stale: body.stale === true,
    staleSentence:
      body.stale === true
        ? age === null
          ? 'Le jeu BRI n’a jamais été relu : les valeurs peuvent être dépassées.'
          : `Le jeu BRI n’a pas été relu depuis ${age} jours, au-delà du seuil de fraîcheur : les valeurs peuvent être dépassées.`
        : null,
    attribution: body.attribution ?? 'Source : BRI',
  };
}

const byName = (a, b) => (a.name ?? a.area).localeCompare(b.name ?? b.area, 'fr');

/** `/policy-rates` sans zone : une ligne par zone, triée par nom. */
export function policyRatesView(body) {
  if (!body || typeof body !== 'object') return { state: 'empty' };
  if (body.source === 'none' || body.data === null) return unavailable(body);
  const areas = body.data?.areas;
  if (!Array.isArray(areas) || areas.length === 0) return { state: 'empty' };
  const rows = areas
    .map((a) => {
      const value = num(a.value);
      const previous = num(a.previous_value);
      return {
        area: a.area,
        name: a.area_name ?? a.area,
        isAggregate: a.is_aggregate === true,
        value,
        valueText: rateText(value),
        changeText: value !== null && previous !== null ? pointsText(value - previous) : null,
        inForceSince: a.in_force_since ?? null,
        inForceSinceText: formatDateShort(a.in_force_since),
        lastValueDate: a.last_value_date ?? null,
        lastValueText: formatDateShort(a.last_value_date),
        lastValueAgeDays: num(a.last_value_age_days),
        referenceElsewhere: a.reference_elsewhere ?? null,
        areaNote: a.area_note ?? null,
        methodNote: a.method_note ?? null,
      };
    })
    .sort(byName);
  return { state: 'ready', rows, freshness: freshnessView(body) };
}

export const POLICY_PERIODS = [
  { key: '1a', label: '1 an', years: 1 },
  { key: '5a', label: '5 ans', years: 5 },
  { key: '10a', label: '10 ans', years: 10 },
  { key: 'tout', label: 'Tout', years: null },
];

function yearsBefore(iso, years) {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y - years, m - 1, d));
  return t.toISOString().slice(0, 10);
}

/**
 * `/policy-rates?area=` : la période se lit à partir du DERNIER point servi
 * (`last_value_date`), pas de l'horloge du poste. Le point en vigueur au début
 * de la fenêtre est gardé, posé à la date de début ; la dernière valeur est
 * prolongée jusqu'à `last_value_date`, et pas au-delà.
 */
export function policyHistoryView(body, periodKey = 'tout') {
  if (!body || typeof body !== 'object') return { state: 'empty' };
  if (body.source === 'none' || body.data === null) return unavailable(body);
  const d = body.data;
  const raw = (Array.isArray(d?.points) ? d.points : [])
    .map(([date, value]) => ({ date, value: num(value) }))
    .filter((p) => typeof p.date === 'string' && p.value !== null);
  if (!raw.length) return { state: 'empty' };

  const end = d.last_value_date ?? raw.at(-1).date;
  const years = POLICY_PERIODS.find((p) => p.key === periodKey)?.years ?? null;
  const start = years ? yearsBefore(end, years) : raw[0].date;
  const before = raw.filter((p) => p.date < start);
  const inside = raw.filter((p) => p.date >= start);
  const steps = [];
  if (before.length) steps.push({ date: start, value: before.at(-1).value, carried: true });
  steps.push(...inside);
  if (steps.length && steps.at(-1).date < end) steps.push({ date: end, value: steps.at(-1).value, carried: true });

  const values = steps.map((p) => p.value);
  const last = raw.at(-1);
  const previous = raw.length > 1 ? raw.at(-2) : null;
  const first = steps[0];
  return {
    state: 'ready',
    area: d.area,
    name: d.area_name ?? d.area,
    referenceElsewhere: d.reference_elsewhere ?? null,
    areaNote: d.area_note ?? null,
    methodNote: d.method_note ?? null,
    unit: d.unit ?? null,
    points: steps.map((p) => ({ ...p, t: Date.parse(`${p.date}T00:00:00Z`) })),
    value: last.value,
    valueText: rateText(last.value),
    inForceSinceText: formatDateShort(last.date),
    lastValueText: formatDateShort(end),
    changeText: previous ? pointsText(last.value - previous.value) : null,
    previousDateText: previous ? formatDateShort(previous.date) : null,
    windowChangeText: pointsText(last.value - first.value),
    windowStartText: formatDateShort(first.date),
    changesInWindow: inside.length,
    changesTotal: num(d.changes_total),
    minText: rateText(Math.min(...values)),
    maxText: rateText(Math.max(...values)),
    firstPeriodText: formatDateShort(d.first_period ?? raw[0].date),
    freshness: freshnessView(body),
  };
}

/** `/credit` sans zone : une ligne par zone, trois colonnes, les absences nommées. */
export function creditView(body) {
  if (!body || typeof body !== 'object') return { state: 'empty' };
  if (body.source === 'none' || body.data === null) return unavailable(body);
  const areas = body.data?.areas;
  if (!Array.isArray(areas) || areas.length === 0) return { state: 'empty' };
  const cell = (a, key) => {
    const m = a.measures?.[key];
    if (!m) return { value: null, text: '—', period: null, missing: a.missing_measures?.[key] ? NOT_PUBLISHED : null };
    return { value: num(m.value), text: measureValueText(m.value, m.unit), period: m.period ?? null, missing: null };
  };
  const rows = areas
    .map((a) => {
      const cells = {
        all: cell(a, 'credit_private_all_lenders'),
        banks: cell(a, 'credit_private_banks'),
        gap: cell(a, 'credit_to_gdp_gap'),
      };
      const periods = Object.values(cells).map((c) => c.period).filter(Boolean).sort();
      const latest = periods.at(-1) ?? null;
      for (const c of Object.values(cells)) c.olderPeriod = c.period && c.period !== latest ? quarterText(c.period) : null;
      return {
        area: a.area,
        name: a.area_name ?? a.area,
        isAggregate: a.is_aggregate === true,
        areaNote: a.area_note ?? null,
        cells,
        periodText: latest ? quarterText(latest) : '—',
      };
    })
    .sort(byName);
  return { state: 'ready', rows, freshness: freshnessView(body) };
}

export const CREDIT_PERIODS = [
  { key: '3a', label: '3 ans', quarters: 12 },
  { key: '10a', label: '10 ans', quarters: 40 },
  { key: 'tout', label: 'Tout', quarters: null },
];

/**
 * `/credit?area=` : une tuile par mesure servie (valeur, variation sur un et
 * quatre trimestres, plus bas et plus haut de la période, en points), et les
 * mesures que la BRI ne publie pas pour la zone, nommées.
 */
export function creditHistoryView(body, periodKey = 'tout') {
  if (!body || typeof body !== 'object') return { state: 'empty' };
  if (body.source === 'none' || body.data === null) return unavailable(body);
  const d = body.data;
  const quarters = CREDIT_PERIODS.find((p) => p.key === periodKey)?.quarters ?? null;
  const tiles = [];
  for (const { key, label } of CREDIT_MEASURES) {
    const m = d?.measures?.[key];
    if (!m) continue;
    const all = (Array.isArray(m.points) ? m.points : [])
      .map(([period, value]) => ({ period, value: num(value) }))
      .filter((p) => p.value !== null);
    if (!all.length) continue;
    const shown = quarters ? all.slice(-quarters) : all;
    const last = all.at(-1);
    const back = (n) => (all.length > n ? pointsText(last.value - all.at(-1 - n).value, 2) : null);
    const values = shown.map((p) => p.value);
    tiles.push({
      key,
      label,
      fullLabel: m.method_note ?? label,
      value: last.value,
      valueText: measureValueText(last.value, m.unit),
      dateText: `${quarterText(last.period)} · Source : BRI`,
      history: shown.map((p) => ({ date: p.period, value: p.value })),
      historyLegend: `${quarterText(shown[0].period)} → ${quarterText(last.period)}, un point par trimestre`,
      changes: [
        { key: 'q1', label: 'sur 1 trim.', text: back(1) },
        { key: 'q4', label: 'sur 4 trim.', text: back(4) },
        { key: 'min', label: 'plus bas', text: measureValueText(Math.min(...values), m.unit) },
        { key: 'max', label: 'plus haut', text: measureValueText(Math.max(...values), m.unit) },
      ],
      seriesId: null,
      note: null,
    });
  }
  const missing = Object.keys(d?.missing_measures ?? {})
    .map((k) => CREDIT_MEASURES.find((m) => m.key === k)?.label ?? k);
  if (!tiles.length) return { state: 'empty', missing };
  return {
    state: 'ready',
    area: d.area,
    name: d.area_name ?? d.area,
    areaNote: d.area_note ?? null,
    tiles,
    missing,
    freshness: freshnessView(body),
  };
}
