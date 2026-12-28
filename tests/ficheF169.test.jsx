// F169 : fiche action, performance et en-tête — constats Z5-3, Z5-4, Z2-5,
// Z5-7, Z5-8, Z5-9, Z5-10 de l'audit d'affichage du 2026-12-25. Tous les corps
// sortent de la VRAIE route ou du MCP (fixtures `scripts/fixtures/`).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { extractOHLCV, extractQuote, normalizeFundamentals } from '../src/utils/tickerData';
import { calculatePeriodPerformance } from '../src/utils/technicalIndicators';

const fixture = (name) =>
  JSON.parse(readFileSync(join(__dirname, '..', 'scripts', 'fixtures', name), 'utf-8'));
// CRWV, introduit le 28/03/2025 : `period=max`, la requête du hook.
const CRWV = fixture('ohlcv_historique_court_2026_12_28.json').CRWV.body;
const RIO = fixture('ohlcv_un_jour_2026_12_01.json').RIO.body;
const QUOTES = fixture('quote_veille_division_2026_12_11.json');
const FUND = fixture('lignes_absentes_2026_12_20.json');
const HOLDERS = fixture('holders_tmdx_2026_12_06.json');

const state = vi.hoisted(() => ({ ohlcv: null, quote: null, fundamentals: null }));
vi.mock('../src/hooks/useTickerOHLCV', async () => {
  const { extractOHLCV: extract } = await import('../src/utils/tickerData');
  return {
    useTickerOHLCV: () => ({ data: extract(state.ohlcv), isLoading: false, isError: false }),
    useTickerOHLCVEnvelope: () => ({ data: state.ohlcv }),
  };
});
vi.mock('../src/hooks/useTickerProfile', () => ({
  useTickerProfile: () => ({ data: { currency: 'USD' }, isLoading: false, isError: false }),
}));
vi.mock('../src/hooks/useTickerQuote', () => ({
  useTickerQuote: () => ({ data: state.quote, isLoading: false, isError: false }),
}));
vi.mock('../src/hooks/useTickerRatios', () => ({
  useTickerRatios: () => ({ data: null, isLoading: false, isError: false }),
}));
vi.mock('../src/hooks/useTickerFundamentals', () => ({
  useTickerFundamentals: () => ({ data: state.fundamentals, isLoading: false, isError: false }),
}));

import PerformanceTable from '../src/components/prices/PerformanceTable';
import TickerHeader from '../src/components/ticker/TickerHeader';
import ProfitabilityBlock from '../src/components/overview/ProfitabilityBlock';
import HoldersBreadthCard from '../src/components/smart-money/HoldersBreadthCard';

const flat = (s) => s.replace(/\s+/g, ' ');
const line = (label) => flat(screen.getByText(label).closest('tr').textContent);

describe('Z5-4 / Z2-5 — « 3 ans » et « 5 ans » sur un historique plus court', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-28T06:00:00Z'));
    state.ohlcv = CRWV;
  });
  afterEach(() => vi.useRealTimers());

  it('la fixture porte le cas : première séance servie le 28/03/2025', () => {
    expect(String(CRWV.data[0].Date).slice(0, 10)).toBe('2025-03-28');
  });

  it('aucune performance sur une fenêtre que l’historique ne couvre pas', () => {
    const rows = extractOHLCV(CRWV);
    expect(calculatePeriodPerformance(rows, 365 * 3)).toBeNull();
    expect(calculatePeriodPerformance(rows, 365 * 5)).toBeNull();
    // Un an est couvert : la performance reste calculée.
    expect(calculatePeriodPerformance(rows, 365).priceStart).toBeGreaterThan(0);
  });

  it('le tableau écrit « — » et dit depuis quand l’historique est servi', () => {
    render(<PerformanceTable symbol="CRWV" currency="USD" />);
    for (const label of ['3 ans', '5 ans']) {
      expect(line(label)).toContain('historique servi depuis le 28/03/2025');
      expect(line(label)).not.toMatch(/\d+,\d{2} ?%/);
    }
    expect(line('1 an')).not.toContain('historique servi');
  });
});

describe('Z5-3 — des cours corrigés des dividendes, et l’écran le dit', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T19:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('règle servie `source_adj_close` : phrase et colonnes « corrigé »', () => {
    expect(RIO.adjustment_rule.default).toBe('source_adj_close');
    state.ohlcv = RIO;
    render(<PerformanceTable symbol="RIO" currency="USD" />);
    expect(screen.getByText(/Cours corrigés des dividendes et des divisions/)).toBeTruthy();
    expect(screen.getByText('Cours corrigé début')).toBeTruthy();
    expect(screen.queryByText('Prix début')).toBeNull();
  });

  it('règle reconstruite (sous-unité) : même phrase', () => {
    state.ohlcv = {
      ...RIO,
      adjustment_rule: { ...RIO.adjustment_rule, default: 'rebuilt_from_close_and_dividends' },
    };
    render(<PerformanceTable symbol="RIO" currency="USD" />);
    expect(screen.getByText(/Cours corrigés des dividendes et des divisions/)).toBeTruthy();
  });

  it('règle absente ou inconnue : rien d’affirmé', () => {
    const { adjustment_rule: _omit, ...sansRegle } = RIO;
    state.ohlcv = sansRegle;
    render(<PerformanceTable symbol="RIO" currency="USD" />);
    expect(screen.queryByText(/Cours corrigés/)).toBeNull();
    expect(screen.getByText('Prix début')).toBeTruthy();
  });
});

describe('Z5-9 / Z5-10 — en-tête de la fiche (cotation yfinance réelle)', () => {
  const show = (quote) => {
    state.quote = quote;
    const { container } = render(
      <MemoryRouter>
        <TickerHeader symbol="X" />
      </MemoryRouter>
    );
    return flat(container.textContent);
  };

  it('une baisse s’écrit « -$ 2,18 », jamais « $ -2,18 »', () => {
    const text = show(extractQuote(QUOTES.witness));
    expect(QUOTES.witness.data[0].change).toBeLessThan(0);
    expect(text).toContain('-$ 2,18');
    expect(text).not.toContain('$ -');
  });

  it('une hausse s’écrit « +$ 18,23 »', () => {
    expect(show(extractQuote(QUOTES.adjusted))).toContain('+$ 18,23');
  });

  it('l’heure du cours yfinance (`priced_at`, sans `timestamp`) reste affichée', () => {
    expect(QUOTES.witness.data[0].timestamp ?? null).toBeNull();
    expect(QUOTES.witness.data[0].priced_at).toBeTruthy();
    expect(show(extractQuote(QUOTES.witness))).toContain('Mis à jour');
  });

  it('sans aucune heure servie : pas de mention', () => {
    const q = { ...extractQuote(QUOTES.witness), pricedAt: null, timestamp: null };
    expect(show(q)).not.toContain('Mis à jour');
  });
});

describe('Z5-7 — croissance du CA quand Yahoo ne sert plus le chiffre d’affaires', () => {
  it('EOG (corps réel, `Total Revenue` nommée absente) : « — » et la raison', () => {
    state.fundamentals = normalizeFundamentals(FUND.EOG.annual.body);
    render(<ProfitabilityBlock symbol="EOG" />);
    expect(screen.getByText(/Yahoo ne sert plus le chiffre d’affaires de ce titre/)).toBeTruthy();
  });

  it('comptes absents (autre cas) : pas de cette phrase', () => {
    state.fundamentals = null;
    render(<ProfitabilityBlock symbol="EOG" />);
    expect(screen.queryByText(/Yahoo ne sert plus/)).toBeNull();
  });
});

describe('Z5-8 — l’excès sur la médiane est un écart en points', () => {
  it('TMDX : -6,63 pt contre un seuil de ± 5,00 pt ; les variations restent en %', () => {
    const { signal, as_of_quarter: q } = HOLDERS.data;
    const { container } = render(<HoldersBreadthCard signal={signal} asOfQuarter={q} />);
    const text = flat(container.textContent);
    expect(text).toContain('-6,63 pt');
    expect(text).toContain('± 5,00 pt');
    expect(text).not.toContain('-6,63 %');
    expect(text).toContain('-3,26 %');
    expect(text).toContain('+3,37 %');
  });
});
