import Sidebar from '../components/layout/Sidebar';
import TopBar from '../components/layout/TopBar';
import DcaProjectionSection from '../components/tools/DcaProjectionSection';
import GoalSimulatorSection from '../components/tools/GoalSimulatorSection';
import { TOOLS_PAGE_TITLE } from '../components/tools/goalLabels';

/**
 * Page « Outils » (branche « Outils » de l'arborescence) : des calculs sur une
 * saisie, le taux toujours saisi. Deux outils : le simulateur d'objectif
 * (R64-2), arithmétique sans aléa, puis la fourchette d'un plan de versements
 * (F18), qui part du portefeuille du jour et rejoue ses variations passées —
 * la seule requête de la page qui lit des prix, et seulement au clic.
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
            <DcaProjectionSection />
          </div>
        </main>
      </div>
    </div>
  );
}
