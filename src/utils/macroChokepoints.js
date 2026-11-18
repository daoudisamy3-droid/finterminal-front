/**
 * Lecture de `/macro/portwatch/chokepoints` (back `#378`, FMI PortWatch) —
 * logique pure, aucune mise en forme React. Vérifiée par
 * `npm run check:macro-chokepoints`.
 *
 * TROIS FAITS DU PAYLOAD COMMANDENT L'ÉCRAN :
 *
 * 1. **Les NOMBRES de navires se décomposent, les TONNAGES non.** Mesuré au
 *    back (R60-0) : `total = cargo + pétroliers` sur 100 % des lignes, donc
 *    les trois comptes vont côte à côte. Le tonnage est une ESTIMATION de
 *    PortWatch dont les catégories ne somment pas : il est servi seul, dit
 *    « estimé », et sa note servie passe AVANT le tableau.
 * 2. **Un `null` n'est pas un zéro.** Une somme sur 7 jours est `null` quand
 *    un jour manque ; un `0` est un zéro publié (Kerch : 0 cargo sur 7 jours).
 *    Une variation absente dit pourquoi, d'après les deux sommes SERVIES —
 *    elle n'est jamais recalculée.
 * 3. **La date est celle des données, publiées par lots hebdomadaires** :
 *    `as_of` et l'âge servi sont dits, jamais « aujourd'hui ».
 *
 * Ordre servi (par identifiant), jamais retrié.
 */

import { formatDateShort } from './date.js';
import { formatNumber, formatPercent } from './format.js';
import { CP_CADENCE, CP_CHANGE_REASON, CP_UNAVAILABLE } from '../components/macro/chokepointsLabels.js';

const DASH = '—';
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isIsoDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Un compte de navires servi (« 1 609 »). */
export function formatCount(value) {
  return isNum(value) ? formatNumber(value, 0) : DASH;
}

/** Un tonnage ESTIMÉ servi, en tonnes, sans conversion (« 13 393 267 t »). */
export function formatTonnes(value) {
  return isNum(value) ? `${formatNumber(value, 0)} t` : DASH;
}

/** Une variation servie en pourcentage, signée ; un zéro reste « 0,00 % ». */
export function formatChange(value) {
  return isNum(value) ? formatPercent(value, { alreadyPercent: true }) : DASH;
}

function dateText(iso) {
  if (isIsoDate(iso)) return formatDateShort(iso);
  return iso ?? DASH;
}

/** Âge SERVI, dit en clair ; jamais recalculé. */
export function ageText(days) {
  if (!Number.isInteger(days)) return null;
  if (days === 0) return 'données du jour';
  return `données vieilles de ${days} jour${days > 1 ? 's' : ''}`;
}

/** Une comparaison servie (`last_7d`, `same_7d_year_ago`, `change_pct`). */
export function compareView(block) {
  const b = block && typeof block === 'object' ? block : {};
  const last = isNum(b.last_7d) ? b.last_7d : null;
  const ago = isNum(b.same_7d_year_ago) ? b.same_7d_year_ago : null;
  const change = isNum(b.change_pct) ? b.change_pct : null;
  let reason = null;
  if (change === null) {
    if (last === null) reason = 'last_missing';
    else if (ago === null) reason = 'year_ago_missing';
    else if (ago === 0) reason = 'zero_base';
  }
  return {
    last,
    ago,
    change,
    changeReason: reason,
    changeReasonLabel: reason ? CP_CHANGE_REASON[reason] : null,
  };
}

function chokepointView(c, servedAsOf, index) {
  const p = c?.passages ?? {};
  const weekly = Array.isArray(c?.weekly_passages)
    ? c.weekly_passages
        .filter((w) => Array.isArray(w) && isIsoDate(w[0]))
        .map(([date, v]) => ({ date, passages: isNum(v) ? v : null }))
    : [];
  return {
    id: c?.id ?? `detroit-${index}`,
    name: c?.name ?? c?.id ?? null,
    lastDate: c?.last_date ?? null,
    lastDateText: dateText(c?.last_date),
    // Un détroit arrêté à une autre date que la réponse le dit.
    lastDateDiffers: Boolean(c?.last_date) && Boolean(servedAsOf) && c.last_date !== servedAsOf,
    total: compareView(p.total),
    cargo: compareView(p.cargo),
    tanker: compareView(p.tanker),
    tonnage: compareView(c?.capacity_estimated_t),
    zeroDays: Number.isInteger(c?.zero_passage_days) ? c.zero_passage_days : null,
    weekly,
    weeklyMissing: weekly.filter((w) => w.passages === null).length,
  };
}

export function chokepointsView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  if (body.data === null && body.source === 'none') {
    const reason = body.unavailable_reason ?? null;
    return {
      state: 'unavailable',
      unavailableReason: reason,
      unavailableReasonLabel: reason ? CP_UNAVAILABLE[reason] ?? null : null,
    };
  }
  const d = body.data;
  if (!d || typeof d !== 'object' || !Array.isArray(d.chokepoints) || !d.chokepoints.length) return { state: 'malformed' };

  const w = d.window ?? {};
  const items = d.chokepoints.map((c, i) => chokepointView(c, d.as_of, i));
  return {
    state: 'ready',
    source: body.source ?? null,
    asOf: d.as_of ?? null,
    asOfText: dateText(d.as_of),
    ageText: ageText(d.data_age_days),
    readFromText: dateText(d.read_window_from),
    count: Number.isInteger(d.count) ? d.count : null,
    countMatches: d.count === items.length,
    sumDays: Number.isInteger(w.sum_days) ? w.sum_days : null,
    offsetDays: Number.isInteger(w.year_ago_offset_days) ? w.year_ago_offset_days : null,
    weeks: Number.isInteger(w.weeks) ? w.weeks : null,
    tonnageNote: d.tonnage_note ?? null,
    decomposition: d.decomposition ?? null,
    citation: d.citation ?? null,
    termsUrl: typeof d.terms_url === 'string' && /^https:\/\//.test(d.terms_url) ? d.terms_url : null,
    cadence: d.update_frequency ?? null,
    cadenceText: d.update_frequency ? CP_CADENCE[d.update_frequency] ?? null : null,
    chokepoints: items,
    lagging: items.filter((x) => x.lastDateDiffers).length,
  };
}
