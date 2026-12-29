/**
 * LIBELLÉS DE LA CASE « ÉCARTER LES ACTIVITÉS EXCLUES » (F175, back lot 3-3c).
 *
 * Les clés sont celles que le back sert dans `activity_exclusion` : le nom de
 * la méthodologie (`msci`, `sp`) et les activités de ses tables (dix pour MSCI
 * Islamic, neuf pour S&P Shariah, relues dans `app/services/shariah_activities.py`
 * le 2026-12-29). Une clé inconnue s'écrit telle quelle : un code lisible vaut
 * mieux qu'une ligne muette, et une traduction devinée serait une citation
 * fausse d'une méthodologie publiée.
 */

/** Les deux méthodologies que la route accepte, dans l'ordre du back. */
export const METHODOLOGY_CHOICES = ['msci', 'sp'];

export const METHODOLOGY_LABELS = {
  msci: 'MSCI Islamic',
  sp: 'S&P Shariah',
};

export function methodologyLabel(code) {
  if (!code) return null;
  return METHODOLOGY_LABELS[code] ?? code;
}

export const ACTIVITY_LABELS = {
  // MSCI Islamic Index Series Methodology (pages 4-5)
  adult_entertainment: 'divertissement pour adultes',
  alcohol: 'alcool',
  cinema: 'cinéma',
  conventional_financial_services: 'services financiers conventionnels',
  defense_weapons: 'défense et armement',
  gambling_casino: 'jeux d’argent et casinos',
  hotels: 'hôtellerie',
  music: 'musique',
  pork: 'porc',
  tobacco: 'tabac',
  // S&P Shariah Indices Methodology (pages 6-7)
  advertising: 'publicité des activités exclues',
  financial_services: 'services financiers',
  gambling: 'jeux d’argent',
  gold_silver_deferred_trading: 'négoce à terme d’or et d’argent',
  music_pornography_adult_entertainment: 'musique, pornographie et divertissement pour adultes',
  recreational_cannabis: 'cannabis récréatif',
};

export function activityLabel(code) {
  if (!code) return null;
  return ACTIVITY_LABELS[code] ?? code;
}

/** Pourquoi une fiche n'a pas pu être lue — préfixes servis par `read_fiches`. */
export function unreadableReasonLabel(reason) {
  if (!reason) return null;
  if (reason === 'fiche_vide') return 'la fiche servie est vide';
  if (reason === 'yfinance_service_absent') return 'le service des fiches est absent';
  if (reason.startsWith('fiche_illisible:')) return 'la fiche n’a pas répondu';
  return reason;
}

export const EXCLUSION_CONTROL_LABEL = 'Écarter les activités exclues';

export const EXCLUSION_CONTROL_HINT =
  'Lit l’industrie de chaque ligne de la page et retire celles dont l’industrie entière est une activité exclue par la méthodologie choisie. La page servie peut donc être plus courte que demandée.';

/** Les quatre phrases que le back écrit dans `not_served`, mises en français. */
export const NOT_SERVED_SENTENCES = {
  overall_status:
    'Un libellé d’industrie classe une société ; il ne mesure ni la part du chiffre d’affaires (tolérance de 5 %), ni les ratios financiers, ni l’historique des revues, qui décident pour l’indice. Aucun n’est lu ici.',
  published_exceptions:
    'Les institutions financières islamiques (MSCI p. 4, S&P p. 6) et les hôtels des pays à majorité musulmane (MSCI p. 5, note 7) sont exemptés par les méthodologies. Un libellé ne permet pas de les distinguer : elles sont retirées avec les autres, et c’est pourquoi chaque ligne retirée est nommée.',
  kept_rows:
    'Une ligne gardée n’en devient pas conforme : son industrie ne nomme aucune activité exclue en entier, ou en nomme une parmi d’autres, ou n’a pas pu être lue.',
  beyond_the_page:
    'Seules les lignes de cette page sont vérifiées ; le total affiché est celui de la source AVANT la vérification.',
};
