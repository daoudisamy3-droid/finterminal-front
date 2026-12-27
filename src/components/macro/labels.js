import { formatNumber } from '../../utils/format';

export const EU_INDICATORS = {
  ecb_main_rate: { label: 'Taux directeur', format: 'percent', unit: '%' },
  hicp: { label: 'Inflation HICP', format: 'percent', unit: '%' },
  gdp_eur: { label: 'Croissance PIB', format: 'percent_signed', unit: '%' },
  unemployment_eur: { label: 'Taux de chômage', format: 'percent', unit: '%' },
  euribor_3m: { label: 'Euribor 3M', format: 'percent', unit: '%' },
  estr: { label: '€STR (au jour le jour)', format: 'percent', unit: '%' },
};

export const US_INDICATORS = {
  fed_funds_rate: { label: 'Fed Funds Rate', format: 'percent', unit: '%' },
  treasury_2y: { label: 'Treasury 2 ans', format: 'percent', unit: '%' },
  treasury_10y: { label: 'Treasury 10 ans', format: 'percent', unit: '%' },
  treasury_30y: { label: 'Treasury 30 ans', format: 'percent', unit: '%' },
  spread_10y_2y: { label: 'Spread 10Y-2Y', format: 'percent_signed', unit: '%' },
  cpi: { label: 'Indice CPI', format: 'index', unit: '' },
  core_cpi: { label: 'Core CPI', format: 'index', unit: '' },
  pce: { label: 'Indice PCE', format: 'index', unit: '' },
  gdp: { label: 'Croissance PIB', format: 'percent_signed', unit: '%' },
  unemployment: { label: 'Taux de chômage', format: 'percent', unit: '%' },
  high_yield_spread: { label: 'High Yield Spread', format: 'percent', unit: '%' },
  // La clé back s'appelle `dxy`, mais la série servie est DTWEXBGS (indice
  // dollar large pondéré des échanges, Fed/FRED), pas l'ICE DXY.
  dxy: { label: 'Dollar large (Fed)', format: 'index', unit: '' },
  retail_sales: { label: 'Ventes de détail', format: 'millions_usd', unit: 'Md$' },
  m2: { label: 'Masse monétaire M2', format: 'billions_usd', unit: 'Md$' },
};

export function formatMacroValue(value, format) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  switch (format) {
    case 'percent':
      return `${formatNumber(value, 2)} %`;
    case 'percent_signed': {
      const sign = value > 0 ? '+' : '';
      return `${sign}${formatNumber(value, 2)} %`;
    }
    case 'percent_pts': {
      const sign = value > 0 ? '+' : '';
      return `${sign}${formatNumber(value, 2)} pts`;
    }
    case 'index':
      return formatNumber(value, 2);
    case 'millions_usd':
      return `${formatNumber(value / 1000, 1)} Md$`;
    case 'billions_usd':
      return `${formatNumber(value, 1)} Md$`;
    default:
      return formatNumber(value, 2);
  }
}

const MONTHS_FR = [
  'Janv',
  'Févr',
  'Mars',
  'Avr',
  'Mai',
  'Juin',
  'Juil',
  'Août',
  'Sept',
  'Oct',
  'Nov',
  'Déc',
];

/**
 * Ce que mesure chaque PIB servi, lu sur son `series_id` (F166, constats Z1-4 et
 * Z4-3 de l'audit du 2026-12-25). Les deux tableaux de bord ne mesurent pas la
 * même chose, et leur `label` servi le dit (relu au MCP le 2026-12-27) :
 * zone euro « glissement annuel » (1,29 au T3 2026), États-Unis « taux
 * trimestriel annualisé » (4,30 au même trimestre). Sous un titre unique, le
 * lecteur comparait un rythme d'un trimestre multiplié par quatre à une
 * croissance sur un an. Les deux séries sont TRIMESTRIELLES, datées au premier
 * jour du trimestre (`2026-07-01`), qui s'écrivait « Juil 2026 ».
 *
 * La série BCE se reconnaît à sa FORME, pas à son identifiant exact : le gel du
 * 2026-09-17 sert `…I9…` (zone à 20), la production du 2026-12-27 `…I10…`
 * (zone à 21). `MNA.Q` = comptes nationaux trimestriels, `.GY` = croissance
 * sur un an, dans la nomenclature de la BCE.
 */
export const GDP_MEASURES = [
  { test: (id) => /^MNA\.Q\..*\.GY$/.test(id), measure: 'sur un an', frequency: 'quarterly' },
  { test: (id) => id === 'A191RL1Q225SBEA', measure: 'trimestre annualisé', frequency: 'quarterly' },
];

/**
 * Vue d'un PIB servi. Un `series_id` inconnu ne reçoit pas de mesure devinée :
 * on affiche le `label` servi tel quel, et la date reste au mois.
 */
export function gdpView(entry) {
  if (!entry) return { value: null, measure: null, dateText: null, servedLabel: null };
  const id = typeof entry.series_id === 'string' ? entry.series_id : '';
  const known = GDP_MEASURES.find((g) => g.test(id)) ?? null;
  const servedLabel = typeof entry.label === 'string' && entry.label.trim() ? entry.label.trim() : null;
  let dateText = entry.date ? formatObservationDate(entry.date) : null;
  const m = /^(\d{4})-(\d{2})/.exec(entry.date ?? '');
  if (known?.frequency === 'quarterly' && m) {
    dateText = `T${Math.floor((Number(m[2]) - 1) / 3) + 1} ${m[1]}`;
  }
  return {
    value: entry.value ?? null,
    measure: known ? known.measure : servedLabel,
    dateText,
    servedLabel,
  };
}

export function formatObservationDate(dateStr) {
  if (!dateStr) return '—';
  // Quarterly: "2026-Q1"
  if (/^\d{4}-Q[1-4]$/i.test(dateStr)) {
    const [year, q] = dateStr.split('-');
    return `${q.toUpperCase()} ${year}`;
  }
  // YYYY-MM-DD or YYYY-MM
  const m = dateStr.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  if (!m) return dateStr;
  const year = parseInt(m[1], 10);
  const month = parseInt(m[2], 10);
  return `${MONTHS_FR[month - 1] || ''} ${year}`.trim();
}
