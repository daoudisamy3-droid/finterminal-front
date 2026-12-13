/** Douze industries pendant les récessions (back #1089, F130) : codes traduits. */

export const WINDOW_LABELS = {
  six_months: 'Six premiers mois',
  full: 'Récession entière',
};

export const VARIANT_LABELS = {
  market_subtracted: 'Marché retranché',
  market_model: 'Modèle de marché',
};

export const SOURCE_REASONS = {
  french_not_configured: 'La lecture de la bibliothèque de French n’est pas configurée sur le serveur.',
  fred_not_configured: 'La lecture des dates de récession (FRED) n’est pas configurée sur le serveur.',
  fred_unreachable: 'FRED ne répond pas : les dates de récession manquent.',
  french_network_error: 'La bibliothèque de French ne répond pas pour le moment.',
  french_file_unexpected_shape: 'Le fichier de French n’a pas la forme attendue : rien n’est calculé dessus.',
};

export const NOT_MEASURED_REASONS = {
  insufficient_estimation_window: 'pas assez de mois avant pour estimer la sensibilité',
  recession_not_over: 'récession pas terminée',
  window_not_complete: 'fenêtre pas encore écoulée',
  after_last_return: 'postérieure au dernier rendement connu',
};

export const SUMMARY_REASONS = {
  fewer_than_four_recessions: 'Moins de quatre récessions mesurées.',
};

export const LINE_REASONS = {
  missing_return: 'rendement manquant',
};
