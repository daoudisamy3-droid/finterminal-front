import DcaProjectionSection from '../components/tools/DcaProjectionSection';
import GoalSimulatorSection from '../components/tools/GoalSimulatorSection';
import ResearchSignalsSection from '../components/tools/ResearchSignalsSection';
import { TOOLS_PAGE_TITLE } from '../components/tools/goalLabels';

// Les trois outils, dans l'ordre du manifeste (9 OUTILS). Depuis F1-f-3 c'est
// l'ADRESSE qui choisit l'outil (`/outils/versements` → `panel: 'versements'`,
// manifest.js) et la coquille porte la seule barre de sous-onglets ; avant, les
// deux sous-onglets montaient la page entière, les deux blocs l'un sous l'autre.
// `check:route-coverage` lit les clés ci-dessous.
const PANELS = [
  { key: 'objectif', Panel: GoalSimulatorSection },
  { key: 'versements', Panel: DcaProjectionSection },
  { key: 'signaux', Panel: ResearchSignalsSection },
];

/**
 * Page « Outils » (branche « Outils » de l'arborescence) : des calculs sur une
 * saisie, le taux toujours saisi. Deux outils : le simulateur d'objectif
 * (R64-2), arithmétique sans aléa, et la fourchette d'un plan de versements
 * (F18), qui part du portefeuille du jour et rejoue ses variations passées —
 * la seule requête de la page qui lit des prix, et seulement au clic.
 *
 * `panel` : l'outil qu'ouvre l'adresse ; absent ou inconnu, le simulateur.
 */
export default function ToolsPage({ panel = 'objectif' }) {
  const { Panel } = PANELS.find((p) => p.key === panel) ?? PANELS[0];
  return (
    <div className="px-4 py-6 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <h1 className="text-[24px] font-semibold tracking-tight">{TOOLS_PAGE_TITLE}</h1>
        <Panel />
      </div>
    </div>
  );
}
