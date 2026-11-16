import { useMemo } from 'react';

import { SEMANTIC_COLORS } from '../markets/colors';
import { useMacroEuCurve } from '../../hooks/useMacroEuCurve';
import { euCurveView } from '../../utils/macroEuCurve';
import CurveChart from './CurveChart';
import SectionShell, { Card, SectionFooter } from './SectionShell';

/**
 * Section « Courbe des taux zone euro » — `/macro/eu/curve` (back `#174`).
 *
 * LE MODÈLE EST DIT AVANT LES CHIFFRES. La BCE ne publie la courbe euro qu'en
 * ajustement de Svensson : ce ne sont pas des points cotés, et la courbe
 * américaine juste au-dessus en est faite. La phrase servie qui le dit est
 * rendue telle quelle, en tête.
 *
 * DEUX VARIANTES CÔTE À CÔTE, AUCUNE PAR DÉFAUT : « émetteurs notés AAA » et
 * « toutes notations » diffèrent de ~72 pb au 10 ans (mesuré côté back). Un
 * sélecteur aurait obligé à en ouvrir une d'abord ; les deux graphiques se
 * lisent ensemble, chacun sous son libellé servi.
 *
 * LE BUND 10 ANS EST À PART : un émetteur, pas une maturité du composite. Il
 * est lu à la date de la courbe, et sa propre dernière date est dite.
 */
export default function EuCurveSection({ id, title, visible }) {
  const query = useMacroEuCurve({ enabled: visible });
  const view = useMemo(() => (query.data ? euCurveView(query.data) : null), [query.data]);
  const shellView = view?.state === 'malformed' ? { state: 'empty' } : view;

  return (
    <SectionShell
      id={id}
      title={title}
      hint="BCE · deux variantes de notation · courbe ajustée, pas des points cotés"
      visible={visible}
      query={query}
      view={shellView}
      skeletonHeight={420}
      emptyReason="Réponse illisible : la forme servie n’est pas celle attendue."
    >
      {view?.state === 'ready' && (
        <div className="space-y-2.5">
          <Card padding="12px 16px">
            <div className="text-[12px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
              Séance du <span className="font-mono font-tabular">{view.asOfText}</span>
              <span style={{ color: SEMANTIC_COLORS.textTertiary }}>
                {' '}
                · date lue sur le {view.referenceTenorText}, commune aux deux variantes, puis chaque maturité à cette date
                exacte
              </span>
            </div>
            {view.method.sentence && (
              <div className="mt-2 text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                {view.method.sentence}
                {view.method.model && (
                  <span style={{ color: SEMANTIC_COLORS.textTertiary }}>
                    {' '}
                    Modèle : {view.method.model}
                    {view.method.providerModel ? ` (${view.method.providerModel})` : ''}.
                  </span>
                )}
              </div>
            )}
            {view.method.notComparableTo && (
              <div className="mt-1 text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                Pas directement comparable avec : {view.method.notComparableTo}.
              </div>
            )}
            {!view.unitIsPercent && (
              <div className="mt-1 text-[11px]" style={{ color: SEMANTIC_COLORS.amber }}>
                Unité servie inattendue : les valeurs ne sont pas affichées en %.
              </div>
            )}
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {view.variants.map((variant) => (
              <VariantCard key={variant.key} variant={variant} showValues={view.unitIsPercent} />
            ))}
          </div>

          {view.bund && <BundCard bund={view.bund} showValue={view.unitIsPercent} />}

          <Card padding="12px 16px">
            <SectionFooter
              source={view.source}
              dateText={view.asOfText}
              cached={view.cached}
              extra={
                view.excludedVariant
                  ? `variante ${view.excludedVariant} (AAA à AA) non servie par le back : deux maturités seulement et son propre calendrier`
                  : null
              }
            />
          </Card>
        </div>
      )}
    </SectionShell>
  );
}

function VariantCard({ variant, showValues }) {
  return (
    <Card padding="14px 16px">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div
          className="text-[10px] uppercase tracking-[0.08em]"
          style={{ color: SEMANTIC_COLORS.textSecondary }}
          title={variant.label ?? undefined}
        >
          {variant.short}
          {variant.instrument && (
            <span className="font-mono normal-case" style={{ color: SEMANTIC_COLORS.textTertiary }}>
              {' '}
              · {variant.instrument}
            </span>
          )}
        </div>
        <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
          10 ans{' '}
          <span className="font-mono font-tabular text-[15px] font-semibold" style={{ color: SEMANTIC_COLORS.textPrimary }}>
            {showValues ? variant.tenYearText : '—'}
          </span>
        </div>
      </div>
      {variant.label && (
        <div className="mt-1 text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
          {variant.label}
        </div>
      )}
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
        {variant.spreads.map((spread) => (
          <span key={spread.key} className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            {spread.label}{' '}
            <span className="font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textPrimary }}>
              {showValues ? spread.text : '—'}
            </span>
          </span>
        ))}
      </div>
      {showValues && (
        <div className="mt-2">
          <CurveChart rows={variant.rows} curves={variant.sessions} hasReal={false} height={260} />
        </div>
      )}
      {variant.notes.map((note) => (
        <div key={note} className="mt-2 text-[11px]" style={{ color: SEMANTIC_COLORS.amber }}>
          {note}
        </div>
      ))}
    </Card>
  );
}

function BundCard({ bund, showValue }) {
  return (
    <Card padding="12px 16px">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
          {bund.label ?? 'Bund allemand 10 ans'}
        </div>
        <div className="font-mono font-tabular text-[17px] font-semibold" style={{ color: SEMANTIC_COLORS.textPrimary }}>
          {showValue ? bund.valueText : '—'}
        </div>
        {bund.value !== null && (
          <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            au {bund.dateText}
            {bund.sourceText ? ` · ${bund.sourceText}` : ''}
          </div>
        )}
      </div>
      <div className="mt-1 text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textTertiary }}>
        Un émetteur (l’Allemagne), pas une maturité des deux courbes ci-dessus, qui agrègent plusieurs États.
      </div>
      {bund.value === null && (
        <div className="mt-1 text-[11px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
          {bund.unavailableLabel ?? `Aucune valeur servie (raison : ${bund.unavailableReason ?? '—'}).`}
        </div>
      )}
      {bund.fresherText && (
        <div className="mt-1 text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
          {bund.fresherText}
        </div>
      )}
    </Card>
  );
}
