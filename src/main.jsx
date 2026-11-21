import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, useRoutes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import RouteFallback from './components/layout/RouteFallback';
import RouteErrorBoundary from './components/layout/RouteErrorBoundary';
import AppShell from './components/shell/AppShell';
import { buildRoutes } from './navigation/routes';
import './index.css';

// F16 : chaque écran est un fichier à part, téléchargé quand on y entre. Avant,
// un seul fichier de 2 156,74 Ko (586,73 Ko compressé) partait à la première
// page. Un écran ajouté ici s'écrit avec `lazy` ; `npm run check:lazy-routes`
// refuse un import statique.
const DashboardHome = lazy(() => import('./pages/DashboardHome'));
const TickerPage = lazy(() => import('./pages/TickerPage'));
const PortfolioPage = lazy(() => import('./pages/PortfolioPage'));
const MarketsPage = lazy(() => import('./pages/MarketsPage'));
const ScreenerPage = lazy(() => import('./pages/ScreenerPage'));
const MacroPage = lazy(() => import('./pages/MacroPage'));
const NewsPage = lazy(() => import('./pages/NewsPage'));
const FundPage = lazy(() => import('./pages/FundPage'));
const ExclusionsPage = lazy(() => import('./pages/ExclusionsPage'));
const ToolsPage = lazy(() => import('./pages/ToolsPage'));
const OverviewTab = lazy(() => import('./pages/ticker-tabs/OverviewTab'));
const PricesTab = lazy(() => import('./pages/ticker-tabs/PricesTab'));
const RiskTab = lazy(() => import('./pages/ticker-tabs/RiskTab'));
const FundamentalsTab = lazy(() => import('./pages/ticker-tabs/FundamentalsTab'));
const QualityTab = lazy(() => import('./pages/ticker-tabs/QualityTab'));
const ValuationTab = lazy(() => import('./pages/ticker-tabs/ValuationTab'));
const SmartMoneyTab = lazy(() => import('./pages/ticker-tabs/SmartMoneyTab'));
const GovernanceTab = lazy(() => import('./pages/ticker-tabs/GovernanceTab'));
const HalalTab = lazy(() => import('./pages/ticker-tabs/HalalTab'));
const AnalystsTab = lazy(() => import('./pages/ticker-tabs/AnalystsTab'));
const CalendarTab = lazy(() => import('./pages/ticker-tabs/CalendarTab'));
const NewsTab = lazy(() => import('./pages/ticker-tabs/NewsTab'));

// F1-c : le registre des écrans. La CLÉ est l'adresse d'aujourd'hui de l'écran,
// celle que le manifeste nomme dans `screens` ; les adresses servies, elles,
// sont DÉDUITES du manifeste (`navigation/routes.jsx`), et chaque ancienne
// adresse y est redirigée. La mesure de couverture (`check:route-coverage`)
// lit ce registre pour savoir quelles routes du back chaque écran atteint.
// `/ticker/:symbol` est la mise en page d'une fiche : ses onglets s'y montent.
const SCREENS = {
  '/': DashboardHome,
  '/portfolio': PortfolioPage,
  '/markets': MarketsPage,
  '/screener': ScreenerPage,
  '/macro': MacroPage,
  '/news': NewsPage,
  '/fonds': FundPage,
  '/exclusions': ExclusionsPage,
  '/outils': ToolsPage,
  '/ticker/:symbol': TickerPage,
  '/ticker/:symbol/overview': OverviewTab,
  '/ticker/:symbol/prices': PricesTab,
  '/ticker/:symbol/risk': RiskTab,
  '/ticker/:symbol/fundamentals': FundamentalsTab,
  '/ticker/:symbol/quality': QualityTab,
  '/ticker/:symbol/valuation': ValuationTab,
  '/ticker/:symbol/smart-money': SmartMoneyTab,
  '/ticker/:symbol/governance': GovernanceTab,
  '/ticker/:symbol/halal': HalalTab,
  '/ticker/:symbol/analysts': AnalystsTab,
  '/ticker/:symbol/calendar': CalendarTab,
  '/ticker/:symbol/news': NewsTab,
};

// F1-d : la coquille terminal englobe chaque adresse. Importée sans `lazy` :
// elle est sur tous les écrans, la charger à part ferait clignoter la page.
const routes = buildRoutes(SCREENS, AppShell);

function AppRoutes() {
  return useRoutes(routes);
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <RouteErrorBoundary>
          <Suspense fallback={<RouteFallback plein />}>
            <AppRoutes />
          </Suspense>
        </RouteErrorBoundary>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
