// F160 (back D236-3, `#1299`) : `/fundamentals` servi par Yahoo nomme dans
// `absent_lines.income` les lignes surveillées que la réponse de Yahoo ne porte
// sur aucune période. Mesuré le 2026-12-20 : les six sur EOG et AIXA.DE, en
// annuel comme en trimestriel. Une ligne nommée reste à l'écran, vide, avec
// sa phrase ; rien n'est mis à sa place.

const BASE =
  "Yahoo ne sert pas cette ligne pour ce titre : elle est vide sur toutes les périodes de sa réponse. Rien n'est mis à sa place.";

// Les deux lignes que Yahoo sert encore et qui ressemblent à celles qui
// manquent. Mesures du back : D236-2 (`Operating Revenue` concorde avec le
// chiffre déposé à la SEC sur 189 exercices sur 223, Visa +29 %, Philip Morris
// +131 %) ; `Normalized EBITDA` est retraité des éléments exceptionnels.
const NOT_A_SUBSTITUTE = {
  'Total Revenue':
    " Le « revenu d'exploitation » que Yahoo sert encore est une autre grandeur : il s'écarte du chiffre déposé à la SEC sur 34 exercices sur 223 mesurés (Visa +29 %, Philip Morris +131 %).",
  EBITDA:
    " L'« EBITDA normalisé » que Yahoo sert encore est une autre grandeur, retraitée des éléments exceptionnels.",
};

/** Phrase d'une ligne Yahoo nommée absente. */
export function absentLineNote(yahooLine) {
  return BASE + (NOT_A_SUBSTITUTE[yahooLine] ?? '');
}

/** Note courte d'une case de la colonne Yahoo (vue Trimestres 10-Q). */
export const ABSENT_CELL_NOTE = 'ligne que Yahoo ne sert pas pour ce titre';

/**
 * `absent_lines.income` du corps, ou `null` : autre source
 * (`absent_lines: null`, `source_is_not_yahoo`) ou back d'avant D236-3 (clé
 * absente). `null` n'ajoute rien à l'écran.
 */
export function absentIncomeLines(response) {
  const lines = response?.absent_lines?.income;
  return Array.isArray(lines) ? lines : null;
}
