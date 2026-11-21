import { Link } from 'react-router-dom';
import { NAV, defaultPath } from '../../navigation/manifest';
import { useShellLocation } from './useShellLocation';

// Commun aux trois rangées d'onglets : focus clavier visible, jamais masqué.
export const TAB_FOCUS =
  'focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-select';

/**
 * Les neuf onglets du manifeste, « 1 ACTIONS » … « 9 OUTILS ». L'actif est
 * l'onglet de l'adresse, fiche comprise : `/actions/RIO/cours` allume
 * 1 ACTIONS (la barre latérale n'allumait rien sur une fiche).
 */
export default function MainTabs() {
  const { tab: current } = useShellLocation();
  return (
    <nav
      role="tablist"
      aria-label="Onglets principaux"
      className="flex h-8 items-stretch overflow-x-auto border-b border-border px-1 [scrollbar-width:none]"
    >
      {NAV.map((tab) => {
        const selected = current?.key === tab.key;
        return (
          <Link
            key={tab.key}
            to={defaultPath(tab.key)}
            role="tab"
            aria-selected={selected}
            title={`Alt+${tab.num}`}
            className={`relative flex shrink-0 items-center gap-2 px-3 font-mono text-xs font-semibold tracking-[0.06em] transition-colors ${TAB_FOCUS} ${
              selected
                ? 'bg-accent-bg text-accent after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-accent'
                : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
            }`}
          >
            <span className={`font-medium ${selected ? 'opacity-70' : 'text-text-tertiary'}`}>{tab.num}</span>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
