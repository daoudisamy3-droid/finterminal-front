// F79 (back D106) : sur une paire de change, la « clôture » des bougies n'en est
// pas une. La fiche le dit sous les deux courbes et sous la table des
// performances. Corps : vraie route (`ohlcv_change_2026_12_05.json`) ; les cas
// « source non mesurée » et « code inconnu » en dérivent, un seul champ changé.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { fxClosesNote } from '../src/utils/fxCloses';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const FX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'ohlcv_change_2026_12_05.json'), 'utf-8')
);

vi.mock('lightweight-charts', () => {
  const series = () => ({
    setData: () => {},
    applyOptions: () => {},
    createPriceLine: () => ({ applyOptions: () => {} }),
    priceToCoordinate: () => 10,
  });
  const timeScale = {
    fitContent: () => {},
    width: () => 600,
    subscribeVisibleLogicalRangeChange: () => {},
    unsubscribeVisibleLogicalRangeChange: () => {},
    setVisibleLogicalRange: () => {},
  };
  return {
    createChart: () => ({
      applyOptions: () => {},
      resize: () => {},
      remove: () => {},
      timeScale: () => timeScale,
      addSeries: series,
      removeSeries: () => {},
    }),
    LineStyle: { Solid: 0, Dotted: 1, Dashed: 2 },
    CrosshairMode: { Normal: 0, Magnet: 1 },
    AreaSeries: 'Area',
    CandlestickSeries: 'Candlestick',
    LineSeries: 'Line',
    HistogramSeries: 'Histogram',
  };
});

const hook = vi.hoisted(() => ({ body: null }));
vi.mock('../src/hooks/useTickerOHLCV', async () => {
  const { extractOHLCV } = await import('../src/utils/tickerData');
  // Mêmes lignes d'un rendu à l'autre, comme `select` : un tableau neuf à chaque
  // appel ferait boucler le profil de volume.
  const rows = new Map();
  const select = (body) => rows.get(body) ?? rows.set(body, extractOHLCV(body)).get(body);
  return {
    useTickerOHLCV: () => ({ data: select(hook.body), isLoading: false, isError: false }),
    useTickerOHLCVEnvelope: () => ({ data: hook.body }),
    useTickerOHLCVIntraday: () => ({ data: undefined, isLoading: true, isError: false }),
  };
});
vi.mock('../src/hooks/useTickerTechnicals', () => ({
  useTickerTechnicals: () => ({ data: undefined, isLoading: false, isError: false }),
}));

import PriceChart from '../src/components/overview/PriceChart';
import PricesChart from '../src/components/prices/PricesChart';
import PerformanceTable from '../src/components/prices/PerformanceTable';

const DAILY = FX.quotidien.body;
const SCREENS = {
  'courbe de la Synthèse': () => <PriceChart symbol="EURUSD=X" />,
  'graphique des cours': () => <PricesChart symbol="EURUSD=X" />,
  'table des performances': () => <PerformanceTable symbol="EURUSD=X" currency="USD" />,
};
const draw = (screenOf) => render(<MemoryRouter>{screenOf()}</MemoryRouter>);
const note = () => screen.queryByTestId('fx-closes');

beforeEach(() => {
  hook.body = DAILY;
});

describe('F79 — la phrase par base ou raison servie', () => {
  it('quotidien : un avertissement, proche de l’ouverture', () => {
    const n = fxClosesNote(DAILY);
    expect(n.text).toContain('proche de l’ouverture du jour');
  });

  it('mensuel et hebdomadaire ont chacun leur phrase', () => {
    expect(fxClosesNote(FX.mensuel.body).text).toContain('n’est pas le cours de fin de mois');
    expect(fxClosesNote(FX.hebdomadaire.body).text).toContain('hebdomadaire');
    expect(fxClosesNote(FX.hebdomadaire.body).text).toContain('pas établi');
  });

  it('source non mesurée : dite telle', () => {
    const body = { ...DAILY, closes_basis: null, closes_basis_unavailable_reason: 'fx_close_unmeasured_for_source' };
    expect(fxClosesNote(body).text).toContain('n’a pas été mesurée');
  });

  it('code inconnu : écrit tel quel, base ou raison', () => {
    expect(fxClosesNote({ ...DAILY, closes_basis: 'autre_base' }).text).toContain('autre_base');
    const body = { ...DAILY, closes_basis: null, closes_basis_unavailable_reason: 'autre_raison' };
    expect(fxClosesNote(body).text).toContain('autre_raison');
  });

  it('champ absent (une action) ou réponse absente : rien', () => {
    expect(fxClosesNote(FX.action.body)).toBeNull();
    expect(fxClosesNote(undefined)).toBeNull();
  });
});

describe.each(Object.entries(SCREENS))('F79 — %s', (_, screenOf) => {
  it('dit en avertissement que la clôture d’une paire n’en est pas une', () => {
    draw(screenOf);
    expect(note().textContent).toMatch(/^Attention — paire de change/);
    expect(note().textContent).toContain(fxClosesNote(DAILY).text);
  });

  it('ne dit rien sur une action', () => {
    hook.body = FX.action.body;
    draw(screenOf);
    expect(note()).toBeNull();
  });
});

describe('F79 — bougies d’une heure', () => {
  it('la phrase des bougies quotidiennes ne reste pas en 1H', () => {
    draw(SCREENS['graphique des cours']);
    fireEvent.click(screen.getByRole('button', { name: '1H' }));
    expect(note()).toBeNull();
  });
});
