// Libellés du bloc « Repères du secteur et du pays » (F139).

export const INDUSTRY_TITLE = 'Repères du secteur et du pays';
export const INDUSTRY_SUBTITLE =
  'Moyennes publiées pour tout un secteur et pour un pays. Ce ne sont pas les chiffres de cette société.';
export const INDUSTRY_GAP_NOTE =
  'Le coût du capital calculé pour ce titre (bloc plus haut) utilise une autre prime et une autre date : un écart entre les deux n’est ni une erreur ni un signal.';
export const INDUSTRY_NAME_MATCH =
  'Société rapprochée par son nom (son symbole n’est pas celui de la liste de l’auteur).';
export const INDUSTRY_STALE = 'une publication plus récente a dû paraître depuis';
export const INDUSTRY_PERSONAL = 'Données réservées à ton usage personnel, à ne pas republier.';
export const INDUSTRY_UNREACHABLE = 'Repères non chargés (source ou serveur injoignable). Réessaie plus tard.';
export const INDUSTRY_MALFORMED = 'Réponse illisible : aucun repère affiché.';
export const INDUSTRY_UNKNOWN_REASON = 'Raison donnée par le serveur :';

export const INDUSTRY_REASONS = {
  symbol_not_in_author_list: 'Ce titre n’est pas dans la liste de sociétés de l’auteur.',
  symbol_holder_changed_since_author_list:
    'Ce symbole a changé de société depuis la liste de l’auteur : aucun secteur n’est rattaché.',
  not_meaningful_for_this_industry: 'sans objet pour ce secteur (banques et courtiers)',
  country_not_published: 'L’auteur ne publie pas de prime pour ce pays.',
};

export const REGION_LABELS = {
  us: 'sociétés des États-Unis',
  europe: 'sociétés d’Europe',
  global: 'sociétés du monde entier',
};
