import { Link, useLocation } from 'react-router-dom';
import { Search, Wallet, BarChart3, TrendingUp, Calendar, Settings, Filter, Newspaper, Briefcase, ShieldBan, Calculator } from 'lucide-react';
import { legacyToNew } from '../../navigation/legacyRedirects';

// Les liens gardent les adresses d'aujourd'hui, que le routeur redirige (F1-c) ;
// la barre disparaît avec la coquille terminal (F1-d). Monde est retirée (F1-c).
const NAV_ITEMS = [
  { icon: Search, label: 'Recherche', to: '/', enabled: true },
  { icon: Filter, label: 'Screener', to: '/screener', enabled: true },
  { icon: Wallet, label: 'Portefeuille', to: '/portfolio', enabled: true },
  { icon: BarChart3, label: 'Marchés', to: '/markets', enabled: true },
  { icon: TrendingUp, label: 'Macro', to: '/macro', enabled: true },
  { icon: Newspaper, label: 'Actualités', to: '/news', enabled: true },
  { icon: Briefcase, label: 'Fonds', to: '/fonds', enabled: true },
  { icon: ShieldBan, label: 'Exclusions', to: '/exclusions', enabled: true },
  { icon: Calculator, label: 'Outils', to: '/outils', enabled: true },
  { icon: Calendar, label: 'Calendrier', to: '#', enabled: false },
];

// Premier segment de l'adresse où mène un lien : `/portfolio` -> `portefeuille`.
const tabOf = (path) => (legacyToNew(path) ?? path).split('/').filter(Boolean)[0] ?? '';

export default function Sidebar() {
  const location = useLocation();
  const current = tabOf(location.pathname);

  return (
    <aside className="w-14 bg-bg border-r border-border flex flex-col">
      <div className="flex-1 flex flex-col items-center pt-4 gap-2">
        {NAV_ITEMS.map(({ icon: Icon, label, to, enabled }) => {
          const isActive = enabled && current !== '' && tabOf(to) === current;
          const baseClasses =
            'w-10 h-10 flex items-center justify-center rounded-btn transition-colors';
          const stateClasses = !enabled
            ? 'text-text-disabled cursor-not-allowed'
            : isActive
            ? 'text-text-primary bg-bg-hover border-l-2 border-semantic-premium'
            : 'text-text-secondary hover:text-text-primary hover:bg-bg-hover';

          if (!enabled) {
            return (
              <div
                key={label}
                className={`${baseClasses} ${stateClasses}`}
                title={`${label} (à venir)`}
              >
                <Icon size={18} strokeWidth={1.5} />
              </div>
            );
          }
          return (
            <Link
              key={label}
              to={to}
              className={`${baseClasses} ${stateClasses}`}
              title={label}
            >
              <Icon size={18} strokeWidth={1.5} />
            </Link>
          );
        })}
      </div>

      <div className="pb-4 flex justify-center">
        <div
          className="w-10 h-10 flex items-center justify-center rounded-btn text-text-disabled cursor-not-allowed"
          title="Settings (à venir)"
        >
          <Settings size={18} strokeWidth={1.5} />
        </div>
      </div>
    </aside>
  );
}
