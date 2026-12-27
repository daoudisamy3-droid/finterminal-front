import { useMemo } from 'react';

import { useMarketColors } from '../markets/colors';
import { useEnergyPetroleum } from '../../hooks/useEnergy';
import { petroleumView } from '../../utils/energy';
import SectionShell, { Card, SectionFooter } from './SectionShell';
import { ChangeCell, FreshnessCard, NoSumNote, PortfolioLinkCard, Row } from './EnergyShared';
import { PETROLEUM_NO_SUM_NOTE } from './energyLabels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

/**
 * Section « Pétrole » — Weekly Petroleum Status Report de l'EIA.
 *
 * POURQUOI DEUX SECTIONS ÉNERGIE ET PAS UNE. Le pétrole et le gaz sont deux
 * rapports distincts, servis par deux routes, publiés deux jours différents
 * (mercredi et jeudi). Or cette page a un invariant que le budget FRED lui a
 * imposé : UNE SECTION, UNE REQUÊTE, émise à l'affichage. Une section
 * « Énergie » unique émettrait deux requêtes dès qu'elle entre dans la fenêtre,
 * et mettrait sous un même en-tête deux régimes de FRAÎCHEUR incomparables —
 * le gaz écrit sa date de parution et la suivante, le pétrole n'a qu'un en-tête
 * HTTP qui ne confirme que le jour. Deux sections, deux requêtes, deux blocs de
 * fraîcheur qui disent chacun la vérité de leur rapport.
 *
 * CE QUI EST SERVI À PART, ET POURQUOI :
 *
 * - **Cushing est mis en avant** (deuxième tuile, jamais noyée au milieu) :
 *   c'est le point de livraison du WTI, donc là où se forme la base du contrat.
 *   Un Cushing bas se lit dans le prix du contrat sans que le total américain
 *   ait bougé — d'où la ligne servie à part par le back.
 * - **La SPR est servie à part et ne s'additionne JAMAIS au commercial.** C'est
 *   une décision politique, pas un flux de marché : elle explique les écarts du
 *   total (−29,8 % sur un an) et n'a pas à être lue dans la même colonne. Elle
 *   ferme la liste, après le total hors SPR, et la note le dit à l'écran.
 * - **Le taux d'utilisation des raffineries a son bloc** : sans lui, une baisse
 *   de stocks de brut et une hausse d'utilisation se lisent comme deux
 *   informations quand c'est la même.
 *
 * LE POURCENTAGE SUR BASE NÉGATIVE. Les importations nettes valent −3 740 kb/j :
 * les États-Unis exportent net. Le back sert `null` avec `negative_base` et on
 * affiche la variation ABSOLUE (+19, qui est juste) plus la raison — jamais
 * « −0,5 % », qui se lirait comme une baisse alors que le pays exporte moins.
 *
 * AUCUN SIGNAL, AUCUNE COULEUR DIRECTIONNELLE. Un niveau de stocks n'est pas un
 * avis sur EOG ; `FORBIDDEN_ENERGY_WORDS` est greppé dans ce fichier par
 * `check:energy`, comme `check:macro-extended` le fait pour le positionnement.
 */
export default function PetroleumSection({ id, title, visible }) {
  const C = useMarketColors();
  const query = useEnergyPetroleum({ enabled: visible });
  const view = useMemo(() => (query.data ? petroleumView(query.data) : null), [query.data]);

  return (
    <SectionShell
      id={id}
      title={title}
      hint="Stocks, offre et raffinage publiés par l’EIA — une mesure, pas un avis"
      visible={visible}
      query={query}
      view={view}
      skeletonHeight={460}
      emptyReason="Aucun tableau servi par le rapport pétrolier de l’EIA."
    >
      {view?.state === 'ok' && (
        <div className="space-y-2.5">
          {view.blocks.map((block) => (
            <div key={block.id}>
              <div
                className="mb-1.5 text-[11px] uppercase tracking-[0.08em]"
                style={{ color: C.textSecondary, fontFamily: SANS }}
              >
                {block.title ?? block.label}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {block.series.map((entry) => (
                  <Card key={entry.key} padding="14px">
                    <div className="flex items-baseline justify-between gap-2">
                      <div
                        className="text-[11px] uppercase tracking-[0.06em] font-medium"
                        style={{ color: C.textSecondary }}
                        title={entry.fullLabel ?? undefined}
                      >
                        {entry.label ?? entry.key}
                      </div>
                      {entry.unitSuffix && (
                        <span
                          className="font-mono text-[9px] shrink-0"
                          style={{ color: C.textMuted }}
                        >
                          {entry.unitSuffix}
                        </span>
                      )}
                    </div>

                    {entry.status !== 'ok' ? (
                      <div className="mt-3 text-[11px]" style={{ color: C.textSecondary }}>
                        {entry.unavailableReasonLabel ?? 'Ligne non servie par le rapport de cette semaine.'}
                      </div>
                    ) : (
                      <>
                        <div
                          className="mt-2 font-mono font-tabular text-[24px] font-semibold leading-none"
                          style={{
                            color:
                              entry.value === null ? C.textTertiary : C.textPrimary,
                            letterSpacing: '-0.02em',
                          }}
                        >
                          {entry.valueText}
                        </div>

                        <div
                          className="mt-2.5 pt-2.5"
                          style={{ borderTop: `0.5px solid ${C.cardBorder}` }}
                        >
                          <ChangeCell change={entry.week} label="Sur une semaine" />
                          <ChangeCell change={entry.year} label="Sur un an" />
                          <Row label="Semaine précédente" value={entry.previousText} dim />
                          <Row label="Il y a un an" value={entry.yearAgoText} dim />
                        </div>

                        {(entry.wpsrTable || entry.wpsrRow) && (
                          <div className="mt-1.5 text-[9px]" style={{ color: C.textMuted }}>
                            <span className="font-mono">
                              WPSR tableau {entry.wpsrTable}
                            </span>
                            {entry.wpsrRow ? ` · ${entry.wpsrRow}` : ''}
                          </div>
                        )}
                      </>
                    )}
                  </Card>
                ))}
              </div>

              {/* La SPR et le total hors SPR vivent dans ce bloc : la note qui
                  interdit de les additionner au commercial va juste dessous. */}
              {block.id === 'stocks' && (
                <div className="mt-2">
                  <NoSumNote>{PETROLEUM_NO_SUM_NOTE}</NoSumNote>
                </div>
              )}
            </div>
          ))}

          {/* Le bloc saisonnier : EN ATTENTE D'UNE CLÉ, pas une panne. */}
          <SeasonalBlock seasonal={view.seasonal} />

          <FreshnessCard freshness={view.freshness} kind="petroleum" />

          <PortfolioLinkCard links={view.portfolioLinks} noSignal={view.noSignal} />

          <Card padding="12px 16px">
            <SectionFooter
              source={view.source}
              dateText={view.freshness?.periodEndText}
              extra={`semaine close le vendredi · ${view.blocks.reduce(
                (acc, block) => acc + block.series.length,
                0
              )} séries servies`}
            />
          </Card>
        </div>
      )}
    </SectionShell>
  );
}

/**
 * LE BLOC SAISONNIER — « EN ATTENTE D'UNE CLÉ », JAMAIS « EN PANNE ».
 *
 * L'écart à la moyenne 5 ans du PÉTROLE est le seul élément du chantier qui
 * dépende d'une clé : l'EIA ne le publie pas dans le rapport (vérifié sur les
 * douze tableaux servis — ils comparent à la semaine précédente, à l'an dernier
 * et à l'année d'avant, jamais à une moyenne pluriannuelle), donc il faut
 * l'historique de l'API v2, donc `EIA_API_KEY`. Le rapport GAZ, lui, publie sa
 * propre moyenne 5 ans et reste servi sans clé.
 *
 * Une configuration manquante n'est pas un incident : `<DataUnavailable/>`
 * enverrait retenter quelque chose qui ne changera jamais tout seul. Le `detail`
 * du back porte le nom de la variable ET l'URL d'inscription gratuite, et il est
 * rendu VERBATIM — le réécrire créerait deux descriptions divergentes du même
 * manque, exactement ce que `pricing.note` et `fx.approximation` évitent côté
 * portefeuille.
 *
 * LA CLÉ EST POSÉE (F29) : chaque carte rend l'ÉCART, sa proportion et la
 * moyenne dont il part. Le rendu itère sur les séries servies, sans liste de
 * clés écrite ici ; `check:energy` le vérifie sur la vraie forme du payload.
 */
function SeasonalBlock({ seasonal }) {
  const C = useMarketColors();
  if (!seasonal) return null;

  return (
    <div>
      <div
        className="mb-1.5 text-[11px] uppercase tracking-[0.08em]"
        style={{ color: C.textSecondary, fontFamily: SANS }}
      >
        Écart à la moyenne 5 ans
      </div>

      {seasonal.hasSeries ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {seasonal.entries.map((entry) => (
              <Card key={entry.key} padding="14px">
                <div
                  className="text-[11px] uppercase tracking-[0.06em] font-medium"
                  style={{ color: C.textSecondary }}
                >
                  {entry.label}
                </div>
                {entry.status !== 'ok' ? (
                  <div className="mt-2 text-[11px]" style={{ color: C.textSecondary }}>
                    {entry.unavailableReasonLabel ?? 'Série non servie.'}
                  </div>
                ) : (
                  <>
                    <div
                      className="mt-2 font-mono font-tabular text-[22px] font-semibold leading-none"
                      style={{ color: C.textPrimary, letterSpacing: '-0.02em' }}
                    >
                      {entry.deviationText}
                    </div>
                    <div className="mt-2.5 pt-2.5" style={{ borderTop: `0.5px solid ${C.cardBorder}` }}>
                      <Row label="En proportion" value={entry.deviationPctText} />
                      <Row label={`Moyenne ${entry.window ?? ''}`} value={entry.averageText} dim />
                      {entry.yearsUsed !== null && entry.yearsUsed < 5 && (
                        <Row label="Années disponibles" value={`${entry.yearsUsed} sur 5`} dim />
                      )}
                    </div>
                  </>
                )}
              </Card>
            ))}
          </div>
          <div className="mt-2 text-[10px] leading-relaxed" style={{ color: C.textMuted }}>
            Écart = chiffre de la semaine moins sa moyenne.
            {seasonal.method && ` Moyenne : ${seasonal.method}.`}
          </div>
        </>
      ) : (
        <Card padding="14px 16px">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span
              className="text-[11px] font-semibold uppercase tracking-[0.06em]"
              style={{ color: C.amber }}
            >
              {seasonal.pending ? 'En attente d’une clé' : 'Bloc non servi'}
            </span>
            {seasonal.unavailableReasonLabel && (
              <span className="text-[12px]" style={{ color: C.textSecondary }}>
                {seasonal.unavailableReasonLabel}
              </span>
            )}
          </div>

          {/* Le `detail` du back, VERBATIM : il nomme la variable et l'URL. */}
          {seasonal.detail && (
            <div
              className="mt-2 text-[11px] leading-relaxed"
              style={{ color: C.textSecondary, fontFamily: SANS }}
            >
              {seasonal.detail}
            </div>
          )}

          <div className="mt-2 text-[10px] leading-relaxed" style={{ color: C.textMuted }}>
            Ce n’est pas une panne et il n’y a rien à retenter : l’EIA ne publie pas de moyenne pluriannuelle dans le
            rapport pétrolier, donc l’écart exige son historique. Le rapport gaz publie la sienne et reste servi.
            {seasonal.routeNamesVerified === false && (
              <>
                {' '}
                Les noms de route de l’API v2 viennent de la documentation et n’ont pas pu être mesurés sans clé : le
                back le sert explicitement.
              </>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
