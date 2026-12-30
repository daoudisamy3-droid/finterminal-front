/**
 * P30 étape 2 — Marchés › Secteurs › Arabie saoudite (même calcul, Tadawul,
 * riyals SEULEMENT : la BCE ne publie pas le riyal).
 *
 * Fixture : `scripts/fixtures/markets_sector_performance_arabie_saoudite_2026_12_30.json`,
 * corps de la VRAIE route copiés de la fixture du back (#1528) : le 30/12 la
 * production répondait encore `unknown_market`. Une seule capture : chaque
 * horizon est `capture_too_recent`. Le cas « valeur en riyals servie, valeur en
 * euros absente » n'existe donc dans aucun corps réel : il est DÉRIVÉ du corps
 * réel en posant ce que `to_eur` du back sert sur Tadawul (`value_eur: null`,
 * `value_eur_unavailable_reason: "fx_not_published"`, `fx: null`), et dit tel.
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SectorsPanel } from '../src/pages/MarketsPage';
import CountrySectorDetail from '../src/components/markets/sectorPerformance/CountrySectorDetail';
import { fetchMarketsSectorDetail, fetchMarketsSectorPerformance } from '../src/lib/api';
import { countrySectorView, groupView } from '../src/utils/countrySectors';
import {
  ATTACHMENT_EXCLUDED_LABELS,
  COUNTRY_EXCLUDED_LABELS,
  EUR_VALUE_REASON_LABELS,
  sectorMarketFromAddress,
} from '../src/components/markets/sectorPerformance/sectorMarketLabels';
import usPerformance from '../scripts/fixtures/markets_sector_performance_2026_11_20.json';
import FX from '../scripts/fixtures/markets_sector_performance_arabie_saoudite_2026_12_30.json';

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

const LIST = FX.sa.list;
const SECTORS = LIST.data.sectors;
const FX_LABEL = 'la BCE ne publie aucun taux de référence pour cette devise';

/** Le corps réel, avec ce que le back sert sur Tadawul quand l'Énergie a une valeur du jour. */
function withEnergyDayValue() {
  const body = structuredClone(LIST);
  const energy = body.data.sectors.find((s) => s.sector_key === 'energy');
  energy.horizons.day = {
    ...energy.horizons.day,
    value: 0.0123,
    value_eur: null,
    ref_date: '2026-12-30',
    companies_used: 8,
    unavailable_reason: null,
    unavailable_detail: null,
    value_eur_unavailable_reason: 'fx_not_published',
    fx: null,
  };
  return body;
}

function Address() {
  return <span data-testid="adresse">{useLocation().search}</span>;
}

function client() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function open(address = '/marches/secteurs?marche=arabie-saoudite') {
  return render(
    <QueryClientProvider client={client()}>
      <MemoryRouter initialEntries={[address]}>
        <SectorsPanel />
        <Address />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const address = () => screen.getByTestId('adresse').textContent;
const tiles = () => screen.findAllByRole('button', { name: /^Secteur / });

let listBody = LIST;

beforeEach(() => {
  listBody = LIST;
  fetchMarketsSectorPerformance.mockImplementation(async (market) => {
    if (market === undefined) return usPerformance.REEL;
    if (market === 'sa') return listBody;
    throw new Error(`marché inattendu ${market}`);
  });
  fetchMarketsSectorDetail.mockImplementation(async (key) => {
    if (key === 'energy') return FX.sa.detail_energy;
    throw new Error(`secteur inattendu ${key}`);
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('P30 Arabie saoudite — le marché dans l’adresse', () => {
  it('« arabie-saoudite » → la route avec market=sa, même calcul, lue entière', () => {
    const m = sectorMarketFromAddress('arabie-saoudite');
    expect(m.api).toBe('sa');
    expect(m.kind).toBe('calcul');
    expect(m.label).toBe('Arabie saoudite');
    expect(m.domicile).toBe('Saudi Arabia');
    // 60 sociétés au plus par secteur (Industrie) : pas de pages.
    expect(m.companiesPageSize).toBeUndefined();
  });

  it('le bouton suit Australie, écrit l’adresse, lit market=sa et retire les blocs US', async () => {
    open('/marches/secteurs');
    await screen.findByText('Performance des onze secteurs');
    const labels = screen.getAllByRole('button').map((b) => b.textContent);
    expect(labels.indexOf('Arabie saoudite')).toBe(labels.indexOf('Australie') + 1);
    fireEvent.click(screen.getByRole('button', { name: 'Arabie saoudite' }));
    expect(address()).toBe('?marche=arabie-saoudite');
    expect(await tiles()).toHaveLength(11);
    expect(fetchMarketsSectorPerformance).toHaveBeenCalledWith('sa');
    expect(screen.queryAllByTestId('bloc-us')).toEqual([]);
    expect(screen.getByRole('button', { name: 'Arabie saoudite' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('le détail part sans paramètre de page et garde le marché dans l’adresse', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Secteur Énergie' }));
    expect(address()).toBe('?marche=arabie-saoudite&secteur=energy');
    expect(fetchMarketsSectorDetail.mock.calls).toEqual([['energy', 'sa']]);
  });
});

describe('P30 Arabie saoudite — la carte, sur la réponse de la vraie route', () => {
  it('chaque case dit sa performance absente, en riyals, jamais un zéro', async () => {
    open();
    const all = await tiles();
    expect(all).toHaveLength(SECTORS.length);
    for (const row of SECTORS) {
      const text = screen.getByRole('button', { name: `Secteur ${row.sector_label}` }).textContent;
      expect(text).toContain('la capture a commencé le 30/12/2026');
      expect(text).toContain(`${row.companies_count} sociétés`);
      expect(text).toContain('GICS · SAR');
      expect(text).not.toContain('SAR et EUR');
      expect(text).not.toMatch(/0,00 %/);
      // Sans valeur en riyals, rien à convertir : aucune ligne « en euros ».
      expect(text).not.toContain('en euros');
    }
  });

  it('la convention dit « en riyals seulement » et pourquoi, jamais « convertie par »', async () => {
    open();
    await tiles();
    const text = document.body.textContent;
    expect(text).toContain(`Performance servie en SAR seulement, aucune valeur en euros : ${FX_LABEL}.`);
    expect(text).not.toContain('convertie par le');
    // `fx_not_published` n'apparaît que dans la `currency_note` servie, rendue telle quelle.
    expect(text.split('fx_not_published')).toHaveLength(2);
    expect(text).toContain(LIST.data.currency_note);
  });

  it('les quatre secteurs dominés par une société sont signalés, Aramco en tête', async () => {
    open();
    await tiles();
    const list = screen.getByLabelText('Secteurs dominés par une société');
    const flagged = SECTORS.filter((r) => r.top_over_half === true);
    expect(flagged.map((r) => r.sector_key)).toEqual([
      'communication-services', 'energy', 'information-technology', 'utilities',
    ]);
    expect(within(list).getAllByRole('listitem')).toHaveLength(4);
    expect(list.textContent).toMatch(/pèse à elle seule 98,80 % de la capitalisation du secteur/);
    expect(list.innerHTML).not.toMatch(/semantic-|#[0-9a-f]{3,6}/i);
  });

  it('les exclus du rattachement sont traduits, motif à zéro compris', async () => {
    open();
    await tiles();
    fireEvent.click(screen.getByRole('button', { name: /Quelles sociétés comptent pour ce pays/ }));
    const text = document.body.textContent;
    expect(text).toContain('373 lignes cotées lues, 366 sociétés retenues');
    expect(text).toContain(`${ATTACHMENT_EXCLUDED_LABELS.currency_not_local} : 2`);
    expect(text).toContain(`${ATTACHMENT_EXCLUDED_LABELS.group_market_cap} : 0`);
    expect(text).not.toContain('group_market_cap');
    expect(text).not.toMatch(/currency_not_local :/);
  });
});

describe('P30 Arabie saoudite — une valeur en riyals sans valeur en euros (dérivé du corps réel)', () => {
  it('la vue pure : euros absents, raison traduite, jamais la valeur locale recopiée', () => {
    const energy = withEnergyDayValue().data.sectors.find((s) => s.sector_key === 'energy');
    const g = groupView(energy, 'day', { dual: true });
    expect(g.value).toBe(0.0123);
    expect(g.eur.value).toBeNull();
    expect(g.eur.fx).toBeNull();
    expect(g.eur.reasonLabel).toBe(FX_LABEL);
    expect(g.eur.reasonLabel).toBe(EUR_VALUE_REASON_LABELS.fx_not_published);
    const view = countrySectorView(withEnergyDayValue());
    expect(view.fxConvention.unavailableReason).toBe('fx_not_published');
    expect(view.fxConvention.unavailableLabel).toBe(FX_LABEL);
  });

  it('la case dit « en euros : — » et la raison, ni 0 ni tiret muet', async () => {
    listBody = withEnergyDayValue();
    open();
    await tiles();
    const text = screen.getByRole('button', { name: 'Secteur Énergie' }).textContent;
    expect(text).toContain('+1,23 %');
    expect(text).toContain(`en euros : — ${FX_LABEL}`);
    expect(text).not.toMatch(/en euros : [+-]?0,00/);
  });
});

describe('P30 Arabie saoudite — le détail Énergie, vraie route', () => {
  it('Aramco au-dessus de la moitié est dit dans le détail', async () => {
    render(
      <QueryClientProvider client={client()}>
        <MemoryRouter>
          <CountrySectorDetail sectorKey="energy" market="sa" horizon="day" onClose={() => {}} />
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(await screen.findByText(/pèse à elle seule 98,80 % de la capitalisation du secteur/)).toBeTruthy();
    expect(fetchMarketsSectorDetail.mock.calls).toEqual([['energy', 'sa']]);
    expect(document.body.textContent).not.toContain('et EUR');
  });
});

describe('P30 Arabie saoudite — chaque motif que le back peut servir a son libellé', () => {
  // Back `sector_markets.py` (#1528) : SA_EXCLUSION_REASONS = EXCLUSION_REASONS
  // (dont group_market_cap) + currency_not_local ; motifs d'horizon de
  // `weighted_return`, `currency_reason` = currency_not_local ; raison des euros
  // `fx_not_published` (`SA_FX`), `fx_unavailable` gardée pour les autres.
  it('motifs de rattachement', () => {
    for (const code of ['foreign_domicile', 'domicile_missing', 'unknown_in_universe', 'duplicate_isin', 'share_class_duplicate', 'group_market_cap', 'currency_not_local']) {
      expect(ATTACHMENT_EXCLUDED_LABELS[code], code).toBeTruthy();
    }
    for (const code of Object.keys(LIST.attachment.excluded)) {
      expect(ATTACHMENT_EXCLUDED_LABELS[code], code).toBeTruthy();
    }
  });
  it('motifs d’exclusion d’un horizon', () => {
    for (const code of ['absent_at_end', 'no_start_market_cap', 'no_price', 'price_unit_changed', 'currency_not_local', 'split_in_window']) {
      expect(COUNTRY_EXCLUDED_LABELS[code], code).toBeTruthy();
    }
  });
  it('raisons de l’absence de valeur en euros', () => {
    for (const code of ['fx_not_published', 'fx_unavailable']) {
      expect(EUR_VALUE_REASON_LABELS[code], code).toBeTruthy();
    }
  });
});
