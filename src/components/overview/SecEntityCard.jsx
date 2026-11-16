import { Landmark } from 'lucide-react';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { secEntityView } from '../../utils/secEntity';
import {
  ROW_LABELS,
  SEC_ENTITY_SOURCE_NOTE,
  SEC_ENTITY_TITLE,
  SEC_ENTITY_UNKNOWN_REASON,
  SEC_ENTITY_UNREACHABLE,
} from './secEntityLabels';

/**
 * Identité déclarée à la SEC (R7-2) : code SIC, statut de déposant, fin
 * d'exercice, symboles et places, code de constitution — le bloc `sec_entity`
 * de `/profile` (back #264), lu dans la MÊME requête que l'en-tête de la fiche
 * (même clé de requête : aucun appel de plus).
 *
 * Quatre états, dans l'ordre du dépôt : chargement, refus servi (AVANT
 * l'erreur : un symbole hors de la table SEC n'est pas une panne), erreur,
 * contenu. Un serveur d'avant #264 ne sert pas la clé : rien n'est rendu.
 */
export default function SecEntityCard({ query }) {
  const { data, isLoading, isError } = query;
  if (isLoading) return <LoadingSkeleton className="h-40" />;

  const view = secEntityView(data);
  if (view?.state === 'absent') return null;
  if (view?.state === 'refused') {
    return (
      <Frame>
        {view.reasonText ? (
          <p className="text-xs text-text-secondary leading-relaxed">{view.reasonText}</p>
        ) : (
          <p className="text-xs text-text-secondary">
            {SEC_ENTITY_UNKNOWN_REASON} <span className="font-mono">{view.reasonCode ?? '—'}</span>
          </p>
        )}
      </Frame>
    );
  }
  if (isError || !view) {
    return (
      <Frame>
        <DataUnavailable reason={SEC_ENTITY_UNREACHABLE} />
      </Frame>
    );
  }

  return (
    <Frame subtitle={view.cik ? `CIK ${view.cik}` : null}>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
        {view.rows.map((r) => (
          <div key={r.key} className="py-2 border-b border-border/50 min-w-0">
            <dt className="text-xxs uppercase tracking-wider text-text-tertiary">{ROW_LABELS[r.key]}</dt>
            <dd
              className={`text-sm break-words ${r.declared ? 'text-text-primary' : 'text-text-tertiary'} ${
                r.mono ? 'font-mono font-tabular' : ''
              }`}
              title={r.title ?? undefined}
            >
              {r.text ?? r.reasonText ?? r.reasonCode ?? '—'}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-xxs text-text-tertiary leading-relaxed">{SEC_ENTITY_SOURCE_NOTE}</p>
    </Frame>
  );
}

function Frame({ subtitle, children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Landmark size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{SEC_ENTITY_TITLE}</h3>
        {subtitle && <span className="text-xxs text-text-tertiary font-mono">· {subtitle}</span>}
      </div>
      {children}
    </div>
  );
}
