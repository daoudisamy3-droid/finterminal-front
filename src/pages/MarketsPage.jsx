import { useState } from 'react';
import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import SubTabNav from '../components/markets/SubTabNav';
import IndicesTab from '../components/markets/indices/IndicesTab';
import ForexTab from '../components/markets/forex/ForexTab';
import CommoditiesTab from '../components/markets/commodities/CommoditiesTab';
import IpoTab from '../components/markets/ipo/IpoTab';
import { SEMANTIC_COLORS } from '../components/markets/colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

export default function MarketsPage() {
  const [active, setActive] = useState('indices');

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
                Indices, devises et matières premières — données yfinance, cache 5 min · IPO — Finnhub, cache 1 h
              </p>
            </header>

            <div style={{ marginBottom: '20px' }}>
              <SubTabNav active={active} onChange={setActive} />
            </div>

            <div>
              {active === 'indices' && <IndicesTab />}
              {active === 'forex' && <ForexTab />}
              {active === 'commodities' && <CommoditiesTab />}
              {active === 'ipo' && <IpoTab />}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
