// F2-j (lot 2 du labo, tâche 11) : l'âge des jeux reconstruits par le back,
// lu sur le bloc `freshness` du `/api/v1/health` que la barre d'état charge
// déjà. Aucune requête de plus. Logique pure, vérifiée par
// `npm run check:health-freshness` sur le corps de la vraie route.

/**
 * Libellés des jeux, relus sur le `/health` du 2026-12-01 (19 clés, mêmes en
 * production qu'à la fixture). Une clé que le back ajouterait demain n'est
 * jamais tue : elle sort « jeu sans libellé (<clé>) ».
 *
 * `transactions_entry` n'est pas un jeu reconstruit : son âge est celui de la
 * dernière opération saisie à la main, et son libellé le dit.
 */
export const FRESHNESS_LABELS = {
  universe: "Univers d'actions",
  thirteenf_breadth: 'Largeur 13F',
  financial_metrics: 'Métriques financières',
  analyst_estimates_capture: 'Capture des estimations',
  discovery_metrics_market: 'Métriques de découverte (US)',
  cvm_financial_metrics: 'Métriques CVM (Brésil)',
  discovery_metrics_market_bvmf: 'Métriques de découverte (B3)',
  universe_b3_listed: 'Univers B3',
  fund_valuation: 'Valorisation du livre du fonds',
  exclusions: "Listes d'exclusion",
  macro_regime_stress: 'Régime de stress macro',
  discovery_metrics_insiders: 'Métriques de découverte (initiés)',
  presented_statements: 'Comptes tels que publiés',
  fails_to_deliver: 'Défauts de livraison',
  proxy_contests: 'Courses aux procurations',
  foreign_reports: 'Communiqués 6-K',
  revenue_segments: 'Segments et zones de revenus',
  tenk_sections: 'Volume des sections du 10-K',
  transactions_entry: 'Dernière opération saisie (à la main, aucun passage prévu)',
};

// Les trois raisons que `app/routes/health.py` sert quand l'âge manque.
const UNAVAILABLE_LABELS = {
  no_rows: 'aucune ligne',
  table_unreadable: 'table illisible',
  database_unreachable: 'base injoignable',
};

export const FRESHNESS_INTRO = 'Âge des jeux de données reconstruits par le back (pas celui des cours), '
  + 'sauf « Dernière opération saisie » : c’est ta saisie, rien n’est reconstruit';

const PARIS_STAMP = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function freshnessLabel(key) {
  return FRESHNESS_LABELS[key] ?? `jeu sans libellé (${key})`;
}

/**
 * Résumé du bloc `freshness`, jeux dans l'ordre servi. `stale` n'est cru que
 * booléen : `null` (table vide, base injoignable) est un âge INCONNU, compté
 * ni frais ni périmé — jamais un « frais » de complaisance.
 */
export function summarizeFreshness(health) {
  const block = health?.freshness;
  if (!block || typeof block !== 'object' || Array.isArray(block)) return null;
  const keys = Object.keys(block);
  if (keys.length === 0) return null;
  const items = keys.map((key) => {
    const e = block[key] ?? {};
    return {
      key,
      label: freshnessLabel(key),
      ageDays: num(e.age_days),
      maxAgeDays: num(e.max_age_days),
      stale: e.stale === true ? true : e.stale === false ? false : null,
      unavailableReason: typeof e.unavailable_reason === 'string' ? e.unavailable_reason : null,
      nextRunAt: e.schedule?.next_run_at ?? null,
    };
  });
  return {
    total: items.length,
    stale: items.filter((i) => i.stale === true).length,
    fresh: items.filter((i) => i.stale === false).length,
    unknown: items.filter((i) => i.stale === null).length,
    items,
  };
}

/** « <libellé> : <âge> j / <seuil> j max », « — périmé » si le back le dit. */
export function freshnessLine(item) {
  const age = item.ageDays !== null
    ? `${item.ageDays} j`
    : `âge inconnu (${UNAVAILABLE_LABELS[item.unavailableReason] ?? item.unavailableReason ?? 'raison non servie'})`;
  const max = item.maxAgeDays !== null ? ` / ${item.maxAgeDays} j max` : ' / seuil non servi';
  return `${item.label} : ${age}${max}${item.stale === true ? ' — périmé' : ''}`;
}

/**
 * Ce que dit la mention à côté de `SVC`. `JEUX n PÉRIMÉ(S)` dès qu'un jeu l'est,
 * sinon `JEUX frais/total` : les jeux d'âge inconnu ne sont pas comptés frais,
 * donc `n/n` n'apparaît que si chaque jeu a un âge sous son seuil.
 */
export function freshnessBadge(summary, timestamp) {
  if (!summary) {
    return { text: 'JEUX —', alert: false, title: 'Âge des jeux non servi par /api/v1/health' };
  }
  const lines = [FRESHNESS_INTRO, ...summary.items.map(freshnessLine)];
  if (summary.unknown > 0) {
    lines.push(`${summary.unknown} ${summary.unknown > 1 ? 'jeux' : 'jeu'} d’âge inconnu, comptés ni frais ni périmés`);
  }
  const at = timestamp ? new Date(timestamp) : null;
  if (at && !Number.isNaN(at.getTime())) lines.push(`relevé le ${PARIS_STAMP.format(at)} (Paris)`);
  else if (timestamp) lines.push(`relevé ${timestamp}`);
  const text = summary.stale > 0
    ? `JEUX ${summary.stale} PÉRIMÉ${summary.stale > 1 ? 'S' : ''}`
    : `JEUX ${summary.fresh}/${summary.total}`;
  return { text, alert: summary.stale > 0, title: lines.join('\n') };
}
