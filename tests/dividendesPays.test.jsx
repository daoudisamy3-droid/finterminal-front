// F53 : les dividendes par pays, lignes de la 2047. Le hook est simulé sur les
// corps de la VRAIE route (fixture du back).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import FX from '../scripts/fixtures/dividendes_pays_2026_12_01.json';

const { state } = vi.hoisted(() => ({ state: { query: null } }));

vi.mock('../src/hooks/useDividendsByCountry', () => ({
  useDividendsByCountry: () => state.query,
}));

import DividendsByCountryCard from '../src/components/portfolio/DividendsByCountryCard';

const okq = (data) => ({ data, isLoading: false, isError: false });
const text = () => screen.getByTestId('dividends-by-country').textContent.replace(/\s+/g, ' ');

beforeEach(() => {
  state.query = okq(FX.lines.body);
});

describe('Dividendes par pays (formulaire 2047)', () => {
  it('une ligne par dividende, pays et origine, 205 dite plafond, aucun total', () => {
    render(<DividendsByCountryCard />);
    // L'en-tête et les cinq dividendes : aucune ligne de total.
    expect(screen.getAllByRole('row')).toHaveLength(6);
    expect(text()).toContain('Royaume-Uni');
    expect(text()).toContain('Danemark');
    expect(text()).toContain('certificat américain');
    expect(text()).toContain('205 · Plafond');
    expect(text()).toContain('pas un crédit acquis');
    expect(text()).toContain('17,6 %');
    expect(text()).toContain('non saisie');
    expect(text()).toContain('Aucun impôt n’est calculé');
    expect(text()).not.toMatch(/adr_profile|withholding_|rate_not_deposited|no_isin|\.md\b/);
  });

  it('les points à vérifier sont dits en clair', () => {
    render(<DividendsByCountryCard />);
    expect(text()).toContain('aucun document de la SEC ne confirme');
    expect(text()).toContain('établissement du courtier');
    expect(text()).toContain('Brochure de l’impôt sur le revenu 2026');
    expect(text()).toContain('sans code ISIN');
    expect(text()).toContain('pas de taux');
  });

  it('retenue saisie : 206, 207 et l’excédent', () => {
    state.query = okq(FX.withholding.body);
    render(<DividendsByCountryCard />);
    expect(text()).toContain('1,9360');
    expect(text()).toContain('2,0640');
    expect(text()).toContain('dépasse 15 % du brut');
    expect(text()).not.toContain('non saisie');
  });

  it('aucun dividende : une phrase, pas un tableau vide', () => {
    state.query = okq(FX.empty.body);
    render(<DividendsByCountryCard />);
    expect(text()).toContain('Aucun dividende saisi');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('chargement, panne et corps illisible ne se lisent pas comme « aucun dividende »', () => {
    state.query = { data: undefined, isLoading: true, isError: false };
    const { rerender } = render(<DividendsByCountryCard />);
    expect(screen.queryByText(/Aucun dividende/)).toBeNull();
    state.query = { data: undefined, isLoading: false, isError: true };
    rerender(<DividendsByCountryCard />);
    expect(screen.getByText('Impossible de charger les dividendes par pays')).toBeTruthy();
    state.query = okq({});
    rerender(<DividendsByCountryCard />);
    expect(screen.getByText('Réponse des dividendes par pays illisible')).toBeTruthy();
  });
});
