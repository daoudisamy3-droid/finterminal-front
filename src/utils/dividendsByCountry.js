/**
 * `GET /api/v1/portfolio/dividends/by-country` (back 28-1, F53), corps PLAT : une
 * ligne par dividende saisi, les lignes 203 à 207 de la 2047. Rien n'est trié,
 * additionné ni recalculé ; aucun impôt. Une retenue absente reste « — » : elle
 * n'est jamais déduite du brut moins le net.
 */
import { formatCurrency, formatNumber, formatPercent } from './format.js';
import { regionLabel } from '../components/screener/globalScreenerLabels.js';
import {
  COUNTRY_BASIS,
  COUNTRY_REASONS,
  FX_REASONS,
  GENERIC_CAVEAT,
  GENERIC_REASON,
  LINE_CAVEATS,
  OLD_NOTICE,
  RATE_REASONS,
  SOURCE_FILES,
  WITHHOLDING_REASONS,
  oldNoticeText,
} from '../components/portfolio/dividendsByCountryLabels.js';

// « 2026-08-06 » → « 06/08/2026 », sans conversion de fuseau.
const day = (iso) =>
  typeof iso === 'string' && iso.length >= 10
    ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
    : '—';

// Quatre décimales : un plafond de 0,0154 € lu « 0,02 € » serait faux d'un tiers.
const euros = (v) => formatCurrency(v, 'EUR', 4);

const reason = (table, code) =>
  !code ? null : code in table ? table[code] : GENERIC_REASON;

function caveat(code) {
  const old = OLD_NOTICE.exec(code);
  if (old) return oldNoticeText(old[1]);
  return LINE_CAVEATS[code] ?? GENERIC_CAVEAT;
}

// Le net tel que saisi, et le change qui l'a converti.
function nativeText(r) {
  if (r.net_native === null || r.net_native === undefined) return null;
  const net = `${formatCurrency(r.net_native, r.currency)} saisis`;
  if (r.currency === 'EUR' || !r.fx_per_eur) return net;
  return `${net} · 1 € = ${formatNumber(r.fx_per_eur, 4)} ${r.currency} (BCE, ${day(r.fx_date)})`;
}

// « impots-notice-2047-2026.md page 6, ROYAUME-UNI » → « Notice de la 2047
// (2026), page 6, ROYAUME-UNI ». Un fichier inconnu ne s'écrit pas.
function sourceText(source) {
  if (typeof source !== 'string') return null;
  const first = source.split(' ; ')[0];
  const [file, ...rest] = first.split(' ');
  const name = SOURCE_FILES[file];
  return name ? [name, rest.join(' ')].filter(Boolean).join(', ') : null;
}

function line(r, index) {
  return {
    id: `${r.isin ?? r.ticker}-${r.paid_on}-${index}`,
    ticker: r.ticker ?? '—',
    isin: r.isin ?? null,
    country: regionLabel(r.country) ?? '—',
    countryNote: r.country ? COUNTRY_BASIS[r.country_basis] ?? null : null,
    paidOn: day(r.paid_on),
    l203: euros(r.line_203_net_eur),
    l203Note: nativeText(r),
    l204: formatPercent(r.line_204_net_rate, { decimals: 1, withSign: false }),
    l204Note: sourceText(r.rate_source),
    l205: euros(r.line_205_eur),
    l206: euros(r.line_206_withholding_eur),
    l206Note: reason(WITHHOLDING_REASONS, r.withholding_unavailable_reason),
    l207: euros(r.line_207_credit_eur),
    // Ce que la retenue dépasse du crédit : dit seulement s'il y en a.
    excess: r.excess_eur > 0 ? euros(r.excess_eur) : null,
    reasons: [
      reason(COUNTRY_REASONS, r.country_unavailable_reason),
      reason(FX_REASONS, r.fx_unavailable_reason),
      reason(RATE_REASONS, r.rate_unavailable_reason),
    ].filter(Boolean),
    // Un code inconnu reste un avertissement : il ne disparaît pas.
    caveats: (r.to_verify ?? []).map(caveat),
  };
}

export function dividendsByCountryView(data, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'loading' };
  if (isError || !data) return { state: 'failed' };
  if (!Array.isArray(data.lines) || !Array.isArray(data.to_verify)) return { state: 'malformed' };
  return {
    state: 'ready',
    lines: data.lines.map(line),
    noticeYear: data.notice_revenue_year ?? null,
    toVerify: data.to_verify
      .filter((item) => item.note)
      .map((item) => ({ key: item.item, note: item.note, source: sourceText(item.source) })),
    asOf: day(data.as_of),
  };
}
