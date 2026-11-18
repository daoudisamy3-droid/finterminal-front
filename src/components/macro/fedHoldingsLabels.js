/**
 * Libellés de la section « Titres détenus par la Fed (SOMA) » de la page Macro
 * — `/macro/soma/holdings` (back `#386`). Table-driven comme
 * `primaryDealersLabels.js` : un code servi inconnu ne reçoit AUCUNE phrase
 * inventée, il reste affiché tel quel.
 *
 * Les libellés des sept postes, du total et des cinq tranches sont SERVIS en
 * français par le back (`label`) : ils ne sont pas recopiés ici.
 */

/** Raisons de la réponse entière (`data: null`, `source: "none"`). */
export const SOMA_UNAVAILABLE = {
  nyfed_unreachable: 'La NY Fed n’a pas servi le résumé du portefeuille : rien n’est affiché plutôt que des zéros.',
  client_missing: 'Le client NY Fed n’est pas monté côté serveur : la section ne peut rien lire.',
};

/** Raison d'un poste sans valeur à la date servie. */
export const SOMA_LINE_UNAVAILABLE = {
  non_numeric_value: 'Valeur publiée non numérique à cette date.',
};

/**
 * Statut de l'identité « total = somme des sept postes », revérifiée par le
 * back sur la date servie. Trois états, aucun n'est lu comme un autre.
 */
export const SOMA_IDENTITY_LABEL = {
  holds: 'Le total égale la somme de ses sept postes à cette date',
  broken: 'Le total ne se décompose PAS en ses sept postes à cette date',
  not_checkable: 'Décomposition du total non vérifiable à cette date',
};

/** Pourquoi le profil d'échéances n'est pas servi. */
export const SOMA_PROFILE_UNAVAILABLE = {
  detail_unreachable: 'Le détail ligne à ligne du Trésor n’a pas été lu : pas de profil d’échéances.',
  detail_date_mismatch: 'Le détail ligne à ligne n’est pas arrêté à la même date que le résumé : pas de profil d’échéances.',
  unknown_security_type: 'Le détail porte un type de titre inconnu : pas de profil d’échéances.',
  non_numeric_detail: 'Des lignes du détail n’ont ni montant ni échéance lisibles : pas de profil d’échéances.',
  detail_does_not_reconcile:
    'Le détail ligne à ligne ne se rapproche pas du résumé, poste par poste, à la tolérance servie : pas de profil d’échéances.',
};

/** La publication : rythme écrit par la NY Fed, rappelé sous chaque lecture. */
export const SOMA_CADENCE = 'Portefeuille arrêté le mercredi, publié le jeudi.';

/** L'unité d'affichage, dite une fois : les montants sont SERVIS en dollars. */
export const SOMA_DISPLAY_UNIT =
  'Montants servis en dollars, affichés en milliards de dollars (Md$) ; le montant exact au dollar est au survol.';

/**
 * Mots que la section ne doit jamais porter. Un portefeuille de banque
 * centrale est un stock publié, pas une politique à commenter ni un signal.
 * `check:macro-fed-holdings` les cherche par frontière de mot, dans les trois
 * fichiers ET dans les textes servis.
 */
export const FORBIDDEN_SOMA_WORDS = [
  'signal',
  'haussier',
  'baissier',
  'resserrement',
  'assouplissement',
  'acheter',
  'vendre',
  'alerte',
  'danger',
  'inquiétant',
  'rassurant',
  'favorable',
  'défavorable',
  'tension',
  'excès',
  'record',
  'anormal',
  'prévision',
];
