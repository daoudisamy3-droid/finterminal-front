/**
 * La contribution de chaque ligne à l'écart avec l'indice — vue PURE du bloc
 * `active_contribution` de `GET /portfolio/performance` (back lot 19-1, forme v4).
 *
 * Aucun chiffre n'est calculé ici : l'écart, les contributions par les deux
 * liens, leur différence, ce que la ligne a rapporté au TWR et le regroupement
 * par ISIN arrivent servis, dans l'ordre servi.
 */

import { CONTRIBUTION_REASONS } from '../components/portfolio/activeContributionLabels.js';
import { formatByKind } from './riskMetrics.js';

const points = (v) => formatByKind(v, 'points');
const weight = (v) => formatByKind(v, 'pct_unsigned');

const bothLinks = (row) => ({
  activeText: points(row.active_carino_pp),
  mencheroText: points(row.active_menchero_pp),
  absoluteText: points(row.absolute_carino_pp),
});

/**
 * `null` : clé absente (serveur d'avant le lot 19-1), rien à afficher.
 * `unavailable` : le back refuse le bloc et dit pourquoi.
 * `unreadable` : des méthodes de liaison que les en-têtes ne nommeraient pas.
 */
export function activeContributionView(block) {
  if (!block) return null;
  if (block.unavailable_reason) {
    const code = block.unavailable_reason;
    return { state: 'unavailable', reason: { code, label: CONTRIBUTION_REASONS[code] ?? null } };
  }
  if (block.link !== 'carino' || block.comparison_link !== 'menchero' || !Array.isArray(block.lines)) {
    return { state: 'unreadable' };
  }
  const lines = block.lines.map((l) => ({
    ticker: l.ticker,
    ...bothLinks(l),
    linkGapText: points(l.carino_minus_menchero_pp),
    weightText: weight(l.mean_exposed_weight_pct),
    sessions: l.sessions_exposed ?? null,
  }));
  const worstTicker = block.worst_link_gap?.ticker;
  return {
    state: 'content',
    gapText: points(block.active_gap_pp),
    portfolioText: formatByKind(block.portfolio_twr_pct, 'pct'),
    benchmarkText: formatByKind(block.benchmark_twr_pct, 'pct'),
    sessions: block.sessions ?? null,
    lines,
    worst: lines.find((l) => l.ticker === worstTicker) ?? null,
    merged: (block.by_isin?.merged ?? []).map((g) => ({
      isin: g.isin,
      tickers: g.tickers.join(' + '),
      ...bothLinks(g),
      weightText: weight(g.mean_exposed_weight_pct),
    })),
    withoutIsin: block.by_isin?.lines_without_isin ?? [],
  };
}
