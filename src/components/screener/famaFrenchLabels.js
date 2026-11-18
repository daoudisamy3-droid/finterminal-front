// Phrases du classement Fama-French à 48 industries (R62-2, back `#387`).
//
// Les LIBELLÉS des industries ne sont pas ici : ils sont servis par
// `/screener/options` (`ff48_industries`), tels que la table de K. R. French
// les publie, en anglais. Aucune traduction n'est mesurée, et la valeur
// envoyée au filtre doit rester le code de la source.

export const FF48_TITLE = 'Industrie Fama-French (48)';

export const FF48_HINT =
  'Les codes SIC de la SEC rangés en 48 industries par la table publiée de ' +
  'Kenneth R. French. Libellés laissés en anglais, tels que publiés. C’est un ' +
  'troisième classement, à côté du secteur et de la division SIC : aucun ne ' +
  'remplace les autres, et ils ne s’accordent pas toujours.';

export const FF48_COUNT_NOTE =
  'Le nombre entre parenthèses compte toute la base, avant le périmètre par ' +
  'défaut et les autres filtres : le total affiché après filtrage peut être ' +
  'plus petit.';

export const FF48_ALL_OPTION = 'Toutes les industries';

export const FF48_COLUMN = 'Industrie FF48';

export const FF48_COLUMN_TITLE =
  'Industrie Fama-French à 48, dérivée du code SIC par la table publiée de K. R. French';

// Pourquoi une ligne n'a pas d'industrie. Trois cas, trois phrases : aucun
// n'est « autre » ni l'industrie voisine.
export const FF48_REASONS = {
  no_sic: 'aucun code SIC servi pour cette ligne : pas d’industrie à dériver',
  unclassified:
    'code SIC hors des industries nommées de la table (aucune plage, ou le ' +
    'fourre-tout « Other » de la source, qui n’est jamais servi comme une industrie)',
  not_served: 'classement Fama-French non servi par cette version du serveur',
};

export const FF48_NOT_SERVED =
  'Le serveur ne sert pas encore le classement Fama-French : le filtre n’est pas proposé.';

export const FF48_SOURCE_PREFIX = 'Source :';
export const FF48_READ_ON_PREFIX = 'table lue le';
