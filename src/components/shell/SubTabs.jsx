import { Link } from 'react-router-dom';
import { subPath, useShellLocation } from './useShellLocation';
import { TAB_FOCUS } from './MainTabs';

/**
 * Les sous-onglets de l'onglet courant. Sur une fiche, ceux de `tickerSubs`
 * (Synthèse, Cours, Financiers…), et leurs liens gardent le symbole
 * (`/actions/AIXA.DE/cours`) ; sur l'accueil ACTIONS, la Recherche. Sur une
 * adresse inconnue, rien.
 */
export default function SubTabs() {
  const { tab, subs, sub: current, symbol } = useShellLocation();
  if (!tab) return null;
  // L'accueil ACTIONS (`/actions`) n'a pas de sous-onglet dans l'adresse : c'est
  // la Recherche qui s'y affiche, donc c'est elle qui s'allume.
  const currentKey = current?.key ?? (tab.ticker && !symbol ? subs[0]?.key : null);

  return (
    <nav
      role="tablist"
      aria-label="Sous-onglets"
      className="flex h-8 items-stretch overflow-x-auto border-b border-border bg-bg-card px-1 [scrollbar-width:thin]"
    >
      {symbol && (
        <span className="flex shrink-0 items-center border-r border-border pl-2 pr-3 font-mono text-xs font-semibold text-text-primary">
          {symbol}
        </span>
      )}
      {subs.map((sub) => {
        const selected = sub.key === currentKey;
        return (
          <Link
            key={sub.key}
            to={subPath(tab, sub, symbol)}
            role="tab"
            aria-selected={selected}
            className={`relative flex shrink-0 items-center whitespace-nowrap px-3 text-sm transition-colors ${TAB_FOCUS} ${
              selected
                ? 'font-medium text-text-primary after:absolute after:inset-x-3 after:bottom-0 after:h-px after:bg-accent'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {sub.label}
          </Link>
        );
      })}
    </nav>
  );
}
