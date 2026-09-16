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
