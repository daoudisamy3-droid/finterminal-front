// F65 — sur la fiche › Risque, les mesures, la GARCH et les cônes disent quelle
// clôture manque (back D90-3, bloc `session_check`). Corps des vraies routes.
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import FX from '../scripts/fixtures/ticker_session_2026_12_05.json';
import { riskMetricsView } from '../src/utils/riskMetrics';
import { volatilityConesView } from '../src/utils/volatilityCones';
import { extractVolatility } from '../src/utils/tickerData';

const state = vi.hoisted(() => ({ volatility: {}, metrics: {}, cones: {} }));
vi.mock('../src/hooks/useTickerVolatility', () => ({
  useTickerVolatility: () => state.volatility,
}));
vi.mock('../src/hooks/useTickerRiskMetrics', () => ({
  useTickerRiskMetrics: () => state.metrics,
}));
vi.mock('../src/hooks/useTickerVolatilityCones', () => ({
  useTickerVolatilityCones: () => state.cones,
}));
// recharts observe la taille de son cadre ; jsdom n'en a pas.
vi.mock('../src/components/risk/UnderwaterChart', () => ({ default: () => null }));

import VolatilityCard from '../src/components/prices/VolatilityCard';
import VolatilityConesCard from '../src/components/risk/VolatilityConesCard';
import RiskTab from '../src/pages/ticker-tabs/RiskTab';

const body = (route, name) => FX[route][name].body;
const ready = (data) => ({ isLoading: false, isError: false, data });
const volatility = (name) => ready(extractVolatility(body('volatility', name)));
const metrics = (name) => ready(riskMetricsView(body('metrics', name)));
const cones = (name) => ready(volatilityConesView(body('cones', name)));

const phrase = (subject, ticker = 'AIXA.DE') =>
  `${subject} avec la clôture du 03/12/2026 pour ${ticker} : sa place a coté depuis (séance de référence : 04/12/2026), aucune clôture plus récente n’est publiée.`;
const NOTHING = /aucune clôture plus récente|non vérifié pour/;

const mountTab = () =>
  render(
    <MemoryRouter initialEntries={['/actions/AIXA.DE/risque']}>
      <Routes>
        <Route path="/actions/:symbol/risque" element={<RiskTab view="mesures" />} />
      </Routes>
    </MemoryRouter>,
  );

describe('Fiche › Risque : dire que la clôture manque', () => {
  it('les corps figés portent bien les cas qu’on croit', () => {
    for (const route of ['volatility', 'metrics', 'cones']) {
      expect(body(route, 'attente').data.session_check.complete).toBe(false);
      expect(body(route, 'complete').data.session_check.complete).toBe(true);
    }
    expect(body('metrics', 'non_jugee').data.session_check.complete).toBeNull();
    expect(body('cones', 'non_jugee').data.session_check.complete).toBeNull();
    expect(body('metrics', 'indice').data.session_check.lines_behind[0].ticker).toBe('^GDAXI');
  });

  it('GARCH : la phrase à l’écran, rien quand tout est publié', () => {
    state.volatility = volatility('attente');
    const { unmount } = render(<VolatilityCard symbol="AIXA.DE" />);
    expect(screen.getByText(phrase('Volatilité calculée'))).toBeTruthy();
    unmount();
    state.volatility = volatility('complete');
    render(<VolatilityCard symbol="AIXA.DE" />);
    expect(screen.queryByText(NOTHING)).toBeNull();
  });

  it('mesures de risque : le titre en retard, ou son indice', () => {
    state.volatility = volatility('complete');
    state.metrics = metrics('attente');
    const first = mountTab();
    expect(screen.getByText(phrase('Mesures calculées'))).toBeTruthy();
    first.unmount();
    state.metrics = metrics('indice');
    const second = mountTab();
    expect(screen.getByText(phrase('Mesures calculées', '^GDAXI'))).toBeTruthy();
    second.unmount();
    state.metrics = metrics('complete');
    mountTab();
    expect(screen.queryByText(NOTHING)).toBeNull();
  });

  it('cônes : la phrase à l’écran, rien quand tout est publié', () => {
    state.cones = cones('attente');
    const { unmount } = render(<VolatilityConesCard symbol="AIXA.DE" />);
    expect(screen.getByText(phrase('Cônes calculés'))).toBeTruthy();
    unmount();
    state.cones = cones('complete');
    render(<VolatilityConesCard symbol="AIXA.DE" />);
    expect(screen.queryByText(NOTHING)).toBeNull();
  });

  it('place sans calendrier (`6525.T`) : « non vérifié », titre et indice', () => {
    state.volatility = volatility('complete');
    state.metrics = metrics('non_jugee');
    const first = mountTab();
    expect(
      screen.getByText('Retard de clôture non vérifié pour : 6525.T, ^N225 (place sans calendrier ici).'),
    ).toBeTruthy();
    first.unmount();
    state.cones = cones('non_jugee');
    render(<VolatilityConesCard symbol="6525.T" />);
    expect(
      screen.getByText('Retard de clôture non vérifié pour : 6525.T (place sans calendrier ici).'),
    ).toBeTruthy();
  });

  it('serveur d’avant le bloc : rien', () => {
    const { session_check: _, ...data } = body('cones', 'attente').data;
    state.cones = ready(volatilityConesView({ ...body('cones', 'attente'), data }));
    render(<VolatilityConesCard symbol="AIXA.DE" />);
    expect(screen.queryByText(NOTHING)).toBeNull();
  });
});
