/**
 * Les ratios que le back RETIRE de `/ratios` parce que la source y mêle deux
 * devises (back D13, `app/services/ratio_currency.py`) — F164, constat Z5-2.
 *
 * Mesuré au MCP le 2026-12-26 : NVO (cours en USD, comptes en DKK) et RIO.L
 * (cours en GBp, comptes en USD) servent huit ratios à `null`, nommés dans
 * `currency_check.withheld` avec `reason: quote_and_financial_currency_differ` ;
 * EOG (USD/USD) n'en retire aucun. L'écran les affichait « — » sans un mot, et
 * l'en-tête disait « P/E non servi par la source » — une autre raison, fausse.
 *
 * Un `null` HORS de `withheld` reste autre chose : la source ne l'a pas servi.
 * Aucune phrase n'est alors ajoutée ici, et rien n'est converti.
 */

import {
  RATIO_UNIT_UNMEASURED,
  ratioWithheldShort,
  ratioWithheldSentence,
} from '../components/valuation/withheldRatiosLabels.js';

/** Champ normalisé d'`extractRatios` → clé servie par le back (voie Yahoo). */
export const WITHHELD_RATIO_KEYS = {
  peTtm: 'trailingPE',
  peForward: 'forwardPE',
  pb: 'priceToBook',
  ps: 'priceToSalesTrailing12Months',
  evRevenue: 'enterpriseToRevenue',
  evEbitda: 'enterpriseToEbitda',
  dividendYield: 'dividendYield',
  payoutRatio: 'payoutRatio',
};

const isMissing = (v) => v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v));

/**
 * `{reason, quote, financial}` quand le champ est retiré par le back ET absent,
 * sinon `null`. Une valeur servie n'est jamais annotée, même nommée retirée.
 */
export function withheldRatio(ratios, field, value = ratios?.[field]) {
  const check = ratios?.currencyCheck;
  const key = WITHHELD_RATIO_KEYS[field];
  if (!check || !key || !isMissing(value)) return null;
  if (!Array.isArray(check.withheld) || !check.withheld.includes(key)) return null;
  return {
    reason: check.reason ?? null,
    // L'unité du cours, pas sa sous-unité : RIO.L cote en pence, en livres.
    quote: check.quote_unit ?? check.quote_currency ?? null,
    financial: check.financial_currency ?? null,
  };
}

/** La phrase courte, à côté du « — » d'une carte ; `null` si rien n'est retiré. */
export function withheldRatioNote(ratios, field, value) {
  if (isMissing(value ?? ratios?.[field]) && ratios?.unmeasuredUnits?.includes(field)) {
    return RATIO_UNIT_UNMEASURED;
  }
  const w = withheldRatio(ratios, field, value);
  return w ? ratioWithheldShort(w) : null;
}

/** La phrase entière, au survol de l'en-tête ; `label` nomme le ratio. */
export function withheldRatioTitle(ratios, field, label, value) {
  const w = withheldRatio(ratios, field, value);
  return w ? ratioWithheldSentence(w, label) : null;
}
