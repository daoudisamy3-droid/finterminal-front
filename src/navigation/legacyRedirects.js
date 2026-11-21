// Redirections des adresses d'aujourd'hui vers l'arborescence à neuf onglets
// (spec du labo, « aucune adresse morte »). Fonction pure : la coquille en fera
// un <Navigate replace> (F1-c). `check:route-coverage` vérifie que chacune des
// pages de `main.jsx` mène à un emplacement du manifeste qui monte son écran.

const TOP_LEVEL = {
  // La racine devient l'accueil Recherche (spec du labo) ; les cartes de
  // positions de l'accueil d'aujourd'hui passent dans 3 PORTEFEUILLE › Synthèse.
  '/': '/actions',
  '/portfolio': '/portefeuille/synthese',
  // L'ancienne page Marchés ouvrait les indices ; l'Aperçu (F2-b) les monte en
  // tête, suivis des mouvements du jour.
  '/markets': '/marches/apercu',
  '/news': '/actualites/marche',
  // Page supprimée (REMOVED_SCREENS du manifeste).
  '/monde': '/actions',
};

// Ancien onglet de fiche -> emplacement dans /actions/:symbol/...
// Valorisation, Risque et Analystes ont leurs vues depuis F2-a : l'ancien
// onglet, qui montrait tout, mène à la première (même règle que Financiers).
const TICKER_TABS = {
  overview: 'synthese',
  halal: 'synthese',
  prices: 'cours',
  fundamentals: 'financiers/etats',
  quality: 'financiers/qualite',
  valuation: 'valorisation/multiples',
  risk: 'risque/mesures',
  analysts: 'analystes/consensus',
  'smart-money': 'detention/inities',
  governance: 'detention/gouvernance',
  calendar: 'evenements/calendrier',
  news: 'evenements/actualites',
};

// Une ancre qui désigne un bloc parti dans un autre sous-onglet (F1-f-2) :
// `/portfolio#nouvelle` ouvrait le formulaire de saisie, qui vit désormais sous
// Transactions et non plus dans la Synthèse.
const ANCHORED = {
  '/portfolio#nouvelle': '/portefeuille/transactions',
};

const has = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);

/**
 * Nouvelle adresse d'une ancienne, ou null si `pathname` n'est pas une ancienne
 * adresse (déjà nouvelle, comme `/screener` ou `/fonds`, ou inconnue). Le
 * symbole est repris tel quel ; la requête et l'ancre ne sont pas reportées,
 * mais l'ancre (`hash`, facultatif) peut choisir la place (`ANCHORED`).
 */
export function legacyToNew(pathname, hash = '') {
  const seg = String(pathname ?? '').split(/[?#]/)[0].split('/').filter(Boolean);
  const top = `/${seg.join('/')}`;
  if (hash && has(ANCHORED, `${top}${hash}`)) return ANCHORED[`${top}${hash}`];
  if (has(TOP_LEVEL, top)) return TOP_LEVEL[top];

  if (seg[0] === 'ticker' && seg.length >= 2 && seg.length <= 3) {
    const symbol = seg[1];
    if (seg.length === 2) return `/actions/${symbol}/synthese`;
    return has(TICKER_TABS, seg[2]) ? `/actions/${symbol}/${TICKER_TABS[seg[2]]}` : null;
  }
  return null;
}
