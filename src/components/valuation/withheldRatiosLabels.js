/**
 * Libellés des ratios retirés par le back pour devises mêlées (F164). La
 * raison est celle de `currency_check.reason` ; une raison inconnue garde son
 * code, comme `infoAmountsShortReasonLabel` — jamais une cause inventée.
 */

/** Voie de secours FMP : l'unité de ce ratio n'a jamais été mesurée (Z2-6, Z5-5). */
export const RATIO_UNIT_UNMEASURED =
  'non affiché : la source de secours (FMP) ne dit pas l’unité de ce ratio, qui n’a jamais été mesurée';

const both = (quote, financial) => quote !== null && financial !== null;

/** Sous le « — » d'une carte : court, la devise de chaque côté quand elle est servie. */
export function ratioWithheldShort({ reason, quote, financial }) {
  if (reason === 'quote_and_financial_currency_differ') {
    return both(quote, financial)
      ? `non calculé : cours en ${quote}, comptes en ${financial}`
      : 'non calculé : cours et comptes dans deux devises';
  }
  if (reason === 'currency_unknown') {
    return 'non calculé : devise du cours ou des comptes non servie';
  }
  return reason ? `non calculé par le serveur (${reason})` : 'non calculé par le serveur';
}

/** Au survol de l'en-tête : la phrase entière, qui dit pourquoi aucun nombre n'est juste. */
export function ratioWithheldSentence({ reason, quote, financial }, label) {
  if (reason === 'quote_and_financial_currency_differ') {
    const sides = both(quote, financial)
      ? `le cours est en ${quote} et les comptes en ${financial}`
      : 'le cours et les comptes sont dans deux devises';
    return `${label} non affiché : ${sides}, et la source mêle les deux sans conversion.`;
  }
  if (reason === 'currency_unknown') {
    return `${label} non affiché : la devise du cours ou des comptes n'est pas servie, elle n'est pas devinée.`;
  }
  return `${label} non affiché : retiré par le serveur${reason ? ` (${reason})` : ''}.`;
}
