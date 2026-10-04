/**
 * Libellés FR de l'agrégat glissant (TTM) et de LA PREUVE DE SA FENÊTRE.
 *
 * Aucune clé machine ne doit atteindre l'écran, et aucune clé inconnue ne doit
 * emprunter le libellé d'une autre. Les quatre tables de ce fichier sont des
 * tables de TRADUCTION : elles ne décident rien, elles nomment.
 *
 * ---
 * POURQUOI UN STATUT DE FENÊTRE PAR CHIFFRE
 * ---
 *
 * La colonne TTM de la source porte une date d'arrêté mais **ne déclare jamais
 * la durée qu'elle couvre**. Le back la vérifie lui-même, poste par poste, en
 * recomposant la fenêtre depuis les périodes intermédiaires publiées — et il
 * échoue à la démontrer bien plus souvent qu'on ne l'attendrait : mesuré le
 * 2026-10-04 sur 43 cotations et 4 postes, la fenêtre n'est prouvée que sur une
 * partie des cellules (`docs/phase0/ttm-non-us.md` pour les comptes exacts, qui
 * ne sont pas recopiés ici — un chiffre en dur dans un front se contredit tout
 * seul le jour où la mesure bouge).
 *
 * Conséquence : **un chiffre TTM ne s'affiche jamais sans son statut de
 * fenêtre.** C'est la seule chose qui distingue un agrégat démontré d'un
 * agrégat relayé, et les deux se ressemblent trait pour trait.
 */

/**
 * LES NEUF STATUTS DE FENÊTRE, ET NEUF LIBELLÉS DISTINCTS.
 *
 * `proven` est une DONNÉE de la table, pas une déduction : un seul statut sur
 * neuf démontre la fenêtre, et les huit autres ne la démontrent pas pour huit
 * raisons différentes qu'un lecteur doit pouvoir distinguer.
 *
 * **Un statut absent de cette table ne rend AUCUN libellé** et n'est jamais
 * `proven`. C'est l'inverse exact du défaut de front #65, où une valeur plus
 * fine que celle attendue était jugée par son inégalité au chemin heureux : ici
 * on teste la valeur, et un dixième statut que le back ajouterait sortirait
 * muet plutôt que faussement rassurant.
 *
 * `chip` est la forme courte, posée à côté du chiffre ; `label` la forme longue,
 * qui dit POURQUOI. Les deux jeux sont disjoints entre eux comme à l'intérieur.
 */
export const WINDOW_STATUS_LABELS = {
  verified_against_interim_periods: {
    chip: 'démontrée',
    label:
      'Fenêtre de douze mois démontrée : les périodes publiées la recomposent',
    proven: true,
  },
  // LE SEUL STATUT QUI ACCUSE LA SOURCE. La fenêtre est complète et son agrégat
  // ne retombe pas sur le chiffre servi. Ce n'est pas un verdict sur le titre,
  // c'est une contradiction entre deux champs de la même source.
  interim_aggregate_diverges_from_ttm: {
    chip: 'agrégat divergent',
    label:
      'Fenêtre complète, mais l’agrégat des périodes publiées ne retombe pas sur ce chiffre',
    proven: false,
  },
  // L'émetteur publie par semestre et la source ne sert aucun cadre
  // intermédiaire. C'est le cas d'une bonne part des cotations européennes et
  // britanniques — donc de la cible même de cette route.
  no_interim_statement_available: {
    chip: 'aucune période publiée',
    label:
      'Aucune période intermédiaire publiée : la fenêtre de douze mois est invérifiable',
    proven: false,
  },
  // À NE PAS CONFONDRE avec le précédent : ici le cadre intermédiaire EXISTE,
  // c'est la ligne de ce poste qui n'y figure pas. Deux vides, deux causes.
  concept_absent_from_interim_statement: {
    chip: 'poste absent des périodes',
    label:
      'Les périodes intermédiaires existent mais ne portent pas ce poste : fenêtre invérifiable',
    proven: false,
  },
  interims_older_than_ttm_cutoff: {
    chip: 'périodes en retard',
    label:
      'Les périodes publiées sont plus anciennes que cet arrêté : la fenêtre ne peut pas être recomposée',
    proven: false,
  },
  // Sommer les périodes restantes donnerait un nombre plausible qui ne
  // couvrirait pas douze mois — exactement le genre de chiffre qu'on ne sert
  // pas.
  interim_period_missing_from_window: {
    chip: 'période manquante',
    label:
      'Une période manque dans la fenêtre : les autres ne couvrent pas douze mois',
    proven: false,
  },
  interim_cadence_unreadable: {
    chip: 'rythme illisible',
    label:
      'Le rythme de publication n’est pas lisible dans les périodes servies : fenêtre invérifiable',
    proven: false,
  },
  // UN POSTE PAR ACTION est le quotient de deux agrégats, et le nombre
  // d'actions bouge pendant la fenêtre : aucune opération sur les périodes ne
  // le démontre. Revendiquer les cas où la somme tombe juste accuserait la
  // source d'une approximation qui serait la nôtre.
  concept_not_verifiable_by_period_aggregation: {
    chip: 'non agrégeable',
    label:
      'Poste par action : aucune agrégation de périodes ne peut démontrer sa fenêtre',
    proven: false,
  },
  no_ttm_value_served: {
    chip: 'sans valeur',
    label: 'Aucune valeur servie : il n’y a pas de fenêtre à qualifier',
    proven: false,
  },
};

/**
 * LES TROIS OPÉRATIONS DE RECOMPOSITION, ET POURQUOI ELLES NE SONT PAS UNE.
 *
 * C'est là qu'un chiffre faux est né côté back, et la façon dont il est né est
 * la raison d'être de ce champ à l'écran : la première écriture sommait les
 * quatre trimestres pour TOUS les postes. C'était juste pour les flux et faux
 * pour les nombres d'actions — un nombre d'actions servi est DÉJÀ une moyenne
 * de période, donc le sommer rendait quatre fois le montant. Et le défaut
 * sortait sous le statut « l'agrégat diverge », c'est-à-dire en accusant la
 * source d'une erreur qui était la sienne.
 *
 * L'écran ne doit donc jamais laisser croire qu'un `mean` ou un `not_additive`
 * a été démontré comme un `sum`. Les trois libellés sont distincts, et chaque
 * ligne porte le sien.
 */
export const AGGREGATION_LABELS = {
  sum: {
    label: 'somme des périodes',
    note: 'Un flux se recompose en additionnant les périodes de la fenêtre.',
  },
  mean: {
    label: 'moyenne des périodes',
    note:
      'Un nombre d’actions servi par la source est déjà une moyenne de période : le sommer sur quatre trimestres en rendrait quatre fois le montant.',
  },
  not_additive: {
    label: 'ni somme ni moyenne',
    note:
      'Un poste par action est le quotient de deux agrégats, et le nombre d’actions bouge pendant la fenêtre : ni la somme ni la moyenne des périodes ne le démontre.',
  },
};

/**
 * LES TROIS RAISONS D'INDISPONIBILITÉ, ET AUCUN TIRET NU.
 *
 * Un `value: null` porte toujours sa raison. Le défaut à ne pas reproduire est
 * juste à côté dans ce dépôt : trois lignes de `ValuationTab.jsx` affichent un
 * tiret nu sans aucune raison, parce que leur composant de ligne ne porte pas
 * de `prop` de raison.
 *
 * Les deux premières ne se confondent pas : un CADRE entièrement vide et un
 * POSTE absent d'un cadre plein sont deux faits différents.
 */
export const UNAVAILABLE_REASON_LABELS = {
  concept_absent_from_ttm_frame:
    'La source répond mais ne porte pas ce poste dans son cadre glissant',
  ttm_cashflow_frame_empty:
    'Le cadre de flux de trésorerie de la source est entièrement vide, alors que son compte de résultat répond',
  ttm_income_frame_empty:
    'Le cadre de compte de résultat de la source est entièrement vide, alors que son flux de trésorerie répond',
};

/**
 * LA RELATION ENTRE DEVISE DE COTATION ET DEVISE DE PUBLICATION — ET RIEN N'EST
 * JAMAIS CONVERTI.
 *
 * Quatre valeurs, et deux pièges opposés qu'il ne faut surtout pas confondre :
 *
 * - `minor_unit` est un facteur de SOUS-UNITÉ (GBp face à GBP, facteur 100) :
 *   **même devise, autre unité.** Ce n'est PAS un taux de change. Le dépôt a
 *   déjà payé cette confusion ailleurs, au prix d'un rendement total servi à
 *   moitié de sa valeur sur une ligne cotée en pence.
 * - `fx_needed` veut dire qu'il MANQUE un taux, et la paire est NOMMÉE pour
 *   qu'on sache laquelle — pas pour qu'on l'applique ici.
 *
 * `same` ne rend AUCUNE phrase : une identité n'enseigne rien, et l'afficher
 * mettrait une mention de devise sous un chiffre déjà étiqueté. C'est la même
 * règle que `currencyBasisView` du module hors US.
 *
 * `relationLine` est une fonction du bloc servi, jamais une chaîne figée : le
 * facteur et la paire viennent du payload.
 */
export const CURRENCY_RELATION_LABELS = {
  same: {
    shown: false,
    line: () => null,
  },
  minor_unit: {
    shown: true,
    line: (basis) =>
      `Même devise, autre unité : la cotation est en sous-unité, facteur ${basis.factor}. Ce n’est pas un taux de change, et rien n’est converti.`,
  },
  fx_needed: {
    shown: true,
    line: (basis) =>
      `Il manque le taux ${basis.fx_pair_needed} pour rapprocher les deux : aucune conversion n’est faite ici.`,
  },
  unknown: {
    shown: true,
    line: () =>
      'La relation entre la devise de cotation et celle de publication n’est pas connue. Rien n’est converti.',
  },
};
