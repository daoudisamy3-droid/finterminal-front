/**
 * Courses aux procurations (R42-3), sur le bloc `proxy_contests` que le back
 * #528 sert À CÔTÉ de `data` dans `/governance` : les formulaires de
 * contestation qui visent la société, lus dans le jeu du jeudi.
 *
 * Trois états, jamais confondus :
 *  - `filings` : des dépôts, `total` SERVI (la liste est coupée à 25) ;
 *  - `zero`    : un zéro CITÉ, la SEC a été relue le jour `checked_on` ;
 *  - `unread`  : bloc `null`, le titre n'a pas été lu. Jamais « aucune course ».
 */

function num(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function text(value) {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

const KNOWN_REASONS = new Set(['not_in_dataset', 'store_unreachable']);

/**
 * `response` = l'enveloppe `/governance`. `served: false` quand le corps vient
 * d'un back d'avant #528 : le bloc ne rend rien.
 */
export function proxyContestsView(response) {
  if (!response || typeof response !== 'object' || !Object.prototype.hasOwnProperty.call(response, 'proxy_contests')) {
    return { served: false };
  }
  const block = response.proxy_contests;
  const total = num(block?.total);
  if (!block || total === null) {
    const reason = text(response.proxy_contests_unavailable_reason);
    return { served: true, state: 'unread', reason, reasonKnown: KNOWN_REASONS.has(reason) };
  }

  return {
    served: true,
    state: total === 0 ? 'zero' : 'filings',
    total,
    byForm: Object.entries(block.by_form ?? {}).map(([form, count]) => ({ form, count: num(count) })),
    filings: (Array.isArray(block.filings) ? block.filings : []).map((f, i) => ({
      key: f?.accession_no ?? `ligne-${i}`,
      form: text(f?.form),
      filingDate: text(f?.filing_date),
      filers: (Array.isArray(f?.filers) ? f.filers : []).map((p) => ({ cik: num(p?.cik), name: text(p?.name) })),
      byIssuer: f?.by_issuer === true,
    })),
    truncated: block.truncated === true,
    windowStart: text(block.window_start),
    checkedOn: text(block.checked_on),
    stale: block.stale === true,
    checkedAgeDays: num(block.checked_age_days),
    staleAfterDays: num(block.stale_after_days),
  };
}
