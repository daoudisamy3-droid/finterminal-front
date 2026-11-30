// Libellés du pont de performance (F44). Une clé inconnue n'a pas de libellé
// inventé : le tableau se refuse (étape) ou garde le code (raison).

/** Étape servie dans `order` → libellé et clé du TWR après elle (`states_twr_pct`). */
export const BRIDGE_STEPS = {
  price_local_gross: {
    label: 'Cours seuls, en devise locale, frais non comptés',
    state: 'price_local_gross',
  },
  dividends: { label: '+ Dividendes', state: 'plus_dividends' },
  fx: { label: '+ Change', state: 'plus_fx' },
  fees: { label: '− Frais observés', state: 'net_of_fees' },
};

export const BRIDGE_FX_SOURCE =
  'Le TWR affiché et la marche de change utilisent les taux de change de fin de journée de Yahoo Finance.';

export const BRIDGE_REASONS = {
  bridge_curve_mismatch:
    'Le pont ne retrouve pas la courbe de valeur du portefeuille : il n’est pas servi plutôt que d’expliquer un autre chiffre.',
  bridge_does_not_close:
    'Le pont ne retombe pas sur le TWR affiché : il n’est pas servi plutôt que d’expliquer un autre chiffre.',
  bridge_inputs_unavailable:
    'Un cours ou un taux de change manque pour une ligne détenue : le pont n’invente aucune valeur.',
  fees_not_convertible:
    'Un ordre porte des frais sans taux de conversion en euros : le pont n’est pas servi.',
  ecb_rates_unavailable: 'Les taux de référence de la BCE n’ont pas répondu.',
  ecb_rates_incomplete: 'Les taux de référence de la BCE ne couvrent pas toute la période.',
};
