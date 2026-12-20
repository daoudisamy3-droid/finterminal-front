import { Landmark } from 'lucide-react';
import { LoadingSkeleton, DataUnavailable } from '../ui';
import { infoAmountsView } from '../../utils/infoAmounts';
import {
  FLOAT_EXCEEDS_NOTE,
  FLOAT_LABEL,
  INFO_AMOUNTS_BASIS_NOTE,
  INFO_AMOUNTS_NOT_SERVED,
  INFO_AMOUNTS_TITLE,
  INFO_AMOUNTS_UNREACHABLE,
  LAST_FISCAL_YEAR_END_LABEL,
  MOST_RECENT_QUARTER_LABEL,
} from './infoAmountsLabels';

/**
 * Montants des comptes (R9-2) : valeur d'entreprise, EBITDA, flux libres,
 * dette, trésorerie et flottant, lus dans le MÊME `/ratios` que les quatre
 * cartes du haut — aucune requête de plus. Quatre états, dans l'ordre du
 * dépôt : chargement, bloc non servi par la source (AVANT l'erreur : ce n'est
 * pas une panne), erreur, contenu. Aucune couleur de jugement.
 */
export default function InfoAmountsBlock({ query }) {
  const { data, isLoading, isError } = query;
  if (isLoading) return <LoadingSkeleton className="h-48" />;

  const view = infoAmountsView(data);
  if (view && !view.served) {
    return (
      <Frame>
        <p className="text-xs text-text-secondary">{INFO_AMOUNTS_NOT_SERVED}</p>
      </Frame>
    );
  }
  if (isError || !view) {
    return (
      <Frame>
        <DataUnavailable reason={INFO_AMOUNTS_UNREACHABLE} />
      </Frame>
    );
  }

  const subtitle = [
    view.currency ? `comptes en ${view.currency}` : null,
    view.quoteCurrency && view.quoteCurrency !== view.currency ? `cotation en ${view.quoteCurrency}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Frame subtitle={subtitle || null}>
      {view.reasonText && (
        <p className="text-xs text-text-secondary leading-relaxed border border-border rounded-card bg-bg-hover px-3 py-2">
          {view.reasonText}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
        {view.rows.map((r) => (
          <Amount
            key={r.key}
            id={r.key}
            label={r.label}
            text={r.text}
            full={r.full}
            absenceText={r.absenceText}
            note={r.note}
          />
        ))}
        <Amount
          label={FLOAT_LABEL}
          text={view.float.text}
          full={view.float.full}
          absenceText={view.float.absenceText}
          note={view.float.exceeds === true ? FLOAT_EXCEEDS_NOTE : null}
        />
      </div>

      <p className="text-xs text-text-secondary">
        {MOST_RECENT_QUARTER_LABEL} : {view.mostRecentQuarterText ?? 'non servi'} · {LAST_FISCAL_YEAR_END_LABEL}{' '}
        {view.lastFiscalYearEndText ?? 'non servi'}
      </p>

      <p className="text-xxs text-text-tertiary">{INFO_AMOUNTS_BASIS_NOTE}</p>
    </Frame>
  );
}

function Frame({ subtitle, children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-5 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <Landmark size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">{INFO_AMOUNTS_TITLE}</h3>
        {subtitle && <span className="text-xxs text-text-tertiary">· {subtitle}</span>}
      </div>
      {children}
    </div>
  );
}

function Amount({ id, label, text, full, absenceText, note }) {
  return (
    <div data-amount={id} className="py-2 border-b border-border/50 min-w-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs text-text-secondary">{label}</span>
        <span className="font-mono font-tabular text-sm text-text-primary" title={full ?? undefined}>
          {text}
        </span>
      </div>
      {absenceText && <p className="text-xxs text-text-tertiary">{absenceText}</p>}
      {note && <p className="text-xxs text-text-tertiary">{note}</p>}
    </div>
  );
}
