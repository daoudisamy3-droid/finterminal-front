/**
 * P30 étape 2 — Marchés › Secteurs › Allemagne (même calcul que la France).
 *
 * Fixture : `scripts/fixtures/markets_sector_performance_allemagne_2026_12_28.json`,
 * réduite depuis la sortie de la VRAIE route du lot serveur (back #1471 pour la
 * liste et deux détails, #1469 pour le détail Santé ; règle de la cotation
 * d'origine Xetra, exception Qiagen), copiés sans modification (`_provenance`).
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SectorsPanel } from '../src/pages/MarketsPage';
import { fetchMarketsSectorDetail, fetchMarketsSectorPerformance } from '../src/lib/api';
import { countrySectorView } from '../src/utils/countrySectors';
import { sectorMarketFromAddress } from '../src/components/markets/sectorPerformance/sectorMarketLabels';
import usPerformance from '../scripts/fixtures/markets_sector_performance_2026_11_20.json';
import FR from '../scripts/fixtures/markets_sector_performance_france_2026_12_28.json';
import FX from '../scripts/fixtures/markets_sector_performance_allemagne_2026_12_28.json';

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

function open(address = '/marches/secteurs?marche=allemagne') {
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

beforeEach(() => {
  fetchMarketsSectorPerformance.mockImplementation(async (market) => {
    if (market === undefined) return usPerformance.REEL;
    if (market === 'de') return LIST;
    if (market === 'fr') return FR.list;
    throw new Error(`marché inattendu ${market}`);
  });
  fetchMarketsSectorDetail.mockImplementation(async (key, market) => {
    if (market !== 'de') throw new Error(`marché inattendu ${market}`);
    const body = FX.detail[key];
    if (!body) throw new Error('422');
    return body;
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('P30 Allemagne — le marché dans l’adresse', () => {
  it('« allemagne » → la route avec market=de, même calcul que la France', () => {
    const m = sectorMarketFromAddress('allemagne');
    expect(m.api).toBe('de');
    expect(m.kind).toBe('calcul');
  });

  it('le bouton Allemagne écrit l’adresse, lit market=de et retire les blocs US', async () => {
    open('/marches/secteurs');
    await screen.findByText('Performance des onze secteurs');
    fireEvent.click(screen.getByRole('button', { name: 'Allemagne' }));
    expect(address()).toBe('?marche=allemagne');
    expect(await tiles()).toHaveLength(SECTORS.length);
    expect(fetchMarketsSectorPerformance).toHaveBeenCalledWith('de');
    expect(screen.queryAllByTestId('bloc-us')).toEqual([]);
    expect(screen.getByText('Performance des secteurs · Allemagne')).toBeTruthy();
  });

  it('de France à Allemagne : la carte change de marché', async () => {
    open('/marches/secteurs?marche=france');
    await screen.findByText('Performance des secteurs · France');
    fireEvent.click(screen.getByRole('button', { name: 'Allemagne' }));
    expect(await screen.findByText('Performance des secteurs · Allemagne')).toBeTruthy();
    expect(screen.queryByText('Performance des secteurs · France')).toBeNull();
  });

  it('le marché est gardé à l’ouverture d’un secteur et à sa fermeture', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: "Secteur Technologies de l'information" }));
    expect(address()).toBe('?marche=allemagne&secteur=information-technology');
    expect(fetchMarketsSectorDetail.mock.calls).toEqual([['information-technology', 'de']]);
    fireEvent.click(await screen.findByRole('button', { name: 'Fermer' }));
    expect(address()).toBe('?marche=allemagne');
  });
});

describe('P30 Allemagne — la carte, sur la réponse de la vraie route', () => {
  it('même rendu que la France, sur le calendrier XETR', async () => {
    open();
    expect(await tiles()).toHaveLength(11);
    expect(document.body.textContent).toContain('séances de la place XETR');
    for (const row of SECTORS) {
      const text = screen.getByRole('button', { name: `Secteur ${row.sector_label}` }).textContent;
      expect(text).toContain('séance du 28/12/2026');
      expect(text).toContain(`${row.companies_count} sociétés`);
      expect(text).toContain(row.top_company.name);
      expect(text).toContain('calcul (pondéré par la capitalisation de début de période) · GICS · EUR');
      expect(text).not.toMatch(/0,00 %/);
    }
  });

  it('Énergie (3 sociétés) : « échantillon trop petit », aucun chiffre', async () => {
    open();
    await tiles();
    const energy = SECTORS.find((r) => r.sector_key === 'energy');
    expect(energy.companies_count).toBe(3);
    expect(energy.sample_too_small).toBe(true);
    const text = screen.getByRole('button', { name: 'Secteur Énergie' }).textContent;
    expect(text).toContain('échantillon trop petit');
    expect(text).not.toContain('la capture a commencé');
  });

  it('plus de 50 % : SAP, Deutsche Telekom, Henkel — pas l’Énergie, trop petite pour une performance', async () => {
    open();
    await tiles();
    const list = screen.getByLabelText('Secteurs dominés par une société');
    const items = within(list).getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toHaveLength(3);
    expect(items.join('\n')).toContain('SAP SE pèse à elle seule 67,36 % de la capitalisation du secteur');
    expect(items.join('\n')).toContain('Deutsche Telekom AG pèse à elle seule 79,74 %');
    expect(items.join('\n')).toContain('Henkel AG & Co. KGaA pèse à elle seule 64,88 %');
    expect(list.textContent).not.toContain('Deutsche Rohstoff');
    expect(list.innerHTML).not.toMatch(/semantic-|#[0-9a-f]{3,6}/i);
  });

  it('la note de rattachement nomme le nouveau motif share_class_duplicate en français', async () => {
    open();
    await tiles();
    fireEvent.click(screen.getByRole('button', { name: /Quelles sociétés comptent pour ce pays/ }));
    const text = document.body.textContent;
    expect(text).toContain(LIST.attachment.rule);
    expect(text).toMatch(/1\s341 lignes cotées lues, 360 sociétés retenues/);
    expect(text).toContain('autre catégorie d’actions du même émetteur : 8');
    expect(text).not.toContain('share_class_duplicate');
  });

  it('la note dit les rattachées par la règle, l’exception Qiagen et les deux refus servis', async () => {
    open();
    await tiles();
    fireEvent.click(screen.getByRole('button', { name: /Quelles sociétés comptent pour ce pays/ }));
    const text = document.body.textContent;
    const a = LIST.attachment;
    expect(a.attached).toEqual({ attached_by_isin: 0, named_exception: 1, attached_primary_listing: 18 });
    expect(text).toContain('domicile non renseigné, ISIN du pays : 0');
    expect(text).toContain('rattachées par la règle de la cotation d’origine (aucune cotation dans leur pays de domicile ni dans un pays tiers) : 18');
    expect(text).toContain('rattachées par une exception nommée : 1');
    expect(text).toContain(`Exception nommée (ISIN NL0015002SN0) : ${a.exceptions[0].reason}`);
    expect(a.exceptions[0].reason).toMatch(/^Qiagen N\.V\./);
    expect(a.primary_listing_refusals).toHaveLength(2);
    for (const r of a.primary_listing_refusals) expect(text).toContain(`Non rattachée (ISIN ${r.isin}) : ${r.reason}`);
    expect(text).toContain('Steyr Motors AG');
    expect(text).toContain('Shelly Group SE');
    expect(text).not.toContain('attached_primary_listing :');
    expect(text).not.toContain('named_exception');
  });

  it('la vue pure : aucune valeur inventée', () => {
    const view = countrySectorView(LIST);
    expect(view.state).toBe('ready');
    expect(view.calendarMic).toBe('XETR');
    expect(view.anyValue).toBe(false);
    for (const t of view.tiles) {
      expect(t.value).toBeNull();
      expect(t.tone).toBeNull();
    }
  });
});

describe('P30 Allemagne — secteur, industries, sociétés', () => {
  it('Technologies de l’information : industries, une ligne par société, SAP ouvre sa fiche', async () => {
    open('/marches/secteurs?marche=allemagne&secteur=information-technology');
    const section = await screen.findByRole('region', { name: "Détail du secteur Technologies de l'information" });
    const body = FX.detail['information-technology'].data;
    const table = await within(section).findByRole('table', { name: 'Sociétés du secteur' });
    expect(within(table).getAllByRole('row').slice(1)).toHaveLength(body.companies.length);
    expect(within(table).getByRole('link', { name: 'SAP.DE' }).getAttribute('href')).toBe('/actions/SAP.DE/synthese');
    expect(section.textContent).toContain('SAP SE pèse à elle seule 67,36 %');
    fireEvent.click(within(section).getByRole('button', { name: 'Software' }));
    const software = body.industries.find((i) => i.industry === 'Software');
    expect(within(table).getAllByRole('row').slice(1)).toHaveLength(software.companies_count);
  });

  it('Santé : Qiagen marquée exception nommée, Redcare rattachée par la cotation d’origine, les autres non marquées', async () => {
    open('/marches/secteurs?marche=allemagne&secteur=health-care');
    const section = await screen.findByRole('region', { name: 'Détail du secteur Santé' });
    const table = await within(section).findByRole('table', { name: 'Sociétés du secteur' });
    const rows = within(table).getAllByRole('row').slice(1);
    const row = (sym) => rows.find((r) => r.textContent.startsWith(sym));
    expect(row('QIA.DE').textContent).toContain('rattachée par une exception nommée, domicile Netherlands');
    expect(row('RDC.DE').textContent).toContain('rattachée par la cotation d’origine, domicile Netherlands');
    const marked = rows.filter((r) => r.textContent.includes('rattachée par'));
    const foreign = FX.detail['health-care'].data.companies.filter((c) => c.domicile !== 'Germany');
    expect(marked).toHaveLength(foreign.length);
    expect(row('MRK.DE').textContent).not.toContain('rattachée');
  });

  it('Énergie : trois sociétés, l’échantillon trop petit dit, pas de phrase de domination', async () => {
    open('/marches/secteurs?marche=allemagne&secteur=energy');
    const section = await screen.findByRole('region', { name: 'Détail du secteur Énergie' });
    const table = await within(section).findByRole('table', { name: 'Sociétés du secteur' });
    expect(within(table).getAllByRole('row').slice(1)).toHaveLength(3);
    expect(section.textContent).toContain('échantillon trop petit');
    expect(section.textContent).not.toContain('pèse à elle seule');
  });
});
