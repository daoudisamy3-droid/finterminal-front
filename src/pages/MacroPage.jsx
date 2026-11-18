import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import MacroSituationBanner from '../components/macro/MacroSituationBanner';
import MacroNav from '../components/macro/MacroNav';
import PolicySection from '../components/macro/PolicySection';
import InflationSection from '../components/macro/InflationSection';
import ActivitySection from '../components/macro/ActivitySection';
import CurveSection from '../components/macro/CurveSection';
import EuCurveSection from '../components/macro/EuCurveSection';
import GdpnowSection from '../components/macro/GdpnowSection';
import ExtendedGroupSection from '../components/macro/ExtendedGroupSection';
import LiquiditySection from '../components/macro/LiquiditySection';
import FedHoldingsSection from '../components/macro/FedHoldingsSection';
import CalendarSection from '../components/macro/CalendarSection';
import PetroleumSection from '../components/macro/PetroleumSection';
import GasStorageSection from '../components/macro/GasStorageSection';
import ChokepointsSection from '../components/macro/ChokepointsSection';
import RevisionsSection from '../components/macro/RevisionsSection';
import PositioningSection from '../components/macro/PositioningSection';
import PrimaryDealersSection from '../components/macro/PrimaryDealersSection';
import RegimeStressSection from '../components/macro/RegimeStressSection';
import RegimeInflationLiquiditySection from '../components/macro/RegimeInflationLiquiditySection';
import LazySection from '../components/macro/LazySection';
import { LoadingSkeleton, DataUnavailable } from '../components/ui';
import { useMacroEu } from '../hooks/useMacroEu';
import { useMacroUs } from '../hooks/useMacroUs';
import { SEMANTIC_COLORS } from '../components/markets/colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function Skeleton() {
  return (
    <div className="space-y-6">
      <LoadingSkeleton className="h-[120px]" />
      <LoadingSkeleton className="h-[260px]" />
      <LoadingSkeleton className="h-[280px]" />
    </div>
  );
}

/**
 * Page Macro — VINGT-DEUX SECTIONS (dont les deux axes du régime, F8, la courbe zone euro, F10, GDPNow, R24-2, les révisions, R61-2, les primary dealers, R55-2, les détroits, R60-2, et les titres de la Fed, R59-2), ET LE RÉSEAU EST CE QUI A DESSINÉ LA MISE
 * EN PAGE.
 *
 * Le back a mesuré le coût des sept groupes de `/macro/us/extended` à froid :
 * **63 appels FRED et 28,7 s** d'attente du limiteur (1,5 req/s, rafale 20,
 * dimensionné sur le plafond réel de 120 requêtes par minute), contre un
 * timeout de 20 s côté axios. Une page qui demanderait tout au montage ne
 * rendrait donc RIEN — pas lentement, rien.
 *
 * Trois conséquences, toutes structurelles :
 *
 * 1. **Une requête par section, un seul groupe à la fois.** `lib/api.js`
 *    n'expose même pas la forme « plusieurs groupes » : l'erreur n'est pas
 *    exprimable. Un groupe coûte 4 à 18 appels et zéro attente.
 * 2. **La requête part à l'AFFICHAGE de la section**, pas au montage de la
 *    page. `LazySection` observe l'entrée dans la fenêtre et passe `visible`,
 *    que chaque section relaie en `enabled` de son hook. Au premier affichage,
 *    seules les sections réellement à l'écran émettent — mesuré à 4 requêtes
 *    en 1 600 px de large.
 * 3. **Jamais les sept en parallèle.** Rien dans cette page ne déclenche
 *    plusieurs groupes en même temps, et la navigation par ancres ne
 *    précharge pas : sauter à « Matières premières » charge la section des
 *    matières premières, pas les huit qu'on a survolées.
 *
 * Les deux tableaux de bord historiques (`/macro/us/dashboard`,
 * `/macro/eu/dashboard`) restent chargés au montage : 14 séries FRED et 7
 * séries BCE, cachées côté back, et trois sections en dépendent (bandeau,
 * politique monétaire, inflation, activité). Ils n'itèrent PAS sur les 72
 * clés — le back a gardé `CORE_SERIES` séparé exactement pour ça.
 */
export default function MacroPage() {
  const eu = useMacroEu();
  const us = useMacroUs();

  const bothLoading = eu.isLoading && us.isLoading;
  const bothFailed = (eu.isError || !eu.data?.data) && (us.isError || !us.data?.data);

  const euData = eu.data?.data || null;
  const usData = us.data?.data || null;

  return (
    <div className="min-h-screen bg-bg text-text-primary flex" style={{ scrollBehavior: 'smooth' }}>
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:p-6">
          <div className="max-w-7xl mx-auto" style={{ fontFamily: SANS }}>
            <header style={{ marginBottom: '16px' }}>
              <h1
                className="text-[24px] font-semibold"
                style={{ color: SEMANTIC_COLORS.textPrimary, letterSpacing: '-0.015em' }}
              >
                Macro Économique
              </h1>
              <p className="text-[12px] mt-1" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                Zone euro (BCE) et États-Unis (FRED, CFTC, EIA, NY Fed), trafic maritime (FMI PortWatch) · chaque section charge sa propre requête à l’affichage
              </p>
            </header>

            <MacroNav />

            {bothLoading ? (
              <div className="mt-6">
                <Skeleton />
              </div>
            ) : bothFailed ? (
              <div className="mt-6">
                <DataUnavailable reason="Impossible de charger les indicateurs macro" />
              </div>
            ) : (
              <div className="mt-6 space-y-7">
                <MacroSituationBanner euData={euData} usData={usData} />

                <div id="politique" style={{ scrollMarginTop: '84px' }}>
                  <PolicySection euData={euData} usData={usData} />
                </div>

                <LazySection id="courbe">
                  {(visible) => <CurveSection id="courbe" title="Courbe des taux" visible={visible} />}
                </LazySection>

                {/* Courbe zone euro (F10) : une autre route (BCE), un modèle
                    ajusté et non des points cotés — d'où une section à part. */}
                <LazySection id="courbe-euro">
                  {(visible) => (
                    <EuCurveSection id="courbe-euro" title="Courbe des taux zone euro" visible={visible} />
                  )}
                </LazySection>

                <LazySection id="taux-reels">
                  {(visible) => (
                    <ExtendedGroupSection
                      id="taux-reels"
                      group="real_rates"
                      title="Taux réels et points morts d’inflation"
                      hint="TIPS, points morts et anticipation 5 ans dans 5 ans"
                      visible={visible}
                      columns={3}
                    />
                  )}
                </LazySection>

                <div id="inflation" style={{ scrollMarginTop: '84px' }}>
                  <InflationSection euData={euData} usData={usData} />
                </div>

                <LazySection id="credit">
                  {(visible) => (
                    <ExtendedGroupSection
                      id="credit"
                      group="credit"
                      title="Crédit"
                      hint="Spreads ajustés de l’option (OAS) et enquête SLOOS"
                      visible={visible}
                      columns={4}
                    />
                  )}
                </LazySection>

                <LazySection id="liquidite">
                  {(visible) => <LiquiditySection id="liquidite" title="Liquidité Fed" visible={visible} />}
                </LazySection>

                {/* Titres de la Fed (R59-2) : une autre route (NY Fed), le
                    stock de titres derrière le bilan — section à part. */}
                <LazySection id="titres-fed">
                  {(visible) => (
                    <FedHoldingsSection id="titres-fed" title="Titres détenus par la Fed (SOMA)" visible={visible} />
                  )}
                </LazySection>

                <div id="activite" style={{ scrollMarginTop: '84px' }}>
                  <ActivitySection euData={euData} usData={usData} />
                </div>

                <LazySection id="cycle">
                  {(visible) => (
                    <ExtendedGroupSection
                      id="cycle"
                      group="cycle"
                      title="Cycle et récession"
                      hint="Emploi, production, confiance — aucune prévision"
                      visible={visible}
                      columns={4}
                    />
                  )}
                </LazySection>

                {/* GDPNow (R24-2) : une estimation de MODÈLE, une autre route,
                    donc une section à part sous le cycle. */}
                <LazySection id="pib-temps-reel">
                  {(visible) => (
                    <GdpnowSection id="pib-temps-reel" title="PIB en temps réel (GDPNow)" visible={visible} />
                  )}
                </LazySection>

                {/* Révisions (R61-2) : une autre route (millésimes ALFRED),
                    une série à la fois — section à part, après l'estimation
                    du PIB, pour voir ce que valent les premiers chiffres. */}
                <LazySection id="revisions">
                  {(visible) => (
                    <RevisionsSection
                      id="revisions"
                      title="Chiffres publiés et révisions (ALFRED)"
                      visible={visible}
                    />
                  )}
                </LazySection>

                <LazySection id="stress">
                  {(visible) => (
                    <ExtendedGroupSection
                      id="stress"
                      group="stress"
                      title="Stress financier"
                      hint="Indices de conditions financières et volatilité implicite"
                      visible={visible}
                      columns={4}
                    />
                  )}
                </LazySection>

                {/* Les deux axes du régime macro : une route chacun, émise à
                    l'affichage. L'axe stress est tiré de NFCI, tuilé juste au-dessus. */}
                <LazySection id="regime-stress">
                  {(visible) => (
                    <RegimeStressSection id="regime-stress" title="Régime de stress" visible={visible} />
                  )}
                </LazySection>

                <LazySection id="regime-inflation">
                  {(visible) => (
                    <RegimeInflationLiquiditySection
                      id="regime-inflation"
                      title="Inflation et liquidité — positions historiques"
                      visible={visible}
                    />
                  )}
                </LazySection>

                <LazySection id="matieres">
                  {(visible) => (
                    <ExtendedGroupSection
                      id="matieres"
                      group="commodities"
                      title="Matières premières"
                      hint="Prix spot officiels — EIA, LME, FMI via FRED"
                      visible={visible}
                      columns={3}
                    />
                  )}
                </LazySection>

                {/* Énergie EIA — DEUX sections, une requête chacune, émises à
                    l'affichage comme toutes les autres. Elles suivent les
                    matières premières : le groupe `commodities` sert les PRIX
                    spot, celles-ci servent la donnée PHYSIQUE qui les explique. */}
                <LazySection id="petrole">
                  {(visible) => (
                    <PetroleumSection id="petrole" title="Pétrole — stocks et offre" visible={visible} />
                  )}
                </LazySection>

                <LazySection id="gaz">
                  {(visible) => (
                    <GasStorageSection id="gaz" title="Gaz naturel — stockage" visible={visible} />
                  )}
                </LazySection>

                {/* Détroits (R60-2) : une autre route (FMI PortWatch), des
                    comptes de navires et non des stocks — section à part,
                    après l'énergie qu'ils acheminent. */}
                <LazySection id="detroits">
                  {(visible) => (
                    <ChokepointsSection
                      id="detroits"
                      title="Détroits et canaux — passages de navires"
                      visible={visible}
                    />
                  )}
                </LazySection>

                <LazySection id="publications">
                  {(visible) => (
                    <CalendarSection id="publications" title="Prochaines publications" visible={visible} />
                  )}
                </LazySection>

                <LazySection id="positionnement">
                  {(visible) => <PositioningSection id="positionnement" title="Positionnement" visible={visible} />}
                </LazySection>

                {/* Primary dealers (R55-2) : une autre route (NY Fed), des
                    millions de dollars et non des contrats — section à part. */}
                <LazySection id="primary-dealers">
                  {(visible) => (
                    <PrimaryDealersSection
                      id="primary-dealers"
                      title="Primary dealers — positions nettes"
                      visible={visible}
                    />
                  )}
                </LazySection>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
