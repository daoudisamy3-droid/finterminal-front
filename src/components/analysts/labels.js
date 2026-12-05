// Libellés de l'onglet Analystes — table, jamais en ligne.
//
// Même règle que `halal/labels.js` et `smart-money/labels.js` : une clé du back
// inconnue ici ne rend RIEN (le composant affiche un tiret), jamais un
// identifiant machine. Le back relaie tel quel un code d'action qu'il ne
// connaît pas (`normalize.yfinance_upgrades_downgrades_to_actions`) : c'est
// précisément le cas que cette règle couvre.
//
// ## Trois vocabulaires, jamais mélangés
//
// - l'ACTION du courtier sur sa note (`upgrade`, `downgrade`…) ;
// - le mouvement de son OBJECTIF de cours (`Raises`, `Lowers`…), publié à part
//   et qui ne suit pas la note : B of A « maintient » Buy en abaissant son
//   objectif de 380 à 370 (AAPL, 10/09/2026) ;
// - la NOTE elle-même (`Buy`, `Overweight`, `Sector Weight`…), propre à chaque
//   maison et relayée telle quelle — la traduire en une échelle commune
//   inventerait une équivalence que les courtiers ne publient pas.

// Sources, par nom de `source` servi dans l'enveloppe.
const SOURCE_LABELS = {
  fmp: 'FMP',
  yfinance: 'Yahoo Finance',
  // `/estimate-revisions` : notre propre table de captures quotidiennes. La
  // source AMONT de chaque série est portée par `series[].source`.
  estimates_snapshot: 'captures FinTerminal',
};

export function analystSourceLabel(source) {
  if (!source) return null;
  return SOURCE_LABELS[source] ?? null;
}

// Actions sur la note. Le ton ne colore que le sens : maintenir ou réitérer
// n'est ni une bonne ni une mauvaise nouvelle.
export const ACTION_LABELS = {
  upgrade: { label: 'Relèvement', tone: 'positive' },
  downgrade: { label: 'Abaissement', tone: 'negative' },
  initiate: { label: 'Initiation', tone: 'info' },
  maintain: { label: 'Maintien', tone: 'neutral' },
  reiterate: { label: 'Réitération', tone: 'neutral' },
};

export function actionLabel(action) {
  if (!action) return null;
  return ACTION_LABELS[action] ?? null;
}

// Mouvement de l'objectif de cours, tel que publié (`priceTargetAction`).
// `Announces` accompagne souvent une note SANS montant (mesuré sur RIO) : le
// libellé ne promet donc pas un chiffre.
export const TARGET_ACTION_LABELS = {
  Raises: { label: 'relevé', tone: 'positive' },
  Lowers: { label: 'abaissé', tone: 'negative' },
  Maintains: { label: 'maintenu', tone: 'neutral' },
  Announces: { label: 'annoncé', tone: 'neutral' },
  Adjusts: { label: 'ajusté', tone: 'neutral' },
};

export function targetActionLabel(code) {
  if (!code) return null;
  return TARGET_ACTION_LABELS[code] ?? null;
}

// Périodes relatives de Yahoo (`growth-estimates`, `periodLabel` des
// estimations, `period_labels` des révisions).
export const PERIOD_LABELS = {
  '0q': 'Trimestre en cours',
  '+1q': 'Trimestre suivant',
  '0y': 'Exercice en cours',
  '+1y': 'Exercice suivant',
  LTG: 'Long terme (~5 ans)',
};

export function periodLabel(code) {
  if (!code) return null;
  return PERIOD_LABELS[code] ?? null;
}

// F73 : la base d'une croissance n'est pas toujours « l'an passé ». Sur `+1y`
// c'est la prévision de l'exercice EN COURS (ARDX : −0,213 $), pas un réalisé.
export const GROWTH_LOSS_REASONS = {
  '0q': { loss: 'Le même trimestre un an plus tôt était en perte', zero: 'Le même trimestre un an plus tôt avait un BPA nul' },
  '+1q': { loss: 'Le même trimestre un an plus tôt était en perte', zero: 'Le même trimestre un an plus tôt avait un BPA nul' },
  '0y': { loss: 'L’exercice précédent était en perte', zero: 'L’exercice précédent avait un BPA nul' },
  '+1y': { loss: 'L’exercice en cours est attendu en perte', zero: 'L’exercice en cours est attendu avec un BPA nul' },
};

// Le symbole de référence de `growth-estimates` est AFFICHÉ TEL QUEL (c'est
// celui que Yahoo sert) ; cette table ne fait qu'y accoler un nom lisible.
// Mesuré le 2026-09-16 : `SP5` sur AAPL, EOG, RIO, mais aussi RIO.L et AIXA.DE.
export const INDEX_NAMES = {
  SP5: 'S&P 500',
};

export function indexName(symbol) {
  if (!symbol) return null;
  return INDEX_NAMES[symbol] ?? null;
}

// Raisons servies par `/estimate-revisions` quand il n'y a pas de série.
export const REVISIONS_UNAVAILABLE_LABELS = {
  no_capture_in_window:
    "Ce titre n'est pas dans le périmètre de la capture quotidienne sur cette fenêtre : aucune tentative n'a été enregistrée. La capture couvre les positions ouvertes du portefeuille (Yahoo Finance) et l'univers servi par FMP.",
  nothing_written_in_window:
    "La capture quotidienne a bien tenté ce titre sur la fenêtre, mais aucune estimation n'a été écrite — voir le détail des tentatives ci-dessous.",
  store_unreachable:
    "La base des captures n'a pas répondu : l'historique n'a pas pu être lu. Ce n'est pas une absence de données, réessaie plus tard.",
};

export function revisionsUnavailableLabel(reason) {
  if (!reason) return null;
  return REVISIONS_UNAVAILABLE_LABELS[reason] ?? null;
}

// Statut d'une tentative de capture (`captures[].status`), vocabulaire de
// `app/services/estimates_snapshot.py` côté back. Seul `ok` est présent sur
// les titres relevés le 2026-09-17 ; le refus FMP d'EOG (402) est `refused`.
export const CAPTURE_STATUS_LABELS = {
  ok: 'réussie',
  refused: 'refusée par la source',
  empty: 'réponse vide',
  anchor_unresolved: 'exercice non daté, écartée',
  error: 'en erreur',
};

export function captureStatusLabel(status) {
  if (!status) return null;
  return CAPTURE_STATUS_LABELS[status] ?? null;
}

// Indicateurs traçables dans la courbe de révision : les deux seuls champs
// servis pour TOUTE source (`COMMON_FIELDS` du back) et porteurs d'un
// `change` calculé par le back.
export const REVISION_METRICS = {
  eps_avg: { label: 'BPA moyen', kind: 'per_share' },
  revenue_avg: { label: "Chiffre d'affaires moyen", kind: 'amount' },
};
