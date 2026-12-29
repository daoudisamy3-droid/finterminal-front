// F171, lot 5 (audit d'affichage du 25/12, constats Z2-7, Z2-11, Z2-12, Z3-7, Z6-10).
// Corps servis :
// - `ttm_2026_10_04.json` (vraie route, TSCO.L et AAPL) ;
// - `watchlist_metrics_raisons_2026_12_29.json` : vraie route sur NVO et EOG
//   (`NOMINAL`), et lignes du vrai `build_row` dont le GARCH sort du vrai
//   `fit_garch` sur des rendements construits (`GARCH`) — cf. son générateur ;
// - `research_signals_2026_12_12.json` (vraie route). Le jeu servi n'a aucun champ
//   vide aujourd'hui (relu au MCP le 29/12) : la clé « (non renseigné) » que le
//   décompte du back écrirait est AJOUTÉE à un corps réel, et dite ici ;
// - `ligne_non_valorisee_2026_12_07.json` (vraie route, NVDA non valorisée).
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import TTM from '../scripts/fixtures/ttm_2026_10_04.json';
import WM from '../scripts/fixtures/watchlist_metrics_raisons_2026_12_29.json';
import RS from '../scripts/fixtures/research_signals_2026_12_12.json';
import UNVALUED from '../scripts/fixtures/ligne_non_valorisee_2026_12_07.json';
import { conceptRows, extractTtm } from '../src/utils/tickerTtm.js';
import { metricsRow, metricWhy } from '../src/utils/watchlistMetrics.js';
import { WATCHLIST_COLUMNS } from '../src/utils/watchlist.js';
import { listView, RS_UNFILLED } from '../src/utils/researchSignals.js';
import { railPositionTitle } from '../src/utils/unvaluedLine.js';
import { UNVALUED_REASONS } from '../src/components/portfolio/labels.js';

const state = vi.hoisted(() => ({ list: null }));
vi.mock('../src/lib/api', () => ({
  fetchResearchSignals: vi.fn(() => Promise.resolve(state.list)),
  fetchResearchSignal: vi.fn(() => Promise.resolve(null)),
}));
const { default: ResearchSignalsSection } = await import('../src/components/tools/ResearchSignalsSection');

afterEach(cleanup);

const ttm = (symbol) => extractTtm(structuredClone(TTM[symbol].body));

describe('Z2-7 — TTM : l’exercice clos s’écrit en français', () => {
  it('« Identique au dernier exercice clos » porte une date française (TSCO.L)', () => {
    const lines = new Set(
      conceptRows(ttm('TSCO.L')).filter((r) => r.equalsLastAnnual === true).map((r) => r.annualLine)
    );
    expect([...lines]).toEqual(['Identique au dernier exercice clos (28 février 2026) : le TTM n’apporte rien de plus']);
  });

  it('« Dernier exercice clos » aussi, jamais « 2025-09-30 » (AAPL)', () => {
    const row = conceptRows(ttm('AAPL')).find((r) => r.key === 'revenues');
    expect(row.annualLine).toBe('Dernier exercice clos : 30 septembre 2025');
    expect(row.annualLine).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it('sans date servie, aucune parenthèse vide ni « null »', () => {
    const body = ttm('TSCO.L');
    const key = Object.keys(body.concepts).find((k) => body.concepts[k].equals_last_annual === true);
    body.concepts[key].last_annual_end = null;
    const row = conceptRows(body).find((r) => r.key === key);
    expect(row.annualLine).toBe('Identique au dernier exercice clos : le TTM n’apporte rien de plus');
  });
});

describe('Z2-11 — Liste suivie : la raison servie est dite', () => {
  const bySymbol = Object.fromEntries(
    [...WM.NOMINAL.items, ...WM.GARCH].map((item) => [item.symbol, metricsRow(item)])
  );

  it('le PER de NVO, retiré pour devises mêlées, dit pourquoi', () => {
    expect(WM.NOMINAL.items.find((i) => i.symbol === 'NVO').pe_ratio_unavailable_reason).toBe(
      'quote_and_financial_currency_differ'
    );
    expect(bySymbol.NVO.peRatio.why).toBe(
      'indisponible : non calculé : le cours et les comptes sont dans deux devises différentes'
    );
  });

  it('un GARCH qui n’a pas convergé, ou dégénéré, le dit', () => {
    expect(bySymbol.CONSTANTE.volatility.why).toBe('indisponible : le modèle GARCH n’a pas convergé');
    expect(bySymbol.INFINIE.volatility.why).toBe(
      'indisponible : ajustement GARCH dégénéré (paramètres hors des bornes admissibles)'
    );
  });

  it('EOG, servi, n’a aucune raison', () => {
    expect(bySymbol.EOG.peRatio.why).toBeNull();
    expect(bySymbol.EOG.volatility.why).toBeNull();
  });

  it('un code servi mais inconnu n’est pas « raison non servie », et ne s’affiche pas brut', () => {
    expect(metricWhy('code_futur')).toBe('raison servie, non traduite ici');
    expect(metricWhy(null)).toBe('raison non servie');
    expect(metricWhy('fit_failed')).toBe('l’ajustement GARCH n’a pas abouti');
  });
});

describe('Z2-12 — Signaux : « (non renseigné) » n’est pas un filtre', () => {
  const body = structuredClone(RS.first);
  // Clé AJOUTÉE : c'est l'écriture de `summarise` du back pour un champ vide.
  body.data.summary.by_economic_category[RS_UNFILLED] = 3;

  it('la clé sort des choix, son décompte est gardé à part', () => {
    const view = listView(body);
    expect(view.options.categories).not.toContain(RS_UNFILLED);
    expect(view.options.categories.length).toBe(
      Object.keys(RS.first.data.summary.by_economic_category).length
    );
    expect(view.unfilled.categories).toBe(3);
    expect(view.unfilled.kinds).toBeNull();
  });

  it('le menu la montre grisée avec son compte, jamais choisissable', async () => {
    state.list = body;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/outils/signaux']}>
          <ResearchSignalsSection />
        </MemoryRouter>
      </QueryClientProvider>
    );
    const select = await screen.findByRole('combobox', { name: 'Catégorie économique' });
    const option = [...select.options].find((o) => o.value === RS_UNFILLED);
    expect(option.disabled).toBe(true);
    expect(option.textContent).toBe('Non renseigné : 3 signaux (non filtrable)');
    // Le corps réel n'en a pas : aucun choix grisé ailleurs.
    const kinds = screen.getByRole('combobox', { name: 'Type' });
    expect([...kinds.options].some((o) => o.disabled)).toBe(false);
  });
});

describe('Z3-7 — Liste suivie : la clôture ne se trie pas', () => {
  it('Clôture et Bande 52 sem. n’ont pas de tri ; les variations en gardent un', () => {
    const sortable = Object.fromEntries(WATCHLIST_COLUMNS.map((c) => [c.key, Boolean(c.sortKey)]));
    expect(sortable.lastClose).toBe(false);
    expect(sortable.band52w).toBe(false);
    expect(sortable.change1y).toBe(true);
    expect(sortable.position52w).toBe(true);
  });
});

describe('Z6-10 — Rail Univers : la position non valorisée dit pourquoi', () => {
  const rows = UNVALUED.price.summary.body.open_positions;
  const nvda = rows.find((p) => p.ticker === 'NVDA');
  const aixa = rows.find((p) => p.ticker === 'AIXA.DE');

  it('NVDA (cours non servi) porte sa raison dans l’infobulle', () => {
    expect(nvda.capital_pnl_pct).toBeNull();
    expect(railPositionTitle(nvda, '—')).toBe(
      `Société d'exemple NVDA · cours — · non valorisée : ${UNVALUED_REASONS.price_unavailable.short}`
    );
  });

  it('une ligne valorisée garde son infobulle d’avant', () => {
    expect(railPositionTitle(aixa, '27,94 €')).toBe(
      "Société d'exemple AIXA.DE · cours 27,94 € · plus-value latente sur le prix de revient"
    );
  });
});
