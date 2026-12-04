/**
 * Macro › Séries (F59) — chercher une série FRED par mots.
 *
 *   GET /api/v1/macro/us/series/search?q=…   métadonnées seules (back R27-1)
 *
 * Fonctions PURES, vérifiées par `npm run check:macro-series-search`. FRED
 * trouve bien plus de séries que le terminal n'en lit : `series_key` dit, ligne
 * par ligne, celle qui s'ouvre. Titres et unités restent ceux de FRED.
 */
import { SERIES_KEYS } from './macroSeries.js';
import { formatNumber } from './format.js';

// Les quinze fréquences des 494 lignes du gel FRED du back (R27-0).
const FREQUENCIES = {
  Daily: 'Quotidienne',
  'Daily, 7-Day': 'Quotidienne, sept jours sur sept',
  'Daily, Close': 'Quotidienne, à la clôture',
  'Weekly, Ending Monday': 'Hebdomadaire, fin le lundi',
  'Weekly, Ending Wednesday': 'Hebdomadaire, fin le mercredi',
  'Weekly, As of Wednesday': 'Hebdomadaire, au mercredi',
  'Weekly, Ending Friday': 'Hebdomadaire, fin le vendredi',
  'Weekly, Ending Saturday': 'Hebdomadaire, fin le samedi',
  'Biweekly, Ending Wednesday': 'Bihebdomadaire, fin le mercredi',
  Monthly: 'Mensuelle',
  Quarterly: 'Trimestrielle',
  'Quarterly, End of Period': 'Trimestrielle, fin de période',
  Semiannual: 'Semestrielle',
  Annual: 'Annuelle',
  'Annual, End of Period': 'Annuelle, fin de période',
};

const ADJUSTMENTS = { SA: 'Corrigée', NSA: 'Brute', SAAR: 'Corrigée, taux annualisé' };

export const normalizeQuery = (text) => String(text ?? '').trim().replace(/\s+/g, ' ');

// Une clé absente du menu figé retomberait sur le CPI en silence
// (`parseSeriesSearch`) : elle n'a donc pas de lien.
function reading(seriesKey) {
  if (!seriesKey) return 'not_served';
  return SERIES_KEYS.us[seriesKey] ? 'open' : 'not_in_menu';
}

function readRow(row) {
  return {
    id: row?.id ?? null,
    title: row?.title ?? null,
    units: row?.units ?? null,
    frequency: FREQUENCIES[row?.frequency] ?? row?.frequency ?? null,
    adjustment: ADJUSTMENTS[row?.seasonal_adjustment_short] ?? row?.seasonal_adjustment_short ?? null,
    end: row?.observation_end ?? null,
    seriesKey: row?.series_key ?? null,
    reading: reading(row?.series_key),
  };
}

/**
 * `unavailable` (`source: "none"` : sans clé comme sur une panne, aucune cause
 * devinée), `empty` (FRED a répondu : rien), `malformed`, ou `ok`.
 */
export function readSeriesSearch(payload) {
  if (!payload || payload.source === 'none') return { state: 'unavailable', rows: [] };
  if (payload.source !== 'fred' || !Array.isArray(payload.data)) return { state: 'malformed', rows: [] };
  return {
    state: payload.data.length ? 'ok' : 'empty',
    count: payload.count ?? null,
    returned: payload.returned ?? null,
    stale: payload.observation_end_over_2y ?? null,
    rows: payload.data.map(readRow),
  };
}

const plural = (n, one, many) => (n > 1 ? many : one);

export function summaryText({ count, returned }) {
  const shown = `${formatNumber(returned, 0)} ${plural(returned, 'affichée', 'affichées')}`;
  if (count === null || count === undefined) return `Total trouvé chez FRED non servi, ${shown}.`;
  return `${formatNumber(count, 0)} ${plural(count, 'série trouvée', 'séries trouvées')} chez FRED, ${shown}.`;
}

export function staleText(stale) {
  if (!stale) return null;
  return `${formatNumber(stale, 0)} des séries affichées ${plural(stale, 'n’a', 'n’ont')} aucune observation depuis plus de deux ans.`;
}

/** L'adresse qui ouvre la série d'une ligne ; les réglages en cours restent. */
export function seriesHref(search, seriesKey) {
  const next = new URLSearchParams(search);
  next.set('serie', `us:${seriesKey}`);
  return `?${next}`;
}
