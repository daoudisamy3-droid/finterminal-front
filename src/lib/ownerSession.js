// Jeton de session du PROPRIÉTAIRE — D244, étape 2.
//
// CE QUE CE MODULE N'EST PAS. Ce n'est pas la clé partagée `VITE_API_KEY`,
// qui part dans le bundle et que `api.js` documente comme « ouverte à qui
// regarde ». Ici rien n'est compilé dans l'artefact : le jeton est obtenu à
// l'exécution contre `POST /api/v1/auth/login`, après que Daoudi a saisi son
// mot de passe, et il ne vit que dans l'onglet.
//
// POURQUOI UN JETON EN EN-TÊTE ET PAS LE COOKIE DE SESSION. Le back pose
// aussi un cookie `finterminal_session`, et il ne peut pas servir ici, pour
// deux raisons MESURÉES et non supposées :
//
//   1. `up.railway.app` est sur la Public Suffix List (ligne 16045 du
//      `public_suffix_list.dat` officiel, 17 290 lignes, relevé le
//      2026-12-25). Le front et le back sont donc deux SITES distincts, et
//      aucun cookie `SameSite=Strict` ou `Lax` ne traverse.
//   2. `app/main.py` pose `allow_credentials=False` par décision écrite, donc
//      le navigateur n'enverrait pas le cookie même même-site.
//
// Le cookie reste utile en local (même site, `localhost:5173` →
// `localhost:8000`) ; le jeton en en-tête est ce qui marche en production.
//
// `sessionStorage` et pas `localStorage` : un rafraîchissement ne déconnecte
// pas, un onglet fermé si. Un stockage absent, illisible ou refusé (navigation
// privée, réglage du navigateur) retombe sur la mémoire du module — on ne
// jette jamais, et on n'invente pas de jeton.

export const CLE_STOCKAGE = 'ft.owner';

// L'en-tête que le back lit (`app/owner_access.py`, `EN_TETE_PROPRIETAIRE`).
export const EN_TETE_PROPRIETAIRE = 'X-FinTerminal-Owner';

let enMemoire = null;
const abonnes = new Set();

function stockage() {
  try {
    const s = window.sessionStorage;
    // Une écriture d'essai : Safari en navigation privée expose l'objet et
    // refuse l'écriture. Tester la présence ne suffit donc pas.
    const sonde = `${CLE_STOCKAGE}.sonde`;
    s.setItem(sonde, '1');
    s.removeItem(sonde);
    return s;
  } catch {
    return null;
  }
}

function lireBrut() {
  const s = stockage();
  if (!s) return enMemoire;
  try {
    const texte = s.getItem(CLE_STOCKAGE);
    if (!texte) return null;
    return JSON.parse(texte);
  } catch {
    // Contenu illisible : on le retire plutôt que de le relire à chaque appel.
    try {
      s.removeItem(CLE_STOCKAGE);
    } catch {
      /* rien à faire de plus */
    }
    return null;
  }
}

function ecrireBrut(valeur) {
  enMemoire = valeur;
  const s = stockage();
  if (!s) return;
  try {
    if (valeur === null) s.removeItem(CLE_STOCKAGE);
    else s.setItem(CLE_STOCKAGE, JSON.stringify(valeur));
  } catch {
    /* le repli mémoire porte déjà la valeur */
  }
}

function prevenir() {
  for (const fn of abonnes) {
    try {
      fn();
    } catch {
      /* un abonné qui jette n'empêche pas les autres d'être prévenus */
    }
  }
}

/**
 * Le jeton courant, ou `null`. Un jeton dont l'échéance connue est passée est
 * traité comme absent ET effacé : le back le refuserait de toute façon, et le
 * garder ferait afficher « connecté » à un écran qui ne l'est plus.
 *
 * L'échéance est une INDICATION, pas la garantie : seul le back vérifie la
 * signature. On ne s'en sert que pour ne pas envoyer un jeton qu'on sait mort.
 */
export function lireJeton() {
  const brut = lireBrut();
  if (!brut || typeof brut.token !== 'string' || brut.token === '') return null;
  if (typeof brut.expiresAt === 'number' && Number.isFinite(brut.expiresAt)) {
    if (brut.expiresAt <= Date.now()) {
      ecrireBrut(null);
      return null;
    }
  }
  return brut.token;
}

/** L'échéance connue en millisecondes, ou `null` si le back n'en a pas servi. */
export function lireEcheance() {
  const brut = lireBrut();
  if (!brut || typeof brut.expiresAt !== 'number') return null;
  return Number.isFinite(brut.expiresAt) ? brut.expiresAt : null;
}

/**
 * Enregistre le jeton servi par `POST /auth/login`.
 *
 * `expiresIn` est en SECONDES (`expires_in` du corps servi) et est optionnel :
 * un corps sans échéance donne un jeton sans échéance locale, jamais une
 * échéance inventée.
 */
export function poserJeton(token, expiresIn) {
  if (typeof token !== 'string' || token === '') return false;
  const secondes = Number(expiresIn);
  const expiresAt =
    Number.isFinite(secondes) && secondes > 0 ? Date.now() + secondes * 1000 : null;
  ecrireBrut({ token, expiresAt });
  prevenir();
  return true;
}

/** Oublie le jeton. Appelé à la déconnexion ET sur un 401 du back. */
export function effacerJeton() {
  const avait = lireBrut() !== null;
  ecrireBrut(null);
  if (avait) prevenir();
}

/** `true` dès qu'un jeton utilisable est détenu. */
export function estConnecte() {
  return lireJeton() !== null;
}

/** S'abonner aux changements ; rend la fonction de désabonnement. */
export function abonner(fn) {
  abonnes.add(fn);
  return () => abonnes.delete(fn);
}

// Pour les tests seulement : remet le module à zéro, repli mémoire compris.
export function _reinitialiser() {
  enMemoire = null;
  const s = stockage();
  if (s) {
    try {
      s.removeItem(CLE_STOCKAGE);
    } catch {
      /* rien */
    }
  }
}
