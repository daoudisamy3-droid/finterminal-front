import { useMemo } from 'react';
import { Scale } from 'lucide-react';
import { DataUnavailable, LoadingSkeleton } from '../ui';
import { useTickerShariahRatios } from '../../hooks/useTickerShariahRatios';
import { shariahRatiosView } from '../../utils/shariahRatios';
import {
  EMPTY_IS_UNKNOWN,
  FAILED_REASON,
  INTEREST_TITLE,
  INTRO,
  MALFORMED_REASON,
  MSCI_TITLE,
  NO_STATUS_NOTE,
  NOT_FOUND_REASON,
  NOT_SERVED_TITLE,
  SHARIAH_RATIOS_TITLE,
  SOURCE_PREFIX,
  SP_TITLE,
} from './shariahRatiosLabels';

/**
 * Ratios des filtres charia MSCI et S&P (F191), sous la carte « Statut halal »
 * de la Synthèse, sur `/shariah-ratios` (back lot 3-1b). Décision de Daoudi,
 * ticket #1557 : les ratios, les seuils et les données manquantes, sans aucun
 * verdict. Deux blocs côte à côte et jamais mêlés ; une seule teinte neutre
 * (aucune couleur ne dit de quel côté du seuil on est) ; le libellé de
 * position est celui que le back sert.
 *
 * Quatre états : chargement → erreur (Yahoo muet : une panne n'est jamais une
 * non-conformité ; symbole inconnu) → corps illisible → contenu.
 */
export default function ShariahRatiosCard({ symbol }) {
  const query = useTickerShariahRatios(symbol);
  const view = useMemo(
    () =>
      shariahRatiosView(query.data, {
        isLoading: query.isLoading,
        isError: query.isError,
        status: query.error?.response?.status ?? null,
      }),
    [query.data, query.isLoading, query.isError, query.error]
  );

  if (view.state === 'loading') {
    return (
      <Frame>
        <LoadingSkeleton className="h-40" />
      </Frame>
    );
  }
  if (view.state === 'failed' || view.state === 'not_found' || view.state === 'malformed') {
    const reason = { failed: FAILED_REASON, not_found: NOT_FOUND_REASON, malformed: MALFORMED_REASON }[view.state];
    return (
      <Frame>
        <DataUnavailable reason={reason} />
      </Frame>
    );
  }

  return (
    <Frame fiscalPeriod={view.fiscalPeriod}>
      <p className="text-xs text-text-secondary leading-relaxed">{INTRO}</p>

      <div className="grid gap-4 md:grid-cols-2">
        <Side title={MSCI_TITLE} source={view.msci.source} rows={view.msci.rows}>
          {view.msci.missing.length > 0 && (
            <p className="text-xxs text-text-secondary">
              Lignes du bilan manquantes : <span className="font-mono">{view.msci.missing.join(' · ')}</span>
            </p>
          )}
          {view.msci.missingRule && <p className="text-xxs text-text-tertiary leading-relaxed">{view.msci.missingRule}</p>}
        </Side>

        <Side title={SP_TITLE} source={view.sp.source} rows={view.sp.rows}>
          <Denominator d={view.sp.denominator} />
          {view.sp.receivablesNote && <p className="text-xxs text-text-tertiary leading-relaxed">{view.sp.receivablesNote}</p>}
          {view.sp.denominator.reason && view.sp.youngListingNote && (
            <p className="text-xxs text-text-tertiary leading-relaxed">{view.sp.youngListingNote}</p>
          )}
        </Side>
      </div>

      <p className="text-xs text-text-secondary">{EMPTY_IS_UNKNOWN}</p>

      {view.interest && (
        <div className="space-y-1">
          <p className="text-xs text-text-primary">
            {INTEREST_TITLE}
            {view.interest.period && <span className="text-text-tertiary"> (exercice clos le {view.interest.period})</span>} :{' '}
            <span className="font-mono font-tabular">{view.interest.value}</span>
            {view.interest.reason && <span className="text-text-tertiary"> — {view.interest.reason}</span>}
          </p>
          {view.interest.definition && <p className="text-xxs text-text-tertiary">{view.interest.definition}</p>}
          {view.interest.note && <p className="text-xxs text-text-tertiary">{view.interest.note}</p>}
        </div>
      )}

      {view.inputs.length > 0 && (
        <div className="space-y-1">
          <p className="text-xxs text-text-tertiary">
            Lignes du bilan lues{view.currency && <> (en {view.currency})</>} :
          </p>
          <ul className="text-xxs text-text-secondary flex flex-wrap gap-x-4 gap-y-1">
            {view.inputs.map((i) => (
              <li key={i.key} title={i.line ?? undefined}>
                {i.label} <span className="font-mono font-tabular text-text-primary">{i.value}</span>
              </li>
            ))}
          </ul>
          {view.debtLineNote && <p className="text-xxs text-text-tertiary leading-relaxed">{view.debtLineNote}</p>}
        </div>
      )}

      {view.notServed.length > 0 && (
        <div className="space-y-1">
          <p className="text-xxs text-text-tertiary">{NOT_SERVED_TITLE} :</p>
          <ul className="text-xxs text-text-tertiary list-disc pl-4 space-y-0.5">
            {view.notServed.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-xxs text-text-secondary">{NO_STATUS_NOTE}</p>
    </Frame>
  );
}

function Side({ title, source, rows, children }) {
  return (
    <section className="border border-border rounded-card p-3 space-y-2" aria-label={title}>
      <h4 className="text-xs font-semibold text-text-primary">{title}</h4>
      <ul className="divide-y divide-border/40">
        {rows.map((r) => (
          <li key={r.key} className="py-2 space-y-0.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs text-text-primary">
                {r.known ? r.label : <span className="font-mono">{r.label}</span>}
              </span>
              <span className="text-sm font-mono font-tabular text-text-primary">{r.value}</span>
            </div>
            {r.thresholds && <p className="text-xxs text-text-tertiary font-tabular">{r.thresholds}{r.page !== null && <> · p. {r.page}</>}</p>}
            {r.reading && <p className="text-xxs text-text-secondary">{r.reading}</p>}
            {r.reason && <p className="text-xxs text-text-secondary">{r.reason}</p>}
          </li>
        ))}
      </ul>
      {children}
      {source && <p className="text-xxs text-text-tertiary">Méthodologie : {source}</p>}
    </section>
  );
}

function Denominator({ d }) {
  return (
    <div className="space-y-0.5">
      <p className="text-xxs text-text-secondary" title={d.method ?? undefined}>
        Capitalisation moyenne : <span className="font-mono font-tabular text-text-primary">{d.value}</span>
        {d.window && <> · {d.window}</>}
        {d.months !== null && <> · {d.months} mois avec une valeur sur 36</>}
      </p>
      {d.reason && (
        <p className="text-xxs text-text-secondary">
          {d.reason}
          {d.firstClose && <> (première clôture mensuelle : {d.firstClose})</>}
        </p>
      )}
      {d.spikes.length > 0 && (
        <p className="text-xxs text-text-tertiary">
          Pointes de cours écartées ({d.spikes.length}) : <span className="font-mono">{d.spikes.join(' · ')}</span>
        </p>
      )}
    </div>
  );
}

function Frame({ fiscalPeriod, children }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 space-y-3" data-testid="ratios-charia">
      <div className="flex items-center gap-2 flex-wrap">
        <Scale size={16} strokeWidth={1.5} className="text-text-secondary" />
        <h3 className="text-sm font-semibold text-text-primary">{SHARIAH_RATIOS_TITLE}</h3>
        {fiscalPeriod && (
          <span className="text-xxs text-text-tertiary">
            · {SOURCE_PREFIX} {fiscalPeriod}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}
