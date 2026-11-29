/**
 * États tels que l'émetteur les présente (`/presented-statements`, back `#517`
 * et `#692`) — R34-2.
 *
 * Pur : le corps de la route devient une vue. Rien n'est recalculé, converti ni
 * retourné : la valeur écrite est la valeur servie, le signe présenté et les
 * retraitements sont DITS à côté. Vérifié par
 * `npm run check:presented-statements`.
 */

import { refusalView } from './nonUsCoverage.js';
import { formatNumber } from './format.js';
import { isoDayLabel } from './quarters10q.js';
import { UNAVAILABLE_REASONS } from '../components/fundamentals/presentedStatementsLabels.js';

// Rubriques de structure XBRL, sans texte de l'émetteur : jamais affichées.
const XBRL_PLUMBING = /\[(Abstract|Table|Axis|Domain|Line Items|Member)\]\s*$/;

export function extractPresentedStatements(response) {
  if (!response) return null;
  if (response.unavailable) return { unavailable: true, refusal: refusalView(response) };
  const data = response.data;
  if (!data) {
    if (!response.unavailable_reason) return null;
    return {
      unavailable: false,
      available: false,
      reason: response.unavailable_reason,
      detail: response.detail ?? null,
    };
  }
  return {
    unavailable: false,
    available: true,
    form: data.form ?? null,
    latestFilingDate: data.latest_filing_date ?? null,
    checkedOn: data.checked_on ?? null,
    checkedAgeDays: data.checked_age_days ?? null,
    staleAfterDays: data.stale_after_days ?? null,
    stale: data.stale === true,
    filings: data.filings ?? [],
    statements: data.statements ?? {},
  };
}

/** Phrase d'une absence : celle du serveur s'il en sert une, sinon le motif traduit. */
export function absenceLine(view) {
  return view.detail ?? UNAVAILABLE_REASONS[view.reason] ?? `Motif servi : ${view.reason}`;
}

/**
 * Montant tel que servi. La route ne sert aucune devise : aucun symbole. Un
 * petit nombre (bénéfice par action) garde ses décimales.
 */
export function amountText(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (value === 0) return '0';
  const small = Math.abs(value) < 1000;
  const exact = (d) => Math.round(value * 10 ** d) / 10 ** d === value;
  if (small) return formatNumber(value, exact(2) ? 2 : 4);
  return formatNumber(value, Number.isInteger(value) ? 0 : 2);
}

const filingLine = (filings, accession) => {
  const filing = filings.find((f) => f.accession_no === accession);
  return filing ? `dépôt du ${isoDayLabel(filing.filing_date)}` : `dépôt ${accession}`;
};

const rowView = (row, columns, filings) => {
  if (row.abstract) {
    return { concept: row.concept, label: row.label ?? row.concept, level: row.level ?? 0, heading: true };
  }
  const restated = row.restated ?? [];
  // Un signe contraire n'est pas un chiffre corrigé : dit sur la ligne, jamais
  // sur la cellule (D77).
  const flipped = restated.filter((r) => r.sign_flip === true);
  // Colonnes sans fait publié : la valeur est une somme faite à la lecture
  // (D78). Champ absent (jeu écrit avant) : rien n'est marqué.
  const computed = row.computed ?? [];
  return {
    concept: row.concept,
    label: row.label ?? row.concept,
    level: row.level ?? 0,
    heading: false,
    total: row.total === true,
    deducted: row.presented_sign === -1,
    recodedAs: row.same_label_concepts ?? [],
    signFlipDates: flipped.map((r) => isoDayLabel(columns[r.column]?.fiscal_year_end)).filter(Boolean),
    cells: columns.map((col, i) => {
      const entry = restated.find((r) => r.column === i && r.sign_flip !== true);
      const origin = row.origin?.[i] ?? null;
      return {
        key: col.fiscal_year_end,
        text: amountText(row.values?.[i]),
        origin: origin ? `${filingLine(filings, origin)} (${origin})` : null,
        computed: computed.includes(i),
        restated: entry
          ? {
              first: amountText(entry.first_reported),
              source: filingLine(filings, entry.first_reported_in),
            }
          : null,
      };
    }),
  };
};

/** Un des trois états : ses exercices et ses lignes, dans l'ordre servi. */
export function statementView(view, key) {
  const statement = view?.statements?.[key];
  const columns = statement?.columns ?? [];
  return {
    columns: columns.map((c) => ({
      key: c.fiscal_year_end,
      end: isoDayLabel(c.fiscal_year_end) ?? c.fiscal_year_end,
      filed: isoDayLabel(c.filing_date),
      accession: c.accession_no,
    })),
    rows: (statement?.rows ?? [])
      .filter((r) => !(r.abstract && (XBRL_PLUMBING.test(r.label ?? '') || /Member$/.test(r.concept ?? ''))))
      .map((r) => rowView(r, columns, view.filings ?? [])),
  };
}

export function headerLine(view) {
  const parts = [];
  if (view.form && view.latestFilingDate) {
    parts.push(`Dernier ${view.form} déposé le ${isoDayLabel(view.latestFilingDate)}`);
  }
  if (view.checkedOn) parts.push(`vérifié à la SEC le ${isoDayLabel(view.checkedOn)}`);
  return parts.join(' · ');
}

export function staleLine(view) {
  if (!view?.stale) return null;
  return `Comptes pas revérifiés depuis ${view.checkedAgeDays} jours (seuil : ${view.staleAfterDays} jours) : un dépôt plus récent peut manquer.`;
}
