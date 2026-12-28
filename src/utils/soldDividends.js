import { formatCurrency } from './format';

/**
 * F168-2 (constat Z3-4) — « Dividendes perçus » ne compte que les lignes
 * ENCORE DÉTENUES.
 *
 * `totals.dividends_eur` est la somme des `dividends_eur` des seules
 * `open_positions` (`portfolio_service.py`, boucle des lignes ouvertes) ; une
 * ligne vendue ne sert que `dividends_native`, dans sa devise, et aucun total
 * en euros ne l'inclut (`all_lines` porte des flux, pas les dividendes à part).
 * Mesuré sur le corps de production du 14/09 : VOXR, vendue, 0,10 $ saisis,
 * absents du total affiché sous un libellé qui disait « perçus » sans réserve.
 *
 * Le libellé dit donc son périmètre, et les lignes vendues qui ont perçu
 * quelque chose sont nommées à part, en devise : les convertir ici serait
 * fabriquer un change que le back n'a pas servi.
 */
export const RECEIVED_DIVIDENDS_LABEL = 'Dividendes perçus (lignes détenues)';

const isPositive = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Les lignes vendues qui ont perçu un dividende : `[{ ticker, text }]`. */
export function soldLinesDividends(closedPositions) {
  return (closedPositions ?? [])
    .filter((p) => isPositive(p?.dividends_native))
    .map((p) => ({
      ticker: p.ticker,
      text: formatCurrency(p.dividends_native, p.currency ?? null),
    }));
}

/** La phrase sous le total, ou `null` quand aucune ligne vendue n'a rien perçu. */
export function soldDividendsSentence(closedPositions) {
  const lines = soldLinesDividends(closedPositions);
  if (lines.length === 0) return null;
  const list = lines.map((l) => `${l.ticker} ${l.text}`).join(', ');
  return `Hors de ce total, perçus sur des lignes vendues : ${list} (en devise, sans total en euros).`;
}
