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
 * ⚠️ PIÈGE DORMANT, VOLONTAIREMENT NON CORRIGÉ — `fx_rate_to_eur ?? 1`.
 *
 * Un taux absent fait compter un montant en DOLLARS comme s'il était en euros.
 * Ce n'est pas une valeur manquante traitée en zéro, c'est une valeur FAUSSE
 * fabriquée : à un change autour de 0,86, une ligne de 1,16 $ entrerait pour
 * 1,16 € au lieu de 1,00 €, soit +16 % sur cette ligne — et le résultat
 * sortirait sous un signe € qu'il ne mérite pas, exactement le défaut que la
 * conversion ci-dessus existe pour empêcher.
 *
 * Pourquoi il n'est PAS corrigé ici : mesuré le 2026-09-07, **zéro ligne sur
 * les 26** porte un `fx_rate_to_eur` nul. Une correction ne serait donc
 * vérifiable sur aucune donnée réelle, et le dépôt s'interdit de livrer un
 * correctif que seule une fixture inventée pourrait exercer.
 *
 * À QUELLE CONDITION IL SE RÉVEILLE — trois, et il suffit d'une :
 *
 * 1. une transaction est enregistrée avec `fx_rate_to_eur` nul. Le back lève
 *    aujourd'hui un 503 plutôt que de la persister, donc cela suppose que
 *    cette garde saute ou soit contournée ;
 * 2. une restauration en masse réinjecte des lignes antérieures à cette garde,
 *    dont certaines pourraient porter le champ à nul ;
 * 3. une devise est ajoutée à `CURRENCIES` côté back sans que son taux soit
 *    câblé — le cas que le back nomme déjà comme la raison de n'en accepter
 *    que deux.
 *
 * Le jour où l'un des trois survient, ce `?? 1` doit devenir un refus explicite
 * (ligne exclue du total ET total marqué comme amputé), jamais un 1 silencieux.
 */
export function toEur(value, tx) {
  return (value ?? 0) * (tx.fx_rate_to_eur ?? 1);
}

/**
 * Frais cumulés en euros, sur TOUTES les lignes — ventes et dividendes compris.
 *
 * Doublon exact de `totals.fees_eur`, servi par `/portfolio/summary`. Mesuré
 * sur les 26 lignes réelles : 11,989266922825076 € des deux côtés.
 */
export function totalFeesEur(rows) {
  return rows.reduce((sum, tx) => sum + toEur(tx.fees, tx), 0);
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
  return rows
    .filter((tx) => tx.transaction_type === 'BUY')
    .reduce(
      (sum, tx) => sum + toEur((tx.quantity ?? 0) * (tx.unit_price ?? 0), tx),
      0
    );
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
