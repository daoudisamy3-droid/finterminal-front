/**
 * `GET /ticker/{s}/earnings-documents` (back 13-2, D88) : la liste des 10-Q /
 * 10-K avec leur communiqué apparié, puis le texte d'UN document. Logique pure.
 * Ordre servi, texte jamais coupé ni résumé.
 */
import { refusalView } from './nonUsCoverage.js';
import {
  NONE_REASONS,
  NONE_UNKNOWN,
  RELEASE_REASONS,
  RELEASE_UNKNOWN,
  TEXT_REASONS,
  TEXT_UNKNOWN,
} from '../components/calendar/earningsDocumentsLabels.js';

const text = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const rows = (v) => (Array.isArray(v) ? v : []);
// Un lien ne sort que vers la SEC.
const secUrl = (v) => (text(v)?.startsWith('https://www.sec.gov/') ? v : null);

const item202 = (e) => ({
  accession: text(e.accession_number),
  form: text(e.form),
  filed: text(e.filing_date),
  // Tri-état : seul un `false` servi dit qu'il n'y a pas de pièce.
  noExhibit: e.has_item_901 === false,
});

function reportView(r) {
  const release = r.release
    ? { form: text(r.release.form), filed: text(r.release.filing_date) }
    : null;
  const code = text(r.release_unavailable_reason);
  return {
    accession: text(r.accession_number),
    form: text(r.form),
    period: text(r.report_date),
    filed: text(r.filing_date),
    release,
    releaseReason: release ? null : (RELEASE_REASONS[code] ?? RELEASE_UNKNOWN(code)),
  };
}

export function earningsDocumentsView(response, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  const refusal = refusalView(response);
  if (refusal) return { ...refusal, state: 'refused' };
  if (isError) return { state: 'failed' };
  const data = response?.data;
  if (!data || !Array.isArray(data.reports)) return { state: 'malformed' };
  const after = rows(data.item_202_after_last_report).map(item202);
  const reports = data.reports.map(reportView);
  if (reports.length === 0 && after.length === 0) {
    const profile = text(data.profile);
    return { state: 'none', reason: NONE_REASONS[profile] ?? NONE_UNKNOWN(text(data.unavailable_reason) ?? profile) };
  }
  return { state: 'content', reports, after, others: rows(data.other_item_202).map(item202) };
}

export function documentTextView(response, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  if (isError) return { state: 'failed' };
  const data = response?.data;
  if (!data) return { state: 'malformed' };
  const s = data.source_document;
  const source = {
    form: text(s?.form),
    filed: text(s?.filing_date),
    type: text(s?.document_type),
    url: secUrl(s?.edgar_url),
  };
  if (typeof data.text === 'string' && data.text !== '') {
    return { state: 'content', text: data.text, part: num(data.part), parts: num(data.parts), source };
  }
  const code = text(data.unavailable_reason);
  if (!code) return { state: 'malformed' };
  const errorClass = text(data.error_class);
  const label = TEXT_REASONS[code];
  if (!label) return { state: 'absent', reason: TEXT_UNKNOWN(code), source };
  return { state: 'absent', reason: errorClass ? `${label} (${errorClass}).` : label, source };
}
