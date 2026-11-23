// Libellés du bloc « Programme de vente au fil du marché » de l'onglet Qualité
// (R13-3, back #504, arbitrage back #502 option C).
//
// Une raison ou une valeur inconnue ne reçoit AUCUNE phrase : son code est
// montré tel quel, jamais déguisé en l'une des connues (`atmView`).

export const ATM_TITLE = 'Programme de vente d’actions au fil du marché';

// Le sens du bloc, servi dans `meaning`. Une mention, jamais une émission
// constatée ni un nombre d'actions (back `app/services/atm_program.py`).
export const ATM_MEANINGS = {
  mention_of_an_at_the_market_program_not_an_issuance:
    'Un programme « at-the-market » permet à la société d’émettre des actions nouvelles et de les placer en bourse, par petites quantités. Ce bloc liste les dépôts qui en font MENTION : il ne dit ni combien d’actions ont été placées, ni si des ventes ont eu lieu.',
};

// Les raisons d'un bloc `null` — mêmes quatre que les étagères.
export const ATM_REASONS = {
  out_of_coverage:
    'Aucune lecture SEC pour ce symbole : le serveur n’interroge la SEC que pour les symboles de cotation américains (une à cinq lettres).',
  not_in_sec_ticker_table:
    'Ce symbole ne figure pas dans la table des symboles de la SEC : aucun dépôt n’a été cherché.',
  source_unavailable:
    'La SEC n’a pas répondu : la recherche n’a pas pu être faite pour l’instant.',
  empty_submissions:
    'La SEC a répondu sans index de dépôts pour ce symbole : aucun dépôt à chercher.',
};

export const ATM_UNKNOWN_REASON = 'Programme non servi, raison non traduite :';

// Les deux lignes, JAMAIS additionnées (`#502`, option C).
export const LINE_LABELS = {
  prospectus_supplements: 'Suppléments de vente déposés',
  registrations: 'Enregistrements qui mentionnent un programme',
};

export const LINE_NOTES = {
  prospectus_supplements:
    'Prospectus complémentaires (424B5) dont le texte porte l’expression : chacun accompagne une offre de vente.',
  registrations:
    'Enregistrements d’étagère de la société (S-3, F-3) qui annoncent un programme dans leur texte.',
};

// Pourquoi un compte est `null` — `count_unavailable_reason`.
export const COUNT_REASONS = {
  full_text_search_incomplete:
    'recherche incomplète : la SEC n’a pas rendu tous les résultats, le nombre n’est pas établi (les dépôts lus sont listés)',
};

export const COUNT_UNKNOWN = 'nombre non établi, raison non traduite :';

export const EMPTY_LINE = 'Aucun dépôt de la fenêtre ne porte l’expression.';

export const SEPARATE_NOTE =
  'Les deux lignes ne s’additionnent pas : un même programme peut être annoncé dans un enregistrement puis repris dans plusieurs suppléments.';

export const INCOMPLETE_NOTE =
  'Recherche au plein texte incomplète : une liste plus courte que la réalité est possible.';
export const COMPLETENESS_UNKNOWN_NOTE =
  'Le serveur ne dit pas si la recherche au plein texte est complète.';

export const PHRASES_LABEL = 'Expressions cherchées';
export const LINK_TEXT = 'Voir le dépôt sur EDGAR';
export const SHOW_MORE = (n) => `Afficher les ${n} autres dépôts`;

// Nombre de dépôts montrés avant de replier (MSTR en sert 31).
export const VISIBLE_FILINGS = 5;

// Mots interdits dans ce bloc (`check:atm`), par fragment : ni jugement, ni
// « dilution », ni nombre d'actions.
export const FORBIDDEN_ATM_WORDS = [
  'dilu',
  'acheter',
  'vendre',
  'recommand',
  'risqué',
  'alerte',
  'danger',
  'inquiét',
  'rassur',
  'favorable',
  'défavorable',
  'excellent',
  'mauvais',
  'suspect',
  'conforme',
  'halal',
  'haram',
];
