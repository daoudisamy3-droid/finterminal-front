/**
 * Lecture de `/macro/us/revisions/{clé}` (back `#382`, millésimes ALFRED via
 * FRED) — logique pure, aucune mise en forme React. Vérifiée par
 * `npm run check:macro-revisions`.
 *
 * TROIS FAITS DU PAYLOAD COMMANDENT L'ÉCRAN :
 *
 * 1. **Une révision est un écart entre deux chiffres PUBLIÉS**, la première
 *    publication et la dernière, par l'agence elle-même. Ni le « vrai »
 *    chiffre, ni une prévision : la `note` servie le dit, et elle passe AVANT
 *    les nombres, telle quelle.
 * 2. **L'unité de la révision n'est pas toujours celle de la valeur.** Les
 *    emplois sont en milliers des deux côtés ; un pourcentage (PIB annualisé,
 *    chômage, variation d'un mois du CPI) se révise en POINTS. Le formateur se
 *    choisit sur `unit` servie, jamais sur le nom de la série ; une unité
 *    inconnue donne un nombre nu.
 * 3. **Rien n'est recalculé** : première, dernière, révision et statistiques
 *    sont servies. Les observations gardent l'ordre servi (les plus récentes
 *    d'abord), jamais retriées ; la fenêtre et ses observations manquantes
 *    sont dites.
 */

import { formatDateShort } from './date.js';
import { formatNumber, formatPercent } from './format.js';
import { REV_QUANTITY, REV_UNAVAILABLE, REV_UNIT } from '../components/macro/revisionsLabels.js';

const DASH = '—';
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isIsoDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

function dateText(iso) {
  if (isIsoDate(iso)) return formatDateShort(iso);
  return iso ?? DASH;
}

/** Mois d'une observation mensuelle (« 07/2026 ») ; la date entière sinon. */
export function periodText(iso, quarterly = false) {
  if (!isIsoDate(iso)) return iso ?? DASH;
  const [y, m] = iso.split('-');
  if (quarterly) return `T${Math.floor((Number(m) - 1) / 3) + 1} ${y}`;
  return `${m}/${y}`;
}

/** Règle d'affichage tirée de l'unité SERVIE ; `null` si elle est inconnue. */
export function unitRule(unit) {
  return REV_UNIT[unit] ?? null;
}

/** Une valeur publiée, dans son unité (« -23 milliers », « 4,30 % »). */
export function formatValue(value, unit) {
  if (!isNum(value)) return DASH;
  const r = unitRule(unit);
  if (!r) return formatNumber(value, 2);
  return `${formatNumber(value, r.decimals)} ${r.value}`;
}

/** Une révision, signée, dans l'unité de la révision (« +13 milliers », « -0,050 pt »). */
export function formatRevision(value, unit, { stat = false } = {}) {
  if (!isNum(value)) return DASH;
  const r = unitRule(unit);
  const decimals = r ? (stat ? r.statDecimals : r.revisionDecimals) : 2;
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatNumber(value, decimals)}${r ? ` ${r.revision}` : ''}`;
}

/** Une grandeur ABSOLUE de révision (statistique), sans signe. */
export function formatAbsRevision(value, unit) {
  if (!isNum(value)) return DASH;
  const r = unitRule(unit);
  return `${formatNumber(value, r ? r.statDecimals : 2)}${r ? ` ${r.revision}` : ''}`;
}

/** Une ligne de statistiques, mise en forme selon son genre. */
export function statText(stats, row, unit) {
  const v = stats?.[row.key];
  switch (row.kind) {
    case 'count':
      return Number.isInteger(v) ? formatNumber(v, 0) : DASH;
    case 'revision':
    case 'revision_max':
      return formatAbsRevision(v, unit);
    case 'revision_signed':
      return formatRevision(v, unit, { stat: true });
    case 'share':
      // Une FRACTION servie (1.0 = toutes) : « 42,1 % », jamais signée.
      return isNum(v) ? formatPercent(v, { decimals: 1, withSign: false }) : DASH;
    case 'value':
      return isNum(v) ? formatAbsValue(v, unit) : DASH;
    case 'ratio':
      // Un rapport servi, nombre nu : la révision moyenne vaut 0,185 fois la valeur moyenne.
      return isNum(v) ? formatNumber(v, 3) : DASH;
    case 'flips':
      return Number.isInteger(v) ? formatNumber(v, 0) : null;
    default:
      return isNum(v) ? formatNumber(v, 2) : DASH;
  }
}

function formatAbsValue(v, unit) {
  const r = unitRule(unit);
  return `${formatNumber(v, r ? r.statDecimals : 2)}${r ? ` ${r.value}` : ''}`;
}

function observationView(o, unit, quarterly) {
  return {
    date: o?.date ?? null,
    periodText: periodText(o?.date, quarterly),
    firstReleaseText: dateText(o?.first_release_date),
    first: isNum(o?.first) ? o.first : null,
    latest: isNum(o?.latest) ? o.latest : null,
    revision: isNum(o?.revision) ? o.revision : null,
    firstText: formatValue(o?.first, unit),
    latestText: formatValue(o?.latest, unit),
    revisionText: formatRevision(o?.revision, unit),
    // Une révision nulle est un fait mesuré (« 0 »), pas une absence.
    unrevised: o?.revision === 0,
  };
}

function statsView(stats) {
  if (!stats || typeof stats !== 'object') return null;
  return stats;
}

export function revisionsView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  if (body.data === null && body.source === 'none') {
    const reason = body.unavailable_reason ?? null;
    return {
      state: 'unavailable',
      unavailableReason: reason,
      unavailableReasonLabel: reason ? REV_UNAVAILABLE[reason] ?? null : null,
    };
  }
  const d = body.data;
  if (!d || typeof d !== 'object' || !Array.isArray(d.observations)) return { state: 'malformed' };

  const unit = d.unit ?? null;
  const w = d.window ?? {};
  // Le PIB est trimestriel : ses observations tombent le 1er de janvier,
  // avril, juillet et octobre. Lu sur la clé servie, jamais deviné.
  const quarterly = d.series === 'GDP';
  const missing = Array.isArray(w.missing) ? w.missing : [];
  return {
    state: 'ready',
    source: body.source ?? null,
    series: d.series ?? null,
    seriesId: d.series_id ?? null,
    label: d.label ?? null,
    note: d.note ?? null,
    quantity: d.quantity ?? null,
    quantityText: d.quantity ? REV_QUANTITY[d.quantity] ?? null : null,
    unit,
    unitKnown: unitRule(unit) !== null,
    quarterly,
    latestVintage: d.latest_vintage ?? null,
    latestVintageText: dateText(d.latest_vintage),
    windowFromText: periodText(w.from, quarterly),
    windowToText: periodText(w.to, quarterly),
    cutoffText: dateText(w.first_release_cutoff),
    minAgeDays: Number.isInteger(w.min_age_days) ? w.min_age_days : null,
    observationsCount: Number.isInteger(w.observations) ? w.observations : null,
    completeCount: Number.isInteger(w.complete) ? w.complete : null,
    missing,
    missingText: missing.map((m) => periodText(m, quarterly)),
    stats: statsView(d.stats),
    statsWithout2020: statsView(d.stats_without_2020),
    maxDateText: periodText(d.stats?.max_date, quarterly),
    maxDateWithout2020Text: periodText(d.stats_without_2020?.max_date, quarterly),
    observations: d.observations.map((o) => observationView(o, unit, quarterly)),
  };
}
