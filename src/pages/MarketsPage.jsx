import { useState } from 'react';
import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import SubTabNav from '../components/markets/SubTabNav';
import IndicesTab from '../components/markets/indices/IndicesTab';
import ForexTab from '../components/markets/forex/ForexTab';
import CommoditiesTab from '../components/markets/commodities/CommoditiesTab';
import IpoTab from '../components/markets/ipo/IpoTab';
import SplitsCalendarBlock from '../components/markets/ipo/SplitsCalendarBlock';
import VolatilityTab from '../components/markets/volatility/VolatilityTab';
import MoversTab from '../components/markets/movers/MoversTab';
import SessionsTab from '../components/markets/sessions/SessionsTab';
import SectorsPane from '../components/discovery/SectorsPane';
import SectorPerformanceMap from '../components/markets/sectorPerformance/SectorPerformanceMap';
import SectorFundamentalsPane from '../components/discovery/SectorFundamentalsPane';
import MarketValuationPane from '../components/discovery/MarketValuationPane';
import { SEMANTIC_COLORS } from '../components/markets/colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

// `panel` : le sous-onglet local qu'ouvre l'adresse (`/marches/secteurs`, F1-c).
export default function MarketsPage({ panel = 'indices' }) {
  const [active, setActive] = useState(panel);

  return (
    <div className="min-h-screen bg-bg text-text-primary flex" style={{ scrollBehavior: 'smooth' }}>
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-7xl mx-auto">
            <header style={{ marginBottom: '20px', fontFamily: SANS }}>
              <h1 className="text-[20px] font-semibold" style={{ color: SEMANTIC_COLORS.textPrimary }}>
                Marchés Globaux
              </h1>
              <p className="text-[12px] mt-1" style={{ color: SEMANTIC_COLORS.textSecondary }}>
                Indices, devises et matières premières — données yfinance, cache 5 min · IPO — Finnhub, cache 1 h ·
                Splits à venir — calendrier interne de Yahoo, non officiel ·
                Secteurs — source non officielle, univers US, cache 24 h ; performances sur les fonds SPDR,
                relues toutes les 15 min · Valorisation — page scrapée, cache 24 h ·
                Volatilité — Cboe, cotation différée · Mouvements du jour — source non officielle, univers US,
                cache 15 min · Séances — calendrier publié des places, relu chaque minute
              </p>
            </header>

            <div style={{ marginBottom: '20px' }}>
              <SubTabNav active={active} onChange={setActive} />
            </div>

            <div>
              {active === 'indices' && <IndicesTab />}
              {/* Le panneau sectoriel et les distributions de cadres SEC
                  partagent un onglet, et les DEUX requêtes ne partent pas
                  ensemble : la seconde est derrière un `LazySection`, parce
                  qu'elle peut coûter douze cadres SEC à froid là où la
                  première coûte un appel caché 24 h. Un onglet qui
                  demanderait les deux au montage rendrait le premier
                  inutilisable pendant huit secondes. */}
              {active === 'sectors' && (
                <div className="space-y-6">
                  {/* Carte des performances (F14) en tête : une requête de
                      plus à l'ouverture de l'onglet, cachée 15 min. */}
                  <SectorPerformanceMap />
                  <SectorsPane />
                  <SectorFundamentalsPane />
                </div>
              )}
              {active === 'valuation' && <MarketValuationPane />}
              {active === 'forex' && <ForexTab />}
              {active === 'commodities' && <CommoditiesTab />}
              {/* Deux blocs, deux requêtes, deux sources : une panne de Finnhub
                  ne retire pas les splits de Yahoo, et inversement. */}
              {active === 'ipo' && (
                <>
                  <IpoTab />
                  <SplitsCalendarBlock />
                </>
              )}
              {active === 'volatility' && <VolatilityTab />}
              {active === 'movers' && <MoversTab />}
              {active === 'sessions' && <SessionsTab />}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
