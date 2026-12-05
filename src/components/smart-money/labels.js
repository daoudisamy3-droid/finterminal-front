// Libellés FR des clés machine renvoyées par le back. Aucune clé brute ne doit
// atteindre l'écran : `routine_selling` n'est pas un mot français.

// Signal de flux insiders (Form 4). Le vocabulaire de verdict lui-même
// (ACCUMULATION / DISTRIBUTION / NEUTRE) est mappé dans InsiderStatsCard.
export const VERDICT_REASON_LABELS = {
  material_buying: 'Achats significatifs',
  abnormal_selling: 'Ventes anormales',
  routine_selling: 'Ventes de routine',
  insufficient_breadth: "Trop peu d'initiés",
  no_market_trades: 'Aucune transaction de marché',
  balanced: 'Équilibré',
};

// Critères ayant déclenché `abnormal_selling`. Le back peut en remonter
// plusieurs à la fois.
export const ABNORMAL_REASON_LABELS = {
  value_vs_market_cap: 'montant vs capitalisation',
  seller_cluster: 'grappe de vendeurs',
};

// D'où vient la capitalisation du rapport de ventes, et pourquoi elle peut ne
// pas être datée (back D102). Un code inconnu s'écrit tel que servi.
export const MARKET_CAP_SOURCE_LABELS = {
  fmp_profile: 'profil FMP',
  yfinance_info: 'Yahoo Finance',
};
export const MARKET_CAP_NO_DATE_LABELS = {
  source_gives_no_date: 'date non donnée par la source',
};

// Signal de breadth institutionnelle (13F). Vocabulaire volontairement
// distinct du flux insiders : on compte des détenteurs, pas des actions
// échangées. Ne jamais réutiliser ACCUMULATION/DISTRIBUTION ici.
export const BREADTH_VERDICT_MAP = {
  BREADTH_UP: {
    label: 'Élargissement',
    color: 'text-semantic-positive',
    bg: 'bg-semantic-positive-bg',
  },
  BREADTH_DOWN: {
    label: 'Rétrécissement',
    color: 'text-semantic-negative',
    bg: 'bg-semantic-negative-bg',
  },
  BREADTH_STABLE: {
    label: 'Stable',
    color: 'text-text-secondary',
    bg: 'bg-bg-hover',
  },
};

// "2026-Q1" -> "2026-T1". Le back parle en quarters, l'utilisateur en
// trimestres.
export function formatQuarterLabel(quarter) {
  if (!quarter) return null;
  return quarter.replace(/-Q(\d)$/, '-T$1');
}

// Dépôts de propriété (13D/13G). `intent` porte la distinction de valeur :
// un 13D signale une prise de participation avec intention active, un 13G une
// détention passive.
export const INTENT_MAP = {
  active: {
    label: 'Actif',
    color: 'text-semantic-warning',
    bg: 'bg-bg-hover',
    title: 'Schedule 13D — participation déclarée avec intention active',
  },
  passive: {
    label: 'Passif',
    color: 'text-text-secondary',
    bg: 'bg-bg-hover',
    title: 'Schedule 13G — détention passive',
  },
};

// Pourquoi une ligne est incomplète. Les dépôts antérieurs à novembre 2024 ne
// sont pas structurés : le back n'en tire que le nom du déposant, jamais les
// chiffres — et surtout jamais un 0, qui serait un faux.
export const DEGRADED_REASON_LABELS = {
  legacy_unstructured: 'Dépôt antérieur à 2024, non structuré',
  partial_disclosure: 'Déclaration partielle',
  parse_failed: 'Dépôt illisible',
  parse_budget_exhausted: 'Non analysé (budget de traitement atteint)',
};

export const ERA_LABELS = {
  structured: 'Structuré',
  legacy: 'Ancien format',
};

// ---------------------------------------------------------------------------
// Short interest FINRA (Rule 4560)
// ---------------------------------------------------------------------------

// Pourquoi une variation n'est PAS affichée. Le back neutralise `change_percent`
// dans trois cas où le chiffre de FINRA existe mais ne mesure pas ce qu'il
// prétend — on rend « — » plus la raison, jamais le chiffre faux.
//
// `no_previous_cycle` est le plus fréquent : FINRA met `changePercent = 100`
// par convention quand le cycle précédent est absent. Ce n'est pas une hausse
// de 100 %. Mesuré sur ABIT : 6 points de la série sur 39.
export const CHANGE_UNAVAILABLE_LABELS = {
  no_previous_cycle: 'Aucune position au cycle précédent',
  series_break: "Rupture de série — changement d'émetteur",
  split_in_cycle: 'Split dans le cycle, variation non comparable',
};

// Signaux de rupture de série. Les deux peuvent tomber ensemble : c'est ce
// cumul qui distingue une réattribution de ticker (GORO) d'un simple
// renommage de fonds.
export const SERIES_BREAK_REASON_LABELS = {
  issuer_changed: "Changement d'émetteur",
  chain_mismatch: 'Chaînage rompu',
};

// Place de cotation. `NNM` et `SC` sont des compartiments Nasdaq, `OTC` le
// hors-cote : la distinction compte, le clamp du days to cover y est la norme
// et non l'exception.
export const MARKET_CLASS_LABELS = {
  NYSE: 'NYSE',
  NNM: 'Nasdaq Global',
  SC: 'Nasdaq Capital',
  AMEX: 'NYSE American',
  ARCA: 'NYSE Arca',
  BZX: 'Cboe BZX',
  OTC: 'Hors-cote (OTC)',
};
