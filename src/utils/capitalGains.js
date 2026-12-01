/**
 * `GET /api/v1/portfolio/capital-gains` (back 29-1, F52), corps PLAT : une ligne
 * par vente, les lignes 512 à 524 du cadre 510 de la 2074. Rien n'est trié,
 * additionné ni recalculé ; aucun impôt. Aucun champ machine ne sort d'ici :
 * `to_verify` et `unavailable_reason` sont traduits.
 */
import { formatCurrency, formatNumber } from './format.js';
import {
  GENERIC_CAVEAT,
  GENERIC_UNAVAILABLE,
  LINE_CAVEATS,
  SOURCE_FILES,
  UNAVAILABLE_REASONS,
} from '../components/portfolio/capitalGainsLabels.js';

// « 2026-08-06 » → « 06/08/2026 », sans conversion de fuseau.
const day = (iso) =>
  typeof iso === 'string' && iso.length >= 10
    ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
    : '—';

const euros = (v) => formatCurrency(v, 'EUR');
const unitEuros = (v) => formatCurrency(v, 'EUR', 4);

// Autant de décimales que servies (8 au plus) : 1 reste « 1 ».
function quantity(v) {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  let d = 0;
  while (d < 8 && Math.abs(Math.round(v * 10 ** d) / 10 ** d - v) > 1e-9) d += 1;
  return formatNumber(v, d);
}

function reasonText(code) {
  if (!code) return null;
  const [key, date] = code.split(':');
  const text = UNAVAILABLE_REASONS[key] ?? GENERIC_UNAVAILABLE;
  return date ? `${text} (${day(date)})` : text;
}

function line(r, index) {
  return {
    id: `${r.isin ?? r.ticker}-${r.l512_date}-${index}`,
    ticker: r.ticker ?? '—',
    isin: r.isin ?? null,
    l512: day(r.l512_date),
    l514: unitEuros(r.l514_unit_sale_price_eur),
    l515: quantity(r.l515_quantity),
    l516: euros(r.l516_gross_sale_eur),
    l517: euros(r.l517_sale_fees_eur),
    l518: euros(r.l518_net_sale_eur),
    l520: unitEuros(r.l520_pmp_eur),
    l521: euros(r.l521_acquisition_price_eur),
    l522: euros(r.l522_acquisition_fees_eur),
    l523: euros(r.l523_cost_eur),
    l524:
      r.l524_result_eur > 0 ? `+${euros(r.l524_result_eur)}` : euros(r.l524_result_eur),
    unavailable: reasonText(r.unavailable_reason),
    // Un code inconnu reste un avertissement : il ne disparaît pas.
    caveats: (r.to_verify ?? []).map((code) => LINE_CAVEATS[code] ?? GENERIC_CAVEAT),
  };
}

// « impots-notice-2074-2026.md page 11 » → « Notice de la 2074 (2026), page 11 ».
function sourceText(source) {
  if (typeof source !== 'string') return null;
  const [file, ...rest] = source.split(' ');
  const name = SOURCE_FILES[file];
  return name ? [name, rest.join(' ')].filter(Boolean).join(', ') : null;
}

export function capitalGainsView(data, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'loading' };
  if (isError || !data) return { state: 'failed' };
  if (!Array.isArray(data.lines) || !Array.isArray(data.to_verify)) return { state: 'malformed' };
  return {
    state: 'ready',
    lines: data.lines.map(line),
    toVerify: data.to_verify
      .filter((item) => item.note)
      .map((item) => ({ key: item.item, note: item.note, source: sourceText(item.source) })),
    hasRealizedPnlNote: Boolean(data.realized_pnl_note),
    asOf: day(data.as_of),
  };
}
