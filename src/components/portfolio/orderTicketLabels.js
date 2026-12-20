/**
 * Libellés de la fiche d'ordre — `GET /portfolio/order-ticket` (forme v4).
 *
 * Même règle que les autres tables de la page : une clé du back inconnue ne
 * rend AUCUN libellé (le composant garde alors le code servi, en mono), jamais
 * un identifiant machine présenté comme une phrase, ni le libellé d'un cas
 * voisin.
 *
 * Les phrases disent ce que la fiche CALCULE. Aucune ne dit s'il faut passer
 * l'ordre : la route ne le dit pas, et l'écran non plus.
 */

/** Les cinq places recoupées par le back (Phase 0 du lot 8, §4). */
export const EXCHANGE_LABELS = {
  XETR: 'Xetra (Francfort)',
  XNYS: 'NYSE (New York)',
  XNAS: 'Nasdaq (New York)',
  XLON: 'Bourse de Londres',
  XTSE: 'Bourse de Toronto',
};

/** Les devises proposées dans les deux listes : une devise reste DÉCLARÉE. */
export const DECLARABLE_CURRENCIES = ['EUR', 'USD', 'GBP', 'CAD', 'CHF', 'DKK', 'JPY'];

/** Pourquoi le verdict sur la limite n'est pas `true`. Jamais « non ». */
export const LIMIT_VERDICT_REASONS = {
  no_amount: 'Aucun montant saisi : seuls le frais observé et les montants d’équilibre sont calculés.',
  no_paid_order: 'Aucun ordre payé dans l’historique : aucun frais observé, donc rien à comparer à la limite.',
  complete_cost_is_a_lower_bound:
    'Le coût connu reste sous la limite, mais ce n’est qu’une borne basse du coût complet : la fiche ne peut pas conclure qu’il est sous la limite.',
};

/** `unavailable_reason` de la fiche entière. */
export const TICKET_UNAVAILABLE = {
  no_paid_order: 'Aucun ordre payé dans l’historique des transactions : aucun frais n’a pu être observé.',
};

/** Ce que le coût complet devrait contenir et que la fiche ne sait pas servir. */
export const MISSING_COMPONENT_LABELS = {
  fx_bid_ask_spread: 'l’écart acheteur-vendeur du change, que le barème ne publie pas',
  order_fee_line_unexplained: 'l’euro de frais par ordre que le barème n’explique pas',
  net_acquisition_basis_for_financial_transaction_taxes:
    'les taxes sur transactions financières, dont l’assiette est l’acquisition nette du jour',
};

/** Conversion de change du barème. */
export const FX_REASONS = {
  account_or_order_currency_not_declared:
    'Devise du compte ou de l’ordre non déclarée : la conversion n’est pas chiffrée (ce n’est pas zéro).',
  same_currency_no_conversion: 'Même devise des deux côtés : aucune conversion.',
};

/** Taxe locale du barème : « pas de ligne » et « taux nul » ne disent pas la même chose. */
export const LOCAL_TAX_REASONS = {
  no_amount: 'Aucun montant saisi.',
  exchange_not_declared: 'Aucune place choisie.',
  exchange_not_in_schedule: 'Cette place n’est pas dans le barème.',
  no_line_for_this_market_in_the_schedule: 'Le barème ne porte aucune ligne pour ce marché (ce n’est pas un taux nul).',
};

/** Palier de commission du mois calendaire. */
export const COMMISSION_TIER_LABELS = {
  under: 'sous le seuil mensuel',
  over: 'au-dessus du seuil mensuel',
};

/** Séance de la place. */
export const SESSION_REASONS = {
  no_exchange: 'Aucune place choisie : pas de séance à afficher.',
  outside_calendar_bounds:
    'Date hors du calendrier connu de la place (environ un an devant) : la séance n’est pas connue, ce qui ne veut pas dire « fermé ».',
};

/** Écart acheteur-vendeur estimé. */
export const SPREAD_REASONS = {
  insufficient_sessions: 'Moins de 63 séances dans la série : pas d’estimation.',
  // `{plancher}` est remplacé par le plancher servi pour CE titre (`orderTicket.js`) :
  // il monte avec la volatilité, donc il n'est pas le même d'un titre à l'autre.
  below_measurement_floor:
    'Écart non affiché : sur les séances de ce titre, l’estimation ne se distingue pas du bruit de mesure{plancher}. Cela ne veut pas dire que l’écart est nul : il n’est pas mesurable ici.',
  estimator_undefined: 'L’estimateur n’est pas défini sur cette série.',
  source_unavailable: 'Série de cours indisponible pour ce symbole.',
};

/**
 * Mots que l'écran n'écrit jamais : consignes et jugements sur un ordre ou
 * une liquidité. La liste vit ici et dans le contrôle, pas dans les phrases.
 */
export const FORBIDDEN_TICKET_WORDS = [
  'acheter',
  'vendre',
  'conseil',
  'conseillé',
  'recommandé',
  'recommande',
  'favorable',
  'défavorable',
  'bon',
  'mauvais',
  'rentable',
  'étroit',
  'large',
  'liquide',
  'illiquide',
  'attractif',
  'cher',
  'risqué',
  'opportunité',
  'éviter',
];
