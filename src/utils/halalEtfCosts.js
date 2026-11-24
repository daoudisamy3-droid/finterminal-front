/**
 * `GET /portfolio/halal-etf-costs` (back #545, R52-1) : frais et rendements
 * PUBLIÉS des fonds halal US (SPUS, HLAL, UMMA, les huit classes Amana), lus
 * sur le dernier rapport annuel N-CSR de chaque classe. Logique pure, aucun
 * rendu.
 *
 * Enveloppe `{source, family, data}`, toujours 200 ; SEC muette → 503, qui
 * remonte en erreur (une panne ne se lit jamais « frais absents »). Quatre
 * issues :
 *
 *   pending    la requête court ;
 *   failed     erreur réseau ou 503 ;
 *   malformed  corps sans liste de fonds ;
 *   content    les classes, dans l'ORDRE SERVI, jamais retriées.
 *
 * `expense_ratio_pct` et `return_pct` sont déjà EN POUR CENT (0,45 = 0,45 %) :
 * rien n'est multiplié. `funds_read` est SERVI, jamais recompté. Un indice
 * se met en regard d'un rendement de la classe par sa PÉRIODE (début et fin
 * identiques), jamais par la position dans la liste.
 */
import {
  EXPENSE_KINDS,
  EXPENSE_REASONS,
  HALAL_ETF_COSTS_MEANINGS,
  INDEX_LABEL_REASONS,
  INDEX_REASONS,
  ROW_REASONS,
  SALES_LOADS,
} from '../components/portfolio/halalEtfCostsLabels.js';

const text = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
// Le nom déposé par SP Funds porte une suite d'espaces (« SP         Funds ») :
// on resserre l'affichage, sans rien changer d'autre au texte.
const squeeze = (v) => (text(v) ? v.replace(/\s+/g, ' ').trim() : null);
const translated = (code, table) => (code && Object.hasOwn(table, code) ? table[code] : null);
const periodKey = (start, end) => `${start ?? ''}|${end ?? ''}`;

function returnRow(r) {
  const load = text(r?.sales_load);
  return {
    horizon: text(r?.horizon),
    start: text(r?.start),
    end: text(r?.end),
    returnPct: num(r?.return_pct),
    salesLoadCode: load,
    salesLoadText: translated(load, SALES_LOADS),
  };
}

function indexRow(ix, labelReason) {
  const returns = Array.isArray(ix?.returns) ? ix.returns.map(returnRow) : [];
  return {
    member: text(ix?.member),
    label: text(ix?.label),
    labelReasonCode: text(ix?.label) ? null : labelReason,
    labelReasonText: text(ix?.label) ? null : translated(labelReason, INDEX_LABEL_REASONS),
    byPeriod: Object.fromEntries(returns.map((r) => [periodKey(r.start, r.end), r.returnPct])),
  };
}

function fundRow(f, i) {
  const unavailable = text(f?.unavailable_reason);
  const expenseReason = text(f?.expense_ratio_unavailable_reason);
  const indexReason = text(f?.index_unavailable_reason);
  const labelReason = text(f?.index_label_unavailable_reason);
  const returns = Array.isArray(f?.returns) ? f.returns.map(returnRow) : [];
  return {
    key: `${f?.class_id ?? 'x'}|${i}`,
    family: text(f?.family),
    symbol: text(f?.symbol),
    fundName: squeeze(f?.fund_name),
    className: squeeze(f?.class_name),
    form: text(f?.form),
    filingDate: text(f?.filing_date),
    accession: text(f?.accession_number),
    url: text(f?.url),
    periodEnd: text(f?.period_end),
    ageDays: num(f?.age_days),
    // Tri-état : seul `true` dit « ancien » ; `null` n'affirme rien.
    stale: f?.stale === true ? true : f?.stale === false ? false : null,
    unavailableCode: unavailable,
    unavailableText: translated(unavailable, ROW_REASONS),
    expenseRatioPct: num(f?.expense_ratio_pct),
    expenseReasonCode: expenseReason,
    expenseReasonText: translated(expenseReason, EXPENSE_REASONS),
    paidPer10kUsd: num(f?.expenses_paid_per_10k_usd),
    returns,
    indexes: Array.isArray(f?.broad_indexes) ? f.broad_indexes.map((ix) => indexRow(ix, labelReason)) : [],
    indexReasonCode: indexReason,
    indexReasonText: translated(indexReason, INDEX_REASONS),
  };
}

/** Les rendements d'une classe pour un horizon, dans l'ordre servi. */
export function returnsAt(fund, horizon) {
  return fund.returns.filter((r) => r.horizon === horizon);
}

/** Le rendement d'un indice sur la MÊME période qu'un rendement de la classe, ou `null`. */
export function indexReturnFor(index, fundReturn) {
  const v = index.byPeriod[periodKey(fundReturn.start, fundReturn.end)];
  return v === undefined ? null : v;
}

export function halalEtfCostsView(response, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError) return { state: 'failed' };
  const d = response?.data;
  if (!d || !Array.isArray(d.funds)) return { state: 'malformed' };

  const meaning = text(d.meaning);
  const kind = text(d.expense_ratio_kind);
  const funds = d.funds.map(fundRow);
  const ends = new Set(funds.map((f) => f.periodEnd).filter(Boolean));
  return {
    state: 'content',
    source: text(response.source),
    asOf: text(d.as_of),
    meaningCode: meaning,
    meaningText: translated(meaning, HALAL_ETF_COSTS_MEANINGS),
    kindCode: kind,
    kindText: translated(kind, EXPENSE_KINDS),
    returnsArePast: d.returns_are_past === true,
    fundsRead: num(d.funds_read),
    fundsServed: funds.length,
    // Plusieurs dates de clôture : la phrase le dit (SPUS au 30/11, les autres au 31/05).
    periodsDiffer: ends.size > 1,
    unresolved: Array.isArray(d.unresolved_symbols) ? d.unresolved_symbols.filter((s) => text(s)) : [],
    funds,
  };
}
