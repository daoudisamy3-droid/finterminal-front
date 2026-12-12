/**
 * Lecture de `/macro/commodities/pink-sheet`, `/series` et `/definitions` —
 * logique pure. Vérifiée par `npm run check:pink-sheet`.
 *
 * Rien n'est calculé sur les prix. Le seul ajout : les mois que la source ne
 * porte pas reviennent sur l'axe du temps avec `null`, pour que la courbe se
 * coupe au lieu de relier deux mois éloignés.
 */

import { formatNumber } from './format.js';
import { PS_DEFAULT_KEY, psReason } from '../components/markets/commodities/pinkSheetLabels.js';

const MONTHS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
const ENGLISH = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const RECENT_ROWS = 12;

/** `2026M11` → « novembre 2026 » ; toute autre forme reste telle quelle. */
export function monthText(period) {
  if (!period) return '—';
  const m = /^(\d{4})M(\d{2})$/.exec(period);
  const name = m && MONTHS[Number(m[2]) - 1];
  return name ? `${name} ${m[1]}` : period;
}

/** « December 02, 2026 » → « 2 décembre 2026 » ; autre forme telle quelle. */
export function updatedText(stamp) {
  if (!stamp) return null;
  const m = /^([A-Z][a-z]+) (\d{2}), (\d{4})$/.exec(stamp);
  const index = m ? ENGLISH.indexOf(m[1]) : -1;
  return index < 0 ? stamp : `${Number(m[2])} ${MONTHS[index]} ${m[3]}`;
}

/** « ($/bbl) » → « $/bbl ». */
const unitText = (unit) => (unit ? unit.replace(/^\((.*)\)$/, '$1') : '—');

function refused(body) {
  if (body && body.data === null && body.source === 'none') {
    const reason = body.unavailable_reason ?? null;
    return { state: 'unavailable', unavailableReason: reason, unavailableReasonLabel: psReason(reason) };
  }
  return null;
}

export function catalogueView(body) {
  const no = refused(body);
  if (no) return no;
  const list = body?.data?.catalogue;
  if (!Array.isArray(list) || list.length === 0) return { state: 'malformed' };
  return {
    state: 'ready',
    source: body.source,
    updatedText: updatedText(body.data.updated_on),
    options: list.map((s) => ({ key: s.key, label: s.label, unit: unitText(s.unit) })),
    defaultKey: list.some((s) => s.key === PS_DEFAULT_KEY) ? PS_DEFAULT_KEY : list[0].key,
  };
}

const monthIndex = (period) => Number(period.slice(0, 4)) * 12 + Number(period.slice(5)) - 1;
const periodOf = (index) => `${Math.floor(index / 12)}M${String((index % 12) + 1).padStart(2, '0')}`;

/** L'axe mensuel complet entre le premier et le dernier point servis. */
function monthlyAxis(history) {
  const points = [];
  let previous = null;
  for (const p of history) {
    const index = monthIndex(p.period);
    for (let i = (previous ?? index) + 1; i < index; i += 1) {
      points.push({ period: periodOf(i), month: monthText(periodOf(i)), value: null });
    }
    points.push({ period: p.period, month: monthText(p.period), value: p.value });
    previous = index;
  }
  // Un mois encadré de deux trous n'a aucun segment à tracer : il lui faut un point.
  return points.map((p, i) => ({
    ...p,
    isolated: p.value !== null && (points[i - 1]?.value ?? null) === null && (points[i + 1]?.value ?? null) === null,
  }));
}

export function seriesView(body, key) {
  const no = refused(body);
  if (no) return no;
  const data = body?.data;
  if (!data?.series) return { state: 'malformed' };
  const s = data.series[key];
  if (!s) return data.unknown_keys?.includes(key) ? { state: 'unknown' } : { state: 'malformed' };
  if (!Array.isArray(s.history)) return { state: 'malformed' };

  const points = monthlyAxis(s.history);
  return {
    state: 'ready',
    source: body.source,
    label: s.label,
    unit: unitText(s.unit),
    isUsdPrice: s.unit_is_price_in_usd === true,
    latestText: formatNumber(s.latest?.value ?? null),
    latestMonth: monthText(s.latest?.period),
    firstMonth: monthText(s.first_period),
    updatedText: updatedText(data.updated_on),
    points,
    missingMonths: points.filter((p) => p.value === null).length,
    truncated: s.window?.truncated === true,
    recent: points
      .slice(-RECENT_ROWS)
      .reverse()
      .map((p) => ({ period: p.period, month: p.month, text: formatNumber(p.value) })),
  };
}

export function definitionsView(body) {
  const no = refused(body);
  if (no) return no;
  const d = body?.data;
  if (!Array.isArray(d?.notes)) return { state: 'malformed' };
  return { state: 'ready', notes: d.notes, count: d.count ?? null, flagged: d.flagged ?? null };
}

export function notesMatching(notes, typed) {
  const text = (typed ?? '').trim().toLowerCase();
  return text ? notes.filter((n) => n.text.toLowerCase().includes(text)) : notes;
}
