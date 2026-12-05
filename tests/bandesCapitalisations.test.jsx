/**
 * F72 — vue Bandes : quand les multiples comptent la capitalisation sur la
 * moyenne diluée de l'exercice, la capitalisation de la cotation est montrée à
 * côté. Mesuré au MCP le 2026-12-05 sur NAVN : 2,91 Md $ contre 7,74 Md $.
 * Fixture des vraies routes : `gen_bands_capitalisation_2026_12_05.py`.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ValuationBandsBlock } from '../src/components/valuation/RelativeValuationBlocks';
import { useTickerQuote } from '../src/hooks/useTickerQuote';
import { extractQuote } from '../src/utils/tickerData';
import { valuationBandsView } from '../src/utils/valuation';
import fixture from '../scripts/fixtures/bands_capitalisation_2026_12_05.json';

vi.mock('../src/hooks/useTickerQuote', () => ({ useTickerQuote: vi.fn() }));

const TITRE = 'Les deux capitalisations';
const PRORATA =
  'La moyenne d’un exercice ne compte les actions émises en cours d’année qu’au prorata.';

const view = (symbol) => valuationBandsView(fixture[symbol].bands.body);
const quote = (symbol) => ({ data: extractQuote(fixture[symbol].quote.body), isError: false });

const mount = (symbol, v = view(symbol)) =>
  render(<ValuationBandsBlock view={v} symbol={symbol} />);

const bloc = () => screen.getByTestId('bandes-capitalisations').textContent.replace(/\s/g, ' ');

beforeEach(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  useTickerQuote.mockReset();
});
afterEach(cleanup);

describe('F72 — deux capitalisations dans la vue Bandes', () => {
  it('NAVN : les deux montants servis, chacun avec sa source et sa date', () => {
    useTickerQuote.mockReturnValue(quote('NAVN'));
    mount('NAVN');
    const texte = bloc();
    expect(screen.getByText(TITRE)).toBeTruthy();
    expect(texte).toContain('2,91 Md');
    expect(texte).toContain('97,80 M');
    expect(texte).toContain('02/04/2026');
    expect(texte).toContain('7,74 Md');
    expect(texte).toContain('yfinance');
    expect(texte).toContain('04/12/2026 à 21:00 UTC');
    expect(texte).toContain(PRORATA);
    expect(useTickerQuote).toHaveBeenCalledWith('NAVN');
  });

  it('TTAN : même base, montants de TTAN', () => {
    useTickerQuote.mockReturnValue(quote('TTAN'));
    mount('TTAN');
    expect(bloc()).toContain('7,12 Md');
    expect(bloc()).toContain('7,50 Md');
  });

  it('aucun rapport ni écart n’est calculé', () => {
    useTickerQuote.mockReturnValue(quote('NAVN'));
    mount('NAVN');
    expect(bloc()).not.toMatch(/%|×|écart|fois/);
  });

  it('AAPL (actions à la clôture) : pas de bloc, et la cotation n’est pas lue', () => {
    mount('AAPL');
    expect(screen.queryByTestId('bandes-capitalisations')).toBeNull();
    expect(useTickerQuote).not.toHaveBeenCalled();
  });

  it.each([
    [{ isLoading: true }, 'lecture de la cotation en cours'],
    [{ isError: true }, 'cotation non lue'],
    [{ data: null }, 'la source de la cotation n’a rien rendu'],
    [{ data: { marketCap: null, source: 'yfinance' } }, 'capitalisation non servie par la cotation'],
  ])('cotation absente : un tiret et sa raison (%o)', (state, raison) => {
    useTickerQuote.mockReturnValue(state);
    mount('NAVN');
    expect(bloc()).toContain(`— ${raison}`);
    expect(bloc()).toContain('2,91 Md');
  });

  it('une cotation sans heure le dit, sans date inventée', () => {
    useTickerQuote.mockReturnValue({ data: { marketCap: 7742003712, source: 'fmp', pricedAt: null } });
    mount('NAVN');
    expect(bloc()).toContain('heure du cours non servie');
  });

  it('capitalisation des multiples absente : un tiret et la raison servie', () => {
    useTickerQuote.mockReturnValue(quote('NAVN'));
    mount('NAVN', { ...view('NAVN'), currentMarketValue: null, currentReason: 'raison servie' });
    expect(bloc()).toContain('— raison servie');
  });
});
