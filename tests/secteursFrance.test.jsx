/**
 * P30 étape 2 — Marchés › Secteurs › France (calcul sur les sociétés cotées).
 *
 * Fixture : `scripts/fixtures/markets_sector_performance_france_2026_12_28.json`,
 * réduite depuis la sortie de la VRAIE route du lot serveur (back #1465,
 * `p30/fixture-france.json`) : la liste entière et le détail de trois secteurs,
 * copiés sans modification. Les cas qu'aucune capture réelle ne produit encore
 * (une performance servie, une note du survivant) sont DÉRIVÉS de ce corps
 * réel par une modification nommée dans le test.
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SectorsPanel } from '../src/pages/MarketsPage';
import { fetchMarketsSectorDetail, fetchMarketsSectorPerformance } from '../src/lib/api';
import { countrySectorView, countrySectorDetailView } from '../src/utils/countrySectors';
import { sectorMarketFromAddress } from '../src/components/markets/sectorPerformance/sectorMarketLabels';
import usPerformance from '../scripts/fixtures/markets_sector_performance_2026_11_20.json';
import FX from '../scripts/fixtures/markets_sector_performance_france_2026_12_28.json';

const { pane } = vi.hoisted(() => ({
  pane: (name) => ({ default: () => <p data-testid="bloc-us">{name}</p> }),
}));
vi.mock('../src/components/discovery/SectorsPane', () => pane('societes'));
vi.mock('../src/components/discovery/SectorFundamentalsPane', () => pane('cadres-sec'));
vi.mock('../src/components/macro/LazySection', () => ({
  default: ({ id, children }) => <div data-testid="bloc-us">{id}{children(false)}</div>,
}));
vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchMarketsSectorPerformance: vi.fn(),
  fetchMarketsSectorDetail: vi.fn(),
}));

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

function Address() {
  return <span data-testid="adresse">{useLocation().search}</span>;
}

function open(address = '/marches/secteurs?marche=france') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        <SectorsPanel />
        <Address />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const address = () => screen.getByTestId('adresse').textContent;
const tiles = () => screen.findAllByRole('button', { name: /^Secteur / });
const LIST = FX.list;
const SECTORS = LIST.data.sectors;
const clone = (o) => JSON.parse(JSON.stringify(o));

beforeEach(() => {
  fetchMarketsSectorPerformance.mockImplementation(async (market) => {
    if (market === undefined) return usPerformance.REEL;
    if (market === 'fr') return LIST;
    throw new Error(`marché inattendu ${market}`);
  });
  fetchMarketsSectorDetail.mockImplementation(async (key, market) => {
    if (market !== 'fr') throw new Error(`marché inattendu ${market}`);
    const body = FX.detail[key];
    if (!body) throw new Error('422');
    return body;
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('P30 France — le marché dans l’adresse', () => {
  it('« france » → la route avec market=fr', () => {
    expect(sectorMarketFromAddress('france').api).toBe('fr');
  });

  it('le bouton France écrit l’adresse, lit market=fr et retire les blocs US', async () => {
    open('/marches/secteurs');
    await screen.findByText('Performance des onze secteurs');
    fireEvent.click(screen.getByRole('button', { name: 'France' }));
    expect(address()).toBe('?marche=france');
    expect(await tiles()).toHaveLength(SECTORS.length);
    expect(fetchMarketsSectorPerformance).toHaveBeenCalledWith('fr');
    expect(screen.queryAllByTestId('bloc-us')).toEqual([]);
    expect(screen.getByText(/ne portent que sur les États-Unis et ne sont pas montrés ici/)).toBeTruthy();
  });

  it('le marché est gardé à l’ouverture d’un secteur et à sa fermeture', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Secteur Énergie' }));
    expect(address()).toBe('?marche=france&secteur=energy');
    expect(fetchMarketsSectorDetail.mock.calls).toEqual([['energy', 'fr']]);
    fireEvent.click(await screen.findByRole('button', { name: 'Fermer' }));
    expect(address()).toBe('?marche=france');
  });

  it('une clé hors de la carte (un fonds US) ne part pas au back', async () => {
    open('/marches/secteurs?marche=france&secteur=XLK');
    await tiles();
    expect(fetchMarketsSectorDetail).not.toHaveBeenCalled();
  });
});

describe('P30 France — la carte, sur la réponse de la vraie route', () => {
  it('chaque case dit sa performance absente, la séance, les sociétés, la première, la méthode, GICS, la devise', async () => {
    open();
    const all = await tiles();
    expect(all).toHaveLength(11);
    for (const row of SECTORS) {
      const text = screen.getByRole('button', { name: `Secteur ${row.sector_label}` }).textContent;
      expect(text).toContain('la capture a commencé le 28/12/2026 ; la performance apparaît dès la deuxième séance capturée');
      expect(text).toContain('séance du 28/12/2026');
      expect(text).toContain(`${row.companies_count} sociétés`);
      expect(text).toContain(row.top_company.name);
      expect(text).toContain('calcul (pondéré par la capitalisation de début de période) · GICS · EUR');
      // Jamais un zéro à la place d'une performance absente.
      expect(text).not.toMatch(/0,00 %/);
    }
    expect(screen.getByRole('status').textContent).toContain('la capture a commencé le 28/12/2026');
    expect(document.body.textContent).toContain(LIST.classification_note);
  });

  it('la première société au-dessus de 50 % est signalée, sans couleur, et seulement elle', async () => {
    open();
    await tiles();
    const list = screen.getByLabelText('Secteurs dominés par une société');
    const flagged = SECTORS.filter((r) => r.top_over_half === true);
    expect(flagged.map((r) => r.sector_key)).toEqual(['materials', 'energy', 'consumer-staples', 'utilities']);
    expect(within(list).getAllByRole('listitem')).toHaveLength(flagged.length);
    expect(list.textContent).toContain('TotalEnergies SE pèse à elle seule 86,76 % de la capitalisation du secteur');
    expect(list.textContent).not.toContain('BNP');
    expect(list.innerHTML).not.toMatch(/semantic-|#[0-9a-f]{3,6}/i);
  });

  it('la règle de rattachement servie, STMicroelectronics et les exclus comptés, dans une note dépliable', async () => {
    open();
    await tiles();
    expect(document.body.textContent).not.toContain('NL0000226223');
    fireEvent.click(screen.getByRole('button', { name: /Quelles sociétés comptent pour ce pays/ }));
    const text = document.body.textContent;
    expect(text).toContain(LIST.attachment.rule);
    expect(text).toContain('Exception nommée (ISIN NL0000226223) : STMicroelectronics N.V.');
    expect(text).toContain('602 lignes cotées lues, 547 sociétés retenues');
    expect(text).toContain('émetteurs domiciliés hors du pays (cotations étrangères) : 39');
    expect(text).toContain('domicile inconnu de la base : 8');
    // Back #1471 : domicile absent mais ISIN FR → comptée (`attached_by_isin`).
    expect(text).toContain('hors de la règle du domicile — domicile non renseigné, ISIN du pays : 12');
    expect(text).toContain('hors de la règle du domicile — rattachées par une exception nommée : 1');
    expect(text).not.toContain('attached_by_isin :');
    expect(text).toContain('lignes absentes de la base des sociétés : 6');
    expect(text).toContain('doublons d’ISIN (une seule ligne gardée par société) : 0');
    expect(text).toContain('Retenues sans capitalisation : 4');
  });

  it('rendement de cours hors dividendes, division écartée : l’écran le dit', async () => {
    open();
    await tiles();
    expect(document.body.textContent).toContain(LIST.data.basis);
    fireEvent.click(screen.getByRole('button', { name: /Comment lire cette carte/ }));
    const text = document.body.textContent;
    expect(text).toContain('un rendement de COURS, les dividendes n’y sont pas');
    expect(text).toContain('division d’actions dans la période est écartée');
    expect(text).toContain('Moins de 5 sociétés : « échantillon trop petit »');
  });
});

describe('P30 France — secteur, industries, sociétés', () => {
  it('Énergie : industries, une ligne par société, chaque symbole ouvre sa fiche', async () => {
    open('/marches/secteurs?marche=france&secteur=energy');
    const section = await screen.findByRole('region', { name: 'Détail du secteur Énergie' });
    const body = FX.detail.energy.data;
    const table = await within(section).findByRole('table', { name: 'Sociétés du secteur' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(body.companies.length);
    const link = within(table).getByRole('link', { name: 'TTE.PA' });
    expect(link.getAttribute('href')).toBe('/actions/TTE.PA/synthese');
    for (const i of body.industries) {
      expect(within(section).getByRole('button', { name: i.industry })).toBeTruthy();
    }
    // Une industrie de moins de cinq sociétés : « échantillon trop petit », pas de chiffre.
    const small = body.industries.find((i) => i.sample_too_small);
    const smallRow = within(section).getByRole('button', { name: small.industry }).closest('tr');
    expect(smallRow.textContent).toContain('échantillon trop petit');
    // Un clic sur une industrie filtre les sociétés.
    const oil = body.industries.find((i) => i.industry === 'Oil, Gas & Fuels');
    fireEvent.click(within(section).getByRole('button', { name: 'Oil, Gas & Fuels' }));
    expect(within(table).getAllByRole('row').slice(1)).toHaveLength(oil.companies_count);
    fireEvent.click(within(section).getByRole('button', { name: 'Toutes les industries' }));
    expect(within(table).getAllByRole('row').slice(1)).toHaveLength(body.companies.length);
  });

  it('Technologies de l’information : STMicroelectronics marquée exception nommée, seule marquée', async () => {
    open('/marches/secteurs?marche=france&secteur=information-technology');
    const section = await screen.findByRole('region', { name: "Détail du secteur Technologies de l'information" });
    const table = await within(section).findByRole('table', { name: 'Sociétés du secteur' });
    const marked = within(table).getAllByRole('row').slice(1).filter((r) => r.textContent.includes('rattachée'));
    expect(marked).toHaveLength(1);
    expect(marked[0].textContent).toContain('STMicroelectronics N.V.rattachée par une exception nommée, domicile Netherlands');
  });

  it('Finance : une industrie non renseignée garde sa place, nommée par sa raison', async () => {
    open('/marches/secteurs?marche=france&secteur=financials');
    const section = await screen.findByRole('region', { name: 'Détail du secteur Finance' });
    const missing = FX.detail.financials.data.industries.filter((i) => i.industry == null);
    expect(missing.length).toBeGreaterThan(0);
    const button = await within(section).findByRole('button', { name: 'industrie non renseignée dans la base des sociétés' });
    fireEvent.click(button);
    const table = within(section).getByRole('table', { name: 'Sociétés du secteur' });
    expect(within(table).getAllByRole('row').slice(1)).toHaveLength(missing[0].companies_count);
  });

  it('une société sans capitalisation : « — », jamais un poids nul', () => {
    const view = countrySectorDetailView(FX.detail.materials);
    const cbr = view.companies.find((c) => c.symbol === 'CBR.PA');
    expect(cbr.hasMarketCap).toBe(false);
    expect(cbr.weightDisplay).toBe('—');
  });
});

describe('P30 France — cas dérivés du corps réel', () => {
  it('une performance servie s’écrit avec sa période ; un petit échantillon n’en montre jamais', async () => {
    // Modification nommée : Énergie reçoit une valeur à la séance ; Finance est
    // marquée échantillon trop petit AVEC une valeur (qui ne doit pas sortir).
    const body = clone(LIST);
    const energy = body.data.sectors.find((r) => r.sector_key === 'energy');
    Object.assign(energy.horizons.day, { value: 0.0123, value_eur: 0.0123, ref_date: '2026-12-24', unavailable_reason: null, unavailable_detail: null });
    const fin = body.data.sectors.find((r) => r.sector_key === 'financials');
    fin.sample_too_small = true;
    Object.assign(fin.horizons.day, { value: 0.05, ref_date: '2026-12-24', unavailable_reason: null });
    body.survivorship_note = LIST.data.composition;
    fetchMarketsSectorPerformance.mockResolvedValue(body);
    open();
    const tile = await screen.findByRole('button', { name: 'Secteur Énergie' });
    expect(tile.textContent).toContain('+1,23 %');
    expect(tile.textContent).toContain('Séance, depuis le 24/12/2026');
    const finTile = screen.getByRole('button', { name: 'Secteur Finance' });
    expect(finTile.textContent).toContain('échantillon trop petit');
    expect(finTile.textContent).not.toContain('5,00 %');
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText(LIST.data.composition)).toBeTruthy();
  });

  it('les quatre états : chargement, indisponible, erreur, contenu', async () => {
    fetchMarketsSectorPerformance.mockImplementation(() => new Promise(() => {}));
    const { container } = open();
    expect(container.querySelector('.animate-pulse, [aria-busy="true"], [class*="skeleton" i]')).toBeTruthy();
    cleanup();
    // La route sert `source: "none"` et cette raison tant qu'aucune capture n'existe.
    fetchMarketsSectorPerformance.mockResolvedValue({ ...LIST, source: 'none', unavailable_reason: 'no_capture_yet', data: null });
    open();
    expect(await screen.findByText(/Aucune capture des sociétés de ce marché/)).toBeTruthy();
    cleanup();
    fetchMarketsSectorPerformance.mockRejectedValue(new Error('503'));
    open();
    expect(await screen.findByText(/n’a pas pu être chargée/, {}, { timeout: 5000 })).toBeTruthy();
    cleanup();
    fetchMarketsSectorPerformance.mockResolvedValue(LIST);
    open();
    expect(await tiles()).toHaveLength(11);
  });

  it('la vue pure : aucune valeur inventée sur la vraie réponse', () => {
    const view = countrySectorView(LIST);
    expect(view.state).toBe('ready');
    expect(view.anyValue).toBe(false);
    expect(view.scaleDisplay).toBeNull();
    for (const t of view.tiles) {
      expect(t.value).toBeNull();
      expect(t.valueDisplay).toBe('—');
      expect(t.tone).toBeNull();
    }
  });
});
