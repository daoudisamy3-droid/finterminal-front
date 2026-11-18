import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import GoalSimulatorSection from '../components/tools/GoalSimulatorSection';
import { TOOLS_PAGE_TITLE } from '../components/tools/goalLabels';

/**
 * Page « Outils » (branche « Outils » de l'arborescence) : des calculs sur une
 * saisie libre, sans donnée de marché. Un seul outil aujourd'hui, le
 * simulateur d'objectif (R64-2).
 */
export default function ToolsPage() {
  return (
    <div className="min-h-screen bg-bg text-text-primary flex">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:p-6">
          <div className="max-w-5xl mx-auto space-y-6">
            <h1 className="text-[24px] font-semibold tracking-tight">{TOOLS_PAGE_TITLE}</h1>
            <GoalSimulatorSection />
          </div>
        </main>
      </div>
    </div>
  );
}
