import { Link } from 'react-router-dom';
import Sidebar from './Sidebar';
import TopBar from './TopBar';

// Adresse inconnue du manifeste et des redirections (F1-c) : jamais une page
// blanche, toujours une sortie vers 1 ACTIONS. Même coquille que les pages,
// jusqu'à la coquille terminal (F1-d).
export default function NotFound() {
  return (
    <div className="min-h-screen bg-bg text-text-primary flex">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
          <h1 className="text-lg font-semibold text-text-primary">Page introuvable</h1>
          <p className="text-sm text-text-secondary">Cette adresse ne correspond à aucun écran du terminal.</p>
          <Link
            to="/actions"
            className="rounded-btn border border-border px-3 py-1.5 text-sm text-text-primary hover:bg-bg-hover"
          >
            1 ACTIONS
          </Link>
        </main>
      </div>
    </div>
  );
}
