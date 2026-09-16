// Libellés du statut halal — table, jamais en ligne.
//
// Même règle que `governance/labels.js` et `smart-money/labels.js` : une clé
// inconnue du back ne rend RIEN, jamais un identifiant machine. Le composant
// affiche alors un tiret neutre, et surtout pas un verdict deviné.
//
// ## Trois vocabulaires, jamais mélangés
//
// - le VERDICT, recopié chez le certificateur par un humain ;
// - l'ÉTAT, dérivé par le back de la date de saisie et de la péremption ;
// - la SOURCE, qui dit que la donnée est une saisie et non un flux.
//
// Aucun des trois ne se traduit dans un autre. En particulier, l'état
// `never_verified` n'a PAS de verdict et ne doit jamais emprunter la teinte ou
// le mot d'un verdict : ne pas avoir regardé n'est pas « non conforme ».

// Les trois verdicts OBSERVÉS chez le certificateur, et eux seuls. Pas de
// « inconnu » ni d'« en attente » : l'absence de verdict est l'état
// `never_verified`, pas une quatrième valeur.
export const HALAL_VERDICTS = {
  COMPLIANT: {
    label: 'Conforme',
    tone: 'positive',
  },
  NON_COMPLIANT: {
    label: 'Non conforme',
    tone: 'negative',
  },
  // Un verdict à part entière : le certificateur a regardé et n'a pas tranché.
  // Ni vert ni rouge — l'écraser vers l'un ou l'autre ferait dire à l'écran ce
  // que la source ne dit pas.
  QUESTIONABLE: {
    label: 'Douteux',
    tone: 'warning',
  },
};

export function halalVerdict(verdict) {
  if (!verdict) return null;
  return HALAL_VERDICTS[verdict] ?? null;
}

export const HALAL_STATES = {
  never_verified: 'Jamais vérifié',
  verified: 'Vérifié',
  expired: 'Vérification périmée',
};

export function halalStateLabel(state) {
  if (!state) return null;
  return HALAL_STATES[state] ?? null;
}

// `manual_entry` est le seul nom servi quand la base a répondu. `none`
// accompagne `store_unreachable` : il ne nomme pas une source, il dit qu'aucune
// n'a été lue.
export const HALAL_SOURCES = {
  manual_entry: 'saisie manuelle',
};

export function halalSourceLabel(source) {
  if (!source) return null;
  return HALAL_SOURCES[source] ?? null;
}

export const HALAL_UNAVAILABLE_REASONS = {
  store_unreachable:
    'la base des saisies n’a pas répondu — le statut n’a pas pu être consulté.',
};

export function halalUnavailableReasonLabel(reason) {
  if (!reason) return null;
  return HALAL_UNAVAILABLE_REASONS[reason] ?? null;
}
