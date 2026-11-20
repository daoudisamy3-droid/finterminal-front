import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import RouteFallback from './components/layout/RouteFallback';
import RouteErrorBoundary from './components/layout/RouteErrorBoundary';
import './index.css';

// F16 : chaque écran est un fichier à part, téléchargé quand on y entre. Avant,
// un seul fichier de 2 156,74 Ko (586,73 Ko compressé) partait à la première
// page. Une route ajoutée ici s'écrit avec `lazy`, et va aussi dans `PAGES` de
// scripts/smoke-pages.mjs ; `npm run check:lazy-routes` refuse un import statique.
const DashboardHome = lazy(() => import('./pages/DashboardHome'));
const TickerPage = lazy(() => import('./pages/TickerPage'));
const PortfolioPage = lazy(() => import('./pages/PortfolioPage'));
const MarketsPage = lazy(() => import('./pages/MarketsPage'));
const ScreenerPage = lazy(() => import('./pages/ScreenerPage'));
const MacroPage = lazy(() => import('./pages/MacroPage'));
const Monde = lazy(() => import('./pages/Monde'));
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

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <RouteErrorBoundary>
          <Suspense fallback={<RouteFallback plein />}>
            <Routes>
              <Route path="/" element={<DashboardHome />} />
              <Route path="/portfolio" element={<PortfolioPage />} />
              <Route path="/markets" element={<MarketsPage />} />
              <Route path="/screener" element={<ScreenerPage />} />
              <Route path="/macro" element={<MacroPage />} />
              <Route path="/monde" element={<Monde />} />
              <Route path="/news" element={<NewsPage />} />
              <Route path="/fonds" element={<FundPage />} />
              <Route path="/exclusions" element={<ExclusionsPage />} />
              <Route path="/outils" element={<ToolsPage />} />
              <Route path="/ticker/:symbol" element={<TickerPage />}>
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<OverviewTab />} />
                <Route path="prices" element={<PricesTab />} />
                <Route path="risk" element={<RiskTab />} />
                <Route path="fundamentals" element={<FundamentalsTab />} />
                <Route path="quality" element={<QualityTab />} />
                <Route path="valuation" element={<ValuationTab />} />
                <Route path="smart-money" element={<SmartMoneyTab />} />
                <Route path="governance" element={<GovernanceTab />} />
                <Route path="halal" element={<HalalTab />} />
                <Route path="analysts" element={<AnalystsTab />} />
                <Route path="calendar" element={<CalendarTab />} />
                <Route path="news" element={<NewsTab />} />
              </Route>
            </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
