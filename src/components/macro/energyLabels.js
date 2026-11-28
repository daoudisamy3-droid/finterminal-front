/**
 * Libellés de l'énergie EIA — table-driven, comme `extendedLabels.js`,
 * `markets/labels.js` et `smart-money/labels.js`.
 *
 * MÊME NUANCE QUE LA MACRO ÉTENDUE : le back sert lui-même un `label` FRANÇAIS
 * par série et par région. La règle « une clé inconnue ne rend rien » existe
 * pour ne jamais laisser fuir un identifiant machine à l'écran ; ici le back en
 * fournit la traduction, donc une clé inconnue se rend SANS fuite en reprenant
 * son `label` servi.
 *
 * D'où la cascade : libellé court local (pour les tuiles) → `label` servi →
 * rien. Le libellé servi reste en `title` : il dit la mesure exacte là où le
 * libellé court dit seulement de quoi on parle.
 *
 * Contrats back : `finterminal-back/docs/eia-energy.md`.
 */

/* ------------------------------------------------------------------ pétrole */

/**
 * Libellés courts des dix séries du rapport pétrole.
 *
 * `crude_cushing` et `crude_spr` portent leur RAISON D'ÊTRE dans le libellé,
 * parce que sans elle les deux lignes se lisent comme des stocks de plus :
 * Cushing est le point de livraison du WTI (c'est là que se forme la base du
 * contrat), et la SPR est une décision politique. Les deux sont servies à part
 * et ne s'additionnent jamais au commercial.
 */
export const PETROLEUM_SHORT_LABELS = {
  crude_commercial: 'Brut commercial (hors SPR)',
  crude_cushing: 'Cushing — livraison du WTI',
  gasoline: 'Essence',
  distillate: 'Distillats',
  crude_spr: 'Réserve stratégique (SPR)',
  total_ex_spr: 'Total brut et produits (hors SPR)',
  domestic_production: 'Production domestique',
  crude_net_imports: 'Importations nettes de brut',
  net_imports_total: 'Importations nettes (brut et produits)',
  refinery_utilization: 'Utilisation des raffineries',
};

/**
 * L'ordre d'affichage, par bloc servi.
 *
 * `crude_cushing` est DEUXIÈME et pas enterré au milieu : c'est le point de
 * livraison du WTI, donc la ligne que le back a servie à part pour qu'elle soit
 * mise en avant. La SPR ferme la liste, après le total hors SPR, pour que
 * l'œil ne la lise pas dans la même colonne que le commercial.
 */
export const PETROLEUM_BLOCK_ORDER = {
  stocks: ['crude_commercial', 'crude_cushing', 'gasoline', 'distillate', 'total_ex_spr', 'crude_spr'],
  supply: ['domestic_production', 'crude_net_imports', 'net_imports_total'],
  refining: ['refinery_utilization'],
};

export const PETROLEUM_BLOCK_TITLES = {
  stocks: 'Stocks',
  supply: 'Offre — production et importations nettes',
  refining: 'Raffinage',
  seasonal: 'Écart à la moyenne 5 ans',
};

/**
 * LES SÉRIES QUI NE S'ADDITIONNENT JAMAIS, et pourquoi.
 *
 * Affiché sous le bloc `stocks`, pas seulement écrit en commentaire : la SPR et
 * le commercial sont deux natures de stock (une décision publique et un stock
 * de marché), et `total_ex_spr` est déjà un total. Trois lignes côte à côte
 * dans une même colonne invitent à la somme ; la note est ce qui l'empêche.
 */
export const PETROLEUM_NO_SUM_NOTE =
  'La réserve stratégique (SPR) est une décision publique, pas un flux de marché : elle est servie à part et ne ' +
  's’ajoute jamais au brut commercial. « Total brut et produits » est déjà un total, hors SPR.';

/* ---------------------------------------------------------------------- gaz */

/** Régions du rapport gaz. Le back sert déjà `label` ET `eia_label`. */
export const GAS_REGION_SHORT_LABELS = {
  east: 'Est',
  midwest: 'Midwest',
  mountain: 'Rocheuses',
  pacific: 'Pacifique',
  south_central: 'Centre-Sud',
  south_central_salt: 'Centre-Sud — cavités salines',
  south_central_nonsalt: 'Centre-Sud — hors salines',
  lower_48: '48 États contigus',
};

/**
 * Les cinq régions qui composent le total des 48 États contigus.
 *
 * Servent à vérifier, pas à sommer : `check:energy` contrôle que leur somme
 * vaut bien `lower_48` (3 298 Bcf mesurés au 2026-09-17) et l'écran ne les
 * additionne jamais — il sert le total que l'EIA publie.
 */
export const GAS_TOP_LEVEL_REGIONS = ['east', 'midwest', 'mountain', 'pacific', 'south_central'];

/** Les deux composantes du Centre-Sud. Leur somme EST `south_central`. */
export const GAS_SOUTH_CENTRAL_COMPONENTS = ['south_central_salt', 'south_central_nonsalt'];

export const GAS_TOTAL_REGION = 'lower_48';

/**
 * LA SOMME INTERDITE, DITE À L'ÉCRAN.
 *
 * Mesuré au 2026-09-17 : `south_central_salt` (222) + `south_central_nonsalt`
 * (817) = `south_central` (1 039) EXACTEMENT, et les cinq régions de premier
 * niveau (795 + 934 + 241 + 289 + 1 039) = `lower_48` (3 298) EXACTEMENT. Le
 * back sert donc huit lignes dont trois sont des totaux de trois autres. Une
 * grille de huit tuiles sans cette note invite à un total de 6 635 Bcf, soit
 * le double du stock réel.
 */
export const GAS_NO_SUM_NOTE =
  'Les cavités salines et le hors-salines sont les deux COMPOSANTES du Centre-Sud, pas des régions de plus ; et les ' +
  'cinq régions de premier niveau composent le total des 48 États contigus. Ne jamais additionner une composante ' +
  'avec son total.';

/* ------------------------------------------------- raisons d'indisponibilité */

/**
 * `eia_key_missing` est une CONFIGURATION ABSENTE, pas une panne.
 *
 * Le back nomme la variable à poser et l'URL d'inscription ; on les reprend
 * telles quelles plutôt que de réécrire « source indisponible », qui enverrait
 * retenter quelque chose qui ne changera jamais tout seul. Le jour où la clé
 * est posée, le bloc se remplit sans autre modification du front : la section
 * lit `status` et rend les séries servies, quelles qu'elles soient.
 */
export const ENERGY_UNAVAILABLE_REASONS = {
  eia_key_missing: 'En attente d’une clé EIA — ce n’est pas une panne.',
  series_unreachable: 'Série non servie par l’API v2 de l’EIA.',
  row_not_found: 'Ligne absente du tableau publié cette semaine.',
  insufficient_history: 'Historique trop court pour une moyenne sur 5 ans.',
  current_value_missing: 'Valeur de la semaine absente du rapport.',
  negative_base: 'Base négative : le pourcentage se lirait à l’envers.',
};

/**
 * `negative_base` — LA RAISON LA PLUS IMPORTANTE DE CETTE TABLE.
 *
 * Les importations nettes valent −3 740 kb/j : les États-Unis exportent net.
 * Passer de −3 759 à −3 740, c'est exporter MOINS, et le quotient sort à
 * −0,5 %, qui se lit comme une baisse. Le back met donc `null` sur le
 * pourcentage avec cette raison, et sert la variation ABSOLUE (+19), qui est
 * juste. C'est la même forme de faux que le ROE sur fonds propres négatifs,
 * où deux signes se compensent — et l'EIA met elle-même un tiret dans cette
 * colonne.
 */
export const NEGATIVE_BASE_EXPLANATION =
  'Le niveau est négatif (les États-Unis exportent net) : un pourcentage de variation s’y lirait à l’envers. La ' +
  'variation est donc donnée en valeur absolue, dans l’unité de la série.';

/**
 * AUCUN VERDICT, AUCUN VOCABULAIRE.
 *
 * Le positionnement CFTC est un quatrième vocabulaire de mesure, après le flux
 * d'initiés, la breadth 13F et le short interest. LES STOCKS EIA N'EN SONT PAS
 * UN CINQUIÈME : ils n'ont aucun vocabulaire, parce qu'ils ne rendent aucun
 * verdict. Un niveau de stocks n'est pas un avis sur EOG.
 *
 * `check:energy` greppe cette liste dans les libellés de ce fichier ET dans les
 * deux composants de section, comme `check:macro-extended` le fait pour le
 * positionnement. Le vocabulaire de PRÉVISION y est aussi : le back écarte le
 * Short-Term Energy Outlook et verrouille par test l'absence de ces mots dans
 * ses payloads — les afficher côté front annulerait la décision.
 */
export const FORBIDDEN_ENERGY_WORDS = [
  'signal',
  'extrême',
  'extreme',
  'haussier',
  'baissier',
  'surachat',
  'survente',
  'squeeze',
  'opportunité',
  'alerte',
  'prévision',
  'prevision',
  'forecast',
  'projection',
  'outlook',
  'steo',
];

export function petroleumShortLabel(key) {
  return PETROLEUM_SHORT_LABELS[key] ?? null;
}

export function gasRegionShortLabel(key) {
  return GAS_REGION_SHORT_LABELS[key] ?? null;
}

export function energyReasonLabel(reason) {
  return ENERGY_UNAVAILABLE_REASONS[reason] ?? null;
}

export function petroleumBlockTitle(block) {
  return PETROLEUM_BLOCK_TITLES[block] ?? null;
}
