import { useParams } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';

export default function TickerPage() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();

  return (
    <div className="min-h-screen bg-bg text-text-primary flex">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />

        <main className="flex-1 overflow-y-auto p-6">
          <div className="border border-border rounded-card bg-bg-card p-8 text-center">
            <h2 className="text-xl font-semibold mb-2">
              Fiche action <span className="font-mono">{upperSymbol}</span>
            </h2>
            <p className="text-text-secondary text-sm">
              Contenu à venir (P3 : header action + navigation onglets)
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
