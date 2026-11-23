/**
 * `GET /ticker/{s}/comment-letters` (back #350, R39-1) : les lignes `UPLOAD`
 * (lettre de la SEC) et `CORRESP` (courrier de la société) de l'index
 * `submissions`. Logique pure, aucun rendu.
 *
 * Ce que la Phase 0 du back a tranché, et que la vue respecte :
 *  - des LIGNES, jamais des échanges : 11 regroupements sur 19 seulement
 *    s'ouvrent et se ferment par une lettre de la SEC ; aucune ligne n'est
 *    rattachée à une autre, l'ordre est celui du serveur (le plus récent en
 *    tête), jamais retrié ;
 *  - l'index est une FENÊTRE : une liste vide se lit « rien dans la fenêtre
 *    depuis <date> », jamais « rien à signaler » ; `complete` est un tri-état.
 *
 * Cinq états : `pending` → `refused` (404 `out_of_coverage`, avant l'erreur :
 * ce n'est pas une panne) → `failed` → `malformed` (corps sans liste) →
 * `content`.
 */
import { refusalView } from './nonUsCoverage.js';
import { FORM_LABELS, FORM_NOTES } from '../components/quality/commentLettersLabels.js';

const text = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function letterRow(l, i) {
  const form = text(l?.form);
  return {
    key: `${l?.accession_number ?? 'x'}|${i}`,
    form,
    formLabel: (form && FORM_LABELS[form]) ?? null,
    filingDate: text(l?.filing_date),
    accession: text(l?.accession_number),
    size: num(l?.size),
    url: text(l?.url),
  };
}

export function commentLettersView(response, { isLoading = false, isError = false } = {}) {
  if (isLoading) return { state: 'pending' };
  const refusal = refusalView(response);
  if (refusal) return { ...refusal, state: 'refused' };
  if (isError) return { state: 'failed' };
  const d = response?.data;
  if (!d || !Array.isArray(d.letters)) return { state: 'malformed' };

  const w = d.window ?? {};
  const counts = d.counts ?? {};
  const letters = d.letters.map(letterRow);
  return {
    state: 'content',
    source: text(response.source),
    entityName: text(d.entity_name),
    letters,
    // Les comptes sont SERVIS, jamais recomptés ; une forme sans compte reste
    // `null`, jamais 0.
    counts: ['UPLOAD', 'CORRESP'].map((form) => ({
      form,
      label: FORM_LABELS[form],
      note: FORM_NOTES[form],
      count: num(counts[form]),
    })),
    total: num(counts.total),
    latestFilingDate: text(d.latest_filing_date),
    latestAgeDays: num(d.latest_age_days),
    window: {
      from: text(w.covers_from),
      to: text(w.covers_to),
      complete: w.complete === true ? true : w.complete === false ? false : null,
      extraPages: num(w.extra_pages_not_fetched),
      extraFilings: num(w.filings_in_extra_pages),
    },
    // « Rien » n'est dit que sur une liste vide ET un total servi à 0.
    empty: letters.length === 0 && num(counts.total) === 0,
  };
}
