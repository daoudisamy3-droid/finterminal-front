import { Building2 } from 'lucide-react';
import { auditorView } from '../../utils/auditor';
import { formatDateShort } from '../../utils/date';
import {
  ABSENT_VALUE,
  AS_FILED_NOTE,
  AUDITOR_TITLE,
  AUDITOR_UNKNOWN_REASON,
  EDGAR_LINK,
  FIELD_LABELS,
  FIRM_ID_NOTE,
  NO_AUDITORS_TEXT,
  SEVERAL_AUDITORS_NOTE,
} from './auditorLabels';

/**
 * Auditeur et contrôle interne (R12-2) : le bloc `auditor` de `/quality`
 * (back #500), lu dans la MÊME requête que les scores (aucun appel de plus).
 * Tout est lu tel que déposé dans le dernier rapport annuel : rien n'est
 * complété, aucun mot de jugement sur le cabinet ni sur l'attestation.
 *
 * Posé HORS de la branche des scores : un bloc refusé (hors couverture SEC,
 * SEC muette) n'enlève aucun score. États : refus servi (avant tout, ce n'est
 * pas une panne) → contenu ; un serveur d'avant #500 ne sert pas la clé : rien
 * n'est rendu. Le chargement et l'erreur de la requête sont ceux de l'onglet.
 */
export default function AuditorBlock({ view }) {
  const a = auditorView(view);
  if (!a || a.state === 'absent') return null;

  if (a.state === 'refused') {
    return (
      <Frame>
        {a.reasonText ? (
          <p className="text-xs text-text-secondary leading-relaxed">{a.reasonText}</p>
        ) : (
          <p className="text-xs text-text-secondary">
            {AUDITOR_UNKNOWN_REASON} <span className="font-mono">{a.reasonCode ?? '—'}</span>
          </p>
        )}
      </Frame>
    );
  }

  return (
    <Frame>
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-x-6">
        <Row label={FIELD_LABELS.report} value={a.formText} />
        <Row label={FIELD_LABELS.period} value={a.reportDate ? formatDateShort(a.reportDate) : ABSENT_VALUE} mono={a.reportDate !== null} />
        <Row label={FIELD_LABELS.filing} value={a.filingDate ? formatDateShort(a.filingDate) : ABSENT_VALUE} mono={a.filingDate !== null} />
      </dl>
      {a.cikBasisText && <p className="text-xxs text-text-tertiary leading-relaxed">{a.cikBasisText}</p>}
      {!a.cikBasisKnown && (
        <p className="text-xxs text-text-tertiary">
          Base du CIK : <span className="font-mono">{a.cikBasisCode}</span>
        </p>
      )}

      {a.empty ? (
        <p className="text-sm text-text-primary">
          {NO_AUDITORS_TEXT}
          {(a.auditorsReasonText ?? a.auditorsReasonCode) && <> : {a.auditorsReasonText ?? a.auditorsReasonCode}</>}
        </p>
      ) : (
        <ul className="space-y-3">
          {a.auditors.map((r) => (
            <li key={r.key} className="border border-border/50 rounded-card p-3">
              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-x-6">
                <Row label={FIELD_LABELS.name} value={r.name ?? ABSENT_VALUE} plain={r.name !== null} />
                <Row label={FIELD_LABELS.firm_id} value={r.firmId ?? ABSENT_VALUE} mono={r.firmId !== null} />
                <Row label={FIELD_LABELS.location} value={r.location ?? ABSENT_VALUE} plain={r.location !== null} />
              </dl>
            </li>
          ))}
        </ul>
      )}
      {a.several && <p className="text-xxs text-text-tertiary">{SEVERAL_AUDITORS_NOTE}</p>}

      <dl>
        <Row
          label={FIELD_LABELS.icfr}
          value={a.icfr.text ?? (a.icfr.reasonCode ? a.icfr.reasonCode : ABSENT_VALUE)}
          plain={a.icfr.state !== 'absent'}
        />
      </dl>

      <p className="text-xxs text-text-tertiary leading-relaxed">
        {AS_FILED_NOTE} {FIRM_ID_NOTE}
      </p>
      {a.edgarUrl && (
        <a
          href={a.edgarUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xxs text-text-secondary underline hover:text-text-primary"
        >
          {EDGAR_LINK}
          {a.accession && <span className="font-mono"> · {a.accession}</span>}
        </a>
      )}
    </Frame>
  );
}

function Row({ label, value, mono, plain }) {
  const tone = mono ? 'font-mono font-tabular' : plain ? '' : 'text-text-tertiary';
  return (
    <div className="py-1 min-w-0">
      <dt className="text-xxs uppercase tracking-wider text-text-tertiary">{label}</dt>
      <dd className={`text-sm text-text-primary break-words ${tone}`}>{value}</dd>
    </div>
  );
}

function Frame({ children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Building2 size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{AUDITOR_TITLE}</h3>
      </div>
      {children}
    </div>
  );
}
