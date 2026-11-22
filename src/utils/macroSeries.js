/**
 * Macro › Séries (F2-e, lot 2 du labo, tâche 6) — l'explorateur des séries
 * FRED et BCE servies une à une.
 *
 *   GET /api/v1/macro/us/series/{series_key}   FRED, plus récent d'abord,
 *                                               `value` en CHAÎNE (« . » = absent)
 *   GET /api/v1/macro/eu/series/{series_key}   BCE, SDMX-JSON 1.0 BRUT,
 *                                               ordre chronologique
 *
 * Fonctions PURES, vérifiées par `npm run check:macro-series` sur des corps
 * sortis des vraies routes. Le composant ne lit que la forme rendue ici.
 *
 * LE MENU VIENT D'UN FICHIER FIGÉ, PRODUIT PAR LE BACK LUI-MÊME :
 * `scripts/fixtures/macro_series_keys_2026_11_22.json`, sorti du registre du
 * back (`FredClient.SERIES`/`LABELS`/`NOTES`, `macro_extended.spec_for`,
 * `EcbClient.SERIES`/`LABELS`) par `gen_macro_series_2026_11_22.py`. 75 clés US,
 * 7 clés EU, avec le libellé FR que le back sert dans chaque réponse. Aucune clé
 * n'est écrite à la main ici : une liste recopiée divergerait du registre au
 * premier ajout. Une clé ajoutée au back exige de régénérer ce fichier.
 *
 * AUCUN CALCUL : la transformation (`units`), la fréquence et l'agrégation sont
 * demandées à FRED ; le front parse, retire les absences et trie.
 */
import KEYS from '../../scripts/fixtures/macro_series_keys_2026_11_22.json' with { type: 'json' };

export const SERIES_KEYS = KEYS;

export const SERIES_DEFAULT = { zone: 'us', key: 'CPI' };

export const ZONE_GROUP_LABELS = { us: 'États-Unis (FRED)', eu: 'Zone euro (BCE)' };
const SOURCE_LABELS = { us: 'FRED', eu: 'BCE' };

/** `[{zone, key, label}]`, dans l'ordre du fichier figé (US puis EU). */
export const SERIES_MENU = [
  ...Object.entries(KEYS.us).map(([key, e]) => ({ zone: 'us', key, label: e.label })),
  ...Object.entries(KEYS.eu).map(([key, e]) => ({ zone: 'eu', key, label: e.label })),
];

/** Libellé servi ; à défaut l'identifiant suivi de « (sans libellé) », jamais vide. */
export function seriesLabel(zone, key) {
  const entry = KEYS[zone]?.[key];
  if (entry?.label) return entry.label;
  return `${entry?.id ?? key} (sans libellé)`;
}

const isKnown = (zone, key) => Boolean(KEYS[zone]?.[key]);

// Transformations FRED (`units`), dans l'ordre de la documentation FRED.
export const UNITS_OPTIONS = [
  { value: 'lin', label: 'Niveau (sans transformation)' },
  { value: 'chg', label: 'Variation' },
  { value: 'ch1', label: 'Variation sur un an' },
  { value: 'pch', label: 'Variation en %' },
  { value: 'pc1', label: 'Variation sur un an en %' },
  { value: 'pca', label: 'Variation annualisée en %' },
  { value: 'cch', label: 'Variation composée continue' },
  { value: 'cca', label: 'Variation composée continue annualisée' },
  { value: 'log', label: 'Logarithme naturel' },
];

export const FREQUENCY_OPTIONS = [
  { value: 'd', label: 'Quotidienne' },
  { value: 'w', label: 'Hebdomadaire' },
  { value: 'bw', label: 'Bihebdomadaire' },
  { value: 'm', label: 'Mensuelle' },
  { value: 'q', label: 'Trimestrielle' },
  { value: 'sa', label: 'Semestrielle' },
  { value: 'a', label: 'Annuelle' },
  { value: 'wef', label: 'Hebdomadaire, fin le vendredi' },
  { value: 'weth', label: 'Hebdomadaire, fin le jeudi' },
  { value: 'wew', label: 'Hebdomadaire, fin le mercredi' },
  { value: 'wetu', label: 'Hebdomadaire, fin le mardi' },
  { value: 'wem', label: 'Hebdomadaire, fin le lundi' },
  { value: 'wesu', label: 'Hebdomadaire, fin le dimanche' },
  { value: 'wesa', label: 'Hebdomadaire, fin le samedi' },
  { value: 'bwew', label: 'Bihebdomadaire, fin le mercredi' },
  { value: 'bwem', label: 'Bihebdomadaire, fin le lundi' },
];

export const AGGREGATION_OPTIONS = [
  { value: 'avg', label: 'Moyenne' },
  { value: 'sum', label: 'Somme' },
  { value: 'eop', label: 'Fin de période' },
];

const has = (options, value) => options.some((o) => o.value === value);
export const optionLabel = (options, value) => options.find((o) => o.value === value)?.label ?? null;

// Unités et fréquences de la FICHE servies par le back (`unit`, `frequency`) :
// les douze unités et quatre fréquences du registre au 2026-11-22.
const SERVED_UNITS = {
  percent: '%',
  index: 'indice',
  usd_per_barrel: '$ par baril',
  persons: 'personnes',
  usd_per_metric_ton: '$ par tonne métrique',
  millions_usd: 'millions de $',
  billions_usd: 'milliards de $',
  usd_per_mmbtu: '$ par MMBtu',
  thousands: 'milliers',
  binary: 'indicateur 0/1',
  thousands_persons: 'milliers de personnes',
  percentage_points: 'points de %',
};
const SERVED_FREQUENCIES = {
  daily: 'quotidienne',
  weekly: 'hebdomadaire',
  monthly: 'mensuelle',
  quarterly: 'trimestrielle',
};

export function servedUnitLabel(unit) {
  if (unit === null || unit === undefined) return 'unité non servie';
  return SERVED_UNITS[unit] ?? `unité non documentée (${unit})`;
}

export function servedFrequencyLabel(frequency) {
  if (frequency === null || frequency === undefined) return 'fréquence non servie';
  return SERVED_FREQUENCIES[frequency] ?? `fréquence non documentée (${frequency})`;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Adresse → requête. `?serie=us:CPI&debut=…&fin=…&unites=…&frequence=…&agregation=…`.
 * Une valeur hors liste est ignorée (le back répondrait 422) ; l'agrégation
 * sans fréquence aussi — le back la refuse, et l'écran la désactive. En zone
 * euro, seul `debut` a un sens.
 */
export function parseSeriesSearch(search) {
  const raw = search.get('serie') ?? '';
  const [z, k] = raw.split(':');
  const known = isKnown(z, k);
  const zone = known ? z : SERIES_DEFAULT.zone;
  const key = known ? k : SERIES_DEFAULT.key;
  const params = {};
  const start = search.get('debut');
  const end = search.get('fin');
  if (zone === 'eu') {
    if (start && DATE.test(start)) params.start_period = start;
    return { zone, key, params };
  }
  if (start && DATE.test(start)) params.observation_start = start;
  if (end && DATE.test(end)) params.observation_end = end;
  const units = search.get('unites');
  if (units && has(UNITS_OPTIONS, units)) params.units = units;
  const frequency = search.get('frequence');
  if (frequency && has(FREQUENCY_OPTIONS, frequency)) {
    params.frequency = frequency;
    const aggregation = search.get('agregation');
    if (aggregation && has(AGGREGATION_OPTIONS, aggregation)) params.aggregation_method = aggregation;
  }
  return { zone, key, params };
}

// Un « . » FRED, une chaîne vide ou un null sont une donnée ABSENTE : le point
// sort de la série, il ne devient jamais 0.
function toNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || !/^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(value.trim())) return null;
  return Number(value);
}

const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

// `unavailable` : le back sert `source: "none"` aussi bien sans client
// FRED/BCE (ou sans clé) que lorsque FRED/BCE échoue — l'écran dit seulement
// ce qui a été servi, jamais une cause. `malformed` : une source réelle est
// nommée mais le bloc de données ne se lit pas.
function unavailable(zone, payload, state = 'unavailable') {
  return {
    state,
    zone,
    sourceLabel: SOURCE_LABELS[zone],
    seriesId: payload?.series_id ?? null,
    label: payload?.label ?? null,
    unit: null,
    frequency: null,
    note: null,
    units: null,
    absent: 0,
    points: [],
  };
}

/**
 * FRED : `{state, label, unit, frequency, note, points}` + `seriesId`,
 * `sourceLabel`, `units` et `absent` (observations servies sans valeur
 * numérique, retirées : le « . » d'un jour férié, le trimestre pas fini).
 */
export function readUsSeries(payload) {
  if (!payload || payload.source === 'none') return unavailable('us', payload);
  if (!Array.isArray(payload.data)) return unavailable('us', payload, 'malformed');
  const points = [];
  let absent = 0;
  for (const o of payload.data) {
    const value = toNumber(o?.value);
    if (value !== null && typeof o.date === 'string') points.push({ date: o.date, value });
    else absent += 1;
  }
  points.sort(byDate);
  return {
    state: points.length ? 'ok' : 'empty',
    zone: 'us',
    sourceLabel: SOURCE_LABELS.us,
    seriesId: payload.series_id ?? null,
    label: payload.label ?? null,
    unit: payload.unit ?? null,
    frequency: payload.frequency ?? null,
    note: payload.note ?? null,
    units: payload.params?.units ?? null,
    absent,
    points,
  };
}

/**
 * BCE : SDMX-JSON brut. L'index d'observation `n` d'une série renvoie à
 * `structure.dimensions.observation[0].values[n].id` (la période), la valeur
 * est le premier élément du tableau d'observation.
 */
export function readEuSeries(payload) {
  const data = payload?.data;
  if (!payload || payload.source === 'none') return unavailable('eu', payload);
  const periods = data?.structure?.dimensions?.observation?.[0]?.values;
  const seriesMap = data?.dataSets?.[0]?.series;
  if (!Array.isArray(periods) || !seriesMap || typeof seriesMap !== 'object') {
    return unavailable('eu', payload, 'malformed');
  }
  const first = Object.values(seriesMap)[0];
  const points = [];
  let absent = 0;
  for (const [index, obs] of Object.entries(first?.observations ?? {})) {
    const date = periods[Number(index)]?.id;
    const value = toNumber(Array.isArray(obs) ? obs[0] : null);
    if (value !== null && typeof date === 'string') points.push({ date, value });
    else absent += 1;
  }
  points.sort(byDate);
  return {
    state: points.length ? 'ok' : 'empty',
    zone: 'eu',
    sourceLabel: SOURCE_LABELS.eu,
    seriesId: payload.series_id ?? null,
    label: payload.label ?? null,
    unit: null,
    frequency: null,
    note: null,
    units: null,
    absent,
    points,
  };
}

export const readSeries = (zone, payload) => (zone === 'eu' ? readEuSeries(payload) : readUsSeries(payload));

const GENERIC_ERROR = 'La requête n’a pas abouti. Réessayez dans un instant.';

/** Un refus 400/422 porte son `detail` : chaîne de la route, ou liste de FastAPI. */
export function seriesErrorText(error) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string' && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const msgs = detail.map((d) => (typeof d === 'string' ? d : d?.msg)).filter(Boolean);
    if (msgs.length) return msgs.join(' · ');
  }
  return GENERIC_ERROR;
}

const VALUE_FORMAT = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 6 });

/** Valeur servie, en fr-FR, sans arrondir ce que la source a publié. */
export function formatSeriesValue(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return VALUE_FORMAT.format(value);
}
