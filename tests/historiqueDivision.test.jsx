// F101 : un historique qui manque à cause d'une division d'actions est dit avec
// la phrase du serveur, dans chaque bloc qui en dépend. Corps des VRAIES routes
// (`gen_historique_division_2026_12_07.py`, SITM le jour de sa division), vrais
// hooks, vrai réglage de relance : seul le transport est remplacé.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import F from '../scripts/fixtures/historique_division_2026_12_07.json';

vi.mock('lightweight-charts', () => {
  const any = () => new Proxy(function () {}, { get: () => any(), apply: () => any() });
  return {
    createChart: () => any(),
    AreaSeries: {},
    CandlestickSeries: {},
    HistogramSeries: {},
    LineSeries: {},
    LineStyle: {},
    CrosshairMode: {},
  };
});

import { apiClient } from '../src/lib/api';
import { queryClient } from '../src/lib/queryClient';
import PriceChart from '../src/components/overview/PriceChart';
import TearSheetCard from '../src/components/overview/TearSheetCard';
import PerformanceTable from '../src/components/prices/PerformanceTable';
import PricesChart from '../src/components/prices/PricesChart';
import TechnicalStats from '../src/components/prices/TechnicalStats';
import VolatilityCard from '../src/components/prices/VolatilityCard';
import VolatilityConesCard from '../src/components/risk/VolatilityConesCard';
import RiskTab from '../src/pages/ticker-tabs/RiskTab';

globalThis.ResizeObserver ??= class {
  observe() {}
  disconnect() {}
};

const KEY = {
  ohlcv: 'ohlcv',
  technicals: 'technicals',
  volatility: 'volatility',
  'volatility-cones': 'volatility_cones',
  'risk-metrics': 'risk_metrics',
  'tear-sheet': 'tear_sheet',
};
let calls;
let down; // toutes les routes en panne ordinaire

beforeEach(() => {
  cleanup();
  calls = {};
  down = false;
  vi.spyOn(apiClient, 'get').mockImplementation(async (url, config) => {
    const family = url.split('/').pop();
    calls[family] = (calls[family] ?? 0) + 1;
    const weekly = family === 'ohlcv' && config?.params?.timeframe === '1week';
    const r = down || !KEY[family] ? F.technicals_panne : F[weekly ? 'ohlcv_semaine' : KEY[family]];
    if (r.http_status === 200) return { data: r.body };
    throw Object.assign(new Error('http'), { response: { status: r.http_status, data: r.body } });
  });
});

function show(node, path = '/t/SITM') {
  const client = new QueryClient({
    defaultOptions: { queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 1 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/t/:symbol" element={node} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const BLOCS = [
  ['cours de la Synthèse', <PriceChart symbol="SITM" />, 'ohlcv', 'Aucune donnée OHLCV disponible'],
  ['graphique des prix', <PricesChart symbol="SITM" />, 'ohlcv', 'Aucune donnée OHLCV disponible'],
  ['performance par période', <PerformanceTable symbol="SITM" />, 'ohlcv', 'Performance non calculable'],
  ['stats techniques', <TechnicalStats symbol="SITM" />, 'technicals', 'Indicateurs techniques indisponibles'],
  ['volatilité GARCH', <VolatilityCard symbol="SITM" />, 'volatility', 'Volatilité indisponible'],
  ['cônes', <VolatilityConesCard symbol="SITM" />, 'volatility-cones', 'Les cônes n’ont pas pu être calculés'],
  ['mesures de risque', <RiskTab view="mesures" />, 'risk-metrics', 'Les mesures de risque n’ont pas pu'],
];

describe('historique amputé par une division', () => {
  it.each(BLOCS)('%s : la phrase servie, une seule requête', async (_, node, family, generic) => {
    const { container } = show(node);
    const { detail } = F[KEY[family]].body;
    expect(detail).toContain('Division d\'actions de 3 pour 1 datée du 07/12/2026');
    await waitFor(() => expect(container.textContent).toContain(detail));
    expect(container.textContent).not.toContain(generic);
    expect(container.textContent).not.toMatch(/introuvable|[Rr]éessaie/);
    await new Promise((r) => setTimeout(r, 30));
    expect(calls[family]).toBe(1);
  });

  it('bougies d’une semaine : la même phrase', async () => {
    const { container } = show(<PricesChart symbol="SITM" />, '/t/SITM?bougie=semaine');
    await waitFor(() => expect(container.textContent).toContain(F.ohlcv_semaine.body.detail));
  });

  it('graphique des prix : la phrase n’est pas écrite deux fois', async () => {
    const { container } = show(<PricesChart symbol="SITM" />);
    await waitFor(() => expect(calls.technicals).toBe(1));
    await new Promise((r) => setTimeout(r, 30));
    expect(container.textContent.split('Division d\'actions').length - 1).toBe(1);
  });

  it('fiche synthèse : ne dit plus que l’outil n’a pas répondu', async () => {
    const { container } = show(<TearSheetCard symbol="SITM" />);
    await waitFor(() => expect(container.textContent).toContain(F.risk_metrics.body.detail));
    expect(container.textContent).not.toContain('L’outil qui sert ce chiffre n’a pas répondu');
    expect(container.textContent).not.toContain('Sans réponse :');
  });
});

describe('toute autre panne', () => {
  it.each(BLOCS)('%s : garde son message et sa relance', async (_, node, family, generic) => {
    down = true;
    const { container } = show(node);
    await waitFor(() => expect(container.textContent).toContain(generic));
    expect(container.textContent).not.toContain('Division');
    expect(calls[family]).toBe(2);
    expect(screen.queryByText(/amputée/)).toBeNull();
  });
});
