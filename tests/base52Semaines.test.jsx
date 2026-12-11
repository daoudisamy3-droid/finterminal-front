// F100 : chaque écran dit si le plus haut et le plus bas sur un an sont ceux
// des clôtures ou des cours touchés en séance. Même libellé, deux bases (back
// D133 : ARDX 7,99 en clôture, 8,40 en séance). Corps des VRAIES routes
// (`gen_base_52_semaines_2026_12_07.py`).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import F from '../scripts/fixtures/base_52_semaines_2026_12_07.json';
import { extractQuote } from '../src/utils/tickerData';

const { served } = vi.hoisted(() => ({ served: {} }));
vi.mock('../src/hooks/useTickerQuote', () => ({
  useTickerQuote: () => ({ data: served.quote, isLoading: false, isError: false }),
}));
vi.mock('../src/hooks/useTickerTechnicals', () => ({
  useTickerTechnicals: () => ({ data: undefined, isLoading: false, isError: true }),
}));

import TechnicalStats from '../src/components/prices/TechnicalStats';
import YearRangeLine from '../src/components/prices/YearRangeLine';
import EurUsdHero from '../src/components/markets/forex/EurUsdHero';
import ForexTable from '../src/components/markets/forex/ForexTable';
import IndicesTable from '../src/components/markets/indices/IndicesTable';
import YearRangeNote from '../src/components/markets/shared/YearRangeNote';

const SEANCE = 'Plus haut et plus bas sur 52 semaines : touchés en séance, pas en clôture.';
const body = (key) => F[key].body;
const notes = () => screen.queryAllByTestId('year-range-basis').map((n) => n.textContent);
const strip = (data) =>
  Object.fromEntries(
    Object.entries(data).map(([k, e]) => {
      const { high_low_52w_basis: _b, high_low_52w_basis_unavailable_reason: _r, ...rest } = e;
      return [k, rest];
    })
  );

beforeEach(cleanup);

describe('fiche action', () => {
  it('les stats techniques disent les extrêmes de séance, les valeurs servies inchangées', () => {
    served.quote = extractQuote(body('quote'));
    const { container } = render(<TechnicalStats symbol="ARDX" currency="USD" />);
    expect(notes()).toEqual([SEANCE]);
    expect(container.textContent).toContain('8,40');
  });

  it('source non mesurée : base non établie et sa raison, aucune base affirmée', () => {
    served.quote = extractQuote(body('quote_fmp'));
    render(<TechnicalStats symbol="AAPL" currency="USD" />);
    expect(notes()).toEqual([
      'Plus haut et plus bas sur 52 semaines : clôtures ou séance, non établi (pas mesuré pour cette source).',
    ]);
  });

  it('serveur d’avant D133 : rien', () => {
    const { container } = render(<YearRangeLine />);
    expect(container.textContent).toBe('');
  });
});

describe('marchés', () => {
  const CLOTURES = 'ceux des clôtures (cours du moment compris), pas des cours touchés en séance.';

  it('indices, devises et EUR/USD disent les clôtures', () => {
    render(<IndicesTable data={body('indices').data} />);
    expect(notes()).toEqual([`Plage 52 semaines, plus haut et plus bas : ${CLOTURES}`]);
    cleanup();
    render(<ForexTable data={body('forex').data} />);
    expect(notes()).toEqual([`Plage 52 semaines, plus haut et plus bas : ${CLOTURES}`]);
    cleanup();
    render(<EurUsdHero data={body('forex').data} />);
    expect(notes()).toEqual([`Plage 52 semaines, plus haut et plus bas : ${CLOTURES}`]);
  });

  it('lignes qui ne sont pas des clôtures : la raison, jamais « clôtures »', () => {
    render(<ForexTable data={body('forex_sans_heures').data} />);
    expect(notes()).toHaveLength(1);
    expect(notes()[0]).toContain('non établi');
    expect(notes()[0]).not.toContain('ceux des clôtures');
  });

  it('serveur d’avant D133 : rien', () => {
    render(<IndicesTable data={strip(body('indices').data)} />);
    expect(notes()).toEqual([]);
  });

  it('base différente selon les lignes : les lignes sont nommées', () => {
    const entry = body('commodities').data.GOLD;
    const sans = body('commodities_sans_contrat').data.WHEAT;
    render(
      <MemoryRouter>
        <YearRangeNote items={[{ label: 'Or', entry }, { label: 'Blé', entry: sans }]} />
      </MemoryRouter>
    );
    expect(notes()).toHaveLength(2);
    expect(notes()[0]).toContain('(Or)');
    expect(notes()[1]).toContain('(Blé)');
    // F110 : la phrase couvre aussi le contrat nommé mais non coté (back D148).
    expect(notes()[1]).toContain('la source ne dit pas de façon fiable quel contrat à terme elle cote');
  });
});
