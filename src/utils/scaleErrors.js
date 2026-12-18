/**
 * Montants que le back retire parce que la circulaire les balise à une échelle
 * fausse (F142, suite de D217) : `LMAT` balise mille fois sa paie. Seules les
 * trois grandeurs du graphique comptent : dire qu'on a retiré le rendement des
 * pairs, jamais affiché ici, ne renverrait à rien.
 */
const DRAWN = [
  // « peos » : une année à plusieurs dirigeants, dont les deux montants partent.
  { field: 'peoTotalComp', codes: ['peo_total_comp', 'peos'] },
  { field: 'peoActuallyPaidComp', codes: ['peo_actually_paid_comp', 'peos'] },
  { field: 'totalShareholderReturn', codes: ['total_shareholder_return'] },
];

/** « 2021 à 2025 » si les années se suivent, sinon la liste. */
export function yearsText(years) {
  if (years.length === 2) return years.join(' et ');
  const follow = years.every((y, i) => i === 0 || Number(y) === Number(years[i - 1]) + 1);
  return years.length > 2 && follow ? `${years[0]} à ${years.at(-1)}` : years.join(', ');
}

/** Les grandeurs retirées, regroupées quand elles le sont les mêmes années. */
export function withheldView(payVsPerformance) {
  const years = payVsPerformance?.years ?? [];
  const groups = [];
  for (const { field, codes } of DRAWN) {
    const hit = years
      .filter((y) => codes.some((c) => y.scaleErrors?.includes(c)))
      .map((y) => String(y.fiscalYearEnd ?? '—').slice(0, 4));
    if (hit.length === 0) continue;
    const text = yearsText(hit);
    const same = groups.find((g) => g.years === text);
    if (same) same.fields.push(field);
    else groups.push({ years: text, fields: [field] });
  }
  return {
    groups,
    payWithheld: groups.some((g) => g.fields.includes('peoTotalComp')),
    nothingLeft:
      groups.length > 0 && years.every((y) => DRAWN.every(({ field }) => y[field] == null)),
  };
}
