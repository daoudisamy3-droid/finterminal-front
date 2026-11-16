import { Layers } from 'lucide-react';
import { shelfView } from '../../utils/shelfRegistration';
import { formatDateShort } from '../../utils/date';
import {
  ABSENT_VALUE,
  FIELD_LABELS,
  LIMIT_NOTE,
  SHELF_TITLE,
  SHELF_UNKNOWN_REASON,
} from './shelfLabels';

/**
 * Étagères d'émission en vigueur (R13-2) : le bloc `shelf_registration` de
 * `/quality` (back #291), lu dans la MÊME requête que les scores (aucun appel de
 * plus). Une étagère est une CAPACITÉ d'émettre, jamais une émission : le titre,
 * les libellés et la phrase de sens le disent, et aucun mot de jugement n'y entre.
 *
 * Posé HORS de la branche des scores : une panne de `/quality` n'arrive pas
 * jusqu'ici, mais un bloc refusé (hors couverture SEC, SEC muette) n'enlève
 * aucun score. États : refus servi (avant tout, ce n'est pas une panne) →
 * contenu ; un serveur d'avant #291 ne sert pas la clé : rien n'est rendu. Le
 * chargement et l'erreur de la requête sont ceux de l'onglet.
 */
export default function ShelfBlock({ view }) {
  const shelf = shelfView(view);
  if (!shelf || shelf.state === 'absent') return null;

  if (shelf.state === 'refused') {
    return (
      <Frame>
        {shelf.reasonText ? (
          <p className="text-xs text-text-secondary leading-relaxed">{shelf.reasonText}</p>
        ) : (
          <p className="text-xs text-text-secondary">
            {SHELF_UNKNOWN_REASON} <span className="font-mono">{shelf.reasonCode ?? '—'}</span>
          </p>
        )}
      </Frame>
    );
  }

  return (
    <Frame subtitle={shelf.windowStart && shelf.asOf ? `du ${formatDateShort(shelf.windowStart)} au ${formatDateShort(shelf.asOf)}` : null}>
      {shelf.meaningText && (
        <p className="text-xs text-text-secondary leading-relaxed">{shelf.meaningText}</p>
      )}

      {shelf.empty ? (
        <p className="text-sm text-text-primary">{shelf.emptyText}</p>
      ) : (
        <ul className="space-y-3">
          {shelf.rows.map((r) => (
            <li key={r.key} className="border border-border/50 rounded-card p-3 space-y-1">
              <p className="text-sm text-text-primary">{r.formText}</p>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
                <Row label={FIELD_LABELS.filing} value={formatDateShort(r.filingDate)} mono />
                <Row label={FIELD_LABELS.file_number} value={r.fileNumber ?? ABSENT_VALUE} mono={r.fileNumber !== null} />
                <Row
                  label={FIELD_LABELS.effective}
                  value={r.effectiveDate ? formatDateShort(r.effectiveDate) : ABSENT_VALUE}
                  mono={r.effectiveDate !== null}
                  note={r.basisText ?? r.basisCode}
                />
                <Row
                  label={FIELD_LABELS.limit}
                  value={r.limitDate ? formatDateShort(r.limitDate) : ABSENT_VALUE}
                  mono={r.limitDate !== null}
                  note={r.limitDate ? null : r.limitReasonText ?? r.limitReasonCode}
                />
              </dl>
            </li>
          ))}
        </ul>
      )}

      {!shelf.empty && shelf.rows.some((r) => r.limitDate) && (
        <p className="text-xxs text-text-tertiary leading-relaxed">
          {LIMIT_NOTE}
          {shelf.rule && <> Règle : <span className="font-mono">{shelf.rule}</span>.</>}
        </p>
      )}
      {shelf.completenessNote && !shelf.empty && (
        <p className="text-xxs text-text-tertiary">{shelf.completenessNote}.</p>
      )}
    </Frame>
  );
}

function Row({ label, value, mono, note }) {
  return (
    <div className="py-1 min-w-0">
      <dt className="text-xxs uppercase tracking-wider text-text-tertiary">{label}</dt>
      <dd className={`text-sm text-text-primary break-words ${mono ? 'font-mono font-tabular' : 'text-text-tertiary'}`}>
        {value}
      </dd>
      {note && <p className="text-xxs text-text-tertiary leading-relaxed">{note}</p>}
    </div>
  );
}

function Frame({ subtitle, children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Layers size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{SHELF_TITLE}</h3>
        {subtitle && <span className="text-xxs text-text-tertiary font-mono">· {subtitle}</span>}
      </div>
      {children}
    </div>
  );
}
