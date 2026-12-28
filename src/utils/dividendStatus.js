import { formatCurrency, formatPercent } from './format';

/**
 * F168-1 — le dividende d'une ligne ouverte, lu avec son STATUT servi.
 *
 * Depuis la forme v7 de `/portfolio/summary`, le back sert `dividends_status`
 * à côté de `dividends_native` (`app/services/dividend_reconciliation.py`) :
 *
 *   recorded               montant saisi
 *   none_detached          0.0   le calendrier prouve qu'il n'y avait rien à toucher
 *   unrecorded_detachment  null  un dividende est tombé, rien n'est saisi
 *   pending_detachment     null  détaché, rien de saisi, la fenêtre de 60 j court
 *   unknown                null  le calendrier n'a pas répondu
 *
 * L'écran faisait `dividends_native > 0`, donc un zéro MESURÉ (KO dans le gel
 * du 07/12, `none_detached`) et un dividende non saisi (AIXA.DE,
 * `unrecorded_detachment`) s'affichaient tous deux « — », sans raison. Le
 * commentaire qui le justifiait (« le back ne distingue pas encore ») était
 * périmé depuis la v7.
 *
 * Un statut inconnu de cette table ne produit AUCUNE phrase : un code machine
 * ne va pas à l'écran.
 */
export const DIVIDEND_STATUS_LABELS = {
  none_detached: 'aucun dividende détaché depuis l’achat',
  unrecorded_detachment: 'dividende détaché, non saisi',
  pending_detachment: 'dividende détaché il y a moins de 60 jours, pas encore saisi',
  unknown: 'calendrier des dividendes non lu',
};

export function dividendStatusLabel(status) {
  if (!status) return null;
  return DIVIDEND_STATUS_LABELS[status] ?? null;
}

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * La cellule « Dividendes » d'une ligne : `{ text, sub }`.
 * - montant perçu : le montant, et son rendement sur prix de revient ;
 * - zéro mesuré (`none_detached`) : « 0,00 » dans la devise, et pourquoi ;
 * - absence : « — » et la raison servie, quand l'écran sait la nommer.
 * Un zéro SANS statut (back antérieur à la v7) reste « — » sans phrase : il
 * ne dit pas lequel des deux cas c'est.
 */
export function dividendCell(row) {
  const status = row?.dividends_status ?? null;
  const amount = row?.dividends_native;
  if (isNumber(amount) && amount > 0) {
    return {
      text: formatCurrency(amount, row.currency ?? null),
      sub: isNumber(row.dividend_yield_on_cost_pct)
        ? `${formatPercent(row.dividend_yield_on_cost_pct, { withSign: false })} du prix de revient`
        : null,
    };
  }
  if (amount === 0 && status === 'none_detached') {
    return { text: formatCurrency(0, row.currency ?? null), sub: dividendStatusLabel(status) };
  }
  return { text: '—', sub: amount === 0 ? null : dividendStatusLabel(status) };
}

/**
 * Pourquoi le P&L total d'une ligne VALORISÉE est « — » : son dividende n'est
 * pas connu. Rien quand le total est servi, ni quand la ligne n'est pas
 * valorisée (sa propre raison est dite ailleurs, F103).
 */
export function totalPnlMissingReason(row) {
  if (!row || isNumber(row.total_pnl_eur)) return null;
  if (!isNumber(row.current_value_eur)) return null;
  if (row.dividends_native !== null && row.dividends_native !== undefined) return null;
  const label = dividendStatusLabel(row.dividends_status);
  return label ? `total incomplet : ${label}` : null;
}
