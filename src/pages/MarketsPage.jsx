import IndicesTab from '../components/markets/indices/IndicesTab';
import ForexTab from '../components/markets/forex/ForexTab';
import CommoditiesTab from '../components/markets/commodities/CommoditiesTab';
import PinkSheetBlock from '../components/markets/commodities/PinkSheetBlock';
import IpoTab from'../components/markets/ipo/IpoTab';
import SplitsCalendarBlock from '../components/markets/ipo/SplitsCalendarBlock';
import VolatilityTab from '../components/markets/volatility/VolatilityTab';
import MoversTab from '../components/markets/movers/MoversTab';
import MoversStrip from '../components/markets/movers/MoversStrip';
import LazySection from '../components/macro/LazySection';
import SessionsTab from '../components/markets/sessions/SessionsTab';
import OffExchangeShortShareBlock from '../components/markets/offExchangeShortShare/OffExchangeShortShareBlock';
import SectorsPane from '../components/discovery/SectorsPane';
import SectorPerformanceMap from '../components/markets/sectorPerformance/SectorPerformanceMap';
import SectorFundamentalsPane from '../components/discovery/SectorFundamentalsPane';
import MarketValuationPane from '../components/discovery/MarketValuationPane';
import IndustryRecessions from '../components/markets/industryRecessions/IndustryRecessions';
import EtfSectorMap from '../components/markets/sectorPerformance/EtfSectorMap';
import CountrySectorMap from '../components/markets/sectorPerformance/CountrySectorMap';
import {
  COUNTRY_US_ONLY_SENTENCE,
  SECTOR_MARKETS,
  US_ONLY_SENTENCE,
  sectorMarketFromAddress,
} from '../components/markets/sectorPerformance/sectorMarketLabels';
import { useSearchParams } from 'react-router-dom';
import { useMarketColors } from '../components/markets/colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

// P30 étape 1 : le marché lu vit dans l'adresse (`?marche=monde`), défaut
// États-Unis (rien dans l'adresse). Changer de marché ferme le secteur ouvert :
// son fonds appartient à l'autre panneau.
function SectorMarketPicker({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Marché">
      {SECTOR_MARKETS.map((m) => (
        <button
          key={m.address}
          type="button"
          aria-pressed={value === m.address}
          onClick={() => onChange(m.address)}
          className={`shrink-0 px-3 py-1 text-xs rounded-card border ${
            value === m.address
              ? 'border-text-secondary text-text-primary bg-bg-card'
              : 'border-border text-text-secondary'
          }`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}

export function SectorsPanel() {
  const [params, setParams] = useSearchParams();
  const market = sectorMarketFromAddress(params.get('marche'));
  const choose = (address) => {
    if (address === market.address) return;
    const next = new URLSearchParams(params);
    if (address === 'us') next.delete('marche');
    else next.set('marche', address);
    next.delete('secteur');
    setParams(next, { replace: true });
  };
  return (
    <div className="space-y-6">
      <SectorMarketPicker value={market.address} onChange={choose} />
      {market.address === 'us' ? (
        <UsSectorsPanel />
      ) : market.kind === 'calcul' ? (
        // P30 étape 2 : un pays, sans ETF, calculé sur ses sociétés cotées.
        <>
          <CountrySectorMap key={market.api} market={market.api} marketLabel={market.label} />
          <p className="text-xs text-text-secondary">{COUNTRY_US_ONLY_SENTENCE}</p>
        </>
      ) : (
        <>
          <EtfSectorMap key={market.api} market={market.api} marketLabel={market.label} />
          <p className="text-xs text-text-secondary">{US_ONLY_SENTENCE}</p>
        </>
      )}
    </div>
  );
}

function UsSectorsPanel() {
  // Le panneau sectoriel et les distributions de cadres SEC partagent un
  // sous-onglet, et les DEUX requêtes ne partent pas ensemble : la seconde est
  // derrière un `LazySection`, parce qu'elle peut coûter douze cadres SEC à
  // froid là où la première coûte un appel caché 24 h. Un sous-onglet qui
  // demanderait les deux au montage rendrait le premier inutilisable pendant
  // huit secondes. La carte des performances (F14) est en tête : une requête de
  // plus à l'ouverture, cachée 15 min.
  return (
    <div className="space-y-6">
      <SectorPerformanceMap />
      <SectorsPane />
      <SectorFundamentalsPane />
      {/* F130 : au défilement, la route télécharge deux archives à froid. */}
      <LazySection id="secteurs-recessions">{(visible) => visible && <IndustryRecessions />}</LazySection>
    </div>
  );
}

function OverviewPanel() {
  // L'Aperçu (F2-b, lot 2 du labo, tâche 2) : les indices, puis hausses et
  // baisses du jour. La bande est derrière un `LazySection` : ses deux requêtes
  // ne partent que quand elle arrive à l'écran, sous les indices, et sa panne ne
  // retire pas les indices. Les deux requêtes ont la clé de l'onglet Mouvements
  // (25 lignes) : l'ouvrir ensuite ne relit rien.
  return (
    <div className="space-y-6">
      <IndicesTab />
      <LazySection id="apercu-mouvements">{(visible) => <MoversStrip enabled={visible} />}</LazySection>
    </div>
  );
}

function IndicesPanel() {
  // Les indices, puis la part hors bourse déclarée vendue à découvert du
  // S&P 500 (F182) derrière un `LazySection` : sa requête ne part qu'à
  // l'arrivée du bloc à l'écran, et sa panne ne retire pas les indices.
  // L'Aperçu monte `IndicesTab` seul et ne la lit pas. Ici seulement, le nom
  // d'un indice ouvre sa fiche sur tout son historique (F192, `?indice=`).
  return (
    <div className="space-y-6">
      <IndicesTab detail />
      <LazySection id="indices-hors-bourse">
        {(visible) => <OffExchangeShortShareBlock enabled={visible} />}
      </LazySection>
    </div>
  );
}

function CommoditiesPanel() {
  // Les cotations à terme, puis les moyennes mensuelles de la Banque mondiale
  // (F113), derrière un `LazySection` : une panne de l'une ne retire pas l'autre.
  return (
    <div className="space-y-6">
      <CommoditiesTab />
      <LazySection id="matieres-mensuelles">{(visible) => <PinkSheetBlock visible={visible} />}</LazySection>
    </div>
  );
}

function IpoPanel() {
  // Deux blocs, deux requêtes, deux sources : une panne de Finnhub ne retire
  // pas les splits de Yahoo, et inversement.
  return (
    <>
      <IpoTab />
      <SplitsCalendarBlock />
    </>
  );
}

// Les dix panneaux de la page, dans l'ordre du manifeste (4 MARCHÉS). Depuis
// F1-f, la page n'a plus de barre à elle : c'est l'ADRESSE qui choisit le
// panneau (`/marches/secteurs` → `panel: 'sectors'`, manifest.js), et la
// coquille porte la seule barre de sous-onglets. Avant, un `useState` local
// changeait le panneau sans changer l'adresse : un lien copié ou un
// rechargement rouvrait le mauvais. `check:route-coverage` lit les clés
// ci-dessous pour vérifier que chaque `panel` du manifeste existe ici.
const PANELS = [
  { key: 'apercu', Panel: OverviewPanel },
  { key: 'indices', Panel: IndicesPanel },
  { key: 'sectors', Panel: SectorsPanel },
  { key: 'valuation', Panel: MarketValuationPane },
  { key: 'forex', Panel: ForexTab },
  { key: 'commodities', Panel: CommoditiesPanel },
  { key: 'ipo', Panel: IpoPanel },
  { key: 'volatility', Panel: VolatilityTab },
  { key: 'movers', Panel: MoversTab },
  { key: 'sessions', Panel: SessionsTab },
];

// `panel` : le sous-onglet qu'ouvre l'adresse. La page n'en garde aucune copie :
// la route ne la remonte pas d'un sous-onglet à l'autre (`routes.jsx`), elle
// lit donc le panneau à chaque rendu.
export default function MarketsPage({ panel = 'apercu' }) {
  const C = useMarketColors();
  const { Panel } = PANELS.find((p) => p.key === panel) ?? PANELS[0];

  return (
    <div className="p-6">
      <div className="max-w-7xl mx-auto">
        <header style={{ marginBottom: '20px', fontFamily: SANS }}>
          <h1 className="text-[20px] font-semibold" style={{ color: C.textPrimary }}>
            Marchés Globaux
          </h1>
          <p className="text-[12px] mt-1" style={{ color: C.textSecondary }}>
            Indices, devises et matières premières — données yfinance, cache 5 min · Part hors bourse vendue à
            découvert du S&amp;P 500 — fichiers FINRA, calculée chaque soir de semaine · Cours mensuels des matières —
            Banque mondiale, cache 24 h · IPO — Finnhub, cache 1 h ·
            Splits à venir — calendrier interne de Yahoo, non officiel ·
            Secteurs — source non officielle, univers US, cache 24 h ; performances sur les fonds SPDR,
            relues toutes les 15 min · Valorisation — page scrapée, cache 24 h ·
            Volatilité — Cboe, clôtures quotidiennes · Mouvements de la séance — source non officielle, univers US,
            cache 15 min · Séances — calendrier publié des places, relu chaque minute
          </p>
        </header>

        <Panel />
      </div>
    </div>
  );
}
