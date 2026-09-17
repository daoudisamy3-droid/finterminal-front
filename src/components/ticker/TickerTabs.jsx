import { NavLink, useParams } from 'react-router-dom';
import {
  LayoutGrid,
  CandlestickChart,
  FileText,
  Calculator,
  Users,
  Scale,
  ShieldCheck,
  TrendingUp,
  Calendar,
  Newspaper,
} from 'lucide-react';

// Dix onglets ne tiennent plus sur une ligne avec leurs libellés complets
// (débordement mesuré sous ~1 570 px de fenêtre). Trois régimes, sans menu
// déroulant ni ascenseur :
//
//   ≥ 1 600 px   icône + libellé complet
//   1 280-1 599  icône + libellé court (`short`)
//   < 1 280 px   icône seule ; le libellé complet reste en infobulle (`title`)
//                et pour les lecteurs d'écran (`aria-label`). L'onglet actif
//                se lit à son soulignement et à sa couleur.
//
// Les espacements se resserrent avec la largeur. Mesuré dans Chrome (iframes
// de largeur fixe, barre latérale de 70 px) : libellés courts ~1 145 px de
// liens à 1 280 px (~100 px de marge), icônes seules 34 px par lien à 400 px,
// soit 70 px de débordement avant ce chantier — d'où les marges réduites sous
// `sm` (24 px par lien, la cible minimale WCAG 2.5.8).
//
// `overflow-x-auto` reste en dernier filet, pour un écran encore plus étroit.
const TABS = [
  { slug: 'overview', label: "Vue d'ensemble", short: 'Synthèse', icon: LayoutGrid },
  { slug: 'prices', label: 'Prix & Graphique', short: 'Prix', icon: CandlestickChart },
  { slug: 'fundamentals', label: 'Fondamentaux', short: 'Fondamentaux', icon: FileText },
  { slug: 'valuation', label: 'Valorisation', short: 'Valorisation', icon: Calculator },
  { slug: 'smart-money', label: 'Smart Money', short: 'Smart Money', icon: Users },
  { slug: 'governance', label: 'Gouvernance', short: 'Gouvernance', icon: Scale },
  { slug: 'halal', label: 'Halal', short: 'Halal', icon: ShieldCheck },
  { slug: 'analysts', label: 'Analystes', short: 'Analystes', icon: TrendingUp },
  { slug: 'calendar', label: 'Calendrier', short: 'Calendrier', icon: Calendar },
  { slug: 'news', label: 'News & Filings', short: 'News', icon: Newspaper },
];

export default function TickerTabs() {
  const { symbol } = useParams();

  return (
    <nav className="h-11 bg-bg border-b border-border flex items-center px-2 sm:px-4 min-[1600px]:px-6 sm:gap-0.5 min-[1600px]:gap-1 sticky top-[calc(48px+120px)] z-10 shrink-0 overflow-x-auto">
      {TABS.map(({ slug, label, short, icon: Icon }) => (
        <NavLink
          key={slug}
          to={`/ticker/${symbol}/${slug}`}
          title={label}
          aria-label={label}
          className={({ isActive }) =>
            `flex items-center gap-2 h-11 px-1 sm:px-2 xl:px-2.5 min-[1600px]:px-3 text-sm font-medium transition-colors relative whitespace-nowrap shrink-0 ${
              isActive
                ? 'text-text-primary'
                : 'text-text-secondary hover:text-text-primary'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon size={14} strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden xl:inline min-[1600px]:hidden">{short}</span>
              <span className="hidden min-[1600px]:inline">{label}</span>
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
