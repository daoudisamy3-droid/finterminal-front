/**
 * Eurostat par pays (`/macro/eurostat/{indicateur}`, back #1448) — lecture pure.
 *
 * Ce que la route sert, et ce que l'écran en fait :
 *
 * - **Chaque zone garde SA dernière période.** Le chômage espagnol peut être à
 *   octobre quand l'allemand est à novembre : la période est une colonne, et
 *   une zone en retard sur la plus récente du jeu est marquée, jamais alignée.
 * - **Les codes de zone sont ceux du jeu, tels quels.** `EA20` et `EA21` sont
 *   deux zones distinctes (inflation 2026-11 : 3,6 contre 3,7) ; le code et le
 *   libellé servi restent côte à côte, rien n'est fusionné ni renommé.
 * - **Une absence n'est jamais un zéro.** Une zone sans valeur rend « — » ; une
 *   zone demandée et absente du jeu (`unknown_geos`) est nommée ; une période
 *   précédente manquante ne donne aucune variation.
 * - **Un taux varie en POINTS, un indice en POURCENTAGE**, et aucune couleur de
 *   sens : une inflation qui monte et une production qui monte ne se lisent pas
 *   pareil, le jugement reste au lecteur.
 */

import { formatNumber, formatPercent } from './format.js';
import { formatDateShort } from './date.js';
import { formatObservationDate } from '../components/macro/labels.js';

/** Les quatre indicateurs servis, dans l'ordre de l'écran. `kind` choisit l'unité de la variation. */
export const EUROSTAT_INDICATORS = [
  { key: 'inflation', short: 'Inflation (IPCH, sur un an)', kind: 'rate', signed: true },
  { key: 'unemployment', short: 'Chômage', kind: 'rate', signed: false },
  { key: 'gdp', short: 'PIB en volume (sur un an)', kind: 'rate', signed: true },
  { key: 'industrial_production', short: 'Production industrielle (indice 2021 = 100)', kind: 'index', signed: false },
];

/** La zone des tuiles : le seul code présent dans les quatre jeux (mesure du back, 2026-12-28). */
export const EURO_ZONE_CODE = 'EA21';

/** Profondeur de l'historique des tuiles, en mois. */
export const TILE_HISTORY_MONTHS = 36;

/** Les choix de période de la vue détaillée (`months: null` = tout l'historique servi). */
export const DETAIL_RANGES = [
  { key: '1a', label: '1 an', months: 12 },
  { key: '3a', label: '3 ans', months: 36 },
  { key: '10a', label: '10 ans', months: 120 },
  { key: 'tout', label: 'Tout', months: null },
];

const STATUS_LABELS = {
  b: 'rupture de série',
  d: 'définition différente (voir les métadonnées)',
  e: 'estimation',
  i: 'valeur imputée',
  p: 'provisoire',
};

const UNAVAILABLE_LABELS = {
  no_rows: "Pas encore de donnée : le premier chargement Eurostat n'a pas tourné.",
  store_unreachable: 'Base de données injoignable : les valeurs Eurostat ne peuvent pas être lues pour le moment.',
};

export function indicatorMeta(key) {
  return EUROSTAT_INDICATORS.find((i) => i.key === key) ?? null;
}

/** Libellé français d'un drapeau Eurostat ; un code inconnu garde le libellé servi, sinon son code. */
export function statusText(status, servedLabel = null) {
  if (!status) return null;
  return STATUS_LABELS[status] ?? servedLabel ?? status;
}

/** « T3 2026 » pour un trimestre, « novembre 2026 » pour un mois. */
export function periodText(period) {
  if (!period) return '—';
  const q = /^(\d{4})-Q([1-4])$/i.exec(period);
  if (q) return `T${q[2]} ${q[1]}`;
  return formatObservationDate(period);
}

/** La période qui précède `period` (mois ou trimestre), ou `null` si illisible. */
export function previousPeriod(period) {
  const q = /^(\d{4})-Q([1-4])$/i.exec(period ?? '');
  if (q) {
    const y = Number(q[1]);
    const n = Number(q[2]);
    return n === 1 ? `${y - 1}-Q4` : `${y}-Q${n - 1}`;
  }
  const m = /^(\d{4})-(\d{2})$/.exec(period ?? '');
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, '0')}`;
}

/** Le paramètre `start` (AAAA-MM) `months` mois avant `today`, ou `null` pour tout l'historique. */
export function startParam(today, months) {
  if (months === null || months === undefined) return null;
  const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - months, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** La valeur, à une décimale comme Eurostat la publie. */
export function formatEurostatValue(value, key) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const meta = indicatorMeta(key);
  if (meta?.kind === 'index') return formatNumber(value, 1);
  return formatPercent(value, { alreadyPercent: true, decimals: 1, withSign: Boolean(meta?.signed) });
}

/**
 * Variation entre deux points CONSÉCUTIFS : en points pour un taux, en % pour
 * un indice. `null` (avec sa raison) si la période précédente manque.
 */
export function changeView(points, key) {
  if (!Array.isArray(points) || points.length === 0) return { text: null, reason: 'Aucun historique servi.' };
  const last = points[points.length - 1];
  const prev = points.length >= 2 ? points[points.length - 2] : null;
  const expected = previousPeriod(last.period);
  if (!prev || prev.period !== expected) {
    return { text: null, reason: `Pas de valeur servie pour ${periodText(expected)}.` };
  }
  if (!Number.isFinite(last.value) || !Number.isFinite(prev.value)) {
    return { text: null, reason: 'Une des deux valeurs manque.' };
  }
  const meta = indicatorMeta(key);
  const against = `vs ${periodText(prev.period)}`;
  if (meta?.kind === 'index') {
    if (prev.value === 0) return { text: null, reason: 'Indice précédent nul.' };
    return { text: formatPercent((last.value - prev.value) / prev.value, { decimals: 1 }), against };
  }
  const diff = Math.round((last.value - prev.value) * 10) / 10;
  const sign = diff > 0 ? '+' : '';
  return { text: `${sign}${formatNumber(diff, 1)} pt`, against };
}

/**
 * Lit une réponse de la route. États : `unavailable` (raison servie, en
 * clair), `empty` (rien de lisible), `ready`.
 */
export function eurostatView(body, key) {
  if (!body || typeof body !== 'object') return { state: 'empty' };
  const data = body.data;
  if (!data) {
    const reason = body.unavailable_reason ?? null;
    return {
      state: 'unavailable',
      unavailableReason: reason,
      unavailableReasonLabel: reason ? (UNAVAILABLE_LABELS[reason] ?? null) : 'Aucune donnée Eurostat servie.',
    };
  }
  const zones = Array.isArray(data.zones) ? data.zones : [];
  if (zones.length === 0) return { state: 'empty' };
  const lastPeriod = data.last_period ?? null;
  const rows = zones.map((z) => ({
    geo: z.geo,
    label: z.geo_label ?? null,
    period: z.period ?? null,
    periodText: periodText(z.period),
    value: Number.isFinite(z.value) ? z.value : null,
    valueText: formatEurostatValue(z.value, key),
    status: z.status ?? null,
    statusText: statusText(z.status, z.status_label),
    behind: Boolean(lastPeriod && z.period && z.period !== lastPeriod),
  }));
  const notices = [];
  if (data.stale === true) {
    notices.push(
      `Dernier chargement le ${formatDateShort(data.captured_on)}, il y a ${data.captured_age_days} jours : les valeurs peuvent être en retard sur Eurostat.`
    );
  }
  if (data.period_stale === true) {
    notices.push(
      `Dernière période servie : ${periodText(lastPeriod)}, vieille de ${data.last_period_age_days} jours (plus de ${data.max_period_age_days} jours attendus au plus).`
    );
  }
  const unknown = Array.isArray(data.unknown_geos) ? data.unknown_geos : [];
  return {
    state: 'ready',
    key,
    label: data.label ?? null,
    unitLabel: data.unit_label ?? null,
    frequency: data.frequency ?? null,
    lastPeriod,
    lastPeriodText: periodText(lastPeriod),
    capturedText: data.captured_on ? formatDateShort(data.captured_on) : null,
    updatedText: data.dataset_updated ? formatDateShort(data.dataset_updated.slice(0, 10)) : null,
    zoneNote: data.zone_note ?? null,
    attribution: body.attribution ?? null,
    rows,
    notices,
    unknownGeos: unknown,
    history: data.history ?? null,
  };
}

/** Tri du comparateur : par valeur (les absences toujours en bas) ou par code de zone. */
export function sortRows(rows, { by = 'value', dir = 'desc' } = {}) {
  const sign = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (by === 'geo') return sign * a.geo.localeCompare(b.geo);
    if (a.value === null && b.value === null) return a.geo.localeCompare(b.geo);
    if (a.value === null) return 1;
    if (b.value === null) return -1;
    return sign * (a.value - b.value) || a.geo.localeCompare(b.geo);
  });
}

/** La tuile d'un indicateur : la zone euro `EA21`, sa valeur, sa variation et son historique. */
export function tileView(view, key) {
  if (view?.state !== 'ready') return null;
  const row = view.rows.find((r) => r.geo === EURO_ZONE_CODE) ?? null;
  const points = (view.history?.[EURO_ZONE_CODE] ?? []).filter((p) => Number.isFinite(p.value));
  return {
    zone: EURO_ZONE_CODE,
    zoneLabel: row?.label ?? null,
    absent: row === null,
    valueText: row ? row.valueText : '—',
    periodText: row ? row.periodText : null,
    statusText: row?.statusText ?? null,
    change: row ? changeView(points, key) : null,
    history: points.map((p) => ({ date: p.period, value: p.value })),
  };
}

/** Statistiques de la vue détaillée, sur les seules valeurs servies. */
export function historyStats(points, key) {
  const served = (points ?? []).filter((p) => Number.isFinite(p.value));
  if (served.length === 0) return null;
  let min = served[0];
  let max = served[0];
  let sum = 0;
  for (const p of served) {
    if (p.value < min.value) min = p;
    if (p.value > max.value) max = p;
    sum += p.value;
  }
  const fmt = (v) => formatEurostatValue(v, key);
  return {
    count: served.length,
    first: periodText(served[0].period),
    last: periodText(served[served.length - 1].period),
    lastValue: fmt(served[served.length - 1].value),
    min: `${fmt(min.value)} (${periodText(min.period)})`,
    max: `${fmt(max.value)} (${periodText(max.period)})`,
    mean: fmt(Math.round((sum / served.length) * 100) / 100),
  };
}
