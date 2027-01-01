// F3-e : le bandeau défilant (tâche 5 du lot 3 du labo, Review Focus 2).
// Les corps viennent des VRAIES routes du back (`gen_markets_tape_2026_11_23.py`) ;
// seul le réseau est simulé ici (`vi.mock` de `lib/api`).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMarketsIndices: vi.fn(),
  fetchMarketsForex: vi.fn(),
  fetchMarketsCommodities: vi.fn(),
}));

import * as api from '../src/lib/api';
import TAPE from '../scripts/fixtures/markets_tape_2026_11_23.json';
import TickerTape, { TickerTapeView } from '../src/components/shell/TickerTape';
import { priceDecimals, priceMoment, tapeItems, tapeTitle, toneOf } from '../src/utils/tickerTape';
import { SHELL } from '../src/navigation/manifest';

const body = (k) => TAPE[k].body;

const mount = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TickerTape />
    </QueryClientProvider>
  );

beforeEach(() => {
  api.fetchMarketsIndices.mockResolvedValue(body('indices'));
  api.fetchMarketsForex.mockResolvedValue(body('forex'));
  api.fetchMarketsCommodities.mockResolvedValue(body('commodities'));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('la fixture sort des vraies routes', () => {
  it('trois corps yfinance en 200, trois corps sans source', () => {
    for (const k of ['indices', 'forex', 'commodities']) {
      expect(TAPE[k].http_status).toBe(200);
      expect(body(k).source).toBe('yfinance');
      expect(body(`${k}_none`)).toEqual({ source: 'none', data: {} });
    }
    expect(Object.keys(body('indices').data)).toHaveLength(13);
    expect(Object.keys(body('forex').data)).toHaveLength(10);
    expect(Object.keys(body('commodities').data)).toHaveLength(9);
  });
});

describe('tapeItems', () => {
  const all = tapeItems({ indices: body('indices').data, forex: body('forex').data, commodities: body('commodities').data });

  it('indices, change puis matières, chacun dans l’ordre servi : 32 éléments, chacun libellé', () => {
    expect(all).toHaveLength(32);
    expect(all.map((i) => i.group)).toEqual([...Array(13).fill('indices'), ...Array(10).fill('forex'), ...Array(9).fill('commodities')]);
    expect(all.slice(0, 13).map((i) => i.key)).toEqual(Object.keys(body('indices').data).map((k) => `indices:${k}`));
    expect(all.slice(23).map((i) => i.key)).toEqual(Object.keys(body('commodities').data).map((k) => `commodities:${k}`));
  });

  it('libellés par les tables de Marchés, paire de change gardée telle quelle', () => {
    const byKey = Object.fromEntries(all.map((i) => [i.key, i]));
    expect(byKey['indices:SP500'].label).toBe('S&P 500');
    expect(byKey['commodities:GOLD'].label).toBe('Or');
    expect(byKey['forex:EUR/USD'].label).toBe('EUR/USD');
    expect(byKey['indices:SP500'].price).toBe(body('indices').data.SP500.price);
    expect(byKey['indices:SP500'].pct).toBe(body('indices').data.SP500.percent_change);
    expect(byKey['commodities:WHEAT'].currency).toBe('USX');
  });

  it('une clé sans libellé, une entrée nulle ou sans cours ne sont pas affichées', () => {
    const items = tapeItems({
      indices: { ...body('indices').data, FOO: { price: 1, percent_change: 1 }, DAX: null },
      forex: { 'EUR/USD': { ...body('forex').data['EUR/USD'], price: null }, eurusd: { price: 1 } },
      commodities: { GOLD: { ...body('commodities').data.GOLD, percent_change: null } },
    });
    expect(items.map((i) => i.key)).not.toContain('indices:FOO');
    expect(items.map((i) => i.key)).not.toContain('indices:DAX');
    expect(items.filter((i) => i.group === 'forex')).toHaveLength(0);
    expect(items.find((i) => i.key === 'commodities:GOLD').pct).toBeNull();
  });

  it('une route en panne (undefined) ou sans source (data vide) n’enlève que sa part', () => {
    expect(tapeItems({ indices: body('indices').data, forex: undefined, commodities: body('commodities_none').data })).toHaveLength(13);
    expect(tapeItems({ indices: body('indices_none').data, forex: body('forex_none').data, commodities: body('commodities_none').data })).toEqual([]);
    expect(tapeItems()).toEqual([]);
  });

  it('teinte et décimales', () => {
    expect([toneOf(1.2), toneOf(-0.4), toneOf(0), toneOf(null), toneOf(undefined)]).toEqual(['up', 'down', 'flat', 'flat', 'flat']);
    expect(priceDecimals({ group: 'forex' })).toBe(4);
    expect(priceDecimals({ group: 'indices' })).toBe(2);
  });
});

describe('TickerTapeView', () => {
  const items = tapeItems({ indices: body('indices').data, forex: body('forex').data, commodities: body('commodities').data });

  it('aucun élément : rien n’est rendu (jamais une bande vide qui défile)', () => {
    const { container } = render(<TickerTapeView items={[]} />);
    expect(container.innerHTML).toBe('');
  });

  it('deux copies de la liste, la seconde cachée aux lecteurs d’écran', () => {
    const { container } = render(<TickerTapeView items={items} />);
    const lists = container.querySelectorAll('ul.ft-tape-list');
    expect(lists).toHaveLength(2);
    expect(lists[0].getAttribute('aria-hidden')).toBeNull();
    expect(lists[1].getAttribute('aria-hidden')).toBe('true');
    expect(lists[0].querySelectorAll('li')).toHaveLength(32);
  });

  it('cours et variation au format français, teinte par le signe', () => {
    const { container } = render(<TickerTapeView items={items} />);
    const first = container.querySelector('ul.ft-tape-list li');
    expect(first.textContent).toContain('S&P 500');
    expect(first.textContent).toContain('6 910,39');
    expect(first.querySelector('[data-tone]').getAttribute('data-tone')).toBe('down');
    expect(first.querySelector('[data-tone]').textContent).toBe('-3,70 %');
    expect(first.getAttribute('title')).toBe(['S&P 500', 'cours en USD', priceMoment(items[0]) ?? 'date du cours non servie', 'variation depuis la clôture précédente'].join(' · '));
    expect(first.getAttribute('data-stale')).toBeNull();
    const eur = [...container.querySelectorAll('ul.ft-tape-list')[0].querySelectorAll('li')].find((li) => li.textContent.startsWith('EUR/USD'));
    expect(eur.textContent).toContain('1,0982');
    expect(eur.querySelector('[data-tone]').getAttribute('data-tone')).toBe('up');
  });

  it('variation absente : « — » et teinte neutre', () => {
    const { container } = render(<TickerTapeView items={[{ key: 'x', group: 'indices', label: 'CAC 40', price: 7927.75, pct: null, currency: null }]} />);
    const pct = container.querySelector('[data-tone]');
    expect(pct.getAttribute('data-tone')).toBe('flat');
    expect(pct.textContent).toBe('—');
    expect(container.querySelector('li').getAttribute('title')).toContain('devise non servie');
  });

  it('le bouton met en pause et relance', () => {
    const { container } = render(<TickerTapeView items={items} />);
    const button = screen.getByRole('button', { name: 'Mettre en pause le bandeau' });
    expect(button.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(button);
    const again = screen.getByRole('button', { name: 'Relancer le bandeau' });
    expect(again.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('.ft-tape').getAttribute('data-paused')).toBe('true');
  });
});

describe('TickerTape (les trois routes)', () => {
  it('les trois répondent : 32 éléments', async () => {
    const { container } = mount();
    await waitFor(() => expect(container.querySelectorAll('ul.ft-tape-list')[0]?.querySelectorAll('li')).toHaveLength(32));
    expect(api.fetchMarketsIndices).toHaveBeenCalledTimes(1);
  });

  it('le change en panne : indices et matières défilent quand même', async () => {
    api.fetchMarketsForex.mockRejectedValue(new Error('Network Error'));
    const { container } = mount();
    await waitFor(() => expect(container.querySelectorAll('ul.ft-tape-list')[0]?.querySelectorAll('li')).toHaveLength(22));
    expect(container.textContent).not.toContain('EUR/USD');
  });

  it('les trois sans source : aucun bandeau', async () => {
    api.fetchMarketsIndices.mockResolvedValue(body('indices_none'));
    api.fetchMarketsForex.mockResolvedValue(body('forex_none'));
    api.fetchMarketsCommodities.mockResolvedValue(body('commodities_none'));
    const { container } = mount();
    await waitFor(() => expect(api.fetchMarketsCommodities).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(container.innerHTML).toBe('');
  });
});

describe('déclarations', () => {
  it('la coquille déclare les trois routes lues par le bandeau', () => {
    const paths = SHELL.backRoutes.map((r) => r.path ?? r);
    for (const p of ['/api/v1/markets/indices', '/api/v1/markets/forex', '/api/v1/markets/commodities']) {
      expect(JSON.stringify(paths)).toContain(p);
    }
  });

  it('les jetons du bandeau sont identiques dans les deux thèmes, et l’animation respecte la réduction des mouvements', () => {
    const root = resolve(__dirname, '..');
    const css = readFileSync(resolve(root, 'src/theme/tokens.css'), 'utf8');
    const block = (sel) => {
      const i = css.indexOf(sel);
      return css.slice(css.indexOf('{', i), css.indexOf('}', i));
    };
    const val = (blk, name) => (blk.match(new RegExp(`${name}\\s*:\\s*([^;]+);`)) || [])[1]?.trim();
    const dark = block(':root, :root[data-theme="dark"]');
    const light = block(':root[data-theme="light"]');
    for (const name of ['--ft-tape-bg', '--ft-tape-text', '--ft-tape-muted', '--ft-tape-up', '--ft-tape-down']) {
      expect(val(dark, name)).toBeTruthy();
      expect(val(light, name)).toBe(val(dark, name));
    }
    const idx = readFileSync(resolve(root, 'src/index.css'), 'utf8');
    expect(idx).toMatch(/@keyframes ft-tape/);
    expect(idx).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.ft-tape-track\s*\{\s*animation: none;/);
    expect(idx).toMatch(/\.ft-tape\[data-paused="true"\] \.ft-tape-track/);
    expect(idx).toMatch(/\.ft-tape:focus-within \.ft-tape-track/);
  });
});

describe('copie ancienne servie pendant la mise à jour (PERF, route `stale: true`)', () => {
  it('la date du cours se lit dans l’info-bulle, heure UTC si servie', () => {
    expect(priceMoment({ priceTime: '2026-12-31T21:00:05Z', priceDate: '2026-12-31' })).toBe('cours du 31/12/2026 à 21:00 UTC');
    expect(priceMoment({ priceTime: null, priceDate: '2026-12-31' })).toBe('cours du 31/12/2026');
    expect(priceMoment({ priceTime: null, priceDate: null })).toBeNull();
  });

  it('seule la route marquée `stale` est atténuée et nommée', () => {
    const items = tapeItems({
      indices: body('indices').data, forex: body('forex').data, commodities: body('commodities').data,
      stale: { forex: true },
    });
    expect(items.filter((i) => i.stale).map((i) => i.group)).toEqual(Array(10).fill('forex'));
    const eur = items.find((i) => i.key === 'forex:EUR/USD');
    expect(tapeTitle(eur)).toContain('dernière copie affichée, mise à jour en cours');
    const { container } = render(<TickerTapeView items={items} />);
    const lis = [...container.querySelectorAll('ul.ft-tape-list')[0].querySelectorAll('li')];
    expect(lis.filter((li) => li.getAttribute('data-stale') === 'true')).toHaveLength(10);
    expect(lis.find((li) => li.textContent.startsWith('EUR/USD')).className).toContain('opacity-60');
  });
});
