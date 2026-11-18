import { useMemo } from 'react';

import { SEMANTIC_COLORS } from '../markets/colors';
import { DataUnavailable } from '../ui';
import { termPremiumView } from '../../utils/macroTermPremium';
import { Card, SectionFooter, SectionSkeleton } from './SectionShell';
import Sparkline from './Sparkline';
import { TERM_PREMIUM_HISTORY_TITLE, TERM_PREMIUM_TITLE } from './termPremiumLabels';

/**
 * Bloc « Prime de terme à 10 ans » (R58-2), sous les taux directeurs de la
 * section « Courbe des taux ».
 *
 * Il prend la requête du groupe `rates` que la section a déjà lancée : aucun
 * appel de plus. Quatre états, dans l'ordre du dépôt : chargement, absence
 * nommée par le back (groupe indisponible, clé non servie, série muette),
 * erreur de transport, contenu.
 *
 * L'ORDRE DU CONTENU EST LA DÉCISION : la note servie (modèle Kim-Wright, non
 * observable, et l'écart mesuré qui porte sur le 10 ans AJUSTÉ et non sur la
 * prime) passe AVANT le chiffre et AVANT l'historique. Une prime lue seule,
 * sous les rendements cotés, se lirait comme une donnée de marché de plus.
 * Aucune couleur de sens, aucun seuil, aucun écart recalculé au 10 ans.
 */
export default function TermPremiumBlock({ query }) {
  const view = useMemo(() => (query.data ? termPremiumView(query.data) : null), [query.data]);

  if (query.isLoading) return <SectionSkeleton height={160} />;
  if (view && view.state !== 'ok' && view.state !== 'malformed') {
    return (
      <DataUnavailable
        reason={view.message ?? `${TERM_PREMIUM_TITLE} : réponse « ${view.reason ?? 'inconnue'} » du serveur.`}
      />
    );
  }
  if (query.isError || !view || view.state !== 'ok') {
    return <DataUnavailable reason={view?.message ?? 'La prime de terme n’a pas pu être chargée.'} />;
  }

  const { indicator, note, badge, noteMissing } = view;
  return (
    <Card>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <div className="text-[13px] font-semibold" style={{ color: SEMANTIC_COLORS.textPrimary }}>
          {TERM_PREMIUM_TITLE}
        </div>
        {badge && (
          <span
            className="text-[10px] uppercase tracking-[0.06em] font-medium"
            style={{
              color: SEMANTIC_COLORS.amber,
              border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
              borderRadius: '6px',
              padding: '1px 6px',
            }}
          >
            {badge}
          </span>
        )}
      </div>
      {indicator.fullLabel && (
        <div className="mt-0.5 text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
          {indicator.fullLabel}
        </div>
      )}

      {/* La note du back, VERBATIM, avant le chiffre. */}
      <div
        className="mt-2.5 text-[11px] leading-relaxed"
        style={{
          color: SEMANTIC_COLORS.textSecondary,
          backgroundColor: SEMANTIC_COLORS.amberSoft,
          border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
          borderRadius: '8px',
          padding: '8px 10px',
        }}
      >
        {note ?? noteMissing}
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-2">
        <div>
          <div
            className="font-mono font-tabular text-[22px] font-semibold leading-none"
            style={{ color: SEMANTIC_COLORS.textPrimary, letterSpacing: '-0.02em' }}
          >
            {indicator.valueText}
          </div>
          <div className="mt-1 text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            Observation du {indicator.dateText}
            {indicator.frequencyText ? ` · publication ${indicator.frequencyText}` : ''}
          </div>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-0.5">
          {indicator.changes.map((change) => (
            <span key={change.key} className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
              <span style={{ color: SEMANTIC_COLORS.textMuted }}>sur {change.label} </span>
              <span className="font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                {change.text ?? '—'}
              </span>
            </span>
          ))}
        </div>
      </div>

      {indicator.history.length >= 2 && (
        <div className="mt-3">
          <div className="text-[10px]" style={{ color: SEMANTIC_COLORS.textMuted }}>
            {TERM_PREMIUM_HISTORY_TITLE}
          </div>
          <Sparkline points={indicator.history} height={64} ariaLabel={`${TERM_PREMIUM_HISTORY_TITLE} — ${TERM_PREMIUM_TITLE}`} />
          {indicator.historyLegend && (
            <div className="mt-0.5 text-[9px]" style={{ color: SEMANTIC_COLORS.textMuted }}>
              {indicator.historyLegend}
            </div>
          )}
        </div>
      )}

      <SectionFooter
        source={view.source}
        cached={view.cached}
        extra={indicator.seriesId ? `FRED ${indicator.seriesId}` : null}
      />
    </Card>
  );
}
