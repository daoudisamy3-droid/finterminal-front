import { Suspense } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import RouteFallback from '../components/layout/RouteFallback';
import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import TickerHeader from '../components/ticker/TickerHeader';
import TickerTabs from '../components/ticker/TickerTabs';

export default function TickerPage() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();

  return (
    <div className="min-h-screen bg-bg text-text-primary flex">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <TickerHeader symbol={upperSymbol} />
        <TickerTabs />

        <main className="flex-1 overflow-y-auto">
          {/* Chaque onglet est un fichier à part (F16) : l'attente reste dans la zone
              de contenu, l'en-tête et la barre d'onglets ne clignotent pas. */}
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
