// F51 : les dividendes versés mais pas saisis, à côté de « Dividendes perçus ».
// Le hook est simulé sur les corps de la VRAIE route (fixture du back).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import FX from '../scripts/fixtures/dividendes_non_saisis_2026_12_01.json';

const { state } = vi.hoisted(() => ({ state: { query: null } }));

vi.mock('../src/hooks/useUnrecordedDividends', () => ({
  useUnrecordedDividends: () => state.query,
}));

import UnrecordedDividends from '../src/components/portfolio/UnrecordedDividends';

const okq = (data) => ({ data, isLoading: false, isError: false });
const card = () => screen.getByTestId('unrecorded-dividends');
const text = () => card().textContent.replace(/\s+/g, ' ');

beforeEach(() => {
  state.query = okq(FX.lines.body);
});

describe('Dividendes versés mais pas saisis', () => {
  it('les oublis : ligne, date de détachement, brut avant retenue, jamais de somme', () => {
    render(<UnrecordedDividends />);
    const missing = screen.getByTestId('unrecorded-missing');
    const rio = within(missing).getByText('RIO').closest('li');
    expect(rio.textContent).toContain('14/08/2026');
    expect(rio.textContent).toMatch(/4,22/);
    expect(within(missing).getAllByRole('listitem').length).toBe(2);
    expect(text()).toContain('avant retenue');
    // 4,22 + 3,06 : jamais additionnés.
    expect(text()).not.toMatch(/7,28/);
  });

  it('le versement attendu est à part, « pas encore en retard »', () => {
    render(<UnrecordedDividends />);
    const awaiting = screen.getByTestId('unrecorded-awaiting');
    expect(awaiting.textContent).toContain('Pas encore en retard');
    expect(awaiting.textContent).toContain('MSFT');
    expect(awaiting.textContent).toContain('30/12/2026');
    expect(screen.getByTestId('unrecorded-missing').textContent).not.toContain('MSFT');
  });

  it('une source muette : « non vérifié », jamais « aucun »', () => {
    state.query = okq(FX.mute_all_clear.body);
    render(<UnrecordedDividends />);
    expect(text()).toContain('Non vérifié : RIO');
    expect(text()).not.toMatch(/aucun/i);
  });

  it('une source muette à côté d’oublis : les deux se disent', () => {
    state.query = okq(FX.mute.body);
    render(<UnrecordedDividends />);
    expect(screen.getByTestId('unrecorded-missing').textContent).toContain('EOG');
    expect(text()).toContain('Non vérifié : RIO');
  });

  it('devise inconnue : le montant reste nu, et on dit pourquoi', () => {
    state.query = okq(FX.mixed.body);
    render(<UnrecordedDividends />);
    expect(text()).toMatch(/6,33 \(deux devises/);
    expect(text()).not.toMatch(/6,33 ?[$€]/);
  });

  it('rien en retard et tout vérifié : une phrase le dit', () => {
    state.query = okq(FX.empty.body);
    render(<UnrecordedDividends />);
    expect(text()).toContain('Aucun dividende en retard de saisie');
  });

  it('chargement, panne et corps illisible ne se lisent pas comme « rien »', () => {
    state.query = { data: undefined, isLoading: true, isError: false };
    const { rerender } = render(<UnrecordedDividends />);
    expect(screen.queryByText(/Aucun dividende/)).toBeNull();
    state.query = { data: undefined, isLoading: false, isError: true };
    rerender(<UnrecordedDividends />);
    expect(screen.getByText('Impossible de vérifier les dividendes non saisis')).toBeTruthy();
    state.query = okq({});
    rerender(<UnrecordedDividends />);
    expect(screen.getByText('Réponse des dividendes non saisis illisible')).toBeTruthy();
  });
});
