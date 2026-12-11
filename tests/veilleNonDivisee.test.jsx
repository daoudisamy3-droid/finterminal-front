// F107 : quand la source compare encore au cours d'avant une division d'actions
// (back D143-1), la variation manque et l'en-tête de la fiche le dit.
// Corps de la VRAIE route : `SPAL.NS` (non divisée), `SPAL.BO` et `EOG` témoins.
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FX from '../scripts/fixtures/quote_veille_division_2026_12_11.json';
import { extractQuote } from '../src/utils/tickerData';
import { formatCurrency } from '../src/utils/format';

const { state } = vi.hoisted(() => ({ state: { quote: null } }));
const ok = (data) => ({ data, isLoading: false, isError: false });
vi.mock('../src/hooks/useTickerProfile', () => ({
  useTickerProfile: () => ({ data: { currency: 'USD' }, isLoading: false, isError: false }),
}));
vi.mock('../src/hooks/useTickerQuote', () => ({ useTickerQuote: () => state.quote }));
vi.mock('../src/hooks/useTickerRatios', () => ({
  useTickerRatios: () => ({ data: null, isLoading: false, isError: false }),
}));

import TickerHeader from '../src/components/ticker/TickerHeader';

const flat = (s) => s.replace(/\s+/g, ' ');
const show = (quote) => {
  state.quote = ok(quote);
  const { container } = render(
    <MemoryRouter>
      <TickerHeader symbol="X" />
    </MemoryRouter>
  );
  return { container, text: flat(container.textContent) };
};

const PHRASE = 'la source compare encore au cours d’avant la division';

describe('veille restée à l’échelle d’avant la division', () => {
  const quote = extractQuote(FX.undivided);

  it('la phrase, avec la date de la division', () => {
    const { text } = show(quote);
    const [y, m, d] = FX.undivided.data[0].previous_close_check.split_day.split('-');
    expect(text).toContain(PHRASE);
    expect(text).toContain(`${d}/${m}/${y}`);
    expect(text).toContain(flat(formatCurrency(FX.undivided.data[0].price, 'USD')));
  });

  it('ni tiret muet, ni 0 %, ni code machine, ni vert', () => {
    const { container, text } = show(quote);
    expect(text).not.toContain('(—)');
    expect(text).not.toMatch(/0,00 ?%|previous_close/);
    expect(container.querySelector('.text-semantic-positive, .text-semantic-negative')).toBeNull();
  });

  it('un regroupement d’actions est nommé comme tel', () => {
    // Dérivé du cas servi : seul le rapport change (1 pour 10).
    const { text } = show({
      ...quote,
      previousCloseCheck: { ...quote.previousCloseCheck, split_ratio: 0.1 },
    });
    expect(text).toContain('la source compare encore au cours d’avant le regroupement');
  });
});

describe('témoins : la variation reste affichée', () => {
  it.each(['adjusted', 'witness'])('%s', (key) => {
    const { text } = show(extractQuote(FX[key]));
    expect(text).not.toContain('la source compare encore');
    expect(text).toMatch(/\([+-]?\d+,\d{2} ?%\)/);
  });

  it('variation absente sans motif servi : un tiret, sans signe ni couleur', () => {
    // Dérivé du témoin : une réponse FMP ne porte pas `previous_close_check`.
    const { container, text } = show({
      ...extractQuote(FX.witness),
      change: null,
      changePercentage: null,
      previousCloseCheck: null,
    });
    expect(text).not.toContain('+—');
    expect(container.querySelector('.text-semantic-positive, .text-semantic-negative')).toBeNull();
  });
});
