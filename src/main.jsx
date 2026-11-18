import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import DashboardHome from './pages/DashboardHome';
import TickerPage from './pages/TickerPage';
import PortfolioPage from './pages/PortfolioPage';
import MarketsPage from './pages/MarketsPage';
import ScreenerPage from './pages/ScreenerPage';
import MacroPage from './pages/MacroPage';
import Monde from './pages/Monde';
import NewsPage from './pages/NewsPage';
import FundPage from './pages/FundPage';
import ExclusionsPage from './pages/ExclusionsPage';
import ToolsPage from './pages/ToolsPage';
import OverviewTab from './pages/ticker-tabs/OverviewTab';
import PricesTab from './pages/ticker-tabs/PricesTab';
import RiskTab from './pages/ticker-tabs/RiskTab';
import FundamentalsTab from './pages/ticker-tabs/FundamentalsTab';
import QualityTab from './pages/ticker-tabs/QualityTab';
import ValuationTab from './pages/ticker-tabs/ValuationTab';
import SmartMoneyTab from './pages/ticker-tabs/SmartMoneyTab';
import GovernanceTab from './pages/ticker-tabs/GovernanceTab';
import HalalTab from './pages/ticker-tabs/HalalTab';
import AnalystsTab from './pages/ticker-tabs/AnalystsTab';
import CalendarTab from './pages/ticker-tabs/CalendarTab';
import NewsTab from './pages/ticker-tabs/NewsTab';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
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
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
