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
