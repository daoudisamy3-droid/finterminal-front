/**
 * F180 — une matière première en détail, au clic sur le nom d'une carte.
 * F181 — les cinq contrats rouverts (back R89-3d, `#1504`) et leurs mentions.
 * Fixtures des vraies routes : `gen_commodity_detail_2026_12_30.py` (détail,
 * Yahoo et Banque mondiale, après R89-3d) et
 * `gen_commodities_contrat_2026_12_06.py` (la liste `/markets/commodities`).
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import CommoditiesTab from '../src/components/markets/commodities/CommoditiesTab';
import {
  fetchMarketsCommodities,
  fetchMarketsCommoditiesPerformance,
  fetchMarketsCommodityDetail,
  fetchPortfolioMacroContext,
} from '../src/lib/api';
import {
  commodityCode,
  commodityDetailView,
  noTradeView,
  referenceNumber,
  roundTripsView,
} from '../src/utils/commodityDetail';
import detail from '../scripts/fixtures/commodity_detail_2026_12_30.json';
import liste from '../scripts/fixtures/commodities_contrat_2026_12_06.json';
import badges from '../scripts/fixtures/commodity_badges_2027_01_01.json';

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMarketsCommodities: vi.fn(),
  fetchMarketsCommoditiesPerformance: vi.fn(),
  fetchMarketsCommodityDetail: vi.fn(),
  fetchPortfolioMacroContext: vi.fn(),
}));

// jsdom n'a pas de ResizeObserver ; recharts en pose un sur son conteneur.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Code envoyé par l'écran → cas de la fixture.
const CAS = {
  BRENT: 'BZ=F',
  WHEAT: 'ZW=F',
  WTI: 'CL=F',
  NATGAS: 'NG=F',
  GOLD: 'GC=F',
  PLATINUM: 'PL=F',
  COPPER: 'SANS_YAHOO',
  CORN: 'SANS_RIEN',
};

function Address() {
  return <output data-testid="adresse">{useLocation().search}</output>;
}

function open(address = '/marches/matieres') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        <CommoditiesTab />
        <Address />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  fetchMarketsCommodities.mockResolvedValue(liste.commodities.body);
  fetchMarketsCommoditiesPerformance.mockResolvedValue(badges.performance);
  fetchMarketsCommodityDetail.mockImplementation(async (code) => detail[CAS[code]]);
  fetchPortfolioMacroContext.mockRejectedValue(new Error('hors sujet'));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('F180 — la vue, sur la réponse de la vraie route', () => {
  it('Brent : vue quotidienne servie, base et contrat nommés', () => {
    const view = commodityDetailView(detail['BZ=F']);
    expect(view.state).toBe('ready');
    expect(view.name).toBe('Pétrole Brent');
    expect(view.contract).toBe('Brent, ICE');
    expect(view.firstSession).toBe('30/07/2007');
    expect(view.basis).toBe(detail['BZ=F'].data.basis);
    expect(view.basis).toContain('changements d\'échéance sans raccord');
    expect(view.drawdown.max).toBe('-86,77 %');
    expect(view.drawdown.peak).toBe('03/07/2008');
    expect(view.drawdown.trough).toBe('21/04/2020');
    expect(view.drawdown.recovery).toBe('niveau d’avant la baisse pas encore retrouvé');
    expect(view.level.line).toContain('source Yahoo Finance · une valeur par mois');
  });

  it('rendements glissants : « en baisse » se compte sur tous les mois servis', () => {
    const ten = commodityDetailView(detail['BZ=F']).rolling.find((r) => r.key === '10y');
    const served = detail['BZ=F'].data.rolling_returns['10y'];
    expect(ten.n).toBe(served.months_computed);
    expect(ten.points).toHaveLength(served.n);
    expect(commodityDetailView(detail['BZ=F']).rollingSampled).toBe(true);
  });

  it('la référence de la Banque mondiale : un niveau dans son unité, à part', () => {
    const ref = commodityDetailView(detail['BZ=F']).reference;
    expect(ref.available).toBe(true);
    expect(ref.unit).toBe('($/bbl)');
    expect(ref.vintage).toBe('December 02, 2026');
    expect(ref.line).toContain('depuis 01/1960 · source Banque mondiale · une valeur par mois');
    expect(ref.points).toHaveLength(803);
    expect(ref.price).toBeNull();
    // Aucun rendement, aucune baisse : seulement des niveaux.
    expect(Object.keys(detail['BZ=F'].data.reference_monthly_level)).not.toContain('drawdown');
    expect(referenceNumber(1.6)).toBe('1,60');
    expect(referenceNumber(9000)).toBe('9\u202f000');
    expect(referenceNumber(null)).toBe('—');
  });

  it('blé : « Chicago » dans la base, et le prix à l’export dit comme un AUTRE prix', () => {
    const view = commodityDetailView(detail['ZW=F']);
    expect(view.basis).toContain('contrat à terme de Chicago');
    expect(view.reference.price).toContain('prix à l\'export (golfe du Mexique)');
    expect(view.reference.unit).toBe('($/mt)');
  });

  it('F181 — les cinq refus sont tombés : WTI, gaz, or et platine ont leur vue quotidienne', () => {
    for (const sym of ['CL=F', 'NG=F', 'GC=F', 'PL=F']) {
      const view = commodityDetailView(detail[sym]);
      expect(view.state).toBe('ready');
      expect(view.level.points.length).toBeGreaterThan(0);
      expect(detail[sym].data).not.toHaveProperty('refusal');
    }
    // Un code de refus encore servi par un back d'avant R89-3d : gardé tel quel.
    const old = structuredClone(detail['CL=F']);
    old.data = { ...old.data, detail_unavailable_reason: 'refused_by_measure' };
    const v = commodityDetailView(old);
    expect(v.state).toBe('reference');
    expect(v.reasonLabel).toBeNull();
    expect(v.reason).toBe('refused_by_measure');
  });

  it('F181 — WTI : l’aller-retour du 22/09/2008 qualifié fin d’échéance, la clôture négative nommée', () => {
    const wti = commodityDetailView(detail['CL=F']);
    expect(wti.roundTrips.threshold).toBe('15');
    expect(wti.roundTrips.events).toHaveLength(1);
    const [e] = wti.roundTrips.events;
    expect(e.date).toBe('22/09/2008');
    expect(e.move).toBe('+15,66 %');
    expect(e.next).toBe('-11,83 %');
    expect(e.expiry.qualification).toBe('fin d\'échéance');
    expect(e.expiry.rule).toContain('règle 200102.F');
    expect(e.note).toBeNull();
    expect(wti.nonPositive.sessions).toEqual([{ date: '20/04/2020', close: '-37,63' }]);
    expect(wti.nonPositive.rule).toContain('pire baisse se calculent sans elle');
    expect(wti.noTrade).toBeNull();
  });

  it('F181 — gaz : « fin d’échéance » seulement là où le règlement la place, la note servie sinon', () => {
    const { events } = roundTripsView(detail['NG=F'].data.round_trips);
    expect(events.map((e) => e.date)).toEqual(['14/11/2018', '27/01/2022', '02/02/2022']);
    expect(events.map((e) => Boolean(e.expiry))).toEqual([false, true, false]);
    expect(events[0].note).toContain('non qualifié');
    expect(events[2].note).toBe(detail['NG=F'].data.round_trips.events[2].note);
    // Brent : liste servie vide = une mesure.
    expect(commodityDetailView(detail['BZ=F']).roundTrips.events).toEqual([]);
    expect(commodityDetailView(detail['BZ=F']).nonPositive).toBeNull();
  });

  it('F181 — or et platine : la part de séances sans échange par année, servie telle quelle', () => {
    const or = commodityDetailView(detail['GC=F']).noTrade;
    expect(or.reason).toBeNull();
    expect(or.years[0]).toEqual({ year: 2000, flat: '44', sessions: '84', share: '52,38 %' });
    expect(or.measured).toContain('GLD');
    expect(or.definition).toContain('pas un refus');
    const pl = commodityDetailView(detail['PL=F']);
    expect(pl.noTrade.years[0].share).toBe('0,00 %');
    expect(pl.missingMonths).toHaveLength(27);
    expect(pl.missingMonths[0]).toBe('02/2002');
    expect(pl.roundTrips.events[0].date).toBe('25/04/2000');
    expect(pl.roundTrips.events[0].expiry).toBeNull();
    // Le gaz n'est pas un métal : rien de servi, rien d'affiché.
    expect(commodityDetailView(detail['NG=F']).noTrade).toBeNull();
    // Sans ouverture ni extrêmes : la raison, jamais une part à zéro.
    const sans = noTradeView({ ...detail['GC=F'].data.no_trade_sessions, by_year: [], unavailable_reason: 'ohlc_missing' });
    expect(sans.years).toEqual([]);
    expect(sans.reasonLabel).toContain('pas comptée');
  });

  it('Yahoo muet : la raison, et la référence seule', () => {
    const view = commodityDetailView(detail.SANS_YAHOO);
    expect(view.state).toBe('reference');
    expect(view.reasonLabel).toContain('pas configuré');
    expect(view.reference.available).toBe(true);
  });

  it('rien de servi : les deux raisons, jamais un zéro', () => {
    const view = commodityDetailView(detail.SANS_RIEN);
    expect(view.state).toBe('none');
    expect(view.reasonLabel).toContain('pas configuré');
    expect(view.referenceReasonLabel).toContain('pas active');
    expect(commodityDetailView(undefined, { isError: true }).state).toBe('failed');
    expect(commodityDetailView(undefined, { isLoading: true }).state).toBe('pending');
  });

  it('référence absente dans une réponse servie : sa raison, même inconnue', () => {
    const body = structuredClone(detail['BZ=F']);
    body.data.reference_monthly_level = { key: 'crude_oil_brent', unavailable_reason: 'series_missing' };
    expect(commodityDetailView(body).reference.reasonLabel).toContain('ne contient pas cette série');
    body.data.reference_monthly_level.unavailable_reason = 'code_neuf';
    const ref = commodityDetailView(body).reference;
    expect(ref.reasonLabel).toBeNull();
    expect(ref.reason).toBe('code_neuf');
  });

  it('seuls les neuf noms de la liste partent au back', () => {
    expect(commodityCode('BRENT')).toBe('BRENT');
    expect(commodityCode('COCOA')).toBeNull();
    expect(commodityCode('toString')).toBeNull();
    expect(commodityCode(null)).toBeNull();
    expect(detail.HORS_PANNEAU.detail.error).toBe('unknown_commodity');
  });
});

describe('F180 — l’onglet Matières premières', () => {
  it('rien n’est lu avant le clic ; un clic ouvre le détail et écrit l’adresse', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: /^Énergie/ }));
    const brent = await screen.findByRole('button', { name: 'Pétrole Brent' });
    expect(fetchMarketsCommodityDetail).not.toHaveBeenCalled();
    fireEvent.click(brent);
    expect(await screen.findByText(/Pire baisse/)).toBeTruthy();
    expect(screen.getByText(/Base : contrat à terme le plus proche, changements d’échéance sans raccord|Base : contrat à terme le plus proche, changements d'échéance sans raccord/)).toBeTruthy();
    expect(screen.getByText(/Référence mensuelle de la Banque mondiale — Crude oil, Brent \(\$\/bbl\)/)).toBeTruthy();
    expect(fetchMarketsCommodityDetail).toHaveBeenCalledTimes(1);
    expect(fetchMarketsCommodityDetail).toHaveBeenCalledWith('BRENT');
    expect(screen.getByTestId('adresse').textContent).toBe('?matiere=BRENT');
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByText(/Pire baisse/)).toBeNull();
    expect(screen.getByTestId('adresse').textContent).toBe('');
  });

  it('un lien rouvre le contrat ; un nom hors de la liste ne part pas au back', async () => {
    open('/marches/matieres?matiere=WHEAT');
    expect(await screen.findByText(/Prix à l'export \(golfe du Mexique\)/)).toBeTruthy();
    cleanup();
    fetchMarketsCommodityDetail.mockClear();
    open('/marches/matieres?matiere=COCOA');
    await screen.findByRole('button', { name: /^Énergie/ });
    expect(fetchMarketsCommodityDetail).not.toHaveBeenCalled();
  });

  it('F181 — WTI : la courbe, l’aller-retour qualifié et la clôture négative sous la courbe', async () => {
    open('/marches/matieres?matiere=WTI');
    const section = await screen.findByRole('region', { name: 'Détail de Pétrole WTI' });
    await screen.findByText(/Pire baisse/);
    expect(screen.queryByText('Pas de vue quotidienne pour ce contrat')).toBeNull();
    expect(screen.getByText('Séances nommées par la mesure')).toBeTruthy();
    expect(screen.getByText('Allers-retours au-delà de 15 %')).toBeTruthy();
    expect(section.textContent).toMatch(/22\/09\/2008 : \+15,66 %, puis -11,83 % la séance suivante — fin d'échéance \(CME, chapitre 200/);
    expect(section.textContent).toMatch(/20\/04\/2020 : clôture à -37,63/);
    expect(screen.queryByText('Séances sans échange, par année')).toBeNull();
    expect(screen.getByText(/Référence mensuelle de la Banque mondiale — Crude oil, WTI/)).toBeTruthy();
    expect(section.textContent).not.toMatch(/\b(erreur|anomalie|cher|bulle|acheter|vendre|favorable)\b/i);
  });

  it('F181 — platine : séances sans échange (définition en infobulle), mois manquants, note servie', async () => {
    open('/marches/matieres?matiere=PLATINUM');
    const section = await screen.findByRole('region', { name: 'Détail de Platine' });
    await screen.findByText(/Pire baisse/);
    const titre = screen.getByText('Séances sans échange, par année');
    expect(titre.getAttribute('title')).toContain(detail['PL=F'].data.no_trade_sessions.definition);
    expect(titre.getAttribute('title')).toContain('PPLT');
    expect(screen.getByText(/Une information, pas un refus/)).toBeTruthy();
    expect(section.textContent).toMatch(/Mois sans rendement : 02\/2002, 03\/2002/);
    expect(section.textContent).toContain(detail['PL=F'].data.round_trips.events[0].note);
    expect(section.textContent).not.toMatch(/fin d'échéance/);
  });

  it('F181 — Brent : « aucun » aller-retour est dit, aucune clôture négative inventée', async () => {
    open('/marches/matieres?matiere=BRENT');
    await screen.findByText(/Pire baisse/);
    expect(screen.getByText('Aucun sur la série servie.')).toBeTruthy();
    expect(screen.queryByText('Clôtures nulles ou négatives')).toBeNull();
  });

  it('blé et maïs : jamais « le prix du blé », aucun mot de jugement', async () => {
    open('/marches/matieres?matiere=WHEAT');
    const section = await screen.findByRole('region', { name: 'Détail de Blé' });
    await screen.findByText(/Pire baisse/);
    expect(section.textContent).not.toMatch(/le prix du blé/i);
    expect(section.textContent).not.toMatch(/\b(cher|bon marché|surchauffe|bulle|opportunité|acheter|vendre|favorable)\b/i);
  });

  it('rien de servi : les deux raisons, rien d’autre', async () => {
    open('/marches/matieres?matiere=CORN');
    expect(await screen.findByText(/aucune séance n’a été lue/)).toBeTruthy();
    expect(screen.getByText(/Référence mensuelle : La lecture du classeur/)).toBeTruthy();
    expect(screen.queryByText(/Pire baisse/)).toBeNull();
  });
});
