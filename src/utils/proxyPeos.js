/**
 * Années où la circulaire balise plusieurs dirigeants (F132, suite de D171) :
 * le back rend les deux totaux à `null`, le motif et `peos`. Rien n'est
 * additionné ni choisi ici non plus.
 */

/**
 * Les mots de la colonne que certains émetteurs collent au nom (GPOR :
 * `SummaryCompensationTableTotalForPEO1CuttMember`), et le rôle numéroté
 * (`PEO1`, `PEO32` ; les chiffres ne partent qu'avec lui, sinon « Peo2 »
 * deviendrait « Peo »). Même liste que `_COLUMN_WORDS` du back
 * (`app/services/governance.py`), plus le rôle, sans sa dernière branche (une
 * majuscule isolée) : le back l'emploie pour apparier deux moitiés, ici elle
 * mangerait l'initiale d'un nom (« JohnDEvans »).
 */
const COLUMN_WORDS = /Summary|Compensation|Table|Total|Actually|Paid|[Ff]or(?=[A-Z])|[Tt]o(?=[A-Z])|PEO\d*/g;

/**
 * « podd:JamesHollingsheadMember » → « James Hollingshead ». La circulaire ne
 * publie que cette balise par personne. « Mc » reste collé (McEvoy, PODD).
 * Les mots de la colonne et le rôle sont retirés (« …ForPEO1CuttMember » →
 * « Cutt », GPOR) ; un membre qui n'est QUE un rôle (« Peo2 », ENOV 2025) garde
 * son texte : jamais un nom vide.
 */
export function personName(member) {
  if (!member) return null;
  const tag = String(member).replace(/^[^:]*:/, '').replace(/Member$/, '');
  const bare = tag.replace(COLUMN_WORDS, '');
  const name = (bare || tag)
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
