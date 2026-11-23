/**
 * Bloc `auditor` de `/quality` (back #500, R12-1) : le ou les auditeurs du
 * dernier rapport annuel et l'attestation du contrôle interne, lus dans les
 * faits `dei` tels que déposés. Logique pure, aucun rendu.
 *
 * Le bloc est servi À CÔTÉ de `data` (l'enveloppe) : `qualityView` le recopie
 * sous `auditorServed`, `auditor` et `auditorUnavailableReason`. Trois issues :
 *
 *   absent   le payload ne porte pas la clé (serveur d'avant #500) : rien.
 *   refused  `auditor: null` + raison servie, une phrase par raison ; une
 *            raison inconnue garde son code.
 *   content  les auditeurs tels que servis, dans l'ordre servi.
 *
 * `auditors` est TOUJOURS une liste (RIO en sert deux : KPMG Londres 1118 et
 * Perth 1020). L'attestation est un tri-état lu avec `=== true` / `=== false` :
 * `false` est une valeur DÉPOSÉE, `null` une absence avec sa raison. Un champ
 * `null` d'un auditeur se lit « non servi », jamais un tiret nu.
 */
import {
  ABSENT_VALUE,
  AUDITOR_REASONS,
  CIK_BASIS_LABELS,
  FIELD_REASONS,
  FORM_LABELS,
  ICFR_FALSE,
  ICFR_TRUE,
} from '../components/quality/auditorLabels.js';

const text = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);

function auditorRow(a, i) {
  return {
    key: `${a?.firm_id ?? 'x'}|${a?.location ?? ''}|${i}`,
    name: text(a?.name),
    firmId: text(a?.firm_id),
    location: text(a?.location),
  };
}

function icfrView(flag, reason) {
  if (flag === true) return { state: 'true', text: ICFR_TRUE, reasonCode: null };
  if (flag === false) return { state: 'false', text: ICFR_FALSE, reasonCode: null };
  const code = reason ?? null;
  return { state: 'absent', text: (code && FIELD_REASONS[code]) ?? null, reasonCode: code };
}

export function auditorView(view) {
  if (!view) return null;
  if (!view.auditorServed) return { state: 'absent' };

  const block = view.auditor;
  if (!block) {
    const code = view.auditorUnavailableReason ?? null;
    return {
      state: 'refused',
      reasonCode: code,
      reasonText: (code && AUDITOR_REASONS[code]) ?? null,
      retryable: code === 'source_unavailable',
    };
  }

  const report = block.report ?? {};
  const list = Array.isArray(block.auditors) ? block.auditors : [];
  const listReason = block.auditors_unavailable_reason ?? null;
  const basis = block.cik_basis ?? null;
  return {
    state: 'content',
    form: text(report.form),
    formText: (report.form && FORM_LABELS[report.form]) ?? text(report.form) ?? ABSENT_VALUE,
    reportDate: text(report.report_date),
    filingDate: text(report.filing_date),
    accession: text(report.accession_number),
    edgarUrl: text(report.edgar_url),
    cikBasisCode: basis,
    // `company_tickers_table` est le cas ordinaire : aucune phrase. Une base
    // inconnue garde son code.
    cikBasisText: basis && basis in CIK_BASIS_LABELS ? CIK_BASIS_LABELS[basis] : null,
    cikBasisKnown: basis === null || basis in CIK_BASIS_LABELS,
    auditors: list.map(auditorRow),
    empty: list.length === 0,
    auditorsReasonCode: listReason,
    auditorsReasonText: (listReason && FIELD_REASONS[listReason]) ?? null,
    several: list.length > 1,
    icfr: icfrView(block.icfr_auditor_attestation, block.icfr_auditor_attestation_unavailable_reason),
    source: block.source ?? null,
  };
}
