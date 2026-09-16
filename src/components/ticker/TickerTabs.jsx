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

const TABS = [
  { slug: 'overview', label: "Vue d'ensemble", icon: LayoutGrid },
  { slug: 'prices', label: 'Prix & Graphique', icon: CandlestickChart },
  { slug: 'fundamentals', label: 'Fondamentaux', icon: FileText },
  { slug: 'valuation', label: 'Valorisation', icon: Calculator },
  { slug: 'smart-money', label: 'Smart Money', icon: Users },
  { slug: 'governance', label: 'Gouvernance', icon: Scale },
  { slug: 'halal', label: 'Halal', icon: ShieldCheck },
  { slug: 'analysts', label: 'Analystes', icon: TrendingUp },
  { slug: 'calendar', label: 'Calendrier', icon: Calendar },
  { slug: 'news', label: 'News & Filings', icon: Newspaper },
];

export default function TickerTabs() {
  const { symbol } = useParams();

  return (
    <nav className="h-11 bg-bg border-b border-border flex items-center px-6 gap-1 sticky top-[calc(48px+120px)] z-10 shrink-0 overflow-x-auto">
      {TABS.map(({ slug, label, icon: Icon }) => (
        <NavLink
          key={slug}
          to={`/ticker/${symbol}/${slug}`}
          className={({ isActive }) =>
            `flex items-center gap-2 h-11 px-3 text-sm font-medium transition-colors relative whitespace-nowrap ${
              isActive
                ? 'text-text-primary'
                : 'text-text-secondary hover:text-text-primary'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon size={14} strokeWidth={1.5} />
              <span>{label}</span>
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
