/**
 * Libellés de la section « Primary dealers » de la page Macro —
 * `/macro/primary-dealers/positions` (back `#365`). Table-driven comme
 * `gdpnowLabels.js` : un code servi inconnu ne reçoit AUCUNE phrase inventée,
 * il reste affiché tel quel.
 *
 * Les libellés des 19 lignes sont SERVIS en français par le back (`label`) :
 * ils ne sont pas recopiés ici, une seule description par ligne.
 */

/** Raisons de la réponse entière (`data: null`, `source: "none"`). */
export const PD_UNAVAILABLE = {
  nyfed_unreachable: 'La NY Fed n’a répondu sur aucune des 19 séries : rien n’est affiché plutôt que des zéros.',
  client_missing: 'Le client NY Fed n’est pas monté côté serveur : la section ne peut rien lire.',
};

/** Raisons d'une ligne `unavailable`. */
export const PD_LINE_UNAVAILABLE = {
  series_unreachable: 'Série non lue : la NY Fed n’a pas répondu pour cette ligne.',
  no_numeric_value_in_break: 'Aucune valeur numérique publiée depuis le 03/07/2024.',
};

/** Les deux groupes servis, dans l'ordre servi. */
export const PD_GROUP_LABEL = {
  treasury: 'Bons et obligations du Trésor américain',
  other: 'Autres titres',
};

/**
 * Statut de l'identité « total = somme des quinze composantes », revérifiée
 * par le back sur la semaine servie. Trois états, aucun n'est lu comme un autre.
 */
export const PD_IDENTITY_LABEL = {
  holds: 'Le total égale la somme de ses quinze composantes cette semaine',
  broken: 'Le total ne se décompose PAS en ses quinze composantes cette semaine',
  not_checkable: 'Décomposition du total non vérifiable cette semaine',
};

/** La publication : rythme écrit par la NY Fed, rappelé sous chaque lecture. */
export const PD_CADENCE = 'Positions arrêtées le mercredi, publiées le jeudi de la semaine suivante.';

/** Ce que mesure un centile, dit une fois en tête de tableau. */
export const PD_PERCENTILE_MEANING =
  'Centile : part des semaines de la fenêtre où la position nette était inférieure ou égale à celle servie (100 = plus haute de la fenêtre). Une position dans un historique, rien de plus.';

/**
 * Mots que la section ne doit jamais porter. Une position de teneur de marché
 * n'est pas un pari directionnel et ne se lit pas comme un signal.
 * `check:macro-primary-dealers` les cherche par frontière de mot, dans les
 * trois fichiers ET dans les textes servis.
 */
export const FORBIDDEN_PD_WORDS = [
  'signal',
  'haussier',
  'baissier',
  'extrême',
  'surachat',
  'survente',
  'pari',
  'acheter',
  'vendre',
  'alerte',
  'danger',
  'inquiétant',
  'rassurant',
  'favorable',
  'défavorable',
  'tension',
  'capitulation',
  'excès',
  'record',
  'anormal',
];
