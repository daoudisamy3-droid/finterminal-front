// Libellés de la SÉLECTION des pairs — table, jamais en ligne.
//
// Vocabulaire fermé de `app/services/peer_selection.py` (back PR #123,
// `docs/peers-taille.md`). Une clé inconnue rend `null` : l'écran affiche alors
// les effectifs servis seuls, jamais le code machine.
//
// Table PARTAGÉE par les deux surfaces — la carte Pairs de Vue d'ensemble et le
// bloc Comparaison aux pairs de Valorisation — parce que le back sert le MÊME
// bloc aux deux endroits. Deux tables finiraient par nommer différemment une
// seule règle.
//
// ## Aucun verdict, aucune couleur directionnelle
//
// Une capitalisation rapportée à une autre est une COORDONNÉE. Un pair n'est ni
// bien ni mal choisi : il est dans la bande ou il n'y est pas, et le compte de
// ceux qui n'y sont pas est une mesure. `scripts/check-peers-selection.mjs`
// relit ces tables et les composants et refuse le vocabulaire de jugement, par
// FRONTIÈRE DE MOT — la liste est celle de `valuation/labels.js`, partagée pour
// ne pas en tenir deux.

// --- Le critère qui a tranché ----------------------------------------------
//
// DEUX valeurs, jamais interchangeables. La seconde est la raison d'être de ce
// chantier : quand la capitalisation de l'émetteur n'est pas connue en montant,
// le back NE CLASSE PAS par taille et le dit. Un écran qui garderait le libellé
// du premier critère afficherait un classement inventé.
export const SELECTION_CRITERIA = {
  market_cap_proximity_within_band:
    'proximité de capitalisation, bornée à un ordre de grandeur',
  alphabetical_subject_market_cap_unknown:
    'ordre historique — catégorie de capitalisation, puis symbole',
};

export function selectionCriterionLabel(code) {
  if (!code) return null;
  return SELECTION_CRITERIA[code] ?? null;
}

// --- Pourquoi la liste est vide, ou pourquoi elle n'est pas classée --------
//
// Les deux raisons servies par le back. Elles ne décrivent PAS la même chose :
// la première est un fait de marché mesuré sur une bande calculée, la seconde
// est une bande qui n'a jamais pu être calculée.
export const SELECTION_REASONS = {
  no_candidate_within_market_cap_band:
    'Aucun candidat de la même industrie et du même pays ne pèse entre un dixième et dix fois la capitalisation de l’émetteur. C’est un fait de marché — une très grande société n’a pas de comparable de sa taille dans son industrie — et non une donnée manquante.',
  subject_market_cap_unknown:
    'La capitalisation de l’émetteur n’est pas connue en montant : aucun classement par taille n’est possible, et l’ordre servi est l’ordre historique.',
};

export function selectionReasonLabel(code) {
  if (!code) return null;
  return SELECTION_REASONS[code] ?? null;
}

// --- Pourquoi une capitalisation en montant manque -------------------------
//
// `market_cap_status`, servi par ligne ET pour l'émetteur. Quatre valeurs
// mesurées en production le 2026-09-19, plus l'absence de champ (hors US : le
// back ne renseigne rien, et c'est le critère de repli qui porte l'explication
// au niveau du bloc).
//
// « Aucun nombre d'actions servi » n'est pas « zéro action » : c'est la même
// règle `null ≠ 0` que partout, appliquée au dénominateur d'une capitalisation.
export const MARKET_CAP_STATUS = {
  computed: 'calculée depuis un nombre d’actions daté',
  share_count_unavailable: 'aucun nombre d’actions servi',
  share_basis_unverified:
    'base d’actions non vérifiée — ADR ou déposant privé étranger, le rapport entre actions déposées et titre coté n’est publié nulle part',
  secondary_ticker_of_the_same_cik:
    'ligne secondaire du même émetteur — la capitalisation appartient à la ligne principale',
  primary_ticker_undetermined:
    'émetteur coté sous plusieurs symboles — l’ordre publié par la SEC, qui désigne l’action, n’a pas pu être lu : aucune ligne ne reçoit de capitalisation',
  // D110 : mêmes deux raisons que `utils/discovery.js`, dites du côté des pairs.
  price_stale:
    'cours de plus de 7 jours — le symbole ne cote peut-être plus : aucune capitalisation n’est calculée',
  share_count_stale:
    'nombre d’actions de plus de 200 jours — trop ancien pour une capitalisation d’aujourd’hui',
};

export function marketCapStatusLabel(code) {
  if (!code) return null;
  return MARKET_CAP_STATUS[code] ?? null;
}

// --- Les quatre régimes de lecture ----------------------------------------
//
// Dérivés, dans `utils/peersSelection.js`, de DEUX entiers servis (`served` et
// `candidates_within_band`) et du critère. Ce sont des étiquettes d'écran, pas
// des champs du back : le back n'a pas à nommer ce que la comparaison de ses
// propres compteurs dit déjà.
export const SELECTION_REGIMES = {
  empty_band: 'bande vide',
  band_exhausted: 'bande entièrement servie',
  capped: 'liste plafonnée',
  historical_order: 'ordre historique',
};

export function selectionRegimeLabel(code) {
  if (!code) return null;
  return SELECTION_REGIMES[code] ?? null;
}
