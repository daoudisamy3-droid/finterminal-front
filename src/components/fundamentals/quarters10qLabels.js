// Libellés du témoin trimestriel 10-Q (R2-3, back `#495`). Une clé servie que
// ces tables ne connaissent pas s'affiche telle quelle (son code), jamais sous
// le libellé du chemin heureux.

// Les cinq postes appariés par la Phase 0 R2-0b du back
// (`scripts/measure_trimestriels_10q_apparies.py`, `PAIRS`) : la ligne Yahoo
// d'à côté est CELLE-LÀ, pas une ligne voisine. Ordre = ordre servi par le back.
export const QUARTER_CONCEPTS = [
  {
    key: 'revenues',
    label: "Chiffre d'affaires",
    yahooStatement: 'income',
    yahooLine: 'Total Revenue',
    // Mesuré par le back (R2-0 et R2-0b) : les seuls écarts entre postes
    // appariés sont ceux-là, jamais une échelle.
    note:
      "Chez une pétrolière, une banque ou un service public, le chiffre d'affaires du 10-Q comprend d'autres revenus que la ligne Yahoo : le tag déposé dit lequel est servi.",
  },
  { key: 'net_income', label: 'Résultat net', yahooStatement: 'income', yahooLine: 'Net Income' },
  {
    key: 'operating_income',
    label: "Résultat d'exploitation",
    yahooStatement: 'income',
    yahooLine: 'Total Operating Income As Reported',
  },
  { key: 'pretax_income', label: 'Résultat avant impôt', yahooStatement: 'income', yahooLine: 'Pretax Income' },
  {
    key: 'operating_cash_flow',
    label: "Flux de trésorerie d'exploitation",
    yahooStatement: 'cashflow',
    yahooLine: 'Operating Cash Flow',
    note:
      "Le tableau de flux d'un 10-Q est le plus souvent cumulé depuis le début de l'exercice : seul le premier trimestre y est déposé seul, les deux suivants ne s'obtiendraient que par différence.",
  },
];

// Pourquoi une fin de trimestre n'a pas de valeur 10-Q. Phrases tirées de la
// docstring de la route (`app/routes/ticker.py`, R2-2) et de
// `app/services/xbrl_quarters.py`.
export const REASON_LABELS = {
  fourth_quarter_not_computed:
    "Quatrième trimestre : aucun 10-Q ne le porte, et « année moins neuf mois » ne concorde qu'à 89,28 % avec le rapport annuel. Non calculé.",
  derived_ytd_not_validated:
    'Seulement calculable par différence de cumuls, méthode que la mesure n’a pas validée. Non servi.',
  scale_refused:
    'Saisi à une échelle de mille par rapport à son neuf-mois : retiré, jamais divisé.',
};

// Recoupement d'un trimestre par le neuf-mois de même début.
export const CHECK_LABELS = {
  concordant: 'recoupé par le neuf-mois',
  divergent: 'ne recoupe pas le neuf-mois',
  scale: 'triplet à une échelle de mille',
};

export const UNAVAILABLE_REASONS = {
  not_us_gaap_usd:
    "Cet émetteur ne dépose pas ses comptes en us-gaap et en dollars : aucun 10-Q n'est lisible ici (un émetteur étranger dépose des 20-F et des 6-K).",
};

export const NOT_MERGED_REASONS = {
  overlap_contradicted:
    'Les deux entités se contredisent sur au moins un trimestre commun : rien n’est fusionné, seuls les trimestres de l’entité de la table sont servis.',
};
