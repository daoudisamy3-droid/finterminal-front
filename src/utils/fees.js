/**
 * Les frais de courtage — les trois agrégats de la table, et les trois états
 * d'un montant de frais.
 *
 * Ce module est PUR : aucun JSX, aucun React, aucune dépendance. C'est ce qui
 * le rend vérifiable par `node scripts/check-fees.mjs` sur les 26 transactions
 * réelles, là où la logique noyée dans un `render` d'une colonne ne l'était
 * pas. Même raison d'exister que `utils/transactionForm.js`.
 *
 * Les trois agrégats ont été DÉPLACÉS depuis `TransactionsTable.jsx`, verbatim.
 * Aucune formule n'a changé : ils tombent toujours au dernier chiffre sur les
 * valeurs que le back sert, et c'est désormais un contrôle qui l'exige plutôt
 * qu'une coïncidence de définitions. Mesures :
 * `docs/phase0/frais_transactions_front.md`.
 *
 * Ce qui N'EST PAS supprimé, et pourquoi : le back sert déjà
 * `totals.fees_eur`, `totals.gross_invested_eur` et
 * `totals.fees_pct_of_gross_invested`. Les recalculer est un doublon, mesuré
 * SANS ÉCART — donc une dette, pas un défaut. Le ratio par transaction, lui,
 * n'a aucun équivalent servi : le back ne publie qu'un ratio par POSITION et
 * le ratio du pire ordre. Le supprimer perdrait le 22,22 % de la ligne #9 et
 * le 3 829,50 % de la ligne #22.
 */

/** Un montant de frais absent — on ignore ce que l'ordre a coûté. */
export const FEE_UNKNOWN = 'unknown';
/** Un zéro MESURÉ — l'ordre n'a coûté aucun frais, et c'est un fait. */
export const FEE_MEASURED_ZERO = 'measured_zero';
/** Des frais réellement prélevés. */
export const FEE_CHARGED = 'charged';

/**
 * L'état d'un montant de frais. Trois valeurs, jamais deux.
 *
 * Le défaut que cette fonction ferme : `if (!row.fees)` traitait `0` et `null`
 * de la même façon, parce que `0` est *falsy* en JavaScript. Mesuré sur le
 * portefeuille réel, **14 lignes sur 26 portent des frais à zéro** — un zéro
 * mesuré, pas une absence — et toutes affichaient le tiret réservé aux valeurs
 * inconnues. Le jour où une ligne aurait des frais réellement inconnus, elle
 * aurait rendu le MÊME tiret : « cet ordre n'a rien coûté » et « je ne sais
 * pas ce qu'a coûté cet ordre » sont deux affirmations différentes, et une
 * seule des deux est une bonne nouvelle.
 *
 * `null ≠ 0` dans les deux sens : l'absence ne devient pas un zéro, et le zéro
 * mesuré ne devient pas une absence.
 */
export function feeCase(fees) {
  if (fees === null || fees === undefined) return FEE_UNKNOWN;
  const value = Number(fees);
  if (Number.isNaN(value)) return FEE_UNKNOWN;
  return value === 0 ? FEE_MEASURED_ZERO : FEE_CHARGED;
}

/**
 * Convertit un montant en euros au taux du JOUR de la transaction.
 *
 * CONVERTIR AVANT D'ADDITIONNER. Les frais sont stockés en devise NATIVE :
 * 1,16 $ et 1,00 € ne s'additionnent pas, et le total serait affiché sous un
 * signe € qu'il ne mérite pas. Le premier jet le faisait, et l'écran rendait
 * 9,98 € là où la Phase 0 avait mesuré 9,00 € sur les mêmes 15 lignes.
 *
 * `fx_rate_to_eur` porte le taux du jour de la transaction, pas celui
 * d'aujourd'hui — c'est ce qu'il faut : on cumule ce qui a réellement été
 * décaissé, pas ce qu'il vaudrait au change actuel.
 *
 * UN TAUX ABSENT EST UN REFUS, PLUS UN 1 (F168-3, constat Z3-6 de l'audit du
 * 25/12). L'ancien `fx_rate_to_eur ?? 1` comptait des DOLLARS pour des euros
 * (1,16 $ entrait pour 1,16 € au lieu de 1,00 €), et `value ?? 0` un frais
 * inconnu pour un zéro. Il était laissé en piège dormant faute de ligne réelle
 * pour l'exercer (zéro sur 26 le 2026-09-07, toujours zéro le 2026-12-28) ;
 * l'audit l'a classé « latent » et la file l'a pris. Le refus ne change aucun
 * total réel : les 26 lignes portent toutes leurs frais et leur taux.
 *
 * Rend `null` quand le montant ou le taux manque. Une ligne en EUR sans taux
 * vaut son montant : un euro vaut un euro, ce n'est pas une valeur fabriquée.
 */
export function toEur(value, tx) {
  if (value === null || value === undefined) return null;
  const amount = Number(value);
  if (Number.isNaN(amount)) return null;
  const rate = tx.fx_rate_to_eur ?? (tx.currency === 'EUR' ? 1 : null);
  if (rate === null || Number.isNaN(Number(rate))) return null;
  return amount * Number(rate);
}

// Somme des montants convertibles, et le compte de ceux qui ne le sont pas.
function sumEur(rows, amountOf) {
  return rows.reduce(
    (acc, tx) => {
      const v = toEur(amountOf(tx), tx);
      return v === null ? { ...acc, excluded: acc.excluded + 1 } : { ...acc, total: acc.total + v };
    },
    { total: 0, excluded: 0 }
  );
}

const feesOf = (tx) => tx.fees;
const buys = (rows) => rows.filter((tx) => tx.transaction_type === 'BUY');
const grossOf = (tx) =>
  tx.quantity === null || tx.quantity === undefined || tx.unit_price === null || tx.unit_price === undefined
    ? null
    : tx.quantity * tx.unit_price;

/**
 * Frais cumulés en euros, sur les lignes CONVERTIBLES — ventes et dividendes
 * compris. `feesFooter` dit combien en sont écartées.
 *
 * Doublon exact de `totals.fees_eur`, servi par `/portfolio/summary`. Mesuré
 * sur les 26 lignes réelles : 11,989266922825076 € des deux côtés.
 */
export function totalFeesEur(rows) {
  return sumEur(rows, feesOf).total;
}

/**
 * Brut d'achat en euros — les `BUY` seuls, frais EXCLUS.
 *
 * Doublon exact de `totals.gross_invested_eur`. Mesuré : 327,93805243152605 €
 * des deux côtés.
 *
 * L'asymétrie du ratio est assumée et identique côté back : le numérateur
 * (`totalFeesEur`) contient les frais de vente, le dénominateur ne contient
 * que les achats.
 */
export function grossBuysEur(rows) {
  return sumEur(buys(rows), grossOf).total;
}

/**
 * Le pied de page du registre : les deux sommes, et le nombre d'opérations
 * écartées parce qu'un frais, un brut ou un taux manque. Un total amputé le
 * dit ; il ne se fait jamais passer pour complet.
 */
export function feesFooter(rows) {
  const fees = sumEur(rows, feesOf);
  const gross = sumEur(buys(rows), grossOf);
  // Compté par opération : un achat écarté des deux sommes ne compte qu'une fois.
  const excluded = rows.filter(
    (tx) =>
      toEur(tx.fees, tx) === null ||
      (tx.transaction_type === 'BUY' && toEur(grossOf(tx), tx) === null)
  ).length;
  const s = excluded > 1 ? 's' : '';
  return {
    total: fees.total,
    gross: gross.total,
    excluded,
    incompleteSentence:
      excluded === 0
        ? null
        : `${excluded} opération${s} écartée${s} de ce total : un frais, un montant ou un taux de change y manque.`,
  };
}

/** Brut d'un ordre en devise native : quantité × prix, hors frais. */
export function orderGross(row) {
  return (row.quantity ?? 0) * (row.unit_price ?? 0);
}

/**
 * Poids des frais sur UN ordre, en devise native. `null` si non calculable.
 *
 * Aucune conversion : `fees` et `quantity × unit_price` sont dans la même
 * devise sur une même ligne, et le quotient est donc juste sans change.
 *
 * C'est le seul des quatre calculs qui n'a PAS d'équivalent servi par
 * transaction. Le back publie un `fees_pct_of_gross` par POSITION — le 9,53 %
 * d'AIXA agrège trois achats dont l'un est à 22,22 % — et le seul ratio par
 * transaction qu'il nomme est celui du pire ordre, `fees_worst_order.ratio`.
 */
export function feeRatioOfOrder(row) {
  const gross = orderGross(row);
  if (!Number.isFinite(gross) || gross <= 0) return null;
  const fees = row.fees;
  if (fees === null || fees === undefined) return null;
  return Number(fees) / gross;
}
