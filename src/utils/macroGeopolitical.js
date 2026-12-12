/**
 * Lecture de `/macro/geopolitical-risk` (F119, back `#1029`). Pur.
 *
 * Deux indices, deux bases (`gpr` 1985-2019 = 100, `gprh` 1900-2019 = 100) :
 * ils ne sont JAMAIS raccordés, chacun a son graphique. Rien n'est recalculé,
 * et le mensuel n'est pas la moyenne du quotidien (écart jusqu'à 12,8 %).
 */
import { formatNumber } from './format.js';
import { GPR_INDEXES, GPR_SERIES, gprUnavailableSentence } from '../components/macro/geopoliticalLabels.js';

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** La date servie, tranchée dans la chaîne : « 07/12/2026 », ou « 11/2026 » au mois. */
export function gprDateText(iso, frequency) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  if (!m) return '—';
  return frequency === 'monthly' ? `${m[2]}/${m[1]}` : `${m[3]}/${m[2]}/${m[1]}`;
}

export const gprValueText = (v) => (num(v) === null ? '—' : formatNumber(v, 2));

/** Un bloc par indice servi dans `base`, avec ses trois séries et ses points. */
function indexView(key, data) {
  const series = GPR_SERIES.map((s) => ({ key: `${key}${s.suffix}`, label: s.label }));
  // Le mensuel depuis 1900 porte des `gpr` nuls avant 1985 : l'axe de chaque
  // indice commence à sa première valeur.
  const first = data.history.findIndex((row) => series.some((s) => num(row[s.key]) !== null));
  return {
    key,
    title: GPR_INDEXES[key] ?? key,
    base: data.base[key],
    series: series.map((s) => ({ ...s, latestText: gprValueText(data.latest?.[s.key]) })),
    points: first < 0 ? [] : data.history.slice(first),
  };
}

export function geopoliticalView(body) {
  if (!body || typeof body !== 'object') return { state: 'malformed' };
  const data = body.data;
  if (body.source === 'none' || data === null) {
    return {
      state: 'unavailable',
      unavailableReason: body.unavailable_reason ?? null,
      unavailableReasonLabel: gprUnavailableSentence(body.unavailable_reason),
    };
  }
  if (!data || !Array.isArray(data.history) || !data.base || !data.latest) return { state: 'malformed' };
  if (!data.history.length) return { state: 'empty' };

  const frequency = data.frequency;
  // L'historique long d'abord au mensuel : c'est ce que ce choix vient chercher.
  const keys = Object.keys(data.base).sort((a, b) => (a === 'gprh' ? -1 : b === 'gprh' ? 1 : 0));
  return {
    state: 'ready',
    frequency,
    label: data.label ?? null,
    lastDateText: gprDateText(data.latest.date, frequency),
    indexes: keys.map((k) => indexView(k, data)),
    served: num(data.window?.points_served),
    available: num(data.window?.observations_available),
    firstDateText: gprDateText(data.coverage?.first_date, frequency),
    missingDays: num(data.coverage?.missing_days),
    citation: data.citation ?? null,
    license: data.license ?? null,
    sourcePage: typeof data.source_page === 'string' && data.source_page.startsWith('https://') ? data.source_page : null,
  };
}
