/**
 * Catalogue des signaux de la littérature : lecture des deux corps servis.
 * Logique pure. Aucun compte, tri ni seuil n'est recalculé : les totaux, le
 * seuil du t-stat et le « au moins 3 » sont ceux du back.
 */
import { formatNumber, formatPercent } from './format.js';
import {
  RS_EVIDENCE,
  RS_KINDS,
  RS_MEANING,
  RS_NOT_PUBLISHED,
  RS_QUALITY,
  RS_UNAVAILABLE,
  RS_WEIGHTS,
} from '../components/tools/researchSignalsLabels.js';

export const RS_PAGE = 50;

export const EMPTY_RS_FILTERS = { q: '', kind: '', evidence: '', category: '', data: '', strict: false };

/** Paramètres de la route : un filtre vide n'est pas envoyé. */
export function listParams(filters, offset = 0, threshold = 3) {
  const q = filters.q.trim();
  return {
    limit: RS_PAGE,
    offset,
    ...(q.length >= 2 ? { q } : {}),
    ...(filters.kind ? { kind: filters.kind } : {}),
    ...(filters.evidence ? { replication_in_op: filters.evidence } : {}),
    ...(filters.category ? { economic_category: filters.category } : {}),
    ...(filters.data ? { data_category: filters.data } : {}),
    ...(filters.strict ? { min_t_stat: threshold } : {}),
  };
}

/** Code traduit mot pour mot ; inconnu : tel quel ; absent : `null`. */
function word(table, code) {
  if (code == null || code === '') return null;
  return table[code] ?? String(code);
}

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * La clé sous laquelle le back COMPTE les champs vides (`summarise`,
 * `app/services/research_signals.py`). Son filtre, lui, exige un champ non vide
 * (`filter_entries`, `same`) : la choisir rendrait toujours zéro signal alors
 * que le décompte en annonce N (F171-5, Z2-12). Elle n'est donc pas un choix du
 * filtre ; son décompte est montré à part, non filtrable.
 */
export const RS_UNFILLED = '(non renseigné)';

function filterOptions(counts) {
  const entries = counts ?? {};
  return {
    codes: Object.keys(entries).filter((code) => code !== RS_UNFILLED),
    unfilled: isNumber(entries[RS_UNFILLED]) ? entries[RS_UNFILLED] : null,
  };
}

function row(s) {
  const years =
    s.sample_start_year != null && s.sample_end_year != null ? `${s.sample_start_year}–${s.sample_end_year}` : null;
  return {
    acronym: s.acronym,
    description: s.description ?? null,
    reference: [s.authors, s.year, s.journal].filter((v) => v != null && v !== '').join(' · '),
    sample: years,
    kind: word(RS_KINDS, s.kind),
    evidence: word(RS_EVIDENCE, s.replication_in_op),
    returnText: isNumber(s.published_return_pct_per_month)
      ? `${formatPercent(s.published_return_pct_per_month, { alreadyPercent: true })} par mois`
      : RS_NOT_PUBLISHED,
    tStatText: isNumber(s.published_t_stat) ? formatNumber(s.published_t_stat) : RS_NOT_PUBLISHED,
    // Tri-état servi : `null` (pas de t-stat) ne dit rien du seuil.
    atLeast: s.t_stat_at_least_3 === true ? true : s.t_stat_at_least_3 === false ? false : null,
  };
}

/** En-tête commun aux deux routes : licence, date du jeu, ce que la preuve dit. */
function header(data) {
  return {
    attribution: data.attribution ?? null,
    license: data.license ?? null,
    sourcePage: typeof data.source_page === 'string' && data.source_page.startsWith('https://') ? data.source_page : null,
    datasetDate: isoDay(data.dataset_last_modified),
    meaning: word(RS_MEANING, data.meaning),
    multipleTesting: data.multiple_testing_note ?? null,
    threshold: isNumber(data.t_stat_reference_threshold) ? data.t_stat_reference_threshold : null,
  };
}

function isoDay(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
}

function refusal(body) {
  if (body?.source !== 'none') return null;
  const code = body.unavailable_reason;
  return {
    state: 'unavailable',
    reason: RS_UNAVAILABLE[code] ?? `Indisponible (raison servie : ${code ?? '—'}).`,
  };
}

export function listView(body) {
  const refused = refusal(body);
  if (refused) return refused;
  const data = body?.data;
  if (!data || !Array.isArray(data.signals) || !data.summary || !data.filtered) return { state: 'malformed' };
  const { summary, filtered } = data;
  const kinds = filterOptions(summary.by_kind);
  const evidence = filterOptions(summary.by_replication_in_op);
  const categories = filterOptions(summary.by_economic_category);
  const dataCategories = filterOptions(summary.by_data_category);
  return {
    state: 'ready',
    ...header(data),
    rows: data.signals.map(row),
    total: summary.signals ?? null,
    byKind: Object.entries(summary.by_kind ?? {}).map(([code, n]) => ({ code, label: word(RS_KINDS, code) ?? code, n })),
    withTStat: summary.with_published_t_stat ?? null,
    atLeast196: summary.t_stat_at_least_1_96 ?? null,
    atLeastThreshold: summary.t_stat_at_least_3 ?? null,
    options: {
      kinds: kinds.codes,
      evidence: evidence.codes,
      categories: categories.codes,
      data: dataCategories.codes,
    },
    // Signaux comptés sans valeur pour ce champ ; `null` : aucun.
    unfilled: {
      kinds: kinds.unfilled,
      evidence: evidence.unfilled,
      categories: categories.unfilled,
      data: dataCategories.unfilled,
    },
    matches: filtered.signals,
    offset: filtered.offset,
    served: filtered.served,
    truncated: filtered.truncated === true,
  };
}

const present = (v) => v != null && v !== '';

export function sheetView(body) {
  if (body?.notFound) return { state: 'unknown' };
  const refused = refusal(body);
  if (refused) return refused;
  const s = body?.data?.signal;
  if (!s) return { state: 'malformed' };
  const construction = [
    ['Catégorie économique', s.economic_category],
    ['Données utilisées', s.data_category],
    ['Forme du signal', s.form_category],
    ['Signe (colonne « Sign »)', s.sign],
    ['Poids des actions', word(RS_WEIGHTS, s.stock_weight)],
    ['Part achetée et vendue (quantile)', s.ls_quantile],
    ['Durée de détention (mois)', s.portfolio_period],
    ['Mois de départ', s.start_month],
    ['Filtre d’échantillon', s.sample_filter],
    ['Filtre de quantile', s.quantile_filter],
    ['Test dans l’article', s.test_in_op],
    ['Tableau de l’article', s.key_table_in_op],
    ['Reproduction par le catalogue', s.replication_quality ? `${word(RS_QUALITY, s.replication_quality)} (${s.replication_quality})` : null],
    ['Citations (Google Scholar)', isNumber(s.scholar_citations) ? formatNumber(s.scholar_citations, 0) : null],
  ].filter(([, value]) => present(value));
  return {
    state: 'ready',
    ...header(body.data),
    ...row(s),
    evidenceCode: s.replication_in_op ?? null,
    definition: s.detailed_definition ?? null,
    summaryText: s.evidence_summary ?? null,
    notes: s.notes ?? null,
    construction,
  };
}
