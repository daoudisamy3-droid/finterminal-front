/**
 * Les onglets de la page Portefeuille.
 *
 * ## Pourquoi un état local et pas des routes, comme `TickerTabs`
 *
 * `TickerTabs` pilote NEUF onglets par `NavLink` et neuf routes imbriquées
 * (`main.jsx`), avec un `<Outlet/>` dans `TickerPage`. C'est le bon outil
 * là-bas : chaque onglet d'un titre est une page qu'on partage, qu'on met en
 * favori, sur laquelle on revient par l'historique.
 *
 * Ici il y a DEUX onglets, et les reproduire en routes coûterait : neuf lignes
 * de routeur, un découpage de `PortfolioPage` (498 lignes) en une coquille et
 * deux pages, et un `<Outlet/>` de plus. Pour un basculement entre deux vues du
 * même portefeuille.
 *
 * **Le plus petit choix possible est donc un `useState` dans `PortfolioPage` et
 * ce composant, purement présentationnel.** Il n'introduit aucune route,
 * aucune dépendance, et ne change rien à `/portfolio`.
 *
 * **Ce que ce choix coûte, et il faut le savoir** : l'onglet n'est ni
 * partageable, ni dans l'historique du navigateur. Le jour où un troisième
 * onglet arrive, ou le jour où quelqu'un veut envoyer un lien direct vers la
 * watchlist, c'est le moment de passer aux routes — pas avant.
 *
 * Le rendu reprend la grammaire visuelle de `TickerTabs` (hauteur, soulignement
 * `semantic-premium`, tokens de thème) pour que les deux barres d'onglets du
 * produit se ressemblent. Rien n'est copié d'autre que l'apparence.
 */
export default function PortfolioTabs({ tabs, active, onChange }) {
  return (
    <nav
      className="h-11 border-b border-border flex items-center gap-1 px-1"
      role="tablist"
      aria-label="Sections du portefeuille"
    >
      {tabs.map(({ id, label, icon: Icon }) => {
        const isActive = id === active;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(id)}
            className={`flex items-center gap-2 h-11 px-3 text-sm font-medium transition-colors relative whitespace-nowrap ${
              isActive
                ? 'text-text-primary'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {Icon && <Icon size={14} strokeWidth={1.5} />}
            <span>{label}</span>
            {isActive && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-semantic-premium" />
            )}
          </button>
        );
      })}
    </nav>
  );
}
