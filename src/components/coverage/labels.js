// Libellés de la PROVENANCE et de la COUVERTURE — table, jamais en ligne.
//
// Vocabulaire fermé du back `feat/non-us-coverage`
// (`finterminal-back/docs/non-us-coverage.md`, mesures dans
// `docs/phase0/non-us-coverage.md`). Une clé inconnue rend `null` : l'écran
// affiche alors la phrase du serveur ou rien, jamais le code machine.
//
// ## Pourquoi un sous-arbre à part
//
// Quatre surfaces lisent ces mêmes champs — Fondamentaux, Qualité,
// Valorisation et le Screener. `source_kind`, `taxonomy` et
// `currency_basis.relation` y ont un sens unique, et le recopier par surface
// les ferait diverger au premier ajout, comme l'ont fait les treize ternaires
// de devise que `format.js` a fini par absorber.

// --- D'où vient le chiffre --------------------------------------------------------

// `source` de l'enveloppe : la source qui a RÉELLEMENT répondu.
export const SOURCE_LABELS = {
  edgar: 'SEC EDGAR',
  yfinance: 'Yahoo Finance',
  fmp: 'Financial Modeling Prep',
};

export function sourceLabel(code) {
  if (!code) return null;
  return SOURCE_LABELS[code] ?? null;
}

// `source_kind` : la NATURE du chemin, et non son fournisseur. Absent sur le
// chemin SEC — c'est ce qui distingue les deux, et le front ne l'invente pas.
export const SOURCE_KIND_LABELS = {
  yahoo_normalised_statements: 'états annuels normalisés',
};

export function sourceKindLabel(code) {
  if (!code) return null;
  return SOURCE_KIND_LABELS[code] ?? null;
}

// `taxonomy`. `yfinance-normalised` n'est ni `us-gaap` ni `ifrs-full`, et le
// back l'a nommée ainsi exprès : prétendre le contraire ferait croire qu'un tag
// XBRL est derrière chaque chiffre.
export const TAXONOMY_LABELS = {
  'us-gaap': 'US GAAP',
  'ifrs-full': 'IFRS',
  'yfinance-normalised': 'états normalisés (hors taxonomie XBRL)',
};

export function coverageTaxonomyLabel(code) {
  if (!code) return null;
  return TAXONOMY_LABELS[code] ?? null;
}

// --- Les deux profondeurs ---------------------------------------------------------

/**
 * Seuil de la DISTRIBUTION, repris du back : une bande de multiples, un
 * quartile ou un percentile se calculent sur DIX exercices au moins. En dessous
 * ce n'est pas une distribution, c'est une poignée de points — et c'est
 * exactement la raison pour laquelle cinq familles de valorisation restent
 * fermées hors US.
 */
export const MIN_YEARS_FOR_DISTRIBUTION = 10;

export const DEPTH_REGIMES = {
  // Assez d'exercices pour une distribution.
  distribution: {
    label: 'profondeur longue',
    sentence:
      'Assez d’exercices pour une distribution : quartiles, percentiles et bandes de multiples sont calculables.',
  },
  // 4 à 5 exercices : un ratio, une croissance, et rien de distributionnel.
  ratios_only: {
    label: 'profondeur courte',
    sentence:
      'Un ratio et une croissance se lisent sur cette profondeur ; un percentile, un quartile ou une bande de multiples, non — quelques points ne font pas une distribution. C’est la même série lue autrement, pas la même lecture qu’un titre américain à vingt exercices.',
  },
};

export function depthRegimeLabel(regime) {
  if (!regime) return null;
  return DEPTH_REGIMES[regime]?.label ?? null;
}

export function depthRegimeSentence(regime) {
  if (!regime) return null;
  return DEPTH_REGIMES[regime]?.sentence ?? null;
}

// --- Les quatre relations de devise -----------------------------------------------

/**
 * `currency_basis.relation`, mesuré sur 46 cotations par le back : `same` 21,
 * `minor_unit` 13, `fx_needed` 12, `unknown` 1.
 *
 * **`minor_unit` est le piège à 100.** C'est la MÊME devise dans une autre
 * unité — GBp face à GBP, ZAc face à ZAR, ILA face à ILS. Le confondre avec
 * `fx_needed` refuserait un rapport parfaitement calculable ; l'ignorer rendrait
 * tout multiple faux d'un facteur cent. Aucune conversion n'est faite ici, et
 * `fx_needed` n'est pas un incident : la paire manquante est NOMMÉE pour que le
 * lecteur sache ce qui lui manque.
 */
export const CURRENCY_RELATIONS = {
  same: {
    label: 'même devise',
    sentence: 'Le cours et les comptes sont dans la même devise : rien à rapprocher.',
  },
  minor_unit: {
    label: 'même devise, autre unité',
    sentence:
      'Le cours est coté dans la SOUS-UNITÉ de la devise des comptes — la même monnaie, pas un change. Rapprocher un cours et un montant publié demande le facteur ci-contre, et rien d’autre.',
  },
  fx_needed: {
    label: 'change nécessaire',
    sentence:
      'Le cours et les comptes sont dans deux devises distinctes. Aucune conversion n’est faite ici — la paire à appliquer est nommée, à l’appelant de décider du taux et de sa date.',
  },
  unknown: {
    label: 'relation inconnue',
    sentence:
      'La source ne sert pas l’une des deux devises : la relation entre le cours et les comptes ne peut pas être établie.',
  },
};

export function currencyRelationLabel(relation) {
  if (!relation) return null;
  return CURRENCY_RELATIONS[relation]?.label ?? null;
}

export function currencyRelationSentence(relation) {
  if (!relation) return null;
  return CURRENCY_RELATIONS[relation]?.sentence ?? null;
}

/**
 * Nom de la sous-unité, pour les quatre devises que le back liste comme
 * mineures. Lire « 7 327 GBp » sans savoir que ce sont des pence est la moitié
 * du piège ; `MINOR_UNIT_CURRENCIES` de `format.js` reste la liste de
 * référence, celle-ci ne fait que la nommer en français.
 */
export const MINOR_UNIT_NAMES = {
  GBp: 'pence',
  GBX: 'pence',
  ZAc: 'cents sud-africains',
  ILA: 'agorot',
};

export function minorUnitName(code) {
  if (!code) return null;
  return MINOR_UNIT_NAMES[code] ?? null;
}

// --- Les deux univers du screener -------------------------------------------------

// `financial_filters.universe`. Les filtres CATÉGORIELS couvrent le monde, les
// bornes FINANCIÈRES non, et sans le dire un zéro se lisait comme un verdict.
export const SCREENER_UNIVERSES = {
  sec_xbrl_filers_us: 'déposants XBRL à la SEC (émetteurs américains)',
  cvm_dfp_filers_br: 'déposants DFP à la CVM (émetteurs brésiliens)',
};

/**
 * Le libellé de l'univers réellement couvert par les bornes financières.
 *
 * **On lit la LISTE `universes`, pas le code composé.** Le back sert les deux :
 * `universe` vaut `sec_xbrl_filers_us_and_cvm_dfp_filers_br` et `universes` vaut
 * `['sec_xbrl_filers_us', 'cvm_dfp_filers_br']`. Épingler le code composé
 * obligerait à ajouter une clé à CHAQUE source ajoutée, et le nombre de
 * combinaisons croît plus vite que le nombre de sources : au troisième pays,
 * l'écran réafficherait un code brut. La liste, elle, se compose toute seule.
 *
 * Un code inconnu n'est pas masqué : il est rendu tel quel. Un code machine est
 * moins lisible qu'une phrase, mais il n'est pas FAUX — c'est la règle
 * `ECB_MAIN_RATE` du dépôt, où une donnée juste sous une étiquette brute vaut
 * mieux qu'une étiquette confortable sur la mauvaise donnée.
 */
export function screenerUniverseLabel(code, codes = null) {
  const list = Array.isArray(codes) && codes.length > 0 ? codes : code ? [code] : [];
  if (list.length === 0) return null;
  const parts = list.map((c) => SCREENER_UNIVERSES[c] ?? c);
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(', ')} et ${parts[parts.length - 1]}`;
}

// --- Mots interdits ---------------------------------------------------------------

// Une non-couverture n'est ni un incident, ni un défaut du titre, et ce chantier
// ne doit pas non plus laisser entendre qu'un titre hors US est mal servi.
// `scripts/check-non-us.mjs` verrouille leur absence des tables et des
// composants de ce sous-arbre.
// `incident` n'y est PAS, et c'est délibéré : c'est le mot retenu pour dire
// « rien à réessayer ici ». Ce qui est interdit, c'est le vocabulaire de la
// PANNE — un refus de couverture ne se réessaie pas — et celui du DÉFAUT, qui
// ferait lire une limite de source comme un reproche au titre.
export const FORBIDDEN_COVERAGE_WORDS = [
  'panne',
  'erreur',
  'échec',
  'indisponible',
  'défaillan',
  'mauvais',
  'inférieur',
  'dégradé',
];
