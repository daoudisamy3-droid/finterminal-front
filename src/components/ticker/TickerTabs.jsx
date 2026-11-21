import { NavLink, useParams } from 'react-router-dom';
import { legacyToNew } from '../../navigation/legacyRedirects';
import {
  LayoutGrid,
  CandlestickChart,
  FileText,
  Calculator,
  Users,
  Scale,
  TrendingUp,
  Calendar,
  Newspaper,
  Activity,
  Gauge,
} from 'lucide-react';

// Douze onglets depuis Risque et Qualité. Trois régimes, sans menu déroulant
// ni ascenseur :
//
//   ≥ 1 700 px   icône + libellé complet
//   1 440-1 699  icône + libellé court (`short`)
//   < 1 440 px   icône seule ; le libellé complet reste en infobulle (`title`)
//                et pour les lecteurs d'écran (`aria-label`). L'onglet actif
//                se lit à son soulignement et à sa couleur.
//
// Paliers remesurés à douze onglets dans Chrome (iframes de largeur fixe,
// barre latérale incluse) : avec les paliers à dix onglets (1 600 / 1 280),
// la barre débordait de 66 px à 1 600 et de 114 px à 1 280 — libellés
// complets ~1 566 px de liens, libellés courts ~1 294 px. Sous `sm`, 12
// icônes à 24 px (cible minimale WCAG 2.5.8) et 4 px de marge tiennent dans
// les 300 px de barre d'un écran de 400 px ; elles en débordaient de 8.
//
// `overflow-x-auto` reste en dernier filet, pour un écran encore plus étroit.
//
// F1-c : onze onglets. Chaque `slug` garde le nom de l'onglet d'aujourd'hui et
// le lien mène à SA place du manifeste (`legacyToNew`) : Fondamentaux vers
// Financiers › États, Smart Money vers Détention › Initiés… Halal n'a plus
// d'onglet : la Synthèse le monte sous la Vue d'ensemble (manifeste), et deux
// onglets allumés pour une même adresse auraient menti. Paliers inchangés :
// mesurés à douze, ils tiennent à onze. La barre à huit sous-onglets et ses
// vues sont F1-e.
const TABS = [
  { slug: 'overview', label: "Vue d'ensemble", short: 'Synthèse', icon: LayoutGrid },
  { slug: 'prices', label: 'Prix & Graphique', short: 'Prix', icon: CandlestickChart },
  { slug: 'risk', label: 'Risque', short: 'Risque', icon: Activity },
  { slug: 'fundamentals', label: 'Fondamentaux', short: 'Fondamentaux', icon: FileText },
  { slug: 'quality', label: 'Qualité', short: 'Qualité', icon: Gauge },
  { slug: 'valuation', label: 'Valorisation', short: 'Valorisation', icon: Calculator },
  { slug: 'smart-money', label: 'Smart Money', short: 'Smart Money', icon: Users },
  { slug: 'governance', label: 'Gouvernance', short: 'Gouvernance', icon: Scale },
  { slug: 'analysts', label: 'Analystes', short: 'Analystes', icon: TrendingUp },
  { slug: 'calendar', label: 'Calendrier', short: 'Calendrier', icon: Calendar },
  { slug: 'news', label: 'News & Filings', short: 'News', icon: Newspaper },
];

export default function TickerTabs() {
  const { symbol } = useParams();

  return (
    <nav className="h-11 bg-bg border-b border-border flex items-center px-1 sm:px-4 min-[1700px]:px-6 sm:gap-0.5 min-[1700px]:gap-1 sticky top-[calc(48px+120px)] z-10 shrink-0 overflow-x-auto">
      {TABS.map(({ slug, label, short, icon: Icon }) => (
        <NavLink
          key={slug}
          to={legacyToNew(`/ticker/${symbol}/${slug}`)}
          title={label}
          aria-label={label}
          className={({ isActive }) =>
            `flex items-center justify-center gap-2 h-11 min-w-[24px] px-0.5 sm:px-2 min-[1440px]:px-2.5 min-[1700px]:px-3 text-sm font-medium transition-colors relative whitespace-nowrap shrink-0 ${
              isActive
                ? 'text-text-primary'
                : 'text-text-secondary hover:text-text-primary'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon size={14} strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden min-[1440px]:inline min-[1700px]:hidden">{short}</span>
              <span className="hidden min-[1700px]:inline">{label}</span>
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-semantic-premium" />
              )}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
