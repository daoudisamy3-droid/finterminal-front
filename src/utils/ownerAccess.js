// Lecture de l'accès propriétaire — logique pure, D244 étape 2.
//
// La source est le bloc `access_control` de `GET /api/v1/health`, que l'étape 1
// a étendu avec deux booléens : `owner_configured` (le back a un identifiant
// posé) et `owner_authenticated` (CETTE requête en portait un valide). Le
// second est servi par requête, et l'intercepteur d'`api.js` joint déjà
// l'en-tête à l'appel de santé : il dit donc ce que le BACK pense du jeton,
// pas ce que le front en espère.
//
// AUCUNE REQUÊTE DE PLUS : le voyant lit la même requête `['service','health']`
// que `SVC` et `JEUX`.
//
// Trois règles tenues ici :
//   - les deux champs sont des TRI-ÉTATS (`=== true` / `=== false`) : un bloc
//     servi sans eux est une version de back antérieure, pas un « non ». La
//     doctrine du dépôt sur `null ≠ 0` appliquée à des booléens.
//   - un back injoignable ne se lit jamais « ouvert » ni « fermé ».
//   - l'état LOCAL (un jeton détenu) ne décide de rien quand le back parle :
//     c'est l'écart entre les deux qui est l'information (jeton détenu et
//     `owner_authenticated: false` = jeton refusé).

export function accesProprietaireView({ data, error, isPending }, jetonDetenu = false) {
  if (error) return { etat: 'injoignable', jetonDetenu, jetonRefuse: false, peutAgir: false };
  if (!data) {
    if (isPending) return { etat: 'non_lu', jetonDetenu, jetonRefuse: false, peutAgir: false };
    return { etat: 'injoignable', jetonDetenu, jetonRefuse: false, peutAgir: false };
  }

  const bloc = data.access_control;
  const configure = bloc?.owner_configured;
  const authentifie = bloc?.owner_authenticated;

  if (configure !== true && configure !== false) {
    // Le bloc existe peut-être (la clé partagée l'a toujours servi) mais pas
    // ces deux champs : on ne déduit rien de leur absence.
    return { etat: 'bloc_absent', jetonDetenu, jetonRefuse: false, peutAgir: jetonDetenu };
  }

  if (configure === false) {
    return { etat: 'non_configure', jetonDetenu, jetonRefuse: false, peutAgir: jetonDetenu };
  }

  if (authentifie === true) {
    return { etat: 'ouvert', jetonDetenu, jetonRefuse: false, peutAgir: true };
  }

  // Configuré et non authentifié. Si cet onglet porte un jeton, c'est que le
  // back l'a refusé — l'en-tête est parti, il est dans la requête de santé.
  return {
    etat: 'verrouille',
    jetonDetenu,
    jetonRefuse: jetonDetenu && authentifie === false,
    peutAgir: true,
  };
}

/** `true` quand l'état mérite la couleur d'accent (jamais une couleur de perte). */
export function etatEnAccent(etat) {
  return etat === 'non_configure' || etat === 'verrouille' || etat === 'bloc_absent';
}
