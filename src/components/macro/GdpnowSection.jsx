import { useMemo } from 'react';

import { SEMANTIC_COLORS } from '../markets/colors';
import { useMacroGdpnow } from '../../hooks/useMacroGdpnow';
import { gdpnowView } from '../../utils/macroGdpnow';
import SectionShell, { Card, SectionFooter } from './SectionShell';

/**
 * Section « Estimation du PIB en temps réel (GDPNow) » — `/macro/us/gdpnow`
 * (back `#315`), sous « Cycle et récession ».
 *
 * L'ÉTIQUETTE AVANT LE CHIFFRE : `kind: "model_estimate"` est dit en tête de
 * carte, puis la valeur, et L'ERREUR DE SA POSITION À CÔTÉ D'ELLE — jamais le
 * seul palmarès global, qui ne juge que la dernière estimation du trimestre.
 *
 * Deux blocs, deux `status` : un classeur muet retire l'évolution, le palmarès
 * et la précision, pas la valeur FRED ; une valeur FRED absente laisse le
 * classeur. Aucun seuil, aucun régime, aucune teinte de gain ou de perte.
 */
export default function GdpnowSection({ id, title, visible }) {
  const query = useMacroGdpnow({ enabled: visible });
  const view = useMemo(() => (query.data ? gdpnowView(query.data) : null), [query.data]);
  const shellView = view?.state === 'malformed' ? { state: 'empty' } : view;

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Fed d’Atlanta · estimation de modèle, pas une statistique publiée"
      visible={visible}
      query={query}
      view={shellView}
      skeletonHeight={360}
      emptyReason="Réponse illisible : la forme servie n’est pas celle attendue."
    >
      {view?.state === 'ready' && (
        <div className="space-y-2.5">
          <CurrentCard view={view} />
          {view.workbook.status === 'ok' ? (
            <WorkbookCards workbook={view.workbook} />
          ) : (
            <Card padding="12px 16px">
              <div className="text-[12px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                {view.workbook.unavailableLabel ?? `Classeur non servi (raison : ${view.workbook.unavailableReason ?? '—'}).`}
              </div>
            </Card>
          )}
          <Card padding="12px 16px">
            <SectionFooter
              source={view.source}
              dateText={view.current.status === 'ok' ? view.current.estimateDateText : null}
              cached={null}
              extra={
                view.workbook.status === 'ok'
                  ? [
                      view.workbook.lastModified ? `classeur modifié le ${view.workbook.lastModified} (en-tête du fichier)` : null,
                      view.workbook.readAtText ? `lu le ${view.workbook.readAtText}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || null
                  : null
              }
            />
          </Card>
        </div>
      )}
    </SectionShell>
  );
}

function CurrentCard({ view }) {
  const c = view.current;
  return (
    <Card padding="14px 16px">
      {/* L'étiquette d'abord : ce chiffre est la sortie d'un modèle. */}
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span
          className="text-[10px] uppercase tracking-[0.08em] font-semibold"
          style={{
            color: SEMANTIC_COLORS.amber,
            backgroundColor: SEMANTIC_COLORS.amberSoft,
            borderRadius: '6px',
            padding: '2px 6px',
          }}
        >
          {view.kindLabel ?? `Nature servie : ${view.kind ?? '—'}`}
        </span>
        {view.model && (
          <span className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            {view.model}
          </span>
        )}
      </div>
      {view.kindSentence && (
        <div className="mt-2 text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textSecondary }}>
          {view.kindSentence}
          {view.judgedAgainstText && (
            <span style={{ color: SEMANTIC_COLORS.textTertiary }}> Le modèle vise {view.judgedAgainstText}.</span>
          )}
        </div>
      )}

      {c.status !== 'ok' ? (
        <div className="mt-3 text-[12px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
          {c.unavailableLabel ?? `Valeur non servie (raison : ${c.unavailableReason ?? '—'}).`}
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }} title={view.label ?? undefined}>
              Croissance du PIB réel américain, {c.quarterText} (taux annualisé)
            </div>
            <div
              className="font-mono font-tabular text-[24px] font-semibold"
              style={{ color: SEMANTIC_COLORS.textPrimary }}
            >
              {c.valueText}
            </div>
            <div className="text-[11px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
              Estimation du <span className="font-mono font-tabular">{c.estimateDateText}</span>
              {c.estimateDateFromFred && (
                <span style={{ color: SEMANTIC_COLORS.textTertiary }}> (mise à jour de la série chez FRED)</span>
              )}
              {c.positionText && <span> · {c.positionText}</span>}
            </div>
            {c.workbookMatchText && (
              <div className="mt-1 text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                {c.workbookMatchText}
              </div>
            )}
          </div>
          {/* L'erreur de SA position, à côté de la valeur. */}
          <div
            className="text-[11px] leading-relaxed"
            style={{ borderLeft: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`, paddingLeft: '12px' }}
          >
            {c.expectedError ? (
              <>
                <div style={{ color: SEMANTIC_COLORS.textTertiary }}>Erreur moyenne à cette position</div>
                <div className="font-mono font-tabular text-[17px] font-semibold" style={{ color: SEMANTIC_COLORS.textPrimary }}>
                  ± {c.expectedError.maeText}
                </div>
                <div style={{ color: SEMANTIC_COLORS.textSecondary }}>
                  {c.horizonLabel ?? c.horizonClass} : écart absolu moyen de {c.expectedError.n ?? '—'} estimations faites à
                  ce stade, contre le premier chiffre du BEA ; {c.expectedError.withinText} à moins d’un point.
                  {c.expectedErrorExcludes.length > 0 && <> Hors {c.expectedErrorExcludes.join(', ')}.</>}
                </div>
              </>
            ) : (
              <div style={{ color: SEMANTIC_COLORS.textSecondary }}>
                {c.errorUnavailableLabel ?? `Erreur attendue non servie (raison : ${c.errorUnavailableReason ?? '—'}).`}
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

function WorkbookCards({ workbook }) {
  const acc = workbook.accuracy;
  return (
    <>
      <Card padding="12px 16px">
        <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
          Erreur selon la position dans le trimestre
        </div>
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
          {workbook.horizons.map((h) => (
            <div
              key={h.key}
              className="text-[11px]"
              style={{
                border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
                borderRadius: '8px',
                padding: '8px 10px',
                fontWeight: h.isCurrent ? 600 : 400,
              }}
            >
              <div style={{ color: SEMANTIC_COLORS.textTertiary }}>
                {h.label}
                {h.isCurrent && ' (cette estimation)'}
              </div>
              <div className="font-mono font-tabular text-[14px]" style={{ color: SEMANTIC_COLORS.textPrimary }}>
                ± {h.maeText}
              </div>
              <div style={{ color: SEMANTIC_COLORS.textTertiary }}>
                {h.n ?? '—'} estimations · {h.withinText} à moins d’un point
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2 text-[11px] leading-relaxed" style={{ color: SEMANTIC_COLORS.textSecondary }}>
          Dernière estimation de chaque trimestre, sur {acc.n ?? '—'} trimestres
          {acc.excludes.length > 0 ? ` hors ${acc.excludes.join(', ')}` : ''} : écart absolu moyen{' '}
          <span className="font-mono font-tabular">{acc.maeText}</span>, quadratique{' '}
          <span className="font-mono font-tabular">{acc.rmseText}</span>, biais (BEA − modèle){' '}
          <span className="font-mono font-tabular">{acc.biasText}</span> ; {acc.withinText} à moins d’un point,{' '}
          sens de variation juste {acc.signText} des fois.
        </div>
      </Card>

      <Card padding="12px 16px">
        <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
          Évolution de l’estimation ce trimestre
        </div>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead>
              <tr style={{ color: SEMANTIC_COLORS.textTertiary }}>
                <th className="text-left font-normal py-1 pr-3">Date</th>
                <th className="text-right font-normal py-1 pr-3">Estimation</th>
                <th className="text-left font-normal py-1">Statistiques publiées ce jour-là (texte de la Fed d’Atlanta)</th>
              </tr>
            </thead>
            <tbody>
              {workbook.evolution.map((p) => (
                <tr key={p.date ?? p.dateText} style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}>
                  <td className="py-1 pr-3 font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                    {p.dateText}
                  </td>
                  <td className="py-1 pr-3 text-right font-mono font-tabular" style={{ color: SEMANTIC_COLORS.textPrimary }}>
                    {p.valueText}
                  </td>
                  <td className="py-1" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                    {p.releases ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card padding="12px 16px">
        <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
          Palmarès : dernière estimation du modèle contre le premier chiffre du BEA
        </div>
        <div className="mt-1 text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
          Écart = BEA − modèle. Date de publication lue dans les archives du classeur quand elles la portent.
        </div>
        <div className="mt-2 overflow-x-auto" style={{ maxHeight: '320px', overflowY: 'auto' }}>
          <table className="w-full text-[11px]">
            <thead>
              <tr style={{ color: SEMANTIC_COLORS.textTertiary }}>
                <th className="text-left font-normal py-1 pr-3">Trimestre</th>
                <th className="text-right font-normal py-1 pr-3">Modèle</th>
                <th className="text-right font-normal py-1 pr-3">BEA</th>
                <th className="text-right font-normal py-1 pr-3">Écart</th>
                <th className="text-left font-normal py-1">Publication du BEA</th>
              </tr>
            </thead>
            <tbody>
              {workbook.trackRecord.map((r) => (
                <tr
                  key={r.quarter ?? r.quarterText}
                  style={{
                    borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
                    color: r.excluded ? SEMANTIC_COLORS.textTertiary : SEMANTIC_COLORS.textSecondary,
                  }}
                >
                  <td className="py-1 pr-3">
                    {r.quarterText}
                    {r.excluded && <span> (hors précision)</span>}
                  </td>
                  <td className="py-1 pr-3 text-right font-mono font-tabular">{r.modelText}</td>
                  <td className="py-1 pr-3 text-right font-mono font-tabular">{r.beaText}</td>
                  <td className="py-1 pr-3 text-right font-mono font-tabular">{r.errorText}</td>
                  <td className="py-1">
                    <span className="font-mono font-tabular">{r.releaseDateText}</span>
                    {r.releaseBasisText && <span style={{ color: SEMANTIC_COLORS.textTertiary }}> ({r.releaseBasisText})</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
