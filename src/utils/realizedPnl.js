import { formatCurrency } from './format.js';
import { splitsUnread } from './unvaluedLine.js';

/**
 * Le « P&L réalisé » de `/portfolio/summary` (F99, back D132 `#951`).
 *
 * Jusqu'à `v15`, `realized_pnl_eur` convertissait un résultat en dollars au
 * change du jour de la LECTURE : le même NVO vendu valait -1,73 € un jour, autre
 * chose le lendemain. Depuis `v16`, chaque opération est au change enregistré
 * avec elle, et une ligne encore détenue porte le résultat de ses ventes
 * partielles, compté dans le total. Les dividendes n'y sont pas.
 *
 * Rien n'est additionné ici : chaque montant est celui servi.
 */

export const RULE_OPERATION = 'Au change enregistré avec chaque opération, hors dividendes.';
export const RULE_READING = 'Converti au change du jour de la lecture, hors dividendes.';
export const NO_RATE = 'Non calculé : une vente n’a pas de taux de change enregistré.';

// `v16` → 16 ; une forme absente ou illisible → null.
function versionOf(shapeVersion) {
  const m = /^v(\d+)$/.exec(shapeVersion ?? '');
  return m ? Number(m[1]) : null;
}

const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const signed = (v) => `${v > 0 ? '+' : ''}${formatCurrency(v, 'EUR')}`;

/**
 * `summary` : le corps de `/portfolio/summary`.
 *
 * - `rule` : la règle de change du montant, dite seulement quand la forme la
 *   fixe (`v16` et après : celle de chaque opération ; avant : celle du jour) ;
 * - `reason` : pourquoi le total est absent, seulement quand la forme le sait
 *   (`v17` : les divisions d'actions d'un titre vendu n'ont pas été lues) ;
 * - `partialSales` : les lignes ENCORE DÉTENUES au résultat de vente non nul,
 *   comptées dans le total mais absentes de la liste des lignes clôturées ;
 * - `partialNote` : la phrase qui les nomme, ou null.
 */
export function realizedView(summary) {
  const version = versionOf(summary?.shape_version);
  const perOperation = version !== null && version >= 16;
  const value = summary?.totals?.realized_pnl_eur;

  const partialSales = perOperation
    ? (summary?.open_positions ?? [])
        .filter((p) => finite(p?.realized_pnl_eur) && p.realized_pnl_eur !== 0)
        .map((p) => ({ ticker: p.ticker, value: p.realized_pnl_eur, text: signed(p.realized_pnl_eur) }))
    : [];

  const unread = [...(summary?.open_positions ?? []), ...(summary?.closed_positions ?? [])]
    .filter(splitsUnread)
    .map((p) => p.ticker);
  const cause = unread.length
    ? `Non calculé : les divisions d’actions de ${unread.join(', ')} n’ont pas été lues.`
    : NO_RATE;

  return {
    value: finite(value) ? value : null,
    rule: version === null ? null : perOperation ? RULE_OPERATION : RULE_READING,
    reason: perOperation && !finite(value) ? cause : null,
    partialSales,
    partialNote: partialSales.length
      ? `Compte aussi les ventes de lignes encore détenues : ${partialSales
          .map((p) => `${p.ticker} ${p.text}`)
          .join(', ')}.`
      : null,
  };
}

/**
 * Le résultat déjà réalisé d'une ligne OUVERTE (vente partielle), en `v16`.
 * `null` quand rien n'a été vendu, que le champ n'est pas servi, ou que la
 * vente n'a pas de taux : la cellule n'affiche alors rien de plus.
 */
export function openLineRealizedText(row) {
  if (splitsUnread(row)) return 'Déjà vendu : non calculé';
  const v = row?.realized_pnl_eur;
  if (!finite(v) || v === 0) return null;
  // PAS « dont » : `total_pnl_eur` porte sur ce qui reste détenu, sans ce
  // résultat (le back le sert à part depuis D132).
  return `Déjà vendu : ${signed(v)}, hors de ce montant`;
}
