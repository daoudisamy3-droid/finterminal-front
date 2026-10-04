/**
 * LIBELLÉS DE LA PRÉSÉLECTION MONDIALE (`/api/v1/screener/global`).
 *
 * Même règle que `markets/labels.js`, `macro/labels.js` et
 * `benchmarkLabels.js` : une clé machine du back ne doit jamais atteindre
 * l'écran. Ici la règle a une exception NOMMÉE et bornée — les valeurs de
 * PÉRIMÈTRE (codes de place, libellés d'industrie Yahoo) sont les valeurs
 * qu'il faut renvoyer au back au caractère près, donc elles s'affichent telles
 * quelles quand aucune traduction n'est mesurée. Un code de place escamoté
 * serait un filtre inatteignable.
 *
 * AUCUN DE CES LIBELLÉS NE PORTE DE JUGEMENT. Un screener présélectionne ; il
 * ne dit pas « bon marché », ni « solide », ni « attractif », et
 * `check:screener-global` grep ces mots par frontière de mot sur ce fichier
 * comme sur les trois autres du chantier.
 */

/**
 * LES SEPT RAISONS D'UN ZÉRO, ET ELLES NE DISENT PAS LA MÊME CHOSE.
 *
 * C'est la règle que back #132 a payée : une liste vide n'est pas un verdict.
 * `aucune_ligne_du_perimetre_ne_porte_le_critere` veut dire « la question n'a
 * pas pu être posée », pas « rien ne correspond » — et les deux appellent des
 * gestes opposés de la part du lecteur. Un contrôle vérifie qu'aucun de ces
 * sept libellés n'en partage un avec un autre.
 *
 * MESURE CONTRAIRE AU CAHIER DES CHARGES, et elle est épinglée par un contrôle :
 * TROIS de ces sept codes ne peuvent PAS arriver par HTTP. `validate_scope`
 * refuse en 422 une région, une place ou une industrie déclarée-mais-muette
 * AVANT d'appeler Yahoo, donc `region_sans_ligne_chez_yahoo`,
 * `place_sans_ligne_chez_yahoo` et `industrie_sans_ligne_chez_yahoo` arrivent
 * en tant que DÉTAIL DE REFUS et jamais en tant que `zero_reason`. Les quatre
 * autres sont atteignables. Les sept sont libellés quand même : le code existe
 * dans le modèle servi, et un libellé manquant le jour où la garde bouge
 * laisserait un identifiant machine à l'écran.
 */
export const ZERO_REASON_LABELS = {
  region_sans_ligne_chez_yahoo:
    'Cette région est déclarée par la bibliothèque et ne rend aucune ligne chez la source.',
  place_sans_ligne_chez_yahoo:
    'Cette place est déclarée par la bibliothèque et ne rend aucune ligne chez la source.',
  industrie_sans_ligne_chez_yahoo:
    'Ce libellé d’industrie est déclaré par la bibliothèque et ne rend aucune ligne chez la source.',
  perimetre_sans_ligne_chez_yahoo:
    'Le périmètre demandé ne contient aucune ligne chez la source, avant même toute borne.',
  aucune_ligne_du_perimetre_ne_porte_le_critere:
    'Le périmètre contient des lignes, mais AUCUNE ne porte le critère borné : la question n’a pas pu être posée. Ce n’est pas « rien ne correspond ».',
  bornes_trop_etroites:
    'Le périmètre contient des lignes, elles portent bien le critère, et aucune ne passe les bornes demandées.',
  page_au_dela_du_total:
    'La page demandée est au-delà du dernier résultat : le décalage dépasse le total.',
};

/** Le geste que chaque raison appelle — jamais un conseil, un levier. */
export const ZERO_REASON_LEVERS = {
  region_sans_ligne_chez_yahoo: 'Choisir une autre région.',
  place_sans_ligne_chez_yahoo: 'Choisir une autre place.',
  industrie_sans_ligne_chez_yahoo: 'Choisir un autre libellé d’industrie.',
  perimetre_sans_ligne_chez_yahoo: 'Élargir le périmètre.',
  aucune_ligne_du_perimetre_ne_porte_le_critere:
    'Retirer cette borne : sur ce périmètre, la source ne porte pas ce critère.',
  bornes_trop_etroites: 'Desserrer une borne.',
  page_au_dela_du_total: 'Revenir à la première page.',
};

export function zeroReasonLabel(reason) {
  return ZERO_REASON_LABELS[reason] ?? null;
}

export function zeroReasonLever(reason) {
  return ZERO_REASON_LEVERS[reason] ?? null;
}

/**
 * LES RAISONS D'INDISPONIBILITÉ D'UN CHAMP DE LIGNE.
 *
 * Elles servent à ne JAMAIS écrire « 0 » là où la source n'a rien rendu, et à
 * ne jamais écrire un tiret NU — le défaut qui vit juste à côté dans
 * `ValuationTab.jsx`, où trois lignes affichent « — » sans aucune raison parce
 * que `MetricRow` ne porte pas de prop `reason`. Ici chaque tiret porte la
 * sienne, servie par le back champ par champ.
 */
export const FIELD_UNAVAILABLE_LABELS = {
  champ_absent_de_la_cotation_yahoo:
    'La source ne porte pas ce champ pour cette ligne.',
  unite_de_capitalisation_non_mesuree_pour_cette_devise:
    'L’unité de la capitalisation n’est pas mesurée pour cette devise.',
  valeur_de_critere_non_rendue_par_yahoo:
    'La source ne rend aucune valeur de critère : les critères sont filtrables, jamais servis.',
};

export function fieldUnavailableLabel(reason) {
  return FIELD_UNAVAILABLE_LABELS[reason] ?? null;
}

/**
 * LA RÈGLE D'UNITÉ DE LA CAPITALISATION — DEUX VALEURS, ET IL EN FAUT DEUX.
 *
 * `unite_majeure_mesuree` : la cotation est en SOUS-UNITÉ et l'unité majeure de
 * la même devise a été mesurée (GBp → GBP, ZAc → ZAR, ILA → ILS, KWF → KWD).
 * `devise_de_cotation` : l'unité servie EST la devise de cotation, parce
 * qu'aucune sous-unité n'a été mesurée pour elle. Le dire est le contraire
 * d'un détail : c'est la différence entre une unité mesurée et une unité
 * reprise telle quelle.
 */
export const CAP_UNIT_RULE_LABELS = {
  unite_majeure_mesuree:
    'Unité majeure MESURÉE : la cotation est en sous-unité, la capitalisation dans l’unité majeure de la même devise.',
  devise_de_cotation:
    'Unité reprise de la devise de cotation : aucune sous-unité n’est mesurée pour cette devise.',
};

/** La version courte, pour la cellule. */
export const CAP_UNIT_RULE_SHORT = {
  unite_majeure_mesuree: 'unité majeure mesurée',
  devise_de_cotation: 'devise de cotation, non mesurée',
};

export function capUnitRuleLabel(rule) {
  return CAP_UNIT_RULE_LABELS[rule] ?? null;
}

export function capUnitRuleShort(rule) {
  return CAP_UNIT_RULE_SHORT[rule] ?? null;
}

/** L'opérateur servi, dit comme une BORNE et pas comme une comparaison. */
export const OPERATOR_LABELS = { gt: 'plancher', lt: 'plafond' };

export function operatorLabel(operator) {
  return OPERATOR_LABELS[operator] ?? null;
}

/**
 * L'UNITÉ D'UNE BORNE. Les deux seules valeurs servies, et aucune n'est une
 * devise : seules les grandeurs sans dimension passent cette route.
 *
 * Le piège qu'elle ferme : `total_debt_to_equity_max` attend un POURCENTAGE là
 * où `net_debt_to_ebitda_max` attend un RAPPORT, et rien dans les deux noms ne
 * le dit. Un appelant qui taperait 0,5 pour « 50 % » ne filtrerait rien.
 */
export const CRITERION_UNIT_LABELS = {
  rapport: 'rapport',
  pourcentage: '%',
};

export const CRITERION_UNIT_HINTS = {
  rapport: 'un rapport, sans dimension',
  pourcentage: 'en pourcentage — 50 s’écrit 50, jamais 0,5',
};

export function criterionUnitLabel(unit) {
  return CRITERION_UNIT_LABELS[unit] ?? null;
}

export function criterionUnitHint(unit) {
  return CRITERION_UNIT_HINTS[unit] ?? null;
}

/**
 * POURQUOI UNE BORNE EST REFUSÉE. Six raisons servies par `/options`.
 *
 * Elles sont affichées parce qu'un refus qu'on ne lit nulle part se lit comme
 * une fonction manquante — et celle qui coûte le plus est la première : il n'y
 * a pas de plancher de capitalisation sur cette route, et ce n'est pas un
 * oubli.
 */
export const REFUSAL_REASON_LABELS = {
  borne_monetaire_non_comparable_entre_places:
    'Borne monétaire : les montants sont dans la devise de l’émetteur, donc un seuil unique ne compare rien d’une place à l’autre.',
  critere_en_erreur_chez_yahoo:
    'La source répond en erreur sur ce critère, quelle que soit la borne.',
  couverture_americaine_seulement:
    'Couverture américaine seulement : zéro ligne hors États-Unis.',
  score_de_jugement_tiers:
    'Score de jugement produit par un tiers : hors doctrine de ce terminal, qui mesure et ne classe pas.',
  notion_de_fonds_hors_perimetre_actions:
    'Notion qui appartient aux fonds, hors du périmètre actions de cette route.',
  ecran_predefini_hors_perimetre:
    'Écran prédéfini servi par un autre chemin de la source.',
};

export function refusalReasonLabel(reason) {
  return REFUSAL_REASON_LABELS[reason] ?? null;
}

/**
 * CE QU'EST LA SOURCE, ET CE QU'EST SON RÉFÉRENTIEL.
 *
 * `source_kind` et `referential` sont SERVIS par chaque réponse. Le second est
 * la raison pour laquelle les totaux de cette page et ceux du reste du
 * screener ne s'additionnent jamais.
 */
export const SOURCE_KIND_LABELS = {
  unofficial_yahoo_internal_api:
    'API interne du fournisseur, sans contrat public ni version.',
};

export const REFERENTIAL_LABELS = {
  yahoo_listing_level:
    'Une ligne par COTATION chez la source, et non par pays du siège : ce total ne s’additionne pas avec celui de l’onglet Filtres.',
};

export function sourceKindLabel(kind) {
  return SOURCE_KIND_LABELS[kind] ?? null;
}

export function referentialLabel(referential) {
  return REFERENTIAL_LABELS[referential] ?? null;
}

/**
 * LES PANNES DE LA ROUTE — ON TESTE LA VALEUR D'ÉCHEC, JAMAIS L'INÉGALITÉ AU
 * CHEMIN HEUREUX.
 *
 * C'est le défaut exact de front #65 : `ScreenerFooter` testait
 * `snapshotDateSource !== 'github_commit'` et criait à la panne dès qu'il
 * voyait une valeur PLUS FINE. Ici une valeur inconnue est indisponible, mais
 * elle n'est ni libellée ni réessayable par défaut.
 */
export const ROUTE_UNAVAILABLE_LABELS = {
  unavailable:
    'La source est injoignable. Aucune valeur n’est servie à sa place.',
  rejected_by_library:
    'La requête a été refusée avant tout appel sortant par le validateur de la bibliothèque.',
};

export function routeUnavailableLabel(reason) {
  return ROUTE_UNAVAILABLE_LABELS[reason] ?? null;
}

/** Seule une panne de SOURCE mérite un réessai. */
export const RETRYABLE_UNAVAILABLE = new Set(['unavailable']);

/**
 * LES ONZE SECTEURS DE LA SOURCE, EN FRANÇAIS.
 *
 * La clé est la chaîne EXACTE que le back accepte en paramètre : c'est elle
 * qui part dans la requête, et le libellé n'est qu'un affichage. Un secteur
 * servi mais absent de cette table s'affiche TEL QUEL — le repli `?? valeur`
 * est délibéré, comme celui des MIC du panneau Filtres : escamoter l'option la
 * rendrait inatteignable.
 *
 * Et ces onze libellés ne sont PAS les onze du GICS : c'est le référentiel de
 * la source, et les deux ne classent pas les mêmes sociétés.
 */
export const YAHOO_SECTOR_LABELS = {
  'Basic Materials': 'Matériaux de base',
  'Communication Services': 'Services de communication',
  'Consumer Cyclical': 'Consommation cyclique',
  'Consumer Defensive': 'Consommation défensive',
  Energy: 'Énergie',
  'Financial Services': 'Services financiers',
  Healthcare: 'Santé',
  Industrials: 'Industrie',
  'Real Estate': 'Immobilier',
  Technology: 'Technologie',
  Utilities: 'Services aux collectivités',
};

export function yahooSectorLabel(sector) {
  if (!sector) return null;
  return YAHOO_SECTOR_LABELS[sector] ?? sector;
}

/**
 * LE NOM D'UNE RÉGION, PAR LA PLATEFORME ET PAS PAR UNE TABLE RECOPIÉE.
 *
 * `Intl.DisplayNames` traduit un code ISO 3166-1 alpha-2 en français sans
 * qu'aucune liste de cinquante entrées vive dans ce dépôt — donc sans qu'elle
 * puisse diverger de `/options`, qui est la seule autorité sur les codes qui
 * répondent. `fallback: 'none'` est le point important : un code que la
 * plateforme ne connaît pas rend `undefined`, et on affiche alors le code nu
 * plutôt qu'un nom inventé.
 */
const REGION_NAMES = (() => {
  try {
    return new Intl.DisplayNames(['fr'], { type: 'region', fallback: 'none' });
  } catch {
    return null;
  }
})();

export function regionLabel(code) {
  if (!code) return null;
  const upper = String(code).toUpperCase();
  let name = null;
  try {
    name = REGION_NAMES ? REGION_NAMES.of(upper) : null;
  } catch {
    name = null;
  }
  return name ?? upper;
}

/** Les huit champs de tri acceptés. Aucun n'est un score composite. */
export const SORT_LABELS = {
  symbol: 'Symbole',
  market_cap: 'Capitalisation',
  price: 'Prix',
  volume: 'Volume',
  net_debt_to_ebitda: 'Dette nette / EBITDA',
  roe: 'Rentabilité des capitaux propres',
  pe: 'Cours / bénéfice',
  dividend_yield: 'Rendement du dividende',
};

export function sortLabel(field) {
  return SORT_LABELS[field] ?? null;
}

/**
 * LES COLONNES DU TABLEAU — ET IL N'Y EN A AUCUNE DE CRITÈRE.
 *
 * Toutes viennent de la forme de COTATION servie. Aucune ne porte une dette
 * nette/EBITDA, un ROE, une marge ou une couverture d'intérêts : ces valeurs
 * ne sont pas servies par cette source et ne le seront pas. Une colonne vide
 * ou à zéro serait un faux, et un contrôle compte les occurrences de ces noms
 * dans le composant pour que la règle ne dépende pas de la bonne volonté.
 */
export const COLUMN_LABELS = {
  symbol: 'Symbole',
  name: 'Nom',
  exchange: 'Place',
  price: 'Prix',
  market_cap: 'Capitalisation',
  pe_trailing: 'Cours / bénéfice (12 m)',
  forward_pe: 'Cours / bénéfice à terme',
  price_to_book: 'Cours / actif net',
  eps_trailing_12m: 'Bénéfice par action (12 m)',
  book_value_per_share: 'Actif net par action',
  dividend_yield_pct: 'Rendement du dividende',
  volume: 'Volume',
  average_volume_3m: 'Volume moyen 3 mois',
  fifty_two_week_low: 'Plus bas 52 semaines',
  fifty_two_week_high: 'Plus haut 52 semaines',
  reporting_currency: 'Devise de publication',
};

export function columnLabel(key) {
  return COLUMN_LABELS[key] ?? null;
}

/**
 * LA MESURE QUI JUSTIFIE QUE LA COUVERTURE S'AFFICHE TOUJOURS.
 *
 * Phrase MESURÉE, pas écrite d'instinct : elle est au mot et au chiffre près
 * dans `docs/phase0/global-screener.md` §5.4 de la branche back, et
 * `check:screener-global` épingle chacun de ses nombres. C'est le seul endroit
 * de ce chantier où un nombre est écrit en dur ; tout le reste est construit
 * depuis la donnée servie.
 */
export const BANK_COVERAGE_MEASURE =
  'Mesuré le 2026-10-04 sur la place JPX : l’émetteur 8306.T (Mitsubishi UFJ) rend une valeur absente sur 13 des 21 critères sondés, dont les 4 de levier. Une borne de levier écarte donc les financières de la liste sans qu’aucune de leurs valeurs ne soit fausse.';

/** Ce que `criterion_values_served: false` veut dire, et il vaut toujours `false`. */
export const CRITERION_VALUES_HEADING =
  'Les critères sont des FILTRES, pas des colonnes';
