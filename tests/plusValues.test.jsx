// F52 : les ventes au format 2074. Le hook est simulé sur les corps de la VRAIE
// route (fixture du back).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import FX from '../scripts/fixtures/plus_values_2026_12_01.json';

const { state } = vi.hoisted(() => ({ state: { query: null } }));

vi.mock('../src/hooks/useCapitalGains', () => ({ useCapitalGains: () => state.query }));

import CapitalGainsCard from '../src/components/portfolio/CapitalGainsCard';

const okq = (data) => ({ data, isLoading: false, isError: false });
const text = () => screen.getByTestId('capital-gains').textContent.replace(/\s+/g, ' ');

beforeEach(() => {
  state.query = okq(FX.lines.body);
});

describe('Plus-values au format 2074', () => {
  it('une ligne par vente, sans total ni impôt, rien en champ machine', () => {
    render(<CapitalGainsCard />);
    // L'en-tête et les trois ventes : aucune ligne de total.
    expect(screen.getAllByRole('row')).toHaveLength(4);
    expect(text()).toContain('+24,30 €');
    expect(text()).toContain('Aucun impôt n’est calculé');
    expect(text()).toContain('P&L réalisé (vendues)');
    expect(text()).toContain('Notice de la 2074 (2026), page 11');
    expect(text()).not.toMatch(/realized_pnl|negative_net_sale|\.md\b/);
  });

  it('une ligne incalculable dit pourquoi et reste « — »', () => {
    state.query = okq(FX.unavailable.body);
    render(<CapitalGainsCard />);
    expect(text()).toContain('vente supérieure aux titres achetés');
    expect(text()).toContain('sans code ISIN');
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  it('aucune vente : une phrase, pas un tableau vide', () => {
    state.query = okq(FX.empty.body);
    render(<CapitalGainsCard />);
    expect(text()).toContain('Aucune vente saisie');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('chargement, panne et corps illisible ne se lisent pas comme « aucune vente »', () => {
    state.query = { data: undefined, isLoading: true, isError: false };
    const { rerender } = render(<CapitalGainsCard />);
    expect(screen.queryByText(/Aucune vente/)).toBeNull();
    state.query = { data: undefined, isLoading: false, isError: true };
    rerender(<CapitalGainsCard />);
    expect(screen.getByText('Impossible de charger les plus-values')).toBeTruthy();
    state.query = okq({});
    rerender(<CapitalGainsCard />);
    expect(screen.getByText('Réponse des plus-values illisible')).toBeTruthy();
  });
});
