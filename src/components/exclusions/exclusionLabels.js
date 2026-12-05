/**
 * Libellés de la page Exclusions (`/exclusions*`).
 *
 * Même règle que les autres tables du dépôt : une clé inconnue du back ne rend
 * RIEN (`?? null` côté lecteur), jamais l'identifiant machine. Les MOTIFS
 * publiés (« Gambling », « CMIC-EO13959 ») ne sont PAS dans ces tables : ils
 * s'affichent mot pour mot, jamais traduits ni regroupés — deux sources qui
 * nomment différemment une chose ne mesurent pas forcément la même chose.
 */

export const EXCLUSIONS_PAGE_TITLE = 'Listes d’exclusion publiées';

/** Le bandeau qui empêche le seul contresens grave de la page. */
export const EXCLUSIONS_WHAT_IT_IS =
  'Une ligne ici dit qu’un nom figure sur une liste publiée par un tiers, avec la date de la liste et le lien vers la pièce. Ce n’est ni un avis du terminal sur la société, ni un statut de conformité religieuse : celui-ci se vérifie à la main, hors de cette page.';

/**
 * Noms courts des sept sources, pour les lignes de `/exclusions/check` et de
 * `/exclusions`, qui ne servent que la clé. Le libellé complet de chaque source
 * est SERVI par `/exclusions/sources` et s'affiche tel quel dans ce bloc-là.
 */
export const EXCLUSION_SOURCES = {
  afsc: 'AFSC Investigate',
  ohchr: 'ONU — base OHCHR des entreprises liées aux colonies',
  klp: 'KLP',
  ofac_ns_cmic: 'OFAC — complexe militaro-industriel chinois',
  un_sc: 'ONU — Conseil de sécurité',
  eu_fsf: 'Union européenne — liste consolidée',
  uk_fcdo: 'Royaume-Uni — FCDO',
};

/** Les sources ÉCARTÉES par le back ; leur motif est servi et s'affiche verbatim. */
export const REFUSED_SOURCES = {
  dbio: 'DBIO',
  gleif_isin_lei: 'GLEIF (correspondance ISIN ↔ LEI)',
  nbim: 'NBIM (fonds souverain norvégien)',
  nz_super_fund: 'NZ Super Fund',
  ofsi_csv: 'OFSI (ancien fichier du Trésor britannique)',
  opensanctions: 'OpenSanctions',
};

/**
 * Comment le nom de la liste a été relié au symbole, du plus fort au plus
 * faible. Les cinq ne se valent pas, et c'est pour ça qu'elles s'affichent.
 */
export const MATCH_METHODS = {
  isin_exact: 'même ISIN (identifiant d’instrument)',
  ticker_exact: 'même symbole que celui publié par la liste',
  name_exact: 'même nom',
  name_clean: 'même nom, forme juridique retirée',
  approx_human: 'nom proche, rapprochement confirmé à la main',
};

/** Les quatre issues du dernier passage. Jamais un booléen : elles s'opposent deux à deux. */
export const SOURCE_OUTCOMES = {
  written: 'liste changée, réécrite',
  unchanged: 'fichier inchangé depuis la lecture précédente',
  unreachable: 'source muette au dernier passage — la dernière liste lue reste servie',
  refused: 'fichier refusé : sa forme a changé et le terminal ne la devine pas — la dernière liste lue reste servie',
};

export const SOURCE_NEVER_READ = 'jamais lue : aucune liste de cette source n’est servie';

/** `/exclusions/check` quand le serveur ne sait pas dire quelles listes il a revérifiées. */
export const REVERIFICATION_NOT_SAID = 'Le serveur ne dit pas si chaque liste a été vérifiée récemment.';

/** Les refus des trois routes, toutes en 200. */
export const EXCLUSION_REFUSALS = {
  store_unreachable: {
    title: 'Base injoignable',
    detail:
      'Le serveur n’a pas pu ouvrir sa base. Ce n’est PAS une absence d’exclusion : aucune réponse n’a été donnée, et aucune ne doit être lue comme un « non ».',
  },
  no_rows: {
    title: 'Aucune liste encore lue',
    detail: 'La base a répondu, mais aucune source n’a encore été ingérée.',
  },
  unknown_source: {
    title: 'Aucune liste servie pour cette source',
    detail: 'Cette source n’a aucune liste lue : son tableau des sources dit pourquoi.',
  },
  no_symbol: {
    title: 'Aucun symbole à vérifier',
    detail: 'Saisis un ou plusieurs symboles, séparés par une virgule ou un espace.',
  },
};

export const EXCLUSION_STATES = {
  failed: {
    title: 'Lecture impossible',
    detail: 'Le serveur n’a pas répondu. Rien n’a été vérifié : ce n’est pas un « non ».',
  },
  malformed: {
    title: 'Réponse illisible',
    detail: 'La réponse ne porte pas la forme attendue. Rien n’est affiché plutôt qu’un résultat deviné.',
  },
};
