import { ExpandableNote } from '../ui';
import { formatCurrency, formatNumber } from '../../utils/format';
import { cashUnavailableReasonLabel, unrepresentableMovementLabel } from './labels';

const isMissing = (value) =>
  value === null || value === undefined || Number.isNaN(value);

/**
 * Les liquidités — une absence NOMMÉE, jamais un zéro.
 *
 * `cash_eur` est servi `null` par le back tant que des mouvements réels ne sont
 * pas représentables : les retraits et les conversions de devise internes au
 * courtier. `cash_unavailable_reason` dit lequel.
 *
 * La raison du premier a CHANGÉ sans que l'écran bouge, et le commentaire le
 * disait encore de travers. Le type `WITHDRAWAL` existe désormais (back PR
 * #84) : un retrait se saisit, et cet écran offre la case. Ce qui manque n'est
 * plus le type mais la SOUSTRACTION — `compute_cash` enregistre le retrait
 * sans le consommer, parce que le soustraire éloignerait le solde de la
 * réalité tant que la conversion de devise manque (mesuré : −9,18 € → −61,71 €
 * contre +99,25 € réels). `WITHDRAWAL` reste donc dans
 * `unrepresentable_movements`, et cet écran continue à le nommer.
 *
 * **Afficher « 0,00 € » serait le pire rendu possible.** Le compte n'est pas
 * vide — il contient 115,91 USD, soit 99,25 € mesurés au 2026-08-22 — et le
 * calcul, lui, donne **−9,18 €**. Un zéro affirmerait une chose fausse ; une
 * cellule vide laisserait croire à un oubli ; le montant calculé ferait passer
 * pour un solde un chiffre que le back refuse explicitement de servir comme
 * tel, à 108,43 € de la réalité.
 *
 * D'où trois niveaux : le mot « non représentable » en surface, la raison à
 * côté, et le diagnostic replié — où `computed_eur` est étiqueté pour ce qu'il
 * est. Le back sert ce chiffre pour qu'on puisse suivre son raisonnement, pas
 * pour qu'on l'affiche à la place du solde.
 */
export default function CashLine({ cashEur, unavailableReason, diagnostics }) {
  // Le jour où le back saura le calculer, il servira un nombre et cette
  // branche-là s'affichera — c'est le CHIFFRE qui change, pas un avertissement
  // qui disparaît.
  if (!isMissing(cashEur)) {
    return (
      <div className="flex items-baseline gap-2 text-xs">
        <span className="text-text-tertiary">Liquidités</span>
        <span className="font-mono font-tabular text-text-primary">
          {formatCurrency(cashEur, 'EUR')}
        </span>
      </div>
    );
  }

  const reason = cashUnavailableReasonLabel(unavailableReason);
  const movements = (diagnostics?.unrepresentable_movements ?? [])
    .map(unrepresentableMovementLabel)
    .filter(Boolean);

  const pockets = Object.entries(diagnostics?.pockets_native ?? {});

  const terms = [
    // `computed_eur` en tête ET étiqueté : c'est le chiffre qu'il ne faut PAS
    // lire comme un solde, donc il est nommé avant d'être montré.
    isMissing(diagnostics?.computed_eur)
      ? null
      : `Solde calculé depuis les transactions : ${formatCurrency(
          diagnostics.computed_eur,
          'EUR'
        )} — servi comme diagnostic, jamais comme solde.`,
    isMissing(diagnostics?.deposits_eur)
      ? null
      : `Versements : ${formatCurrency(diagnostics.deposits_eur, 'EUR')}${
          isMissing(diagnostics?.deposits_count)
            ? ''
            : ` (${formatNumber(diagnostics.deposits_count, 0)})`
        }.`,
    isMissing(diagnostics?.purchases_eur)
      ? null
      : `Achats : ${formatCurrency(diagnostics.purchases_eur, 'EUR')}.`,
    isMissing(diagnostics?.sales_eur)
      ? null
      : `Ventes : ${formatCurrency(diagnostics.sales_eur, 'EUR')}.`,
    isMissing(diagnostics?.dividends_eur)
      ? null
      : `Dividendes : ${formatCurrency(diagnostics.dividends_eur, 'EUR')}.`,
    pockets.length === 0
      ? null
      : `Poches en devise native : ${pockets
          .map(([currency, amount]) => formatCurrency(amount, currency))
          .join(' · ')}.`,
  ].filter(Boolean);

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline gap-2 flex-wrap text-xs">
        <span className="text-text-tertiary">Liquidités</span>
        {/* « non représentable » et pas « — » : un tiret dit « pas de donnée »,
            ces deux mots disent POURQUOI il n'y en a pas. */}
        <span className="text-text-secondary italic">non représentable</span>
        {reason && <span className="text-text-tertiary">— {reason}</span>}
        {movements.length > 0 && (
          <span className="text-text-tertiary">({movements.join(', ')})</span>
        )}
      </div>

      <ExpandableNote
        label="Diagnostic servi par le back"
        items={terms}
        numbered={false}
        // La phrase du back est rendue VERBATIM, y compris ses chiffres. Elle
        // porte la mesure qui justifie le `null` — 108,43 € d'écart — et la
        // réécrire ferait diverger deux descriptions du même compromis.
        outro={diagnostics?.note ?? null}
      />
    </div>
  );
}
