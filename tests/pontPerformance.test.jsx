// F44 — le pont de performance, sur le corps servi par la vraie route (portefeuille
// d'exemple).
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import FX from '../scripts/fixtures/portfolio_bridge_2026_11_30.json';
import { portfolioPerformanceView } from '../src/utils/portfolioPerformance';

const state = vi.hoisted(() => ({ value: {} }));
vi.mock('../src/hooks/usePortfolioPerformance', () => ({
  usePortfolioPerformance: () => state.value,
}));

import PerformanceCard from '../src/components/portfolio/PerformanceCard';

const TITRE = /D’où vient la performance/;

function show(body) {
  state.value = { isLoading: false, isError: false, data: portfolioPerformanceView(body) };
  return render(<PerformanceCard />);
}

const row = (container, attr, key) => within(container.querySelector(`[data-${attr}="${key}"]`));

describe('Portefeuille › Performance : d’où vient la performance', () => {
  it('rend les quatre étapes dans l’ordre servi, marche et bornes ensemble', () => {
    const { container } = show(FX.content.body);
    const steps = [...container.querySelectorAll('[data-step]')].map((tr) => tr.dataset.step);
    expect(steps).toEqual(['price_local_gross', 'dividends', 'fx', 'fees']);
    expect(row(container, 'step', 'price_local_gross').getByText('départ')).toBeTruthy();
    expect(row(container, 'step', 'price_local_gross').getByText('+57,74 %')).toBeTruthy();
    // Le dernier TWR est celui de la tuile « TWR cumulé ».
    expect(row(container, 'step', 'fees').getByText('+63,52 %')).toBeTruthy();
    expect(row(container, 'step', 'fees').getByText('-1,89 pt')).toBeTruthy();
    expect(row(container, 'step', 'fx').getByText(/^de \+.* pt à \+.* pt$/)).toBeTruthy();
  });

  // F45 : `bridge.note` est écrite pour la machine (elle cite un champ).
  it('la note du back n’est pas recopiée, le change utilisé est dit en français', () => {
    for (const body of [FX.content.body, FX.ecb_unavailable.body]) {
      const { unmount } = show(body);
      // Le bloc seul : d'autres phrases de la carte sont hors de cette ligne.
      const bloc = screen.getByText(TITRE).parentElement;
      expect(bloc.textContent).not.toMatch(/range_by_order_pp|`/);
      expect(bloc.textContent).not.toContain(body.bridge.note);
      expect(screen.getByText(/taux de change de fin de journée de Yahoo Finance/)).toBeTruthy();
      unmount();
    }
  });

  it('un change de ligne à zéro reste un zéro mesuré', () => {
    const { container } = show(FX.content.body);
    expect(row(container, 'line', 'AIXA.DE').getAllByText('0,00 pt').length).toBe(2);
    expect(screen.getByText('-0,32 pt')).toBeTruthy();
  });

  it('BCE muette : le pont reste, la colonne BCE part, la raison est dite', () => {
    const { container } = show(FX.ecb_unavailable.body);
    expect(container.querySelectorAll('[data-step]').length).toBe(4);
    expect(screen.queryByText('Fixing BCE')).toBeNull();
    expect(screen.getByText('Les taux de référence de la BCE n’ont pas répondu.')).toBeTruthy();
  });

  it('pont refusé : la raison en français, aucun tableau, le TWR reste', () => {
    const { container } = show(FX.bridge_refused.body);
    expect(screen.getByText(/ne retrouve pas la courbe de valeur/)).toBeTruthy();
    expect(container.querySelector('[data-step]')).toBeNull();
    expect(screen.getByText('TWR cumulé')).toBeTruthy();
  });

  it('une raison inconnue garde son code', () => {
    show({ ...FX.content.body, bridge: { unavailable_reason: 'raison_neuve' } });
    expect(screen.getByText('raison_neuve')).toBeTruthy();
  });

  it('une étape inconnue : aucun pont amputé', () => {
    const bridge = { ...FX.content.body.bridge, order: ['price_local_gross', 'taxes'] };
    const { container } = show({ ...FX.content.body, bridge });
    expect(screen.getByText(/une étape que cet écran ne connaît pas/)).toBeTruthy();
    expect(container.querySelector('[data-step]')).toBeNull();
  });

  it('un serveur sans le bloc, ou un portefeuille vide, ne montre rien du pont', () => {
    const { bridge, ...sans } = FX.content.body;
    show(sans);
    expect(screen.queryByText(TITRE)).toBeNull();
    show(FX.empty.body);
    expect(screen.queryByText(TITRE)).toBeNull();
  });

  it('chargement et panne : rien du pont', () => {
    state.value = { isLoading: true };
    render(<PerformanceCard />);
    state.value = { isLoading: false, isError: true };
    render(<PerformanceCard />);
    expect(screen.queryByText(TITRE)).toBeNull();
  });
});
