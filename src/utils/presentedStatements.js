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

// Unités servies par `rows[].units` (D79) : `DKK`, `USD/shares`, `shares`,
// `null`. Un jeu écrit avant n'a pas la clé : jamais « dollars » par défaut.
const CURRENCY = /^[A-Z]{3}$/;
const PER_SHARE = /^([A-Z]{3})\/shares$/;
const UNKNOWN_UNIT = 'devise non précisée';
const currencyNames = new Intl.DisplayNames(['fr'], { type: 'currency' });

function unitText(unit) {
  if (unit === null) return UNKNOWN_UNIT;
  if (CURRENCY.test(unit)) return `en ${unit}`;
  if (unit === 'shares') return 'nombre d’actions';
  const perShare = PER_SHARE.exec(unit);
  return perShare ? `en ${perShare[1]} par action` : `unité : ${unit}`;
}

/** Unité de chaque colonne qui porte une valeur ; `undefined` pour un vide. */
const servedUnits = (row) =>
  (row.values ?? []).map((v, i) => (v === null || v === undefined ? undefined : row.units?.[i] ?? null));

const currenciesOf = (rows) => [
  ...new Set(rows.flatMap((r) => (r.abstract ? [] : servedUnits(r))).filter((u) => u && CURRENCY.test(u))),
].sort();

function currencySentence(currencies) {
  if (currencies.length === 0) return 'Devise non précisée.';
  if (currencies.length > 1) {
    return `Plusieurs devises dans ce tableau (${currencies.join(', ')}) : écrites sur chaque ligne.`;
  }
  const [code] = currencies;
  return `Montants en ${code} (${currencyNames.of(code)}), sauf mention sur la ligne.`;
}

/**
 * Ce que la ligne dit de son unité : rien quand c'est la devise du tableau, une
 * mention de ligne sinon, une mention par cellule quand les colonnes diffèrent.
 */
function rowUnits(row, tableCurrency) {
  const units = servedUnits(row);
  const distinct = [...new Set(units.filter((u) => u !== undefined))];
  if (distinct.length > 1) {
    return { note: null, cells: units.map((u) => (u === undefined ? null : unitText(u))) };
  }
  const [unit] = distinct;
  // Sans aucune devise lue, l'en-tête le dit déjà pour tout le tableau.
  const silent = unit === undefined || unit === tableCurrency || (unit === null && !tableCurrency);
  return { note: silent ? null : unitText(unit), cells: [] };
}

const filingLine = (filings, accession) => {
  const filing = filings.find((f) => f.accession_no === accession);
  return filing ? `dépôt du ${isoDayLabel(filing.filing_date)}` : `dépôt ${accession}`;
};

const rowView = (row, columns, filings, tableCurrency) => {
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
  const units = rowUnits(row, tableCurrency);
  return {
    concept: row.concept,
    label: row.label ?? row.concept,
    level: row.level ?? 0,
    heading: false,
    total: row.total === true,
    deducted: row.presented_sign === -1,
    recodedAs: row.same_label_concepts ?? [],
    unitNote: units.note,
    signFlipDates: flipped.map((r) => isoDayLabel(columns[r.column]?.fiscal_year_end)).filter(Boolean),
    cells: columns.map((col, i) => {
      const entry = restated.find((r) => r.column === i && r.sign_flip !== true);
      const origin = row.origin?.[i] ?? null;
      return {
        key: col.fiscal_year_end,
        text: amountText(row.values?.[i]),
        origin: origin ? `${filingLine(filings, origin)} (${origin})` : null,
        computed: computed.includes(i),
        unit: units.cells[i] ?? null,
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
  const currencies = currenciesOf(statement?.rows ?? []);
  const tableCurrency = currencies.length === 1 ? currencies[0] : null;
  return {
    currencyLine: currencySentence(currencies),
    columns: columns.map((c) => ({
      key: c.fiscal_year_end,
      end: isoDayLabel(c.fiscal_year_end) ?? c.fiscal_year_end,
      filed: isoDayLabel(c.filing_date),
      accession: c.accession_no,
    })),
    rows: (statement?.rows ?? [])
      .filter((r) => !(r.abstract && (XBRL_PLUMBING.test(r.label ?? '') || /Member$/.test(r.concept ?? ''))))
      .map((r) => rowView(r, columns, view.filings ?? [], tableCurrency)),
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
