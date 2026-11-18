// Libellés du profil de volume (F15). La méthode est dite avant tout chiffre :
// le profil est estimé ici, sur des bougies quotidiennes.
export const PROFILE_LABELS = {
  title: 'Profil de volume',
  toggle: 'Profil vol.',
  method:
    'Estimation : le volume de chaque séance est réparti à parts égales entre son plus bas et son plus haut. La source ne sert pas les échanges prix par prix.',
  adjustmentDividends:
    'Prix ajustés des dividendes par la source : sur les séances anciennes, le volume est placé au prix ajusté, pas au prix auquel il s’est échangé.',
  adjustmentAbsent: 'Règle d’ajustement des prix non servie : la base des prix du profil n’est pas connue.',
  adjustmentUnknown: 'Règle d’ajustement des prix servie sous un code inconnu :',
  empty: 'Profil de volume indisponible : aucune séance avec un volume servi dans la fenêtre.',
};
