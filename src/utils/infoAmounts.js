/**
 * Bloc « Montants des comptes » de l'onglet Valorisation (R9-2), vue PURE du
 * bloc `amounts` de `GET /ticker/{s}/ratios` (back #274,
 * `docs/phase0/info-normalisees.md`).
 *
 * ## Les montants sont dans la devise des COMPTES, et rien n'est converti
 *
 * `amounts.currency` est la devise de publication (`financialCurrency`) : NVO
 * cote en USD et publie en DKK, RIO.L cote en GBp et publie en USD. EBITDA,
 * flux libre de Yahoo, dette et trésorerie sont dans cette devise sur les deux
 * cotations d'une même société (écart 0 mesuré par le back). Le lecteur
 * n'additionne, ne soustrait ni ne convertit rien.
 *
 * ## L'EV retenu n'est pas un EV absent
 *
 * Quand cotation et comptes diffèrent, Yahoo sert une valeur d'entreprise qui
 * additionne les deux devises (NVO : capitalisation en USD + dette en DKK). Le
 * back la sert `null` avec la raison et la clé dans `withheld`. Un `null` hors
 * de `withheld` est autre chose : la source ne l'a pas servi. Deux phrases,
 * jamais un tiret nu.
 *
 * ## Deux flux libres, jamais l'un pour l'autre (F156, back D229)
 *
 * `freeCashflow` : exploitation moins investissements, douze mois déposés à la
 * SEC, avec son arrêté et sa propre raison d'absence, hors de `withheld`.
 * `leveredFreeCashflow` : le chiffre de Yahoo. Avant D229 ce chiffre-là était
 * servi sous `freeCashflow`, sans `freeCashflow_basis` : il est rendu sous le
 * nom de Yahoo.
 *
 * ## Le flottant est un nombre d'actions brut
 *
 * Aucune part flottante : RIO sert 1 432 M d'actions flottantes pour 1 255 M
 * en circulation (plc seule contre groupe), et `float_exceeds_shares_outstanding`
 * le dit. C'est un booléen à TROIS états : `null` (rien à comparer) n'est pas
 * `false`.
 */

import { formatLargeAmount } from './analysts.js';
import { formatLargeNumber, formatNumber } from './format.js';
import { formatDateShort } from './date.js';
import {
  EV_EBITDA_NEGATIVE_BASE_NOTE,
  INFO_AMOUNT_ROWS,
  NOT_SERVED_TEXT,
  freeCashFlowBasisLabel,
  freeCashFlowReasonLabel,
  infoAmountsReasonLabel,
  infoAmountsShortReasonLabel,
} from '../components/valuation/infoAmountsLabels.js';

const isMissing = (v) => v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v));

/**
 * Le multiple EV/EBITDA de la carte Valorisation (F40) : retenu quand l'EBITDA
 * SERVI est négatif — mesuré sur TTAN, −96,3 pour un EBITDA de −74 M $ —, la
 * règle des bandes historiques (jamais un multiple sur base négative). C'est la
 * base qui décide, pas le signe du multiple : une valeur d'entreprise négative
 * sur un EBITDA positif reste affichée. Base non servie : rien n'est retiré.
 */
export function evEbitdaMultiple(ratios) {
  const ebitda = ratios?.amounts?.ebitda;
  if (typeof ebitda === 'number' && ebitda < 0) {
    return { value: null, note: EV_EBITDA_NEGATIVE_BASE_NOTE };
  }
  return { value: ratios?.evEbitda ?? null, note: null };
}

/** Le flux déposé porte sa définition et son arrêté, ou sa raison d'absence. */
function depositedFlow(block, value) {
  if (value === null) {
    return { note: null, absenceText: freeCashFlowReasonLabel(block.freeCashflow_unavailable_reason) };
  }
  const end = block.freeCashflow_window_end;
  const period = end ? `douze mois au ${formatDateShort(end)}` : 'arrêté non servi';
  return { note: `${freeCashFlowBasisLabel(block.freeCashflow_basis)}, ${period}`, absenceText: null };
}

/**
 * Prend la sortie d'`extractRatios` et rend :
 * - `null` tant qu'il n'y a rien ;
 * - `{served: false, source}` : corps sans bloc `amounts` (voie FMP, ou back
 *   d'avant #274) — rien n'est inventé ;
 * - `{served: true, …}` : la vue du bloc.
 */
export function infoAmountsView(ratios) {
  if (!ratios) return null;
  const served = ratios.amounts;
  if (served === undefined || served === null || typeof served !== 'object') {
    return { served: false, source: ratios.source ?? null };
  }
  const beforeD229 = !('freeCashflow_basis' in served);
  const block = beforeD229
    ? {
        ...served,
        leveredFreeCashflow: served.freeCashflow,
        withheld: served.withheld?.map((k) => (k === 'freeCashflow' ? 'leveredFreeCashflow' : k)),
      }
    : served;
  const currency = block.currency ?? null;
  const withheld = Array.isArray(block.withheld) ? block.withheld : [];
  const reason = block.reason ?? null;
  const reasonText = infoAmountsReasonLabel(reason);

  const rows = INFO_AMOUNT_ROWS.filter((def) => !(beforeD229 && def.key === 'freeCashflow')).map((def) => {
    const value = isMissing(block[def.key]) ? null : block[def.key];
    const isWithheld = withheld.includes(def.key);
    return {
      key: def.key,
      label: def.label,
      value,
      text: value === null ? '—' : formatLargeAmount(value, currency),
      // Valeur exacte au survol : l'abréviation arrondit à deux décimales.
      full: value === null ? null : `${formatNumber(value, 0)}${currency ? ` ${currency}` : ''}`,
      withheld: isWithheld,
      // Retenu par le back → sa raison courte (la longue est dans le bandeau ;
      // une raison inconnue garde son code) ; absent sans raison → la source
      // ne l'a pas servi.
      absenceText:
        value !== null ? null : isWithheld ? infoAmountsShortReasonLabel(reason) ?? reason : NOT_SERVED_TEXT,
      note: value === null ? null : def.note ?? null,
      ...(def.key === 'freeCashflow' ? depositedFlow(block, value) : null),
    };
  });

  const floatShares = isMissing(block.floatShares) ? null : block.floatShares;
  // Tri-état lu tel quel : jamais `Boolean(...)`.
  const floatExceeds = block.float_exceeds_shares_outstanding ?? null;

  return {
    served: true,
    source: ratios.source ?? null,
    currency,
    reason,
    reasonText,
    // Devise de cotation, servie par `currency_check` quand elle diffère.
    quoteCurrency: ratios.currencyCheck?.quote_currency ?? null,
    rows,
    float: {
      value: floatShares,
      text: floatShares === null ? '—' : `${formatLargeNumber(floatShares, '')} d'actions`,
      full: floatShares === null ? null : `${formatNumber(floatShares, 0)} actions`,
      absenceText: floatShares === null ? NOT_SERVED_TEXT : null,
      exceeds: floatExceeds,
    },
    mostRecentQuarterText: block.mostRecentQuarter ? formatDateShort(block.mostRecentQuarter) : null,
    lastFiscalYearEndText: block.lastFiscalYearEnd ? formatDateShort(block.lastFiscalYearEnd) : null,
    basis: block.basis ?? null,
  };
}
