/**
 * Bloc `foreign_reports` de `GET /ticker/{s}/earnings-documents` (back #536,
 * R45-1b) : les 6-K d'un titre suivi, lus dans un jeu relu le mardi. Logique
 * pure, aucun rendu.
 *
 * Le sujet n'est jamais deviné (Phase 0 R45-0c : 17 justes sur 30). Les comptes
 * sont SERVIS, l'ordre aussi.
 *
 * États : `pending` → `refused` (404 `out_of_coverage`, avant l'erreur) →
 * `failed` → `unserved` (corps d'avant #536 : rien) → `absent` (non relu) →
 * `malformed` → `none` (zéro LU) → `content`.
 */
import { refusalView } from './nonUsCoverage.js';
import { ABSENT_REASONS, UNKNOWN_CODE } from '../components/calendar/foreignReportsLabels.js';

const text = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
// Un lien ne sort que vers la SEC.
const secUrl = (v) => (text(v)?.startsWith('https://www.sec.gov/') ? v : null);

function reportView(r) {
  const base = secUrl(r.documents_base_url);
  const main = text(r.primary_document);
  const url = (name) => (base && text(name) ? base + encodeURI(name) : null);
  const pieces = (Array.isArray(r.documents) ? r.documents : [])
    .filter((d) => text(d.document) && d.document !== main)
    .map((d) => ({
      key: `${d.seq}-${d.document}`,
      // La description de la page d'index répète souvent le type.
      label: [text(d.type), text(d.description)].filter((v, i, all) => v && all.indexOf(v) === i).join(' · ') || d.document,
      url: url(d.document),
    }));
  return {
    id: text(r.accession_no),
    form: text(r.form),
    filed: text(r.filing_date),
    mainUrl: url(main),
    indexUrl: secUrl(r.index_url),
    pieces,
    graphics: num(r.graphics),
  };
}

export function foreignReportsView(response, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  const refusal = refusalView(response);
  if (refusal) return { ...refusal, state: 'refused' };
  if (isError) return { state: 'failed' };
  if (!response || typeof response !== 'object') return { state: 'malformed' };

  const block = response.foreign_reports;
  if (!block) {
    const code = text(response.foreign_reports_unavailable_reason);
    if (!code) return { state: 'unserved' };
    return {
      state: 'absent',
      reason: text(response.foreign_reports_detail) ?? ABSENT_REASONS[code] ?? UNKNOWN_CODE(code),
      detailServed: text(response.foreign_reports_detail) !== null,
    };
  }
  const total = num(block.total);
  if (total === null || !Array.isArray(block.reports)) return { state: 'malformed' };

  const checked = {
    on: text(block.checked_on),
    // Tri-état : seul `true` affiche la note de retard.
    staleDays: block.stale === true ? num(block.checked_age_days) : null,
  };
  const since = text(block.window_start);
  if (total === 0) return { state: 'none', since, checked };
  return {
    state: 'content',
    total,
    since,
    truncated: block.truncated === true,
    checked,
    // Ordre servi (du plus récent au plus ancien), aucun tri.
    reports: block.reports.map(reportView),
  };
}
