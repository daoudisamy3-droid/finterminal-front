/**
 * F47 — les textes de la carte Performance écrits pour l'écran. `assumptions`,
 * `value_change.note` et `mirr_vs_xirr_note` sont écrits pour la machine (noms
 * de champs, routes, chemins du dépôt) : ils ne sont plus recopiés. Ce qu'ils
 * sont seuls à dire est ici, formules et conventions comprises.
 *
 * La liste décrit UNE méthode, reconnue à sa formule servie : une autre formule
 * et l'écran ne décrit rien plutôt que de décrire l'ancienne.
 */
export const KNOWN_FORMULA = 'r_t = (V_t + S_t) / (V_{t-1} + B_t) - 1';

export const UNKNOWN_METHOD =
  'Le serveur annonce une méthode de calcul que cet écran ne décrit pas.';

export const VALUE_CHANGE_SENTENCE =
  'La variation de la valeur compte les versements : ce n’est pas une performance. La performance est le TWR.';

export const MIRR_GAP_SENTENCE =
  'L’écart au XIRR mesure la distance entre les taux posés et le taux interne du portefeuille, et rien d’autre : si les deux taux posés valaient le XIRR, le MIRR vaudrait le XIRR. Les trois mesures ne se réconcilient pas et ne se classent pas.';

/**
 * F48 — source servie d'un taux posé du MIRR. `caller` ne s'écrit pas : la
 * ligne dit déjà « imposé par l’appelant ». Un code inconnu reste tel quel.
 */
export function rateSourceLabel(code) {
  if (code === 'caller') return null;
  return code === 'estr' ? '€STR' : code;
}

/** `null` : méthode inconnue. */
export function performanceAssumptions(payload) {
  if (payload?.method?.formula !== KNOWN_FORMULA) return null;
  const symbol = payload.benchmark?.symbol ?? 'de référence';
  return [
    'Rendements hors flux (TWR quotidien) : r = (V_t + ventes et dividendes du jour) / (V_{t-1} + achats du jour) − 1. Achats placés en début de séance, ventes et dividendes en fin de séance ; montants en euros au taux de la transaction, frais compris.',
    'La valeur du portefeuille est celle de la courbe de valeur : clôtures ajustées des seuls splits, change EUR/USD yfinance de fin de journée, dividendes comptés à leur date de paiement saisie (la baisse de cours du détachement tombe donc un autre jour que le coupon).',
    'Versements et retraits n’entrent pas : ils déplacent de la trésorerie, pas des titres. La performance mesurée est celle des titres.',
    'Statistiques sur rendements de clôture à clôture, à partir de la deuxième séance ; les séances où une ligne (ou l’indice) est reportée sont composées avec la séance fraîche suivante.',
    'Annualisation par √252 par observation, y compris pour une observation fusionnée sur deux séances.',
    `Indice ${symbol} en rendement total (distributions réinvesties, série yfinance — ligne en USD, non concernée par le défaut des lignes en pence), converti en euros au même change que la courbe de valeur.`,
    'Taux sans risque : €STR (BCE), capitalisé par jour calendaire en ACT/360, dernier taux publié à la date ou avant. Base euro, donc pas de taux américain.',
    'Sharpe = moyenne(r − rf) / écart-type(r − rf) × √252 ; Sortino = moyenne(r − rf) × 252 / (√(moyenne(min(r − rf, 0)²)) × √252) ; Calmar = TWR annualisé / |drawdown maximal| ; bêta et corrélation sur rendements bruts ; tracking error = écart-type(r_p − r_b) × √252 ; ratio d’information = moyenne(r_p − r_b) × 252 / tracking error ; alpha de Jensen = [moyenne(r_p − rf) − β × moyenne(r_b − rf)] × 252 ; Treynor = moyenne(r_p − rf) × 252 / β.',
    'Drawdown mesuré à partir de la clôture de la première séance, sur l’indice de richesse du TWR — jamais sur la courbe de valeur.',
    'MIRR : le taux de financement et le taux de réinvestissement sont tous deux posés à l’€STR moyen de la fenêtre, celui du taux sans risque affiché. Deux hypothèses distinctes qui prennent la même valeur pour deux raisons mesurées : les achats sont financés par de la trésorerie en euros (aucun emprunt, aucun levier dans les transactions), et les produits de vente et dividendes ne sont pas replacés automatiquement — ils dorment en liquidités sur le compte. Les deux taux peuvent être remplacés à la demande ; le taux utilisé reste affiché.',
    'MIRR et XIRR lisent les mêmes flux (ceux des transactions saisies), la même valeur terminale et la même date de valorisation, celles du résumé du portefeuille, jamais recalculées à part.',
  ];
}
