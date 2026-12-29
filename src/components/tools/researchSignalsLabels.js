/**
 * Libellés du catalogue des signaux de la littérature
 * (`GET /api/v1/research/signals`, back P18).
 *
 * La preuve servie est celle de l'ARTICLE, à sa date. Les codes du catalogue
 * sont traduits mot pour mot et écrits à côté de leur traduction ; un code
 * inconnu reste tel quel. Les descriptions, catégories et textes de la fiche
 * restent en anglais, tels que publiés.
 */

export const RS_TITLE = 'Signaux publiés par la recherche';

export const RS_WHAT_IT_IS =
  'Des règles de sélection d’actions publiées dans des articles de recherche, avec ce que chaque article a mesuré sur sa propre période. Les placebos (règles sans effet attendu) sont listés avec les autres.';

export const RS_MEANING = {
  published_in_sample_evidence_at_publication_date_not_a_forecast:
    'Preuve publiée, mesurée sur la période de l’article à sa date de parution : ce n’est ni une prévision ni le rendement d’aujourd’hui.',
};

export const RS_COLUMNS_HELP =
  'Rendement : écart mensuel entre les actions achetées et les actions vendues à découvert, tel que l’article l’annonce. t : solidité statistique annoncée par l’article.';

export const RS_KINDS = { Predictor: 'Prédicteur', Placebo: 'Placebo', Drop: 'Écarté' };

/** Colonne « Predictability in OP » : la preuve dans l'article d'origine. */
export const RS_EVIDENCE = {
  '1_clear': 'nette',
  '2_likely': 'probable',
  '4_not': 'absente',
  indirect: 'indirecte',
  '9_drop': 'écartée',
};

/** Colonne « Signal Rep Quality » : la reproduction par les auteurs du catalogue. */
export const RS_QUALITY = {
  '1_good': 'bonne',
  '2_fair': 'correcte',
  '3_distant': 'éloignée',
  '4_lack_data': 'données manquantes',
  '9_drop': 'écartée',
};

export const RS_WEIGHTS = { EW: 'parts égales (EW)', VW: 'selon la taille en Bourse (VW)' };

export const RS_UNAVAILABLE = {
  catalogue_unreachable: 'Le catalogue ne répond pas pour l’instant. Réessayez plus tard.',
};

export const RS_NOT_PUBLISHED = 'non publié';
export const RS_NO_MATCH = 'Aucun signal ne correspond à ces filtres.';
/** Le choix grisé des signaux sans valeur pour ce champ (F171-5, Z2-12). */
export const rsUnfilledOption = (n) => `Non renseigné : ${n} ${n > 1 ? 'signaux' : 'signal'} (non filtrable)`;
export const RS_NO_SHEET = 'Ce signal n’est pas dans le catalogue.';
export const RS_FAILED = 'La requête n’a pas abouti. Réessayez dans un instant.';
export const RS_MALFORMED = 'Réponse illisible : la forme servie n’est pas celle attendue.';
export const RS_SHORT_QUERY = 'La recherche demande au moins deux caractères.';

export const FORBIDDEN_RS_WORDS = [
  'recommand',
  'opportunité',
  'prometteur',
  'meilleur',
  'fiable',
  'confirmé',
  'ça marche',
  'à suivre',
  'signal d’achat',
];
