import { UNVALUED_REASONS, UNVALUED_UNKNOWN } from '../components/portfolio/labels.js';

/**
 * Une ligne du portefeuille non valorisée, et pourquoi (F103, back D137, `v17`).
 *
 * Rien n'est calculé ici : `valuation_unavailable_reason` est servi par ligne,
 * et un serveur d'avant `v17` ne le sert pas. La ligne reste alors nommée sans
 * qu'on lui prête une cause.
 */

/** `null` quand la ligne est valorisée, ou que la raison n'est pas servie. */
export function unvaluedLine(row) {
  const code = row?.valuation_unavailable_reason;
  if (!code) return null;
  return {
    ...(UNVALUED_REASONS[code] ?? UNVALUED_UNKNOWN),
    // Divisions non lues : quantité et prix de revient sont ceux des ordres, et
    // ne se multiplient pas par le cours (10 NVDA au lieu de 100, mesuré).
    fromOrders: code === 'split_plan_unavailable',
  };
}

/**
 * L'infobulle d'une position du rail Univers (F171-5, Z6-10). Une ligne non
 * valorisée y dit sa raison servie, comme la Synthèse et la carte de l'accueil,
 * au lieu d'un « cours — » muet.
 */
export function railPositionTitle(row, priceText) {
  const line = unvaluedLine(row);
  return [
    row?.company,
    `cours ${priceText}`,
    line ? `non valorisée : ${line.short}` : 'plus-value latente sur le prix de revient',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Une phrase par ligne dont la raison est servie. */
export function unvaluedNotes(positions) {
  return (positions ?? []).flatMap((row) => {
    const line = unvaluedLine(row);
    return line ? [`${row.ticker} n’est pas valorisée : ${line.long}.`] : [];
  });
}

/** Les lignes absentes de la valeur totale. `0` est une valeur, pas une absence. */
export function missingValueNote(summary) {
  const names = (summary?.open_positions ?? [])
    .filter((p) => p.current_value_eur === null)
    .map((p) => p.ticker);
  if (names.length === 0) return null;
  return `Sans ${names.join(', ')}, non ${names.length > 1 ? 'valorisées' : 'valorisée'}.`;
}

/** `split_adjusted: null` (`v17`) : les divisions du titre n'ont pas été lues. */
export const splitsUnread = (row) => row?.realized_pnl_eur === null && row.split_adjusted === null;

/** Sous le « — » d'une ligne vendue ; `null` s'il n'y a rien à dire. */
export function soldLineNote(row) {
  return splitsUnread(row) ? UNVALUED_REASONS.split_plan_unavailable.short : null;
}

/**
 * `/benchmark` calcule encore un taux du portefeuille quand une ligne n'est pas
 * valorisée et qu'une autre a été vendue : mesuré le 2026-12-07 sur la vraie
 * route, -98,80 % par an et -111,40 points d'écart, sur les seuls flux, sans la
 * valeur détenue (`final_value_eur: null`). Ce taux n'est pas affiché.
 *
 * `unpricedLines` vient de `/summary` : tout vendu, `final_value_eur` est `null`
 * aussi, et là le taux des flux est le bon.
 */
export function refusePartialRate(benchmark, unpricedLines) {
  if (!benchmark?.portfolio || !(unpricedLines > 0) || benchmark.portfolio.finalValueEur !== null) {
    return benchmark;
  }
  return {
    ...benchmark,
    deltaAnnualizedPt: null,
    deltaValueEur: null,
    portfolio: { ...benchmark.portfolio, xirr: null, xirrUnavailableReason: 'no_valuation' },
  };
}
