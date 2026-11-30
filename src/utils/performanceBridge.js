/**
 * Le pont de performance — vue PURE du bloc `bridge` de
 * `GET /portfolio/performance` (back lot 18-1, forme v3).
 *
 * Aucun chiffre n'est calculé ici : les quatre TWR, les marches, leurs bornes
 * selon l'ordre, le change par ligne et le fixing BCE arrivent servis. Les
 * marches sont en POINTS de pourcentage, les TWR DÉJÀ en pourcentage.
 */

import { BRIDGE_REASONS, BRIDGE_STEPS } from '../components/portfolio/performanceBridgeLabels.js';
import { formatCurrency } from './format.js';
import { formatByKind, isMissing } from './riskMetrics.js';

const points = (v) => formatByKind(v, 'points');
const pct = (v) => formatByKind(v, 'pct');

function reasonView(code) {
  return { code, label: BRIDGE_REASONS[code] ?? null };
}

/** Les lignes de `fx_by_line_pp` dans l'ordre servi ; 0 est une mesure. */
function lineRows(served, ecb) {
  return Object.keys(served ?? {}).map((ticker) => ({
    ticker,
    text: points(served[ticker]),
    ecbText: points(ecb?.[ticker]),
  }));
}

function ecbView(block) {
  if (!block) return null;
  if (block.unavailable_reason) return { unavailable: reasonView(block.unavailable_reason) };
  return {
    unavailable: null,
    twrText: pct(block.twr_net_pct),
    gapText: points(block.gap_vs_served_twr_pp),
    fxStepText: points(block.steps_pp?.fx),
    daysCompared: block.rate_days_compared ?? null,
    medianGapText: formatByKind(block.rate_gap_median_pct, 'pct_unsigned'),
    maxGapText: formatByKind(block.rate_gap_max_pct, 'pct_unsigned'),
  };
}

/**
 * `null` : clé absente (serveur d'avant le lot 18-1), rien à afficher.
 * `unavailable` : le back refuse le pont et dit pourquoi.
 * `unreadable` : une étape que cet écran ne connaît pas — un pont amputé d'une
 * marche ne retomberait sur rien, il n'est pas dessiné.
 */
export function performanceBridgeView(bridge) {
  if (!bridge) return null;
  if (bridge.unavailable_reason) {
    return { state: 'unavailable', reason: reasonView(bridge.unavailable_reason) };
  }
  const order = Array.isArray(bridge.order) ? bridge.order : [];
  if (order.length === 0 || order.some((key) => !BRIDGE_STEPS[key])) {
    return { state: 'unreadable' };
  }
  const steps = order.map((key, index) => {
    const range = bridge.range_by_order_pp?.[key] ?? null;
    return {
      key,
      label: BRIDGE_STEPS[key].label,
      // La première ligne est un TWR, pas une marche : rien avant elle.
      stepText: index === 0 ? null : points(bridge.steps_pp?.[key]),
      stateText: pct(bridge.states_twr_pct?.[BRIDGE_STEPS[key].state]),
      rangeText:
        range && !isMissing(range.min) && !isMissing(range.max)
          ? `de ${points(range.min)} à ${points(range.max)}`
          : null,
    };
  });
  const ecb = ecbView(bridge.ecb_fixing);
  return {
    state: 'content',
    steps,
    feesText: formatCurrency(bridge.fees_eur, 'EUR'),
    orders: bridge.orders ?? null,
    ordersWithFees: bridge.orders_with_fees ?? null,
    dividendsText: formatCurrency(bridge.dividends_eur, 'EUR'),
    lines: lineRows(bridge.fx_by_line_pp, bridge.ecb_fixing?.fx_by_line_pp),
    linkIsCarino: bridge.fx_by_line_link === 'carino',
    ecb,
    note: bridge.note ?? null,
  };
}
