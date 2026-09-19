// Libellés FR des filtres de DÉCOUVERTE du screener (back : `discovery_metrics`).
//
// Table-driven comme `markets/labels.js`, `macro/labels.js` et
// `smart-money/labels.js` : une clé machine ne doit jamais atteindre l'écran.
// Une division SIC inconnue rend son libellé à `null` et n'affiche que sa
// lettre et son effectif — jamais une chaîne du back non traduite.

/**
 * Divisions SIC, A à J — table du FRONT, et ce n'est pas un doublon inutile.
 *
 * `/screener/options` sert bien un `label` par division, mais il arrive
 * DOUBLEMENT ENCODÉ en production : la division A revient littéralement
 * « Agriculture, sylviculture et pÃªche » (UTF-8 relu en latin-1 puis
 * réencodé). Le rendre tel quel afficherait du charabia dans un menu ; le
 * « réparer » côté front reviendrait à deviner l'encodage d'origine sur une
 * chaîne dont rien ne dit comment elle a été abîmée.
 *
 * On lit donc du back ce qui est sûr — la LETTRE et l'EFFECTIF, qui sont les
 * deux seules informations dont la présence dépend de la base — et le libellé
 * vient d'ici. Le défaut est signalé côté back dans le rapport de chantier.
 */
export const SIC_DIVISIONS = {
  A: 'Agriculture, sylviculture et pêche',
  B: 'Industries extractives',
  C: 'Construction',
  D: 'Industrie manufacturière',
  E: 'Transports, communications et services publics',
  F: 'Commerce de gros',
  G: 'Commerce de détail',
  H: 'Finance, assurance et immobilier',
  I: 'Services',
  J: 'Administration publique',
};

export function sicDivisionLabel(letter) {
  if (!letter) return null;
  return SIC_DIVISIONS[letter] ?? null;
}

/**
 * Les huit filtres de découverte, groupés par question posée.
 *
 * `screenUnit` est l'unité de SAISIE, qui n'est pas toujours celle du
 * paramètre : la capitalisation se tape en milliards, la dette/capitalisation
 * en pourcent, et `SCREEN_TO_PARAM` (utils/discovery.js) applique le facteur
 * à l'envoi. Les deux ne doivent jamais se confondre — `max_debt_to_market_cap`
 * vaut 0,3 pour « au plus 30 % », et envoyer 30 ne filtrerait rien du tout.
 */
export const DISCOVERY_FILTER_GROUPS = [
  {
    title: 'Taille',
    hint:
      'Le MONTANT, pas la catégorie — c’est le filtre qui manquait pour chercher. « Entre 2 et 10 Md$ » n’est pas exprimable en catégories : la question tombe à cheval sur « Mid Cap » et « Large Cap », et 19 % des lignes « Mid Cap » sont en dehors de la bande.',
    fields: [
      {
        param: 'min_market_cap',
        metric: 'market_cap_usd',
        label: 'Capitalisation min',
        screenUnit: 'Md$',
        placeholder: '2',
      },
      {
        param: 'max_market_cap',
        metric: 'market_cap_usd',
        label: 'Capitalisation max',
        screenUnit: 'Md$',
        placeholder: '10',
      },
    ],
  },
  {
    title: 'Distribution',
    hint:
      'Un émetteur qui ne distribue pas a un rendement absent, jamais nul : les deux bornes l’écartent, et c’est voulu. Aucun écrêtage non plus — douze des treize rendements au-dessus de 50 % mesurés sont RÉELS (distributions de liquidation de foncières).',
    fields: [
      {
        param: 'min_dividend_yield',
        metric: 'dividend_yield',
        label: 'Rendement min',
        screenUnit: '%',
        placeholder: '3',
      },
      {
        param: 'max_dividend_yield',
        metric: 'dividend_yield',
        label: 'Rendement max',
        screenUnit: '%',
        placeholder: '12',
      },
    ],
  },
  {
    title: 'Qualité',
    hint:
      'Scores de littérature, jamais des verdicts. Les seuils publiés d’Altman Z″ sont 1,10 et 2,60 ; ce sont des RÉFÉRENCES. Le score de Piotroski est toujours servi avec le nombre de critères réellement évalués : 6 sur 7 n’est pas 6 sur 9.',
    fields: [
      {
        param: 'min_piotroski',
        metric: 'piotroski',
        label: 'Piotroski min',
        screenUnit: '/ 9',
        placeholder: '7',
      },
      {
        param: 'min_altman_z2',
        metric: 'altman_z2',
        label: 'Altman Z″ min',
        screenUnit: null,
        placeholder: '2,6',
      },
      {
        param: 'min_roic',
        metric: 'roic',
        label: 'ROIC min',
        screenUnit: '%',
        placeholder: '10',
      },
      {
        param: 'max_roic',
        metric: 'roic',
        label: 'ROIC max',
        screenUnit: '%',
        placeholder: '80',
      },
    ],
  },
  {
    title: 'Levier valorisé par le marché',
    hint:
      'Ne remplace pas « Dette / CP » : le levier comptable ne dit rien du levier tel que le marché le valorise, et la garde de signe sur les capitaux propres rend le premier absent chez 760 émetteurs là où celui-ci reste lisible.',
    fields: [
      {
        param: 'max_debt_to_market_cap',
        metric: 'debt_to_market_cap',
        label: 'Dette / capitalisation max',
        screenUnit: '%',
        placeholder: '30',
      },
    ],
  },
  {
    title: 'Initiés',
    hint:
      'Une mesure de dépôts publics. Le jeu SEC a un trimestre de retard : la vue dédiée en donne la fenêtre exacte.',
    fields: [
      {
        param: 'min_insider_buyers',
        metric: 'insider_buyers',
        label: 'Initiés acheteurs min',
        screenUnit: null,
        placeholder: '3',
      },
      {
        param: 'min_insider_buy_value',
        // `metric: 'insider_buyers'` pour la COUVERTURE et pour la colonne —
        // c'est la même ligne de découverte, donc les mêmes 929 émetteurs —
        // mais `showBounds: false` parce que le back ne sert AUCUNE borne pour
        // le montant acheté : `/options` n'agrège que les sept colonnes
        // triables, et `insider_buy_value` n'en est pas. Afficher les bornes
        // de `insider_buyers` sous ce champ écrirait « observé : 1 à 29 » sous
        // une saisie en millions de dollars, c'est-à-dire une plage juste
        // rapportée à la mauvaise grandeur — la forme d'erreur la plus
        // difficile à voir.
        metric: 'insider_buyers',
        showBounds: false,
        label: 'Montant acheté min',
        screenUnit: 'M$',
        placeholder: '1',
      },
    ],
  },
];

/** Tous les paramètres de filtre de découverte, à plat. */
export const DISCOVERY_FILTER_PARAMS = DISCOVERY_FILTER_GROUPS.flatMap((group) =>
  group.fields.map((field) => field.param)
);

/** `min_market_cap` → `market_cap_usd`. Sert à savoir quelle colonne montrer. */
export const DISCOVERY_PARAM_TO_METRIC = Object.fromEntries(
  DISCOVERY_FILTER_GROUPS.flatMap((group) =>
    group.fields.map((field) => [field.param, field.metric])
  )
);

/**
 * `min_piotroski` → « Piotroski min ». Même rôle que `METRIC_PARAM_LABELS` :
 * `financial_filters.applied` du back nomme ses bornes par leur paramètre, et
 * ces huit-là en font partie autant que les onze bornes financières.
 */
export const DISCOVERY_PARAM_LABELS = Object.fromEntries(
  DISCOVERY_FILTER_GROUPS.flatMap((group) =>
    group.fields.map((field) => [field.param, field.label])
  )
);

/**
 * Colonnes de découverte affichées par défaut dans le tableau.
 *
 * La capitalisation en MONTANT est la seule ajoutée d'office : c'est elle qui
 * manquait, c'est elle qui est la plus couverte (3 904 émetteurs), et c'est
 * sur elle que le tri par défaut a un sens. Les autres n'apparaissent que si
 * un filtre ou un tri les rend pertinentes — filtrer sur une donnée qu'on ne
 * voit pas serait absurde, mais afficher huit colonnes que personne n'a
 * demandées l'est tout autant.
 */
export const DEFAULT_DISCOVERY_COLUMNS = ['market_cap_usd'];

/** Clés de tri réellement acceptées par `/screener` — une clé inconnue rend 422. */
export const SORTABLE_KEYS = [
  // financial_metrics
  'roe',
  'roa',
  'net_margin',
  'operating_margin',
  'lt_debt_to_equity',
  'current_ratio',
  'revenue_cagr_3y',
  'revenue_cagr_5y',
  'net_income_cagr_3y',
  // discovery_metrics
  'market_cap_usd',
  'dividend_yield',
  'debt_to_market_cap',
  'piotroski',
  'altman_z2',
  'roic',
  'insider_buyers',
];

/**
 * Vocabulaire interdit : ces familles servent des coordonnées, pas des avis.
 *
 * **« recommandation » n'y est PAS, et c'est la même exception que le back.**
 * La notice servie avec les achats groupés d'initiés dit « ce n'est pas une
 * recommandation » : interdire le mot interdirait le démenti, et la phrase du
 * back est rendue verbatim. Le contrôle porte donc sur les verbes et les
 * qualificatifs — « acheter », « opportunité », « sous-évalué » — qui ne
 * peuvent apparaître que dans un jugement.
 *
 * La comparaison se fait par FRONTIÈRE DE MOT et non par sous-chaîne, pour la
 * même raison que `check:valuation` : « rachats » contient « achat », et
 * et « signaler » le contient en préfixe.
 */
export const FORBIDDEN_DISCOVERY_WORDS = [
  'acheter',
  'vendre',
  'recommandons',
  'conseil',
  'opportunité',
  'sous-évalué',
  'surévalué',
  'sous-évaluée',
  'surévaluée',
  'cher',
  'bon marché',
  'signal',
  'aubaine',
  'à éviter',
];
