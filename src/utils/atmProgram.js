/**
 * Bloc `atm_program` de `/quality` (back #504, R13-1b) : les mentions d'un
 * programme de vente d'actions au fil du marché (« at-the-market ») sur trois
 * ans, au plein texte de la SEC. Logique pure, aucun rendu.
 *
 * Le bloc est servi À CÔTÉ de `data` (l'enveloppe) : `qualityView` le recopie
 * sous `atmServed`, `atm` et `atmUnavailableReason`. Trois issues :
 *
 *   absent   le payload ne porte pas la clé (serveur d'avant #504) : rien.
 *   refused  `atm_program: null` + raison servie, une phrase par raison ; une
 *            raison inconnue garde son code.
 *   content  DEUX lignes, jamais additionnées (arbitrage back #502, option C) :
 *            les suppléments `424B5` déposés, puis les enregistrements qui
 *            mentionnent un programme.
 *
 * `count` n'est lu que s'il est un nombre : `null` porte sa raison servie
 * (`full_text_search_incomplete`) et se lit « recherche incomplète », jamais 0.
 * `search_complete` est un tri-état (`=== true` / `=== false`).
 */
import {
  ATM_MEANINGS,
  ATM_REASONS,
  COUNT_REASONS,
  COMPLETENESS_UNKNOWN_NOTE,
  INCOMPLETE_NOTE,
  LINE_LABELS,
  LINE_NOTES,
} from '../components/quality/atmLabels.js';

const text = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);

function filingRow(f, i) {
  return {
    key: `${f?.accession_number ?? 'x'}|${i}`,
    form: text(f?.form),
    filingDate: text(f?.filing_date),
    accession: text(f?.accession_number),
    url: text(f?.url),
  };
}

function lineView(id, line) {
  const l = line ?? {};
  const filings = Array.isArray(l.filings) ? l.filings.map(filingRow) : [];
  const counted = typeof l.count === 'number' && Number.isFinite(l.count);
  const reason = l.count_unavailable_reason ?? null;
  return {
    id,
    label: LINE_LABELS[id],
    note: LINE_NOTES[id],
    formsRead: Array.isArray(l.forms_read) ? l.forms_read.filter((x) => text(x)) : [],
    count: counted ? l.count : null,
    countReasonCode: counted ? null : reason,
    countReasonText: counted ? null : (reason && COUNT_REASONS[reason]) ?? null,
    filings,
    // « aucun dépôt » seulement sur un compte servi à 0 : une liste vide sans
    // compte n'établit rien.
    empty: counted && l.count === 0 && filings.length === 0,
  };
}

export function atmView(view) {
  if (!view) return null;
  if (!view.atmServed) return { state: 'absent' };

  const block = view.atm;
  if (!block) {
    const code = view.atmUnavailableReason ?? null;
    return {
      state: 'refused',
      reasonCode: code,
      reasonText: (code && ATM_REASONS[code]) ?? null,
      retryable: code === 'source_unavailable',
    };
  }

  const complete = block.search_complete;
  return {
    state: 'content',
    meaningCode: block.meaning ?? null,
    meaningText: (block.meaning && ATM_MEANINGS[block.meaning]) ?? null,
    asOf: text(block.as_of),
    windowStart: text(block.window_start),
    phrases: Array.isArray(block.phrases) ? block.phrases.filter((p) => text(p)) : [],
    completenessNote: complete === true ? null : complete === false ? INCOMPLETE_NOTE : COMPLETENESS_UNKNOWN_NOTE,
    // Dans l'ordre fixé par l'arbitrage : les ventes déposées d'abord.
    lines: [
      lineView('prospectus_supplements', block.prospectus_supplements),
      lineView('registrations', block.registrations),
    ],
    source: block.source ?? null,
  };
}
