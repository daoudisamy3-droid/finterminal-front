/**
 * Marchés › Matières premières — les 71 séries du Pink Sheet de la Banque
 * mondiale en badges, rangées par catégorie. Lectures PURES.
 *
 * Catégories : celles de la Banque mondiale (ordre des colonnes de la feuille
 * « Monthly Prices » et sections du Pink Sheet). Le classeur ne sert PAS la
 * catégorie d'une série : le rangement est tenu ici, et une série que la liste
 * ne connaît pas tombe dans « Autres séries », jamais hors de la page.
 *
 * Une série du Pink Sheet est une MOYENNE MENSUELLE : ni jour, ni semaine.
 * Les horizons comparent la moyenne du dernier mois publié à celle d'un mois
 * antérieur (1, 3, 12 et 60 mois plus tôt), mois manquant = `null` dit.
 */

import { formatNumber, formatPercent } from './format.js';
import { monthText, updatedText } from './pinkSheet.js';
import { PINK_KEY } from './commodityBadges.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Catégories de la Banque mondiale, séries dans l'ordre du classeur. */
export const PS_CATEGORIES = [
  {
    key: 'energy',
    label: 'Énergie',
    keys: [
      'crude_oil_average', 'crude_oil_brent', 'crude_oil_dubai', 'crude_oil_wti',
      'coal_australian', 'coal_south_african', 'natural_gas_us', 'natural_gas_europe',
      'liquefied_natural_gas_japan',
    ],
  },
  {
    key: 'beverages',
    label: 'Boissons',
    keys: ['cocoa', 'coffee_arabica', 'coffee_robusta', 'tea_avg_3_auctions', 'tea_colombo', 'tea_kolkata', 'tea_mombasa'],
  },
  {
    key: 'oils_meals',
    label: 'Huiles et farines',
    keys: [
      'coconut_oil', 'groundnuts', 'fish_meal', 'groundnut_oil', 'palm_oil', 'palm_kernel_oil',
      'soybeans', 'soybean_oil', 'soybean_meal', 'rapeseed_oil', 'sunflower_oil',
    ],
  },
  {
    key: 'grains',
    label: 'Céréales',
    keys: [
      'barley', 'maize', 'sorghum', 'rice_thai_5_pct', 'rice_thai_25_pct', 'rice_thai_a_1',
      'rice_viet_namese_5_pct', 'wheat_us_srw', 'wheat_us_hrw',
    ],
  },
  {
    key: 'other_food',
    label: 'Autres aliments',
    keys: [
      'banana_europe', 'banana_us', 'orange', 'beef', 'chicken', 'lamb', 'shrimps_mexican',
      'sugar_eu', 'sugar_us', 'sugar_world',
    ],
  },
  {
    key: 'raw_materials',
    label: 'Matières premières agricoles',
    keys: [
      'tobacco_us_import_u_v', 'logs_cameroon', 'logs_malaysian', 'sawnwood_cameroon',
      'sawnwood_malaysian', 'plywood', 'cotton_a_index', 'rubber_tsr20', 'rubber_rss3',
    ],
  },
  {
    key: 'fertilizers',
    label: 'Engrais',
    keys: ['phosphate_rock', 'dap', 'tsp', 'urea', 'potassium_chloride'],
  },
  {
    key: 'metals',
    label: 'Métaux et minerais',
    keys: ['aluminum', 'iron_ore_cfr_spot', 'copper', 'lead', 'tin', 'nickel', 'zinc'],
  },
  { key: 'precious', label: 'Métaux précieux', keys: ['gold', 'platinum', 'silver'] },
  { key: 'indices', label: 'Indices de prix', keys: ['natural_gas_index'] },
];

export const PS_OTHER_CATEGORY = { key: 'other', label: 'Autres séries (non classées)' };

/** Série du Pink Sheet → contrat Yahoo de la carte (inverse de `PINK_KEY`). */
export const YAHOO_BY_PINK = Object.fromEntries(Object.entries(PINK_KEY).map(([y, p]) => [p, y]));

/** Catégorie d'une série du Pink Sheet (`null` si la liste ne la connaît pas). */
export function pinkCategoryOf(pinkKey) {
  return PS_CATEGORIES.find((c) => c.keys.includes(pinkKey))?.key ?? null;
}

/** Catégorie d'un contrat Yahoo, par sa série appariée. */
export function yahooCategoryOf(yahooKey) {
  return pinkCategoryOf(PINK_KEY[yahooKey]);
}

/** Huit clés au plus par appel (`MAX_SERIES_PER_CALL` du back). */
export const PS_KEYS_PER_CALL = 8;
/** 61 mois : le dernier mois et celui de cinq ans plus tôt. */
export const PS_BADGE_MONTHS = 61;

export function chunkKeys(keys, size = PS_KEYS_PER_CALL) {
  const out = [];
  for (let i = 0; i < keys.length; i += size) out.push(keys.slice(i, i + size));
  return out;
}

const monthIndex = (period) => {
  const m = /^(\d{4})M(\d{2})$/.exec(period ?? '');
  return m ? Number(m[1]) * 12 + Number(m[2]) - 1 : null;
};
const periodOf = (index) => `${Math.floor(index / 12)}M${String((index % 12) + 1).padStart(2, '0')}`;

/** « novembre 2026 » → « nov. 2026 » pour les cases serrées. */
function shortMonth(period) {
  const t = monthText(period);
  return t.replace(/^(janvier|février|mars|avril|juillet|septembre|octobre|novembre|décembre)/, (w) =>
    ({ janvier: 'janv.', février: 'févr.', mars: 'mars', avril: 'avr.', juillet: 'juil.', septembre: 'sept.', octobre: 'oct.', novembre: 'nov.', décembre: 'déc.' })[w]
  );
}

export const PS_MONTHLY_REASON = 'Série mensuelle (moyenne du mois) : pas de variation sur ce pas de temps.';

export const PS_HORIZONS = [
  { months: 1, label: '1 mois' },
  { months: 3, label: '3 mois' },
  { months: 12, label: '1 an' },
  { months: 60, label: '5 ans' },
];

/**
 * Variation de la moyenne du dernier mois publié contre celle d'un mois
 * antérieur. Mois absent, série trop courte, référence nulle : `null` et la
 * raison, jamais 0.
 */
export function monthlyChange(series, months) {
  const history = Array.isArray(series?.history) ? series.history : [];
  const last = series?.latest ?? history[history.length - 1] ?? null;
  const lastIndex = monthIndex(last?.period);
  if (!last || lastIndex === null || !isNum(last.value)) {
    return { value: null, text: '—', reason: 'Aucune valeur publiée.', refPeriod: null, tip: 'Aucune valeur publiée.' };
  }
  const refPeriod = periodOf(lastIndex - months);
  const ref = history.find((p) => p.period === refPeriod);
  let reason = null;
  if (!ref || !isNum(ref.value)) {
    const first = monthIndex(series.first_period);
    reason =
      first !== null && first > lastIndex - months
        ? `Série trop courte : elle commence en ${monthText(series.first_period)}.`
        : `Pas de valeur publiée pour ${monthText(refPeriod)}.`;
  } else if (ref.value === 0) {
    reason = `Valeur publiée pour ${monthText(refPeriod)} égale à zéro : variation non définie.`;
  }
  if (reason) return { value: null, text: '—', reason, refPeriod, tip: reason };
  const value = last.value / ref.value - 1;
  return {
    value,
    text: formatPercent(value),
    reason: null,
    refPeriod,
    tip: `Moyenne mensuelle, ${monthText(last.period)} contre ${monthText(refPeriod)} (Banque mondiale).`,
  };
}

const monthlyCell = (horizon) => ({
  horizon,
  value: null,
  text: '—',
  reason: PS_MONTHLY_REASON,
  tip: PS_MONTHLY_REASON,
});

/** Les quatre cases du badge de catégorie (Jour, Semaine, Mois, Un an). */
export function pinkCategoryCells(series) {
  return [monthlyCell('day'), monthlyCell('week'), { horizon: 'month', ...monthlyChange(series, 1) }, { horizon: 'year', ...monthlyChange(series, 12) }];
}

/** « ($/bbl) » → « $/bbl ». */
export const psUnit = (unit) => (unit ? unit.replace(/^\((.*)\)$/, '$1') : '—');

/**
 * Badge d'une série du Pink Sheet. `globalLast` : dernier mois du classeur ;
 * une série qui s'arrête avant le dit (« dernier mois publié »).
 */
export function pinkBadgeView(series, { globalLast = null, updatedOn = null } = {}) {
  if (!series) return null;
  const last = series.latest ?? null;
  const lagging = !!(globalLast && last?.period && last.period !== globalLast);
  return {
    key: series.key,
    label: series.label ?? series.key,
    unit: psUnit(series.unit),
    isUsdPrice: series.unit_is_price_in_usd === true,
    latestText: isNum(last?.value) ? formatNumber(last.value) : '—',
    latestMonth: last?.period ? monthText(last.period) : '—',
    latestShort: last?.period ? shortMonth(last.period) : '—',
    lagging,
    firstMonth: series.first_period ? monthText(series.first_period) : '—',
    vintage: updatedText(updatedOn),
    horizons: PS_HORIZONS.map((h) => ({ ...h, ...monthlyChange(series, h.months) })),
  };
}

/**
 * Catalogue servi → catégories de la page. Chaque série du catalogue est
 * rangée une fois ; une série que la liste ne connaît pas va dans « Autres
 * séries » ; une clé de la liste absente du classeur est comptée, pas montrée.
 */
export function groupCatalogue(catalogue) {
  const byKey = Object.fromEntries(catalogue.map((s) => [s.key, s]));
  const placed = new Set();
  const categories = PS_CATEGORIES.map((c) => {
    const members = c.keys.filter((k) => byKey[k]);
    members.forEach((k) => placed.add(k));
    return { key: c.key, label: c.label, members };
  });
  const others = catalogue.map((s) => s.key).filter((k) => !placed.has(k));
  if (others.length) categories.push({ ...PS_OTHER_CATEGORY, members: others });
  const missing = PS_CATEGORIES.flatMap((c) => c.keys).filter((k) => !byKey[k]);
  return { categories: categories.filter((c) => c.members.length), missing };
}

/**
 * Catégories quand le catalogue n'est pas servi : seules les neuf matières
 * cotées restent, dans la catégorie de leur série appariée.
 */
export function yahooOnlyCategories() {
  return PS_CATEGORIES.map((c) => ({
    key: c.key,
    label: c.label,
    members: c.keys.filter((k) => YAHOO_BY_PINK[k]),
  })).filter((c) => c.members.length);
}
