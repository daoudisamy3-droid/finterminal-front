import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import FX from '../scripts/fixtures/exclusions_relecture_2026_12_05.json';
import ExclusionsPage from '../src/pages/ExclusionsPage';

let body;
vi.mock('../src/hooks/useExclusions', () => ({
  useExclusionsCheck: (symbols) => ({ data: symbols.length ? body : undefined }),
  useExclusionSources: () => ({ isLoading: true }),
  useExclusionEntries: () => ({ isLoading: true }),
}));

afterEach(cleanup);

function verifier(key) {
  body = FX[key];
  render(<ExclusionsPage />);
  fireEvent.change(screen.getByLabelText('Symboles à vérifier'), { target: { value: 'EXA, EXD' } });
  fireEvent.click(screen.getByRole('button', { name: 'Vérifier' }));
}

describe('exclusions : une liste lue mais pas relue (F74)', () => {
  it('écrit la source en retard sous la couverture', () => {
    verifier('one_late');
    expect(screen.getByText(/base OHCHR.*dernière vérification le 08\/11\/2026 \(il y a 27 j\)/)).toBeTruthy();
  });

  it('n’ajoute rien quand toutes les listes sont relues', () => {
    verifier('all_fresh');
    expect(screen.queryByText(/vérifi(cation|ée récemment)/)).toBeNull();
  });

  it('dit que ce n’est pas dit sur null', () => {
    verifier('not_said');
    expect(screen.getByText(/ne dit pas si chaque liste/)).toBeTruthy();
  });
});
