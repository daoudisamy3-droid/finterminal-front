// F54 : la fiche fiscale du compte. Le hook est simulé sur les corps de la
// VRAIE route (fixture du back).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import FX from '../scripts/fixtures/fiche_fiscale_2026_12_01.json';

const { state } = vi.hoisted(() => ({ state: { query: null } }));

vi.mock('../src/hooks/useTaxSheet', () => ({
  useTaxSheet: () => state.query,
}));

import TaxSheetCard from '../src/components/portfolio/TaxSheetCard';

const okq = (data) => ({ data, isLoading: false, isError: false });
const text = () => screen.getByTestId('tax-sheet').textContent.replace(/\s+/g, ' ');

beforeEach(() => {
  state.query = okq(FX.lines.body);
});

describe('Fiche du compte et dates 2778-DIV', () => {
  it('règles avec leur source, « à vérifier », dates conditionnelles, aucun impôt', () => {
    render(<TaxSheetCard />);
    expect(text()).toContain('31,4 %');
    expect(text()).toContain('à vérifier');
    expect(text()).toContain('Service-Public');
    expect(text()).toContain('dépendent de points non vérifiés');
    expect(text()).toContain('ni qu’une déclaration est due, ni qu’une est manquée');
    expect(text()).toContain('week-end');
    expect(text()).toContain('dividende non saisi');
    expect(text()).toContain('pas en retard');
    expect(text()).toContain('ne prouve rien');
    expect(text()).toContain('Aucun montant d’impôt n’est calculé');
    expect(text()).not.toMatch(/\.md\b|dividend_not|payer_established|to_verify|no_french/);
  });

  it('source muette : le titre non vérifié est nommé', () => {
    state.query = okq(FX.mute.body);
    render(<TaxSheetCard />);
    expect(text()).toContain('source muette) : RIO');
  });

  it('carnet vide : les règles restent, aucun tableau', () => {
    state.query = okq(FX.empty.body);
    render(<TaxSheetCard />);
    expect(text()).toContain('Aucun dividende à lister');
    expect(text()).toContain('Aucun versement rapproché');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('chargement, panne et corps illisible', () => {
    state.query = { data: undefined, isLoading: true, isError: false };
    const { rerender } = render(<TaxSheetCard />);
    expect(screen.queryByTestId('tax-sheet')).toBeNull();
    state.query = { data: undefined, isLoading: false, isError: true };
    rerender(<TaxSheetCard />);
    expect(screen.getByText('Impossible de charger la fiche fiscale')).toBeTruthy();
    state.query = okq({});
    rerender(<TaxSheetCard />);
    expect(screen.getByText('Réponse de la fiche fiscale illisible')).toBeTruthy();
  });
});
