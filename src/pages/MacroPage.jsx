import { Fragment } from 'react';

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
import TreasurySection from '../components/macro/TreasurySection';
import OfrSection from '../components/macro/OfrSection';
import CalendarSection from '../components/macro/CalendarSection';
import PetroleumSection from '../components/macro/PetroleumSection';
import GasStorageSection from '../components/macro/GasStorageSection';
import ChokepointsSection from '../components/macro/ChokepointsSection';
import GeopoliticalSection from '../components/macro/GeopoliticalSection';
import RevisionsSection from '../components/macro/RevisionsSection';
import PositioningSection from '../components/macro/PositioningSection';
import PrimaryDealersSection from '../components/macro/PrimaryDealersSection';
import ShortPositionsEuropeSection from '../components/macro/ShortPositionsEuropeSection';
import BisPolicyRatesSection from '../components/macro/BisPolicyRatesSection';
import BisCreditSection from '../components/macro/BisCreditSection';
import RegimeStressSection from '../components/macro/RegimeStressSection';
import RegimeInflationLiquiditySection from '../components/macro/RegimeInflationLiquiditySection';
import EurostatSection from '../components/macro/EurostatSection';
import LazySection from '../components/macro/LazySection';
import SeriesExplorer from '../components/macro/series/SeriesExplorer';
import CountrySection from '../components/macro/CountrySection';
import CountryCompareSection from '../components/macro/CountryCompareSection';
import PetroleumGasSection from '../components/macro/PetroleumGasSection';
import { LoadingSkeleton, DataUnavailable } from '../components/ui';
import { useMacroEu } from '../hooks/useMacroEu';
import { useMacroUs } from '../hooks/useMacroUs';
import { useMarketColors } from '../components/markets/colors';
import { MACRO_SECTIONS } from '../components/macro/extendedLabels';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

// Les neuf sous-onglets (Séries depuis F2-e, Pays depuis R131), dans l'ordre du manifeste (5 MACRO), et les sections
// que chacun monte — les mêmes que `sections` au manifeste, ce que
// `tests/sousOngletsAdresse.test.jsx` épingle. Depuis F1-f-3 c'est l'ADRESSE qui
// choisit le sous-onglet (`/macro/taux` → `panel: 'taux'`) ; avant, chacun
// montait la page entière, ses vingt-deux sections et les deux tableaux de bord.
// `check:route-coverage` lit les clés ci-dessous.
const PANELS = [
  { key: 'situation', banner: true, sections: ['politique'] },
  { key: 'taux', sections: ['courbe', 'courbe-euro', 'taux-reels', 'credit', 'taux-directeurs', 'credit-pib'] },
  { key: 'inflation-activite', sections: ['inflation', 'activite', 'eurostat-pays', 'cycle', 'pib-temps-reel', 'revisions', 'profits'] },
  {
    key: 'liquidite-stress',
    sections: ['liquidite', 'titres-fed', 'tresor-us', 'stress', 'regime-stress', 'regime-inflation', 'ofr', 'incertitude', 'incertitude-sujets'],
  },
  { key: 'energie-matieres', sections: ['matieres', 'petrole', 'gaz', 'detroits', 'geopolitique'] },
  { key: 'positionnement', sections: ['positionnement', 'primary-dealers', 'vendeuses-europe'] },
  { key: 'agenda', sections: ['publications'] },
  // F2-e : l'explorateur n'est pas une section de la page (aucune ancre, aucune
  // `LazySection`) mais tout le sous-onglet, une requête à l'affichage.
  // Pays (Banque mondiale, WDI, back #1451) : la fiche d'une entité puis le
  // comparateur, deux routes, une requête chacune à l'affichage du sous-onglet.
  // Comme Séries, pas une section de la page (ni ancre ni `LazySection`).
  { key: 'pays', sections: [], countries: true },
  { key: 'series', sections: [], explorer: true },
];

export const MACRO_PANELS = PANELS;

/**
 * Les deux tableaux de bord (`/macro/us/dashboard`, `/macro/eu/dashboard`),
 * lus par les seules sections qui en dépendent : le bandeau, la politique
 * monétaire, l'inflation et l'activité. Deux sections du même sous-onglet
 * partagent la même clé de requête, donc la même lecture. Leur panne ne
 * retire plus qu'elles : avant F1-f-3, elle masquait les vingt-deux sections.
 */
function Dashboards({ children }) {
  const eu = useMacroEu();
  const us = useMacroUs();

  if (eu.isLoading && us.isLoading) return <LoadingSkeleton className="h-[260px]" />;
  const euData = eu.data?.data || null;
  const usData = us.data?.data || null;
  if (!euData && !usData) return <DataUnavailable reason="Impossible de charger les indicateurs macro" />;
  return children(euData, usData);
}

// Le rendu de chaque section, par son id de MACRO_SECTIONS. Une section
// paresseuse ne lance sa requête qu'à son affichage (`LazySection`).
const SECTIONS = {
  politique: () => (
    <div id="politique" style={{ scrollMarginTop: '84px' }}>
      <Dashboards>{(euData, usData) => <PolicySection euData={euData} usData={usData} />}</Dashboards>
    </div>
  ),
  courbe: () => (
    <LazySection id="courbe">
      {(visible) => <CurveSection id="courbe" title="Courbe des taux" visible={visible} />}
    </LazySection>
  ),
  // Courbe zone euro (F10) : une autre route (BCE), un modèle ajusté et non des
  // points cotés — d'où une section à part.
  'courbe-euro': () => (
    <LazySection id="courbe-euro">
      {(visible) => (
        <EuCurveSection id="courbe-euro" title="Courbe des taux zone euro" visible={visible} />
      )}
    </LazySection>
  ),
  'taux-reels': () => (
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
  ),
  inflation: () => (
    <div id="inflation" style={{ scrollMarginTop: '84px' }}>
      <Dashboards>{(euData, usData) => <InflationSection euData={euData} usData={usData} />}</Dashboards>
    </div>
  ),
  credit: () => (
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
  ),
  // BRI (back #1450) : taux directeurs de toutes les zones servies, puis crédit
  // privé et écart crédit/PIB — une route chacune, émise à l'affichage.
  'taux-directeurs': () => (
    <LazySection id="taux-directeurs">
      {(visible) => (
        <BisPolicyRatesSection id="taux-directeurs" title="Taux directeurs (BRI)" visible={visible} />
      )}
    </LazySection>
  ),
  'credit-pib': () => (
    <LazySection id="credit-pib">
      {(visible) => (
        <BisCreditSection id="credit-pib" title="Crédit privé et écart crédit/PIB (BRI)" visible={visible} />
      )}
    </LazySection>
  ),
  liquidite: () => (
    <LazySection id="liquidite">
      {(visible) => <LiquiditySection id="liquidite" title="Liquidité Fed" visible={visible} />}
    </LazySection>
  ),
  // Titres de la Fed (R59-2) : une autre route (NY Fed), le stock de titres
  // derrière le bilan — section à part.
  'titres-fed': () => (
    <LazySection id="titres-fed">
      {(visible) => (
        <FedHoldingsSection id="titres-fed" title="Titres détenus par la Fed (SOMA)" visible={visible} />
      )}
    </LazySection>
  ),
  // Trésor américain (P25/R127, back #1449) : dette quotidienne et charge
  // d'intérêts mensuelle, deux jeux d'une même route — section à part.
  'tresor-us': () => (
    <LazySection id="tresor-us">
      {(visible) => (
        <TreasurySection id="tresor-us" title="Dette fédérale et charge d’intérêts (Trésor américain)" visible={visible} />
      )}
    </LazySection>
  ),
  activite: () => (
    <div id="activite" style={{ scrollMarginTop: '84px' }}>
      <Dashboards>{(euData, usData) => <ActivitySection euData={euData} usData={usData} />}</Dashboards>
    </div>
  ),
  // Eurostat par pays (back #1448) : une autre route, une requête par
  // indicateur à l'affichage, comparateur des zones européennes.
  'eurostat-pays': () => (
    <LazySection id="eurostat-pays">
      {(visible) => (
        <EurostatSection id="eurostat-pays" title="Europe par pays (Eurostat)" visible={visible} />
      )}
    </LazySection>
  ),
  cycle: () => (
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
  ),
  // GDPNow (R24-2) : une estimation de MODÈLE, une autre route, donc une
  // section à part sous le cycle.
  'pib-temps-reel': () => (
    <LazySection id="pib-temps-reel">
      {(visible) => (
        <GdpnowSection id="pib-temps-reel" title="PIB en temps réel (GDPNow)" visible={visible} />
      )}
    </LazySection>
  ),
  // Révisions (R61-2) : une autre route (millésimes ALFRED), une série à la
  // fois — section à part, après l'estimation du PIB, pour voir ce que valent
  // les premiers chiffres.
  revisions: () => (
    <LazySection id="revisions">
      {(visible) => (
        <RevisionsSection
          id="revisions"
          title="Chiffres publiés et révisions (ALFRED)"
          visible={visible}
        />
      )}
    </LazySection>
  ),
  // F185 : les deux profits du BEA, trimestriels, révisés ; chaque tuile ouvre
  // sa série en détail (aucun rang : série de tendance, note servie).
  profits: () => (
    <LazySection id="profits">
      {(visible) => (
        <ExtendedGroupSection
          id="profits"
          group="profits"
          title="Profits des entreprises (BEA)"
          hint="Profits après impôt de toutes les sociétés américaines, trimestriels"
          visible={visible}
          columns={3}
        />
      )}
    </LazySection>
  ),
  stress: () => (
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
  ),
  // Les deux axes du régime macro : une route chacun, émise à l'affichage.
  // L'axe stress est tiré de NFCI, tuilé juste au-dessus.
  'regime-stress': () => (
    <LazySection id="regime-stress">
      {(visible) => (
        <RegimeStressSection id="regime-stress" title="Régime de stress" visible={visible} />
      )}
    </LazySection>
  ),
  'regime-inflation': () => (
    <LazySection id="regime-inflation">
      {(visible) => (
        <RegimeInflationLiquiditySection
          id="regime-inflation"
          title="Inflation et liquidité — positions historiques"
          visible={visible}
        />
      )}
    </LazySection>
  ),
  // OFR (R128, back #1452) : son indice de stress (FSI), le repo par segment,
  // les fonds monétaires et le levier des hedge funds — une route, une section.
  ofr: () => (
    <LazySection id="ofr">
      {(visible) => (
        <OfrSection id="ofr" title="Stress financier et financement de court terme (OFR)" visible={visible} />
      )}
    </LazySection>
  ),
  // F185 : la famille Baker-Bloom-Davis, deux groupes servis à part par le back
  // (« monte-t-elle ? », puis « de quoi ? »), une requête chacun. Chaque tuile
  // ouvre sa série en détail ; aucun rang pour presse seule et mondiale
  // (séries de tendance, note servie).
  incertitude: () => (
    <LazySection id="incertitude">
      {(visible) => (
        <ExtendedGroupSection
          id="incertitude"
          group="uncertainty"
          title="Incertitude de politique économique"
          hint="Comptage d’articles de presse (Baker, Bloom, Davis) — un niveau, aucun signal"
          visible={visible}
          columns={3}
        />
      )}
    </LazySection>
  ),
  'incertitude-sujets': () => (
    <LazySection id="incertitude-sujets">
      {(visible) => (
        <ExtendedGroupSection
          id="incertitude-sujets"
          group="uncertainty_topics"
          title="Incertitude par sujet"
          hint="Onze indices qui ne s’additionnent pas : aucun n’est une part du total"
          visible={visible}
          columns={4}
        />
      )}
    </LazySection>
  ),
  matieres: () => (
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
  ),
  // Énergie EIA — DEUX sections, une requête chacune, émises à l'affichage
  // comme toutes les autres. Elles suivent les matières premières : le groupe
  // `commodities` sert les PRIX spot, celles-ci la donnée PHYSIQUE qui les
  // explique.
  petrole: () => (
    <LazySection id="petrole">
      {(visible) => (
        <PetroleumSection id="petrole" title="Pétrole — stocks et offre" visible={visible} />
      )}
    </LazySection>
  ),
  gaz: () => (
    <LazySection id="gaz">
      {(visible) => (
        <GasStorageSection id="gaz" title="Gaz naturel — stockage" visible={visible} />
      )}
    </LazySection>
  ),
  // Détroits (R60-2) : une autre route (FMI PortWatch), des comptes de navires
  // et non des stocks — section à part, après l'énergie qu'ils acheminent.
  detroits: () => (
    <LazySection id="detroits">
      {(visible) => (
        <ChokepointsSection
          id="detroits"
          title="Détroits et canaux — passages de navires"
          visible={visible}
        />
      )}
    </LazySection>
  ),
  // Risque géopolitique (F119) : l'indice des auteurs, sous les routes
  // maritimes qu'il accompagne.
  geopolitique: () => (
    <LazySection id="geopolitique">
      {(visible) => <GeopoliticalSection id="geopolitique" title="Risque géopolitique" visible={visible} />}
    </LazySection>
  ),
  publications: () => (
    <LazySection id="publications">
      {(visible) => (
        <CalendarSection id="publications" title="Prochaines publications" visible={visible} />
      )}
    </LazySection>
  ),
  positionnement: () => (
    <LazySection id="positionnement">
      {(visible) => <PositioningSection id="positionnement" title="Positionnement" visible={visible} />}
    </LazySection>
  ),
  // Primary dealers (R55-2) : une autre route (NY Fed), des millions de
  // dollars et non des contrats — section à part.
  'primary-dealers': () => (
    <LazySection id="primary-dealers">
      {(visible) => (
        <PrimaryDealersSection
          id="primary-dealers"
          title="Primary dealers — positions nettes"
          visible={visible}
        />
      )}
    </LazySection>
  ),
  // Positions vendeuses européennes (F112) : deux autorités, une requête.
  'vendeuses-europe': () => (
    <LazySection id="vendeuses-europe">
      {(visible) => (
        <ShortPositionsEuropeSection
          id="vendeuses-europe"
          title="Positions vendeuses — Royaume-Uni et Danemark"
          visible={visible}
        />
      )}
    </LazySection>
  ),
};

/**
 * Page Macro — VINGT-SIX SECTIONS (dont le Trésor américain, P25, l'OFR, R128, le risque géopolitique, F119, les deux axes du régime, F8, la courbe zone euro, F10, GDPNow, R24-2, les révisions, R61-2, les primary dealers, R55-2, les détroits, R60-2, et les titres de la Fed, R59-2), ET LE RÉSEAU EST CE QUI A DESSINÉ LA MISE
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
 * Depuis F1-f-3, un sous-onglet ne monte que SES sections (`PANELS`), et les
 * deux tableaux de bord historiques (`/macro/us/dashboard`,
 * `/macro/eu/dashboard` : 14 séries FRED et 7 séries BCE, cachées côté back)
 * ne sont plus lus au montage de la page mais par les quatre blocs qui en
 * dépendent (bandeau, politique monétaire, inflation, activité), donc sous
 * « Situation » et « Inflation et activité » seulement. Ils n'itèrent PAS sur
 * les 75 clés — le back a gardé `CORE_SERIES` séparé exactement pour ça. Les
 * 75 clés FRED et les 7 clés BCE se lisent une à une sous « Séries » (F2-e).
 *
 * `panel` : le sous-onglet qu'ouvre l'adresse ; absent ou inconnu, Situation.
 */
export default function MacroPage({ panel = 'situation' }) {
  const C = useMarketColors();
  const current = PANELS.find((p) => p.key === panel) ?? PANELS[0];
  // L'ordre de rendu reste celui de MACRO_SECTIONS, l'ordre de la page entière.
  const sections = MACRO_SECTIONS.filter((s) => current.sections.includes(s.id));

  return (
    <div className="px-4 py-6 sm:p-6">
      <div className="max-w-7xl mx-auto" style={{ fontFamily: SANS }}>
        <header style={{ marginBottom: '16px' }}>
          <h1
            className="text-[24px] font-semibold"
            style={{ color: C.textPrimary, letterSpacing: '-0.015em' }}
          >
            Macro Économique
          </h1>
          <p className="text-[12px] mt-1" style={{ color: C.textSecondary }}>
            Zone euro (BCE) et États-Unis (FRED, CFTC, EIA, NY Fed, Trésor, OFR), taux directeurs et crédit (BRI), trafic maritime (FMI PortWatch), pays (Banque mondiale) · chaque section charge sa propre requête à l’affichage
          </p>
        </header>

        {/* Les ancres ne nomment que les sections de CE sous-onglet : une ancre
            vers une section absente ne mènerait nulle part. Une seule section,
            pas de barre. */}
        {sections.length > 1 && <MacroNav key={current.key} sections={sections} />}

        <div className="mt-6 space-y-7">
          {current.banner && (
            <Dashboards>
              {(euData, usData) => <MacroSituationBanner euData={euData} usData={usData} />}
            </Dashboards>
          )}

          {sections.map((s) => (
            <Fragment key={s.id}>{SECTIONS[s.id]()}</Fragment>
          ))}

          {current.explorer && <SeriesExplorer />}

          {current.countries && (
            <>
              <CountrySection />
              <PetroleumGasSection />
              <CountryCompareSection />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
