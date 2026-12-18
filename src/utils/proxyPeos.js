/**
 * Années où la circulaire balise plusieurs dirigeants (F132, suite de D171) :
 * le back rend les deux totaux à `null`, le motif et `peos`. Rien n'est
 * additionné ni choisi ici non plus.
 */

/**
 * « podd:JamesHollingsheadMember » → « James Hollingshead ». La circulaire ne
 * publie que cette balise par personne. « Mc » reste collé (McEvoy, PODD).
 */
export function personName(member) {
  if (!member) return null;
  const name = String(member)
    .replace(/^[^:]*:/, '')
    .replace(/Member$/, '')
    .replace(/(?<!Mc)(?<=[a-z])(?=[A-Z])/g, ' ')
    .trim();
  return name || String(member);
}

/**
 * Les exercices que le graphique laisse sans barre pour une raison servie. Une
 * année dont les montants sont à une échelle fausse (WOR 2025) n'a plus
 * personne à montrer : `withheldView` (F142) la nomme.
 */
export function peoYearsView(payVsPerformance) {
  return (payVsPerformance?.years ?? [])
    .filter((y) => y.peoUnavailableReason && !y.scaleErrors?.includes('peos'))
    .map((y) => ({
      year: y.fiscalYearEnd ? String(y.fiscalYearEnd).slice(0, 4) : '—',
      reason: y.peoUnavailableReason,
      people: (y.peos ?? []).map((p) => ({
        key: p.executive_member ?? null,
        name: personName(p.executive_member),
        granted: p.peo_total_comp ?? null,
        paid: p.peo_actually_paid_comp ?? null,
      })),
      // Le total que la société publie pour eux tous (F145), pas une personne :
      // chez PHUN, le seul versé connu.
      combined: y.peosCombined
        ? {
            granted: y.peosCombined.peo_total_comp ?? null,
            paid: y.peosCombined.peo_actually_paid_comp ?? null,
          }
        : null,
    }));
}
