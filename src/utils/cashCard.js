/**
 * Logique pure de la carte Liquidités — le chiffre, ses poches, ses absences.
 *
 * Sort du composant pour la même raison que `portfolioSeries.js`,
 * `transactionForm.js` et `fees.js` : ce sont les endroits où une erreur ne se
 * voit pas à l'œil. Un `null` qui prend la branche du zéro, un montant au
 * format anglais, un taux de change affiché alors qu'il n'a pas servi — rien de
 * tout cela ne se distingue d'un écran qui marche.
 * `scripts/check-cash-card.mjs` l'exécute sur le payload v10 RÉEL.
 *
 * ## `null` et `0` sont deux choses, dans les deux sens
 *
 * C'est la règle qui donne sa forme à ce fichier, et le back la porte déjà :
 *
 * - **`cash_eur` à `null`** = le solde n'est pas calculable, et
 *   `cash_unavailable_reason` dit pourquoi. La carte affiche « Indisponible »
 *   et la raison. **Jamais « 0,00 € »** : un zéro affirmerait que le compte est
 *   vide, ce qui est une autre phrase.
 * - **`cash_eur` à `0`** = le compte EST vide, et c'est une mesure. Elle
 *   s'affiche « 0,00 € ».
 *
 * `undefined` prend la même branche que `null`, et c'est délibéré : le défaut
 * réel du 2026-08-23 — les trois champs relus à la racine du payload au lieu de
 * `totals` — faisait arriver trois `undefined` en silence. Les traiter comme
 * absents est ce qui rend ce défaut visible plutôt que muet.
 *
 * ## Le taux ne s'affiche que s'il a SERVI
 *
 * La poche non-EUR est convertie au spot du jour. Si elle est absente, ou nulle
 * au centime exact, aucun taux n'est intervenu — l'afficher laisserait croire
 * que le chiffre en dépend. Et quand il s'affiche, il porte sa DATE : c'est la
 * règle « data age always visible » du produit, la même que `pricing.note` et
 * `fx_as_of` ailleurs sur cette page.
 */

// Extensions EXPLICITES, et c'est nécessaire : `scripts/check-cash-card.mjs`
// charge ce module sous Node, qui ne résout pas l'extensionless de Vite. Les
// trois autres utils vérifiés s'en sortaient en n'important aucun voisin ;
// celui-ci en importe trois, parce que réinventer un format de montant ou une
// table de libellés serait la faute que ces modules existent pour éviter.
import { formatCurrency } from './format.js';
import { formatDateShort } from './date.js';
import { cashUnavailableReasonLabel } from '../components/portfolio/labels.js';

export const CASH_CARD_LABEL = 'Liquidités';

// Le mot affiché à la place du montant quand il n'y en a pas. Pas un tiret : un
// tiret dit « pas de donnée », celui-ci dit qu'il y a quelque chose à savoir et
// que la raison est juste à côté.
export const CASH_UNAVAILABLE_TEXT = 'Indisponible';

// Devise de référence du portefeuille. Sa poche ne se convertit pas, donc elle
// n'appelle aucun taux.
const BASE_CURRENCY = 'EUR';

// Une poche sous ce seuil n'a pas eu besoin du change. Le même raisonnement que
// `_POCKET_EPS` côté back, et la même valeur : c'est la nullité FLOTTANTE, pas
// un arrondi d'affichage. La poche USD réelle vaut 0,0114 — bien au-dessus —
// donc elle appelle le taux et l'affiche.
const POCKET_EPS = 1e-12;

const isMissing = (value) =>
  value === null || value === undefined || Number.isNaN(value);

/**
 * Tout ce que la carte affiche, depuis le payload `/summary` v10.
 *
 * `cashEur`, `unavailableReason` et `diagnostics` viennent de `totals` ;
 * `fxAsOf` vient de la RACINE du payload. Confondre les deux est exactement le
 * défaut que `check:series` garde depuis le 2026-08-23.
 */
export function cashCardView({
  cashEur,
  unavailableReason,
  diagnostics,
  fxAsOf,
} = {}) {
  const available = !isMissing(cashEur);
  const pocketEntries = Object.entries(diagnostics?.pockets_native ?? {});
  const spotRate = diagnostics?.spot_usd_to_eur;

  // Le taux a-t-il servi ? Il faut une poche étrangère qui pèse quelque chose.
  const usedSpot =
    !isMissing(spotRate) &&
    pocketEntries.some(
      ([currency, amount]) =>
        currency !== BASE_CURRENCY && Math.abs(amount ?? 0) > POCKET_EPS
    );

  return {
    available,

    // « 130,01 € » ou « Indisponible ». `formatCurrency` porte le format FR —
    // virgule décimale, symbole après l'euro — et il est celui de toute la
    // page. Un `toFixed` local donnerait « 130.01 » sans que rien ne le dise.
    amount: available
      ? formatCurrency(cashEur, BASE_CURRENCY)
      : CASH_UNAVAILABLE_TEXT,

    // La raison, traduite par la table PARTAGÉE. Une raison que le front ne
    // connaît pas rend `null` plutôt qu'un identifiant machine — et son absence
    // se remarque, ce qui est le but.
    reason: available ? null : cashUnavailableReasonLabel(unavailableReason),

    // « 130,00 € · $ 0,01 ». Chaque poche dans SA devise, jamais converties
    // entre elles : un total qui mélange EUR et USD daterait de maintenant des
    // mouvements de mars. Le point médian est le séparateur déjà employé par
    // `CashLine` et par les poches du diagnostic.
    //
    // L'asymétrie du symbole — euro suffixé, dollar préfixé — est celle de
    // `formatCurrency` (`utils/format.js:12-15`), donc celle de tous les
    // montants de la page. En inventer une seconde ici serait pire que de s'y
    // tenir.
    pockets: pocketEntries.length
      ? pocketEntries
          .map(([currency, amount]) => formatCurrency(amount, currency))
          .join(' · ')
      : null,
    pocketCount: pocketEntries.length,

    // « 1 $ = 0,8620 € ». Quatre décimales : deux en cacheraient la moitié sur
    // un taux qui vaut 0,86.
    spot: usedSpot ? `1 $ = ${formatCurrency(spotRate, BASE_CURRENCY, 4)}` : null,
    spotAsOf: usedSpot && fxAsOf ? formatDateShort(fxAsOf) : null,

    // Ce que l'ancienne `CashLine` servait et que la carte ABSORBE, pour que
    // rien ne soit affiché deux fois et rien ne soit perdu.
    diagnosticTerms: diagnosticTerms(diagnostics),
    note: diagnostics?.note ?? null,
  };
}

/**
 * Les termes du diagnostic servi par le back.
 *
 * `computed_eur` est en TÊTE et ÉTIQUETÉ : c'est le chiffre qu'il ne faut pas
 * lire comme un solde. Il somme les flux, chacun au taux de son jour, là où
 * `cash_eur` convertit un solde au spot — l'écart entre les deux est la dérive
 * de change réalisée, et les confondre ferait passer une dérive pour une
 * erreur.
 *
 * Chaque terme est omis quand sa valeur manque : le back met les composantes à
 * `null` d'un coup dès qu'un mouvement n'est pas convertible, et une ligne « — »
 * n'apprendrait rien.
 */
function diagnosticTerms(diagnostics) {
  if (!diagnostics) return [];
  const d = diagnostics;
  const eur = (value) => formatCurrency(value, BASE_CURRENCY);
  const count = (value) => (isMissing(value) ? '' : ` (${value})`);

  return [
    isMissing(d.computed_eur)
      ? null
      : `Somme des flux, chacun au taux de son jour : ${eur(d.computed_eur)} — ` +
        `à rapprocher d'un relevé, jamais à lire comme un solde.`,
    isMissing(d.deposits_eur)
      ? null
      : `Versements : ${eur(d.deposits_eur)}${count(d.deposits_count)}.`,
    isMissing(d.withdrawals_eur)
      ? null
      : `Retraits : ${eur(d.withdrawals_eur)}${count(d.withdrawals_count)}.`,
    isMissing(d.fx_conversions_out_eur)
      ? null
      : `Changes, sorties : ${eur(d.fx_conversions_out_eur)}${count(d.fx_conversions_out_count)}.`,
    isMissing(d.fx_conversions_in_eur)
      ? null
      : `Changes, entrées : ${eur(d.fx_conversions_in_eur)}${count(d.fx_conversions_in_count)}.`,
    isMissing(d.purchases_eur) ? null : `Achats : ${eur(d.purchases_eur)}.`,
    isMissing(d.sales_eur) ? null : `Ventes : ${eur(d.sales_eur)}.`,
    isMissing(d.dividends_eur) ? null : `Dividendes : ${eur(d.dividends_eur)}.`,
  ].filter(Boolean);
}
