// Libellés de l'accès propriétaire (D244, étape 2). Table séparée du rendu,
// comme toutes les autres familles du dépôt : un code inconnu ne rend rien
// plutôt qu'un identifiant machine.

export const ETAT_LABELS = {
  non_lu: 'ACCÈS …',
  injoignable: 'ACCÈS —',
  bloc_absent: 'ACCÈS ?',
  non_configure: 'ACCÈS OUVERT',
  verrouille: 'ACCÈS FERMÉ',
  ouvert: 'ACCÈS OK',
};

export const REFUS_LABELS = {
  mot_de_passe: 'Mot de passe refusé par le back.',
  trop_de_tentatives:
    'Trop de tentatives : le back refuse la saisie pendant un moment. Il nomme le délai ci-dessous quand il le sert.',
  non_configure:
    "Le back n'a pas d'identifiant propriétaire posé : il n'y a rien à quoi se connecter tant que la variable n'est pas en place.",
  jeton_absent:
    "Le back a accepté le mot de passe mais n'a pas servi de jeton : rien n'est gardé, et aucun en-tête ne partira.",
};

export const TITRES = {
  non_lu: 'Lecture de /api/v1/health en cours',
  bloc_absent:
    "Le back servi ne rend pas `access_control.owner_configured` : version déployée antérieure à l'étape 1 de D244.",
  non_configure:
    "Aucun identifiant propriétaire n'est posé côté back. Les routes personnelles — portefeuille, watchlist, fonds, halal — restent servies sans identifiant.",
  verrouille:
    "Un identifiant propriétaire est posé côté back et cet onglet n'en porte pas (ou le back l'a refusé).",
  ouvert: "Cet onglet porte un identifiant que le back reconnaît.",
};
