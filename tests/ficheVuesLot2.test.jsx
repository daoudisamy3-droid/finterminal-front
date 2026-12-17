// F2-a (tâche 1 du lot 2 du labo) : Valorisation, Risque et Analystes ont leurs
// vues, et chaque vue ne monte que SES blocs, donc ne lance que SES requêtes.
// Les hooks de l'onglet sont simulés ICI SEULEMENT (chargés, sans donnée) et
// les cartes qui portent leur propre hook sont remplacées par leur nom : ce qui
// est testé, c'est ce qu'un écran monte selon sa vue, pas ce qu'il affiche.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const { hook, pane } = vi.hoisted(() => {
  const ready = () => ({ isLoading: false, isError: false, data: undefined });
  return {
    hook: (name) => ({ [name]: vi.fn(ready) }),
    pane: (name) => ({ default: () => <p data-testid="panneau">{name}</p> }),
  };
});

vi.mock('../src/hooks/useTickerProfile', () => hook('useTickerProfile'));
// Valorisation
vi.mock('../src/hooks/useTickerRatios', () => hook('useTickerRatios'));
vi.mock('../src/hooks/useTickerQuote', () => hook('useTickerQuote'));
vi.mock('../src/hooks/useTickerDividendStats', () => hook('useTickerDividendStats'));
vi.mock('../src/hooks/useTickerDcf', () => hook('useTickerDcf'));
vi.mock('../src/hooks/useTickerQuality', () => hook('useTickerQuality'));
vi.mock('../src/hooks/useTickerValuationBands', () => hook('useTickerValuationBands'));
vi.mock('../src/hooks/useTickerRelativeValuation', () => hook('useTickerRelativeValuation'));
vi.mock('../src/hooks/useTickerShareholderReturns', () => hook('useTickerShareholderReturns'));
vi.mock('../src/hooks/useTickerAlsoViewed', () => hook('useTickerAlsoViewed'));
vi.mock('../src/components/valuation/InfoAmountsBlock', () => pane('montants'));
vi.mock('../src/components/valuation/SolvencyBlock', () => pane('solidite'));
vi.mock('../src/components/valuation/AlsoViewedBlock', () => pane('consultes-aussi'));
// R36-2 : DDM et résultat résiduel, sous le DCF de la vue Intrinsèque.
vi.mock('../src/hooks/useTickerEquityValuation', () => hook('useTickerEquityValuation'));
vi.mock('../src/components/valuation/EquityValuationBlock', () => pane('modeles-fonds-propres'));
// R38-2 : la même route sert les multiples justifiés, dans la vue Pairs — une
// requête de plus dans cette vue, décidée (même clé que la vue Intrinsèque).
vi.mock('../src/components/valuation/JustifiedMultiplesBlock', () => pane('multiples-justifies'));
// F139 : reperes Damodaran, en dernier dans la vue Intrinseque.
vi.mock('../src/hooks/useTickerIndustryReference', () => hook('useTickerIndustryReference'));
vi.mock('../src/components/valuation/IndustryReferenceBlock', () => pane('reperes-secteur'));
// Risque
vi.mock('../src/hooks/useTickerRiskMetrics', () => hook('useTickerRiskMetrics'));
vi.mock('../src/components/prices/VolatilityCard', () => pane('garch'));
vi.mock('../src/components/risk/VolatilityConesCard', () => pane('cone'));
vi.mock('../src/components/risk/IntradayVolatilityCard', () => pane('amplitude-horaire'));
vi.mock('../src/components/risk/ImpliedVolatilityCard', () => pane('implicite'));
// Analystes
vi.mock('../src/hooks/useTickerAnalystEstimates', () => hook('useTickerAnalystEstimates'));
vi.mock('../src/hooks/useTickerAnalystGrades', () => hook('useTickerAnalystGrades'));
vi.mock('../src/hooks/useTickerRecommendations', () => hook('useTickerRecommendations'));
vi.mock('../src/hooks/useTickerEarningsSurprises', () => hook('useTickerEarningsSurprises'));
vi.mock('../src/components/analysts/PriceTargetCard', () => pane('objectif'));
vi.mock('../src/components/analysts/RecommendationsGauge', () => pane('recommandations'));
vi.mock('../src/components/analysts/RecommendationsTrend', () => pane('tendance'));
vi.mock('../src/components/analysts/ForwardEstimatesTable', () => pane('estimations-a-venir'));
vi.mock('../src/components/analysts/GrowthEstimatesTable', () => pane('croissance'));
vi.mock('../src/components/analysts/EstimateRevisionsChart', () => pane('revisions'));
vi.mock('../src/components/analysts/AnalystActionsTable', () => pane('actions-analystes'));
vi.mock('../src/components/analysts/EarningsSurprisesTable', () => pane('surprises'));

import ValuationTab from '../src/pages/ticker-tabs/ValuationTab';
import RiskTab from '../src/pages/ticker-tabs/RiskTab';
import AnalystsTab from '../src/pages/ticker-tabs/AnalystsTab';
import { useTickerRatios } from '../src/hooks/useTickerRatios';
import { useTickerQuote } from '../src/hooks/useTickerQuote';
import { useTickerDividendStats } from '../src/hooks/useTickerDividendStats';
import { useTickerDcf } from '../src/hooks/useTickerDcf';
import { useTickerQuality } from '../src/hooks/useTickerQuality';
import { useTickerValuationBands } from '../src/hooks/useTickerValuationBands';
import { useTickerRelativeValuation } from '../src/hooks/useTickerRelativeValuation';
import { useTickerShareholderReturns } from '../src/hooks/useTickerShareholderReturns';
import { useTickerAlsoViewed } from '../src/hooks/useTickerAlsoViewed';
import { useTickerEquityValuation } from '../src/hooks/useTickerEquityValuation';
import { useTickerIndustryReference } from '../src/hooks/useTickerIndustryReference';
import { useTickerRiskMetrics } from '../src/hooks/useTickerRiskMetrics';
import { useTickerAnalystEstimates } from '../src/hooks/useTickerAnalystEstimates';
import { useTickerAnalystGrades } from '../src/hooks/useTickerAnalystGrades';
import { useTickerRecommendations } from '../src/hooks/useTickerRecommendations';
import { useTickerEarningsSurprises } from '../src/hooks/useTickerEarningsSurprises';

const VALORISATION = {
  useTickerRatios,
  useTickerQuote,
  useTickerDividendStats,
  useTickerDcf,
  useTickerQuality,
  useTickerValuationBands,
  useTickerRelativeValuation,
  useTickerShareholderReturns,
  useTickerAlsoViewed,
  useTickerEquityValuation,
  useTickerIndustryReference,
};
const ANALYSTES = {
  useTickerAnalystEstimates,
  useTickerAnalystGrades,
  useTickerRecommendations,
  useTickerEarningsSurprises,
};

const mount = (Screen, view) => render(
  <MemoryRouter initialEntries={['/actions/rio.l/x']}>
    <Routes>
      <Route path="/actions/:symbol/x" element={<Screen view={view} />} />
    </Routes>
  </MemoryRouter>
);
const called = (hooks) => Object.keys(hooks).filter((k) => hooks[k].mock.calls.length > 0);
const panes = () => screen.queryAllByTestId('panneau').map((e) => e.textContent);

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Valorisation : cinq vues, chacune ses seules requêtes', () => {
  it.each([
    ['multiples', ['useTickerRatios', 'useTickerQuote', 'useTickerDividendStats', 'useTickerQuality'], ['montants', 'solidite']],
    ['intrinseque', ['useTickerDcf', 'useTickerEquityValuation', 'useTickerIndustryReference'], ['modeles-fonds-propres', 'reperes-secteur']],
    ['bandes', ['useTickerValuationBands'], []],
    ['pairs', ['useTickerRelativeValuation', 'useTickerAlsoViewed', 'useTickerEquityValuation'], ['consultes-aussi', 'multiples-justifies']],
    ['rendement-actionnaire', ['useTickerShareholderReturns'], []],
    [undefined, ['useTickerRatios', 'useTickerQuote', 'useTickerDividendStats', 'useTickerQuality'], ['montants', 'solidite']],
    ['inconnue', ['useTickerRatios', 'useTickerQuote', 'useTickerDividendStats', 'useTickerQuality'], ['montants', 'solidite']],
  ])('vue %s -> %j', (view, hooks, shown) => {
    mount(ValuationTab, view);
    expect(called(VALORISATION)).toEqual(hooks);
    expect(panes()).toEqual(shown);
  });

  it('le symbole part en majuscules, suffixe gardé', () => {
    mount(ValuationTab, 'bandes');
    expect(useTickerValuationBands.mock.calls[0][0]).toBe('RIO.L');
  });

  it('les bandes et le rendement ont chacun leur sélecteur de profondeur', () => {
    mount(ValuationTab, 'bandes');
    expect(screen.getAllByText('Valorisation relative — coordonnées, sans hypothèse')).toHaveLength(1);
    cleanup();
    mount(ValuationTab, 'rendement-actionnaire');
    expect(screen.getAllByText('Rendement pour l’actionnaire').length).toBeGreaterThan(0);
  });
});

describe('Risque : les mesures et la GARCH, ou les trois volatilités', () => {
  it.each([
    ['mesures', true, ['garch']],
    ['volatilite', false, ['cone', 'amplitude-horaire', 'implicite']],
    [undefined, true, ['garch']],
    ['inconnue', true, ['garch']],
  ])('vue %s', (view, readsMetrics, shown) => {
    mount(RiskTab, view);
    expect(useTickerRiskMetrics.mock.calls.length > 0).toBe(readsMetrics);
    expect(panes()).toEqual(shown);
  });

  it('le cône reste avant la volatilité implicite', () => {
    mount(RiskTab, 'volatilite');
    const order = panes();
    expect(order.indexOf('cone')).toBeLessThan(order.indexOf('implicite'));
  });
});

describe('Analystes : consensus, estimations, historique', () => {
  it.each([
    ['consensus', ['useTickerAnalystGrades', 'useTickerRecommendations'], ['objectif', 'recommandations', 'tendance']],
    ['estimations', ['useTickerAnalystEstimates'], ['croissance', 'revisions']],
    ['historique', ['useTickerEarningsSurprises'], ['actions-analystes', 'surprises']],
    [undefined, ['useTickerAnalystGrades', 'useTickerRecommendations'], ['objectif', 'recommandations', 'tendance']],
  ])('vue %s -> %j', (view, hooks, shown) => {
    mount(AnalystsTab, view);
    expect(called(ANALYSTES)).toEqual(hooks);
    expect(panes()).toEqual(shown);
  });
});
