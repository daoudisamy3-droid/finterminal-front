/** Raisons servies par le back quand l'élan 3 mois contre 12 n'est pas calculé. */
export const MOMENTUM_REASONS = {
  month_missing_in_window: 'Un mois manque dans la fenêtre : aucune moyenne n’est calculée.',
  fewer_than_13_months: 'Moins de 13 mois servis : aucune moyenne n’est calculée.',
  non_positive_level: 'Un niveau nul ou négatif dans la fenêtre : aucune moyenne n’est calculée.',
};
