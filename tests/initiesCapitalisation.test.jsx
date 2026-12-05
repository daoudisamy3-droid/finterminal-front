// F75 : sous « Ventes / capitalisation », l'écran dit le montant SERVI, sa source
// et sa date (back D102). Rendu sur le corps de la VRAIE route
// (`scripts/fixtures/insiders_capitalisation_2026_12_05.json`, repli yfinance
// daté) et sur le bloc servi en production
// (`insiders_capitalisation_prod_2026_12_05.json`, FMP sans date).
import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import SmartMoneyTab from '../src/pages/ticker-tabs/SmartMoneyTab';
import { extractInsiderTransactions } from '../src/utils/tickerData';

let insiders;
vi.mock('../src/hooks/useTickerInsiders', () => ({
  useTickerInsiders: () => ({ isLoading: false, isError: false, data: insiders }),
}));
vi.mock('../src/hooks/useTickerProfile', () => ({
  useTickerProfile: () => ({ data: { currency: 'USD' } }),
}));

const read = (name) =>
  JSON.parse(readFileSync(join(__dirname, '..', 'scripts', 'fixtures', name), 'utf8'));
const ROUTE = read('insiders_capitalisation_2026_12_05.json');
const PROD = read('insiders_capitalisation_prod_2026_12_05.json');
const clone = (o) => JSON.parse(JSON.stringify(o));

function renderBody(body) {
  insiders = extractInsiderTransactions(body);
  return render(
    <MemoryRouter initialEntries={['/actions/NAVN']}>
      <Routes>
        <Route path="/actions/:symbol" element={<SmartMoneyTab view="inities" />} />
      </Routes>
    </MemoryRouter>
  );
}
const ratio = () => screen.getByTestId('insider-ratio').textContent;
const cap = () => screen.queryByTestId('insider-market-cap')?.textContent ?? null;

afterEach(cleanup);

describe('Initiés — la capitalisation du rapport de ventes', () => {
  it('production : montant servi, FMP, date non donnée', () => {
    renderBody(PROD.NAVN);
    expect(ratio()).toContain('90,48 points de base (seuil 10)');
    expect(ratio()).not.toContain('bps');
    expect(cap()).toBe('Capitalisation utilisée7,29 Md $Source : profil FMP · date non donnée par la source');
  });

  it('vraie route : repli Yahoo Finance, daté par son cours, heure tranchée dans l’ISO', () => {
    expect(ROUTE.NAVN.data.signal.market_cap_as_of).toBe('2026-12-04T21:00:00+00:00');
    renderBody(ROUTE.NAVN);
    expect(ratio()).toContain('85,24 points de base');
    expect(cap()).toBe('Capitalisation utilisée7,74 Md $Source : Yahoo Finance · cours du 04/12/2026 à 21:00 UTC');
  });

  it('le montant est écrit sous le rapport', () => {
    renderBody(PROD.NAVN);
    const after = screen
      .getByTestId('insider-ratio')
      .compareDocumentPosition(screen.getByTestId('insider-market-cap'));
    expect(after & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('serveur d’avant D102 : le montant seul, ni source ni date inventées', () => {
    const body = clone(PROD.NAVN);
    delete body.data.signal.market_cap_source;
    delete body.data.signal.market_cap_as_of;
    delete body.data.signal.market_cap_as_of_unavailable_reason;
    renderBody(body);
    expect(cap()).toBe('Capitalisation utilisée7,29 Md $');
  });

  it('montant absent : aucune ligne', () => {
    const body = clone(PROD.NAVN);
    delete body.data.signal.market_cap_usd;
    renderBody(body);
    expect(cap()).toBeNull();
  });

  it('source et raison inconnues : le code servi, aucune phrase inventée', () => {
    const body = clone(PROD.NAVN);
    body.data.signal.market_cap_source = 'autre_source';
    body.data.signal.market_cap_as_of_unavailable_reason = 'autre_raison';
    renderBody(body);
    expect(cap()).toBe('Capitalisation utilisée7,29 Md $Source : autre_source · date non servie (autre_raison)');
  });

  it('date sans fuseau UTC : écrite telle que servie', () => {
    const body = clone(ROUTE.NAVN);
    body.data.signal.market_cap_as_of = '2026-12-04T16:00:00-05:00';
    renderBody(body);
    expect(cap()).toContain('cours du 2026-12-04T16:00:00-05:00');
  });
});
