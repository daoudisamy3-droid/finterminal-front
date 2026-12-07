/**
 * `totals.all_lines` de `GET /api/v1/portfolio/summary` (back D131, F98) : le
 * résultat de TOUT ce qui a été acheté, lignes vendues comprises. Rien n'est
 * additionné ici, et aucun repli sur l'ancien total des seules lignes ouvertes :
 * mesuré le 2026-12-07, +42,67 € contre +37,76 € toutes lignes.
 */
import { formatCurrency } from './format.js';
import { allLinesReasonLabel } from '../components/portfolio/labels.js';

const signedEuros = (v) => `${v > 0 ? '+' : ''}${formatCurrency(v, 'EUR')}`;

export function allLinesView(totals) {
  const block = totals?.all_lines;
  if (!block) {
    return {
      pnlEur: null,
      pnlPct: null,
      pnlText: '—',
      basis: null,
      parts: [],
      unrecorded: null,
      reason: 'Non servi par cette version du serveur.',
    };
  }
  const pnlEur = block.pnl_eur ?? null;
  const pnlPct = block.pnl_pct ?? null;
  const missing = block.lines_with_unrecorded_dividends ?? [];
  const reason = allLinesReasonLabel(block.unavailable_reason);
  return {
    pnlEur,
    pnlPct,
    pnlText: signedEuros(pnlEur),
    // Le pourcentage porte sur le cumul des achats, pas sur l'« Investi total »
    // affiché à côté, qui ne compte que les lignes ouvertes.
    basis:
      pnlPct !== null && block.pnl_pct_basis === 'purchases_eur'
        ? `du total acheté (${formatCurrency(block.purchases_eur, 'EUR')})`
        : null,
    parts: [
      ['Lignes détenues', block.open_lines_eur ?? null],
      ['Lignes vendues', block.closed_lines_eur ?? null],
    ].map(([label, value]) => ({ label, value, text: signedEuros(value) })),
    unrecorded:
      missing.length > 0
        ? `Dividendes détachés mais pas saisis, donc pas comptés : ${missing.join(', ')}.`
        : null,
    reason: pnlEur === null ? (reason ? `Non calculé : ${reason}.` : 'Non calculé.') : null,
  };
}
