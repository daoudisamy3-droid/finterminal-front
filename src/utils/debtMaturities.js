// Échéancier de la dette (F116) — vue du bloc `debt_maturities` de
// `/fundamentals/long`. Rien n'est additionné ni calculé hors des dates.
import * as L from '../components/fundamentals/debtMaturitiesLabels.js';
import { formatLargeAmount } from './analysts.js';

const frDate = (iso) => (iso ? iso.split('-').reverse().join('/') : '—');

// Le mois de fin d'une tranche : la clôture décalée de N années. Au mois et pas
// au jour, les exercices de 52 ou 53 semaines ne tombant pas à date fixe.
const until = (end, years) => (years ? `${end.slice(5, 7)}/${Number(end.slice(0, 4)) + years}` : null);

// `debtByYear` : la série `long_term_debt` du même corps, pour dire ce que le
// dernier bilan porte quand l'échéancier est d'avant. À 0, le back ne le sert
// plus du tout (D153, TTAN).
export function debtMaturitiesView(block, debtByYear) {
  if (!block) return { state: 'absent', reason: L.ABSENT, rows: [] };
  if (block.reason) {
    const reason =
      L.REASONS[block.reason]?.(frDate(block.last_schedule_end), frDate(block.latest_fiscal_year_end)) ?? L.ABSENT;
    return { state: 'none', reason, rows: [] };
  }
  const end = block.fiscal_period_end;
  if (!end || !block.tranches) return { state: 'absent', reason: L.ABSENT, rows: [] };
  const latest = block.latest_fiscal_year_end;
  const lagYears = latest ? Math.round((Date.parse(latest) - Date.parse(end)) / (365.25 * 86400000)) : 0;
  const atLatest = Object.values(debtByYear ?? {}).find((p) => p.end === latest);
  return {
    state: 'content',
    end: frDate(end),
    latestEnd: frDate(latest),
    lagYears,
    latestDebt:
      lagYears > 0 && typeof atLatest?.value === 'number'
        ? formatLargeAmount(atLatest.value, block.unit)
        : null,
    family: block.family,
    form: block.form ?? '—',
    filed: frDate(block.filed),
    rows: L.TRANCHES.map(([key, label, years]) => ({
      key,
      label,
      until: until(end, years),
      amount: formatLargeAmount(block.tranches[key], block.unit),
    })),
  };
}
