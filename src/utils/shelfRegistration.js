/**
 * Bloc `shelf_registration` de `/quality` (back #291, R13-1a) : les étagères
 * d'émission en vigueur, lues sur l'index des dépôts de la SEC. Logique pure,
 * aucun rendu.
 *
 * Le bloc est servi À CÔTÉ de `data` (l'enveloppe) : `qualityView` le recopie
 * sous `shelfServed`, `shelf` et `shelfUnavailableReason`. Trois issues :
 *
 *   absent   le payload ne porte pas la clé (serveur d'avant #291) : rien.
 *   refused  `shelf_registration: null` + raison servie, une phrase par raison ;
 *            une raison inconnue garde son code.
 *   content  les étagères telles que servies, dans l'ordre servi.
 *
 * UNE ÉTAGÈRE N'EST PAS UNE ÉMISSION. Le vocabulaire est celui de la capacité,
 * jamais celui d'un événement. Une liste VIDE ne dit « aucune étagère » que si
 * `index_complete_for_window` est exactement `true` : `false` et toute autre
 * valeur disent autre chose (tri-état lu avec `=== true` / `=== false`, jamais
 * `Boolean`). Une date `null` n'est jamais un tiret nu : sa raison servie, ou
 * « non servi ».
 */
import {
  ABSENT_VALUE,
  BASIS_LABELS,
  COMPLETE_NOTE,
  EMPTY_COMPLETE,
  EMPTY_COMPLETENESS_UNKNOWN,
  EMPTY_INCOMPLETE,
  FORM_LABELS,
  INCOMPLETE_NOTE,
  LIMIT_REASONS,
  SHELF_MEANINGS,
  SHELF_REASONS,
} from '../components/quality/shelfLabels.js';

function completeness(flag) {
  if (flag === true) return { state: 'complete', note: COMPLETE_NOTE, emptyText: EMPTY_COMPLETE };
  if (flag === false) return { state: 'incomplete', note: INCOMPLETE_NOTE, emptyText: EMPTY_INCOMPLETE };
  return { state: 'unknown', note: null, emptyText: EMPTY_COMPLETENESS_UNKNOWN };
}

function registrationRow(r) {
  const limitReason = r.three_year_limit_unavailable_reason ?? null;
  return {
    key: r.accession_number ?? `${r.form}|${r.filing_date}`,
    form: r.form ?? null,
    formText: (r.form && FORM_LABELS[r.form]) ?? r.form ?? ABSENT_VALUE,
    filingDate: r.filing_date ?? null,
    fileNumber: r.file_number ?? null,
    automatic: r.automatic ?? null,
    effectiveDate: r.effective_date ?? null,
    basisCode: r.effective_date_basis ?? null,
    basisText: (r.effective_date_basis && BASIS_LABELS[r.effective_date_basis]) ?? null,
    limitDate: r.three_year_limit ?? null,
    limitReasonCode: limitReason,
    // Une raison inconnue garde son code (jamais une phrase inventée).
    limitReasonText: limitReason === null ? null : LIMIT_REASONS[limitReason] ?? null,
  };
}

export function shelfView(view) {
  if (!view) return null;
  if (!view.shelfServed) return { state: 'absent' };

  const block = view.shelf;
  if (!block) {
    const code = view.shelfUnavailableReason ?? null;
    return {
      state: 'refused',
      reasonCode: code,
      reasonText: (code && SHELF_REASONS[code]) ?? null,
      retryable: code === 'source_unavailable',
    };
  }

  const list = Array.isArray(block.registrations) ? block.registrations : [];
  const done = completeness(block.index_complete_for_window);
  return {
    state: 'content',
    rows: list.map(registrationRow),
    empty: list.length === 0,
    emptyText: done.emptyText,
    completeness: done.state,
    completenessNote: done.note,
    asOf: block.as_of ?? null,
    windowStart: block.window_start ?? null,
    rule: block.rule ?? null,
    meaningCode: block.meaning ?? null,
    meaningText: (block.meaning && SHELF_MEANINGS[block.meaning]) ?? null,
    formsRead: Array.isArray(block.forms_read) ? block.forms_read : [],
    source: block.source ?? null,
  };
}
