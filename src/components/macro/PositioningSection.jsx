import { useMemo } from 'react';

import { SEMANTIC_COLORS } from '../markets/colors';
import { useCftcPositioning } from '../../hooks/useMacroExtended';
import { positioningView } from '../../utils/macroExtended';
import SectionShell, { Card, SectionFooter } from './SectionShell';
import PercentileGauge from './PercentileGauge';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function Row({ label, value, title }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5">
      <span className="text-[11px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
        {label}
      </span>
      <span
        className="font-mono font-tabular text-[12px]"
        style={{ color: SEMANTIC_COLORS.textPrimary }}
        title={title}
      >
        {value}
      </span>
    </div>
  );
}

/**
 * Panneau « Positionnement » — rapports COT de la CFTC.
 *
 * QUATRIÈME VOCABULAIRE, ET AUCUN VERDICT. Le flux d'initiés compte des
 * actions échangées, la breadth 13F compte des détenteurs, le short interest
 * mesure une position ouverte à une date ; le COT mesure une position NETTE
 * d'une catégorie de déclarants à une date. Les quatre ne se traduisent pas
 * l'un dans l'autre, et celui-ci n'a pas plus de verdict que les trois autres :
 *
 * - AUCUNE COULEUR. Ni vert sur un net long, ni rouge sur un net court : un
 *   fonds à levier court sur le 10 ans n'est pas un pronostic, c'est une base.
 *   Le signe est rendu par le « + » ou le « − », jamais par une teinte.
 * - AUCUN MOT DE « SIGNAL », ni « extrême », ni « surachat ». La liste
 *   `FORBIDDEN_POSITIONING_WORDS` est greppée par `check:macro-extended` dans
 *   les libellés ET dans ce fichier.
 * - Un seuil transversal, comme celui que la breadth 13F a calibré sur sa
 *   médiane trimestrielle, serait un chantier à part — pas un sous-produit.
 *
 * L'ÂGE DE LA DONNÉE EST VISIBLE SUR CHAQUE CONTRAT. Le rapport est arrêté le
 * MARDI et publié le VENDREDI : mesuré au 2026-09-17, données du 08/09
 * publiées le 11/09, soit 9 jours. `data_age_days` vient du back et n'est pas
 * recalculé ici — les deux ne peuvent donc pas diverger d'un fuseau.
 *
 * LA CATÉGORIE SERVIE EST NOMMÉE, et ce n'est pas un détail : le rapport
 * Legacy a été écarté côté back parce que sur l'E-mini S&P 500, ses 1,15 M de
 * contrats longs de gérants d'actifs sont classés « commercial » et que son net
 * non-commercial (−76 036) ne dit ni ce que font les fonds indiciels
 * (+912 361) ni ce que font les fonds à levier (−341 104). Afficher un « net »
 * sans dire de QUI serait le même écrasement.
 *
 * `yahoo_symbol` est affiché : c'est le point de rattachement aux positions du
 * portefeuille et au bloc `commodities` de `/portfolio/macro-context`.
 */
export default function PositioningSection({ id, title, visible }) {
  const query = useCftcPositioning(undefined, { enabled: visible });
  const view = useMemo(() => (query.data ? positioningView(query.data) : null), [query.data]);

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Positions nettes déclarées à la CFTC — une mesure, pas un avis"
      visible={visible}
      query={query}
      view={view}
      skeletonHeight={420}
      emptyReason="Aucun contrat servi par la CFTC."
    >
      {view && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {view.contracts.map((contract) => (
              <Card key={contract.key} padding="14px">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <div className="text-[13px] font-medium" style={{ color: SEMANTIC_COLORS.textPrimary }}>
                      {contract.label ?? contract.key}
                    </div>
                    <div className="text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                      {contract.categoryLabel}
                    </div>
                  </div>
                  <span
                    className="font-mono text-[10px] shrink-0"
                    style={{ color: SEMANTIC_COLORS.textMuted }}
                    title={contract.marketName ?? undefined}
                  >
                    {contract.key}
                    {contract.yahooSymbol ? ` · ${contract.yahooSymbol}` : ''}
                  </span>
                </div>

                {contract.status !== 'ok' ? (
                  <div className="mt-3 text-[11px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                    {contract.unavailableReasonLabel ?? 'Contrat non servi par la CFTC pour cette semaine.'}
                  </div>
                ) : (
                  <>
                    <div
                      className="mt-2.5 font-mono font-tabular text-[24px] font-semibold leading-none"
                      style={{ color: SEMANTIC_COLORS.textPrimary, letterSpacing: '-0.02em' }}
                    >
                      {contract.netText}
                    </div>
                    <div className="text-[10px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                      contrats nets · {contract.netPctOiText} de l’intérêt ouvert
                    </div>

                    <div
                      className="mt-2.5 pt-2.5"
                      style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}
                    >
                      <Row
                        label="Variation sur une semaine"
                        value={contract.netChangeText}
                        title={contract.netChangeReasonLabel ?? undefined}
                      />
                      {contract.netChange === null && contract.netChangeReasonLabel && (
                        <div className="text-[10px]" style={{ color: SEMANTIC_COLORS.textMuted }}>
                          {contract.netChangeReasonLabel}
                        </div>
                      )}
                      <Row label="Longs" value={contract.long === null ? '—' : contract.long.toLocaleString('fr-FR')} />
                      <Row label="Courts" value={contract.short === null ? '—' : contract.short.toLocaleString('fr-FR')} />
                      <Row label="Intérêt ouvert" value={contract.openInterestText} />
                      {contract.secondary && (
                        <Row
                          label={contract.secondary.categoryLabel ?? 'Autre catégorie'}
                          value={contract.secondary.netText}
                        />
                      )}
                    </div>

                    <div className="mt-2.5 pt-2.5" style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}` }}>
                      <PercentileGauge gauge={contract.gauge} />
                    </div>

                    {/* L'âge de la donnée, toujours visible. */}
                    <div
                      className="mt-2.5 pt-2 text-[10px] leading-relaxed"
                      style={{
                        borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
                        color: SEMANTIC_COLORS.textTertiary,
                        fontFamily: SANS,
                      }}
                    >
                      {contract.ageText}
                    </div>
                    <div className="text-[9px]" style={{ color: SEMANTIC_COLORS.textMuted }}>
                      {contract.reportLabel}
                      {contract.contractUnits ? ` · ${contract.contractUnits}` : ''}
                    </div>
                  </>
                )}
              </Card>
            ))}
          </div>

          <Card padding="12px 16px">
            <div className="text-[10px] uppercase tracking-[0.08em]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
              Rapports lus
            </div>
            {view.reports.map((report) => (
              <div key={report.key} className="mt-1 text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
                {report.label ?? report.key} — catégorie servie : {report.categoryLabel ?? report.category} · jeu Socrata{' '}
                <span className="font-mono">{report.dataset}</span>
                {report.lastModified ? ` · jeu modifié le ${report.lastModified}` : ''}
                {report.available ? '' : ' · injoignable'}
              </div>
            ))}
            <SectionFooter
              source={view.source}
              dateText={view.asOfText}
              extra={`${view.servedCount} contrat${view.servedCount > 1 ? 's' : ''} servi${
                view.servedCount > 1 ? 's' : ''
              }${view.unavailableCount ? `, ${view.unavailableCount} indisponible(s)` : ''} · données du mardi, publiées le vendredi`}
            />
          </Card>
        </div>
      )}
    </SectionShell>
  );
}
