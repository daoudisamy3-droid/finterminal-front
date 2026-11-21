import { Link } from 'react-router-dom';
import { useShellLocation, viewPath } from './useShellLocation';
import { TAB_FOCUS } from './MainTabs';

/**
 * Troisième niveau : les vues du sous-onglet courant, déclarées au manifeste
 * (Financiers › États, Historique long, Qualité…). Rien n'est rendu quand le
 * sous-onglet n'en a pas : une rangée vide prendrait de la hauteur pour ne
 * rien dire.
 */
export default function ViewTabs() {
  const { tab, sub, view: current, symbol } = useShellLocation();
  const views = sub?.views ?? [];
  if (!tab || views.length === 0) return null;

  return (
    <nav
      role="tablist"
      aria-label="Vues"
      className="flex h-7 items-center gap-1 overflow-x-auto border-b border-border px-2 [scrollbar-width:thin]"
    >
      {views.map((view) => {
        const selected = current?.key === view.key;
        return (
          <Link
            key={view.key}
            to={viewPath(tab, sub, view, symbol)}
            role="tab"
            aria-selected={selected}
            className={`shrink-0 whitespace-nowrap rounded-badge border px-2 py-0.5 text-xs transition-colors ${TAB_FOCUS} ${
              selected
                ? 'border-border-hover bg-bg-hover text-text-primary'
                : 'border-transparent text-text-secondary hover:text-text-primary'
            }`}
          >
            {view.label}
          </Link>
        );
      })}
    </nav>
  );
}
