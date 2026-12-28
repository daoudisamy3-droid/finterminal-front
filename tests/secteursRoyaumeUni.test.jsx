/**
 * P30 étape 2 — Marchés › Secteurs › Royaume-Uni (même calcul, Londres, livres ET euros).
 *
 * Fixture : `scripts/fixtures/markets_sector_performance_royaume_uni_2026_12_28.json`,
 * réduite depuis la sortie de la VRAIE route du lot serveur (back #1469 + #1471 :
 * `attached_by_isin`, `crown_dependency`) : la liste entière et le détail de deux
 * secteurs, copiés sans modification. Une seule capture à ce jour (24/12/2026) :
 * aucune performance, donc aucun fixing servi. La conversion en euros est
 * vérifiée sur la forme que sert `to_eur` (back `sector_markets.py`), avec les
 * chiffres du test serveur `test_the_eur_value_uses_the_ecb_fixing_at_start_and_at_end`.
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SectorsPanel } from '../src/pages/MarketsPage';
import { fetchMarketsSectorDetail, fetchMarketsSectorPerformance } from '../src/lib/api';
import { countrySectorView, fxSentence, groupView } from '../src/utils/countrySectors';
import { sectorMarketFromAddress } from '../src/components/markets/sectorPerformance/sectorMarketLabels';
import usPerformance from '../scripts/fixtures/markets_sector_performance_2026_11_20.json';
import DE from '../scripts/fixtures/markets_sector_performance_allemagne_2026_12_28.json';
import FX from '../scripts/fixtures/markets_sector_performance_royaume_uni_2026_12_28.json';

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

function open(address = '/marches/secteurs?marche=royaume-uni') {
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
    if (market === 'uk') return LIST;
    if (market === 'de') return DE.list;
    throw new Error(`marché inattendu ${market}`);
  });
  fetchMarketsSectorDetail.mockImplementation(async (key, market) => {
    if (market !== 'uk') throw new Error(`marché inattendu ${market}`);
    const body = FX.detail[key];
    if (!body) throw new Error('422');
    return body;
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('P30 Royaume-Uni — le marché dans l’adresse', () => {
  it('« royaume-uni » → la route avec market=uk, même calcul que la France', () => {
    const m = sectorMarketFromAddress('royaume-uni');
    expect(m.api).toBe('uk');
    expect(m.kind).toBe('calcul');
    expect(m.label).toBe('Royaume-Uni');
  });

  it('le bouton Royaume-Uni écrit l’adresse, lit market=uk et retire les blocs US', async () => {
    open('/marches/secteurs');
    await screen.findByText('Performance des onze secteurs');
    fireEvent.click(screen.getByRole('button', { name: 'Royaume-Uni' }));
    expect(address()).toBe('?marche=royaume-uni');
    expect(await tiles()).toHaveLength(SECTORS.length);
    expect(fetchMarketsSectorPerformance).toHaveBeenCalledWith('uk');
    expect(screen.queryAllByTestId('bloc-us')).toEqual([]);
    expect(screen.getByText('Performance des secteurs · Royaume-Uni')).toBeTruthy();
  });

  it('le marché est gardé à l’ouverture d’un secteur et à sa fermeture', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Secteur Matériaux' }));
    expect(address()).toBe('?marche=royaume-uni&secteur=materials');
    expect(fetchMarketsSectorDetail.mock.calls).toEqual([['materials', 'uk']]);
    fireEvent.click(await screen.findByRole('button', { name: 'Fermer' }));
    expect(address()).toBe('?marche=royaume-uni');
  });
});

describe('P30 Royaume-Uni — la carte, sur la réponse de la vraie route', () => {
  it('onze cases sur le calendrier XLON, en livres et en euros, sans chiffre avant la deuxième capture', async () => {
    open();
    expect(await tiles()).toHaveLength(11);
    expect(document.body.textContent).toContain('séances de la place XLON');
    expect(document.body.textContent).toContain('la capture a commencé le 24/12/2026');
    for (const row of SECTORS) {
      const text = screen.getByRole('button', { name: `Secteur ${row.sector_label}` }).textContent;
      expect(text).toContain('séance du 24/12/2026');
      expect(text).toContain(`${row.companies_count} sociétés`);
      expect(text).toContain(row.top_company.name);
      expect(text).toContain('calcul (pondéré par la capitalisation de début de période) · GICS · GBP et EUR');
      expect(text).toContain('la performance apparaît dès la deuxième séance capturée');
      expect(text).not.toMatch(/0,00 %/);
      expect(text).not.toContain('en euros');
    }
  });

  it('la convention de change servie est dite : taux BCE, série, formule', async () => {
    open();
    await tiles();
    const text = document.body.textContent;
    expect(text).toContain('Performance servie en GBP et en euros, convertie par le taux de référence BCE (série EXR.D.GBP.EUR.SP00.A)');
    fireEvent.click(screen.getByRole('button', { name: /Comment lire cette carte/ }));
    expect(document.body.textContent).toContain(`En euros : ${LIST.data.fx_convention.convention}.`);
    expect(document.body.textContent).toContain(`Unités : ${LIST.data.price_unit_note}.`);
  });

  it('plus de 50 % : Shell et AstraZeneca ; Rio Tinto (49,75 %) non', async () => {
    open();
    await tiles();
    const items = within(screen.getByLabelText('Secteurs dominés par une société'))
      .getAllByRole('listitem')
      .map((li) => li.textContent)
      .join('\n');
    expect(items).not.toContain('Rio Tinto');
    expect(items).toContain('Shell plc pèse à elle seule 68,05 %');
    expect(items).toContain('AstraZeneca PLC pèse à elle seule 60,96 %');
  });

  it('la note de rattachement écrit chaque motif servi en français, zéro compris', async () => {
    open();
    await tiles();
    fireEvent.click(screen.getByRole('button', { name: /Quelles sociétés comptent pour ce pays/ }));
    const text = document.body.textContent;
    expect(text).toContain(LIST.attachment.rule);
    expect(text).toMatch(/1\s415 lignes cotées lues, 974 sociétés retenues/);
    expect(text).toContain('sociétés du pays cotées dans une autre devise que la sienne : 18');
    expect(text).toContain('dépendance de la Couronne (Jersey, Guernesey, île de Man), comptée au Royaume-Uni : 54');
    expect(text).toContain('domicile non renseigné, ISIN du pays : 0');
    expect(text).toContain('rattachées par une exception nommée : 0');
    expect(text).toContain('lignes du carnet d’ordres international (IOB) : 0');
    expect(text).toContain('doublons d’ISIN (une seule ligne gardée par société) : 1');
    expect(text).toContain('Retenues sans capitalisation : 4');
    for (const code of [...Object.keys(LIST.attachment.excluded), ...Object.keys(LIST.attachment.attached)]) {
      expect(text).not.toContain(`${code} :`);
    }
    expect(text).not.toContain('Exception nommée');
  });
});

describe('P30 Royaume-Uni — secteur, industries, sociétés', () => {
  it('Matériaux : une ligne par société, cours en pence, capitalisation en livres, RIO.L ouvre sa fiche', async () => {
    open('/marches/secteurs?marche=royaume-uni&secteur=materials');
    const section = await screen.findByRole('region', { name: 'Détail du secteur Matériaux' });
    const body = FX.detail.materials.data;
    const table = await within(section).findByRole('table', { name: 'Sociétés du secteur' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(body.companies.length);
    expect(within(table).getByRole('link', { name: 'RIO.L' }).getAttribute('href')).toBe('/actions/RIO.L/synthese');
    const rio = rows.find((r) => r.textContent.startsWith('RIO.L'));
    expect(rio.textContent).toMatch(/6\s072,00\sGBp/);
    expect(rio.textContent).toMatch(/98,76\sMd\s£/);
    expect(rio.textContent).not.toContain('Couronne');
    // Jersey, Guernesey, île de Man : marquées, avec leur domicile servi.
    const crown = body.companies.filter((c) => ['Jersey', 'Guernsey', 'Isle of Man'].includes(c.domicile));
    const marked = rows.filter((r) => r.textContent.includes('dépendance de la Couronne, comptée au Royaume-Uni'));
    expect(marked).toHaveLength(crown.length);
    expect(crown.length).toBe(12);
    expect(rows.find((r) => r.textContent.startsWith('BREE.L')).textContent).toContain('domicile Jersey');
  });

  it('Santé : un clic sur une industrie servie filtre la liste', async () => {
    open('/marches/secteurs?marche=royaume-uni&secteur=health-care');
    const section = await screen.findByRole('region', { name: 'Détail du secteur Santé' });
    await within(section).findByRole('table', { name: 'Sociétés du secteur' });
    fireEvent.click(within(section).getByRole('button', { name: 'Pharmaceuticals' }));
    const pharma = FX.detail['health-care'].data.industries.find((i) => i.industry === 'Pharmaceuticals');
    const table = within(section).getByRole('table', { name: 'Sociétés du secteur' });
    expect(within(table).getAllByRole('row').slice(1)).toHaveLength(pharma.companies_count);
  });
});

describe('P30 Royaume-Uni — la valeur en euros', () => {
  const row = (h) => ({ ...SECTORS[0], horizons: { week: h } });
  // Forme de `to_eur` (back #1469), chiffres du test serveur : +2 % en livres,
  // fixing 0,8484 au 17/12/2026 et 0,84 au 24/12/2026 (livres pour un euro).
  const converted = {
    value: 0.02,
    value_eur: 0.0302,
    ref_date: '2026-12-17',
    companies_used: 101,
    excluded: {},
    unavailable_reason: null,
    unavailable_detail: null,
    value_eur_unavailable_reason: null,
    fx: { source: 'ecb_reference_rate', unit: 'GBP pour 1 EUR', start_date: '2026-12-17', start_rate: 0.8484, end_date: '2026-12-24', end_rate: 0.84 },
  };

  it('les deux valeurs et les deux taux datés', () => {
    const g = groupView(row(converted), 'week', { dual: true });
    expect(g.valueDisplay).toBe('+2,00 %');
    expect(g.eur.display).toBe('+3,02 %');
    expect(fxSentence(g.eur.fx)).toBe(
      'taux de référence BCE : 0,8484 GBP pour 1 EUR le 17/12/2026, 0,8400 GBP pour 1 EUR le 24/12/2026'
    );
  });

  it('fixing manquant : la valeur en livres reste, l’euro dit sa raison, jamais la valeur locale recopiée', () => {
    const g = groupView(
      row({ ...converted, value_eur: null, value_eur_unavailable_reason: 'fx_unavailable', fx: null }),
      'week',
      { dual: true }
    );
    expect(g.valueDisplay).toBe('+2,00 %');
    expect(g.eur.value).toBeNull();
    expect(g.eur.fx).toBeNull();
    expect(g.eur.reasonLabel).toBe('fixing BCE de début ou de fin de période manquant ou trop ancien');
  });

  it('échantillon trop petit : ni livres ni euros', () => {
    const g = groupView({ ...row(converted), sample_too_small: true }, 'week', { dual: true });
    expect(g.value).toBeNull();
    expect(g.eur).toBeNull();
  });

  it('la vue pure sur la vraie route : la convention est lue, aucune valeur inventée', () => {
    const view = countrySectorView(LIST);
    expect(view.calendarMic).toBe('XLON');
    expect(view.fxConvention.series).toBe('EXR.D.GBP.EUR.SP00.A');
    expect(view.anyValue).toBe(false);
    for (const t of view.tiles) {
      expect(t.value).toBeNull();
      expect(t.eur).toBeNull();
      expect(t.tone).toBeNull();
    }
  });

  it('Allemagne (zone euro) : aucune convention, aucune ligne en euros', () => {
    const view = countrySectorView(DE.list);
    expect(view.fxConvention).toBeNull();
    for (const t of view.tiles) expect(t.eur).toBeNull();
  });
});
