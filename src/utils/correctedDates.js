import { isoDayLabel } from './quarters10q';

/**
 * Exercices dont le back a corrigé la date de fin (F148, suite de D220-2) : la
 * société balise une date fausse (`fiscal_year_end_tagged`), `fiscal_year_end`
 * est la vraie. Une ligne n'est écrite que si les DEUX dates se lisent : sans
 * la vraie date, rien ne serait affiché de juste ; sans la balisée, il n'y a
 * rien à dire. Ordre servi, rien n'est recalculé.
 */
export function correctedDatesView(payVsPerformance) {
  const years = payVsPerformance?.years ?? [];
  const items = years
    .map((y) => ({ kept: isoDayLabel(y.fiscalYearEnd), tagged: isoDayLabel(y.fiscalYearEndTagged) }))
    .filter((d) => d.kept && d.tagged);
  return { items };
}
