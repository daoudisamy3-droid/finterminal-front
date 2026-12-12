import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import GeopoliticalSection from '../src/components/macro/GeopoliticalSection';
import FX from '../scripts/fixtures/macro_geopolitical_2026_12_12.json';

// recharts mesure son cadre : jsdom n'a pas l'observateur.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

let answer = null;
const asked = [];
vi.mock('../src/hooks/useMacroGeopolitical', () => ({
  useMacroGeopolitical: (frequency, points, options) => {
    asked.push([frequency, points, options.enabled]);
    return answer ?? { data: FX[frequency], isLoading: false, isError: false };
  },
}));

const mount = (visible = true) =>
  render(<GeopoliticalSection id="geopolitique" title="Risque géopolitique" visible={visible} />);

describe('risque géopolitique à l’écran (F119)', () => {
  it('le quotidien par défaut : date, trois valeurs, auteurs et licence', () => {
    answer = null;
    const { container } = mount();
    for (const text of ['07/12/2026', '167,10', '254,78', '114,43', 'Caldara', 'licence CC BY', '1985-2019 = 100']) {
      expect(container.textContent).toContain(text);
    }
    expect(asked.at(-1)).toEqual(['daily', 365, true]);
  });

  it('le mensuel montre les deux indices sur leurs deux bases', () => {
    answer = null;
    const { container } = mount();
    fireEvent.click(screen.getByRole('button', { name: 'Mensuel depuis 1900' }));
    expect(asked.at(-1)).toEqual(['monthly', 1600, true]);
    for (const text of ['Indice historique · base 1900-2019 = 100', 'Indice actuel · base 1985-2019 = 100', '11/2026']) {
      expect(container.textContent).toContain(text);
    }
  });

  it('une panne dit sa cause et garde le choix de fréquence', () => {
    answer = { data: FX.http_503, isLoading: false, isError: false };
    const { container } = mount();
    expect(container.textContent).toContain('Le site des auteurs a répondu en erreur (503).');
    expect(screen.getByRole('button', { name: 'Quotidien' })).toBeTruthy();
  });

  it('requête en échec, puis section hors écran : ni chiffre ni demande', () => {
    answer = { data: undefined, isLoading: false, isError: true };
    expect(mount().container.textContent).toContain('La requête n’a pas abouti');
    answer = null;
    const { container } = mount(false);
    expect(container.textContent).not.toContain('167,10');
    expect(asked.at(-1)[2]).toBe(false);
  });
});
