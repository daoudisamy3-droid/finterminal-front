/**
 * Portefeuille › DCA (F2-c) — les phrases de l'écran, par code servi.
 *
 * Sur `GET /portfolio/dca` (back `portfolio_dca.py`, forme v2) et
 * `GET /portfolio/dividends/calendar` (back `dividend_calendar.py`, forme v1).
 * Un code absent de ces tables garde son code brut à l'écran : jamais une
 * phrase inventée, jamais une case vide.
 */

// Cinq statuts mensuels, DESCRIPTIFS (le back les nomme ainsi à dessein) : où
// se situe le mois, jamais ce qu'il aurait fallu faire. Aucune couleur.
export const DCA_STATUS_LABELS = {
  within_target: 'Dans l’objectif',
  above_target: 'Au-dessus de l’objectif',
  below_target: 'Sous l’objectif',
  no_deposit: 'Aucun versement',
  month_in_progress: 'Mois en cours',
};

// `unavailable_reason` de toute la réponse : deux ÉTATS, pas deux pannes.
export const DCA_REASONS = {
  no_target_set:
    'Aucun objectif défini : les versements sont affichés, les écarts et les statuts ne se calculent pas sans objectif.',
  no_deposit_recorded:
    'Aucun versement enregistré : la série des versements commence au premier versement saisi en Transactions.',
};

// `degraded_reason` d'un mois : un versement sans taux ne peut pas entrer
// dans un total en euros. Jamais lu comme 0.
export const DCA_DEGRADED = {
  fx_unknown: 'taux de change inconnu',
};

// `record_completeness` : le registre des versements avant le premier dépôt.
export const DCA_COMPLETENESS = {
  incomplete_before_first_deposit:
    'Des achats précèdent le premier versement enregistré : les mois d’avant ne sont pas affichés, un « 0 € versé » y serait faux.',
  complete_from_first_transaction: 'Le registre des versements couvre le portefeuille depuis sa première transaction.',
};

// Dividendes à venir : le moment de la ligne, déduit des SEULS champs servis.
export const CALENDAR_TIMING_LABELS = {
  upcoming: 'Détachement à venir',
  payment_upcoming: 'Paiement à venir',
  past: 'Passé',
};

// `status: null` recouvre deux absences que le back distingue.
export const CALENDAR_REASONS = {
  not_served_by_source: 'Non servi par la source (aucun calendrier de dividende pour ce titre)',
  source_unavailable: 'Source muette pour ce titre — une nouvelle lecture peut servir',
};

export function labelOrCode(table, code) {
  if (code === null || code === undefined) return null;
  return table[code] ?? code;
}
