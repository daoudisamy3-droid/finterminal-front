import { useState } from 'react';
import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import SubTabNav from '../components/markets/SubTabNav';
import IndicesTab from '../components/markets/indices/IndicesTab';
import ForexTab from '../components/markets/forex/ForexTab';
import CommoditiesTab from '../components/markets/commodities/CommoditiesTab';

export default function MarketsPage() {
  const [active, setActive] = useState('indices');

  return (
    <div className="min-h-screen bg-bg text-text-primary flex">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-7xl mx-auto space-y-6">
            <header>
              <h1 className="text-xl font-semibold text-text-primary">Marchés Globaux</h1>
              <p className="text-xs text-text-secondary mt-1">
                Indices, devises et matières premières — données yfinance, cache 5 min
              </p>
            </header>

            <SubTabNav active={active} onChange={setActive} />

            <div>
              {active === 'indices' && <IndicesTab />}
              {active === 'forex' && <ForexTab />}
              {active === 'commodities' && <CommoditiesTab />}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
