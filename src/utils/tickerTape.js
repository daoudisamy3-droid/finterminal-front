import { COMMODITY_LABELS, INDEX_LABELS } from '../components/markets/labels.js';

// Une clé de change n'est gardée que si elle a la forme d'une paire (EUR/USD) :
// elle se lit telle quelle, aucune table n'est nécessaire.
const FX_KEY = /^[A-Z]{3}\/[A-Z]{3}$/;

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

function collect(group, data, labelOf) {
  const out = [];
  for (const [key, entry] of Object.entries(data ?? {})) {
    const label = labelOf(key);
    if (!label || !entry || !isNumber(entry.price)) continue;
    out.push({
      key: `${group}:${key}`,
      group,
      label,
      price: entry.price,
      // `percent_change` est DÉJÀ en pour cent (S&P 500 servi à -3,699 le
      // 2026-11-23 pour 6 910,39 contre 7 175,83 la veille).
      pct: isNumber(entry.percent_change) ? entry.percent_change : null,
      currency: typeof entry.currency === 'string' && entry.currency ? entry.currency : null,
    });
  }
  return out;
}

/**
 * Éléments du bandeau : indices, change, matières, chacun dans l'ordre servi.
 * Chaque argument est le `data` d'une route (objet indexé par clé), ou
 * `undefined` si elle est en panne : seule sa part manque. Une clé d'indice ou
 * de matière absente de sa table n'est pas affichée (jamais une clé brute) ;
 * une entrée sans cours numérique non plus.
 */
export function tapeItems({ indices, forex, commodities } = {}) {
  return [
    ...collect('indices', indices, (k) => INDEX_LABELS[k]),
    ...collect('forex', forex, (k) => (FX_KEY.test(k) ? k : null)),
    ...collect('commodities', commodities, (k) => COMMODITY_LABELS[k]),
  ];
}

/** Décimales du cours : quatre pour une paire de change (1,0982), deux sinon. */
export const priceDecimals = (item) => (item.group === 'forex' ? 4 : 2);

/** Teinte d'une variation déjà exprimée en pourcentage ; nulle ou absente = neutre. */
export function toneOf(pct) {
  if (pct === null || pct === undefined || pct === 0 || Number.isNaN(pct)) return 'flat';
  return pct > 0 ? 'up' : 'down';
}
