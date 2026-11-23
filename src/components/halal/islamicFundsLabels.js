/**
 * Libellés du bloc « Présence dans les fonds islamiques US » (R14-2), sur
 * `GET /ticker/{s}/islamic-funds` (back #507, corrigé par #510).
 *
 * Une clé du back absente de ces tables n'est jamais traduite au hasard : son
 * code reste affiché tel quel, sans phrase inventée.
 */

export const ISLAMIC_FUNDS_TITLE = 'Présence dans les fonds islamiques US';

/** Le sens servi (`meaning`). Une présence ne certifie rien. */
export const ISLAMIC_FUNDS_MEANINGS = {
  held_by_the_fund_at_its_report_date_not_a_compliance_verdict:
    'Détenu ou non par chaque fonds à la date de son dernier rapport public : un signal, jamais un verdict de conformité. Un fonds ne détient pas tout ce qu’il pourrait détenir, et une présence ne certifie rien.',
};

/** D'où vient l'ISIN rapproché (`isin_source`). */
export const ISIN_SOURCES = {
  fmp_profile: 'profil de la société (FMP)',
  portfolio_entry: 'saisi dans le portefeuille',
};

/** Pourquoi aucun ISIN n'est rapproché (`isin_unavailable_reason`), en tête du bloc. */
export const ISIN_REASONS = {
  isin_unknown: 'Aucun ISIN sûr pour ce titre : ni le profil de la société ni le portefeuille n’en donnent un. Rien n’est rapproché.',
  isin_conflict:
    'Deux ISIN différents pour ce titre (profil de la société et saisie du portefeuille, ou deux saisies) : rien n’est rapproché, rien n’est deviné.',
  portfolio_store_unreachable:
    'Le profil de la société ne donne pas d’ISIN et la base du portefeuille ne répond pas : rien n’est rapproché.',
};

/** Pourquoi la présence d'une ligne est inconnue (`held_unavailable_reason`). */
export const ROW_REASONS = {
  no_public_nport: 'Aucun rapport public trouvé parmi les derniers dépôts lus.',
  document_unreadable: 'Rapport illisible (forme inattendue) : présence inconnue.',
  no_equities: 'Fonds de sukuk, sans action : rien à rapprocher.',
  isin_unknown: 'ISIN inconnu : non rapproché.',
  isin_conflict: 'ISIN en conflit : non rapproché.',
  portfolio_store_unreachable: 'ISIN non lu : non rapproché.',
};

/** Unité de `balance` dans le N-PORT (`units`). */
export const UNITS = {
  NS: 'actions',
};

export const HELD_LABEL = 'Détenu';
export const NOT_HELD_LABEL = (date) => `Non détenu au rapport du ${date}`;
export const STALE_NOTE = (days) => `Rapport signalé ancien par le serveur (${days} j).`;
export const UNKNOWN_CODE = 'Valeur non reconnue :';
export const LINK_TEXT = 'Dépôt SEC';
export const REPORT_NOTE =
  'Lu sur le dernier rapport trimestriel de portefeuille (N-PORT) que chaque fonds dépose à la SEC. Il a un trimestre de retard par construction : il dit ce que le fonds détenait à sa date, pas aujourd’hui.';
export const MATCH_NOTE = 'Rapprochement par ISIN seul, jamais par le nom ni le symbole.';
export const CERTIFIER_NOTE =
  'Le statut charia se vérifie chez le certificateur : ce bloc ne remplace pas la carte « Statut de conformité » au-dessus.';
export const UNRESOLVED_LABEL = 'Symboles de fonds que la SEC ne résout pas';
export const FAILED_REASON =
  'La SEC n’a pas répondu : la présence dans les fonds n’est pas affichée. Une panne ne se lit jamais « non détenu ». Réessaie plus tard.';
export const MALFORMED_REASON = 'Réponse du serveur sans liste de fonds : rien n’est affiché.';

/**
 * Mots qui ne doivent apparaître dans aucun des trois fichiers du bloc (hors
 * commentaires) : ce bloc constate une présence, il ne juge ni le titre ni le
 * fonds. Le sens servi nie le verdict (« jamais un verdict de conformité ») :
 * c'est pourquoi « conformité » seul n'y figure pas, ses formes affirmatives si.
 */
export const FORBIDDEN_ISLAMIC_FUNDS_WORDS = [
  'non conforme',
  'non-conforme',
  'est conforme',
  'certifié',
  'approuvé',
  'validé',
  'autorisé',
  'interdit',
  'recommand',
  'acheter',
  'vendre',
  'feu vert',
  'sans risque',
  'excellent',
];
