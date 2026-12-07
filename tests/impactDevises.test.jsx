// F104 : Marchés › Devises, « Impact sur votre portefeuille » ne compte jamais
// pour 0 une ligne en dollars non valorisée. Corps de la VRAIE route (F103).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import FX from '../scripts/fixtures/ligne_non_valorisee_2026_12_07.json';
import { formatCurrency, formatNumber } from '../src/utils/format';

const { state } = vi.hoisted(() => ({ state: { summary: null } }));
vi.mock('../src/hooks/usePortfolioSummary', () => ({ usePortfolioSummary: () => state.summary }));

import PortfolioForexImpact from '../src/components/markets/forex/PortfolioForexImpact';

const flat = (s) => s.replace(/\s+/g, ' ');
const serve = (key) => {
  state.summary = { data: FX[key].summary.body, isLoading: false, isError: false };
};
const text = () => flat(document.body.textContent);
const nvda = (key) => FX[key].summary.body.open_positions.find((p) => p.ticker === 'NVDA');

beforeEach(() => serve('valued'));

describe('impact du dollar sur le portefeuille', () => {
  it('chargement : un squelette, aucun chiffre', () => {
    state.summary = { data: undefined, isLoading: true, isError: false };
    const { container } = render(<PortfolioForexImpact />);
    expect(container.firstChild).not.toBeNull();
    expect(text()).not.toMatch(/€|USD/);
  });

  it('panne : dite, jamais des zéros', () => {
    state.summary = { data: undefined, isLoading: false, isError: true };
    render(<PortfolioForexImpact />);
    expect(text()).toContain('Portefeuille indisponible');
    expect(text()).not.toContain('0,00');
  });

  it('toutes valorisées : les chiffres servis, aucune ligne écartée', () => {
    render(<PortfolioForexImpact />);
    expect(text()).toContain(flat(formatNumber(nvda('valued').current_value_native, 2)));
    expect(text()).toContain(flat(formatCurrency(nvda('valued').fx_effect_eur, 'EUR')));
    expect(text()).not.toContain('Hors');
    expect(text()).not.toContain('n’est pas');
  });

  it.each([
    ['price', 'son cours n’a pas été reçu'],
    ['split_plan', 'ses divisions d’actions n’ont pas pu être lues'],
  ])('%s : « — » partout, NVDA nommée avec sa raison', (key, reason) => {
    serve(key);
    render(<PortfolioForexImpact />);
    expect(text()).not.toContain('0,00');
    expect(text().match(/—/g)).toHaveLength(3);
    expect(text().match(/Hors NVDA/g)).toHaveLength(3);
    expect(text()).toContain(`NVDA n’est pas valorisée : ${reason}`);
    expect(text()).not.toMatch(/price_unavailable|split_plan_unavailable/);
  });

  it('taux de change non reçu : la valeur en dollars reste, l’euro manque', () => {
    serve('fx');
    render(<PortfolioForexImpact />);
    expect(text()).toContain(flat(formatNumber(nvda('fx').current_value_native, 2)));
    expect(text().match(/Hors NVDA/g)).toHaveLength(2);
    expect(text()).toContain('le taux de change qui la convertit en euros n’a pas été reçu');
  });

  it('aucune ligne en dollars : pas de bloc', () => {
    state.summary = { data: { open_positions: [] }, isLoading: false, isError: false };
    const { container } = render(<PortfolioForexImpact />);
    expect(container.firstChild).toBeNull();
  });
});
