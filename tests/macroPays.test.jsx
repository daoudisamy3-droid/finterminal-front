// R131 / P24 : Macro › Pays, sur la Banque mondiale (WDI, back #1451). Les
// corps viennent des VRAIES routes de la PR back, sur SQLite en mémoire remplie
// par le vrai script d'ingestion depuis ses fixtures réelles du 28/12
// (`scripts/fixtures/world_bank_2026_12_28.json`, générateur à côté). Les
// hooks sont remplacés ; rien n'est écrit à la main.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import FX from '../scripts/fixtures/world_bank_2026_12_28.json';
import PG from '../scripts/fixtures/petrole_gaz_2027_01_01.json';
import { countryView, compareView, detailView, parseCodes } from '../src/utils/worldBank.js';
import { NAV } from '../src/navigation/manifest.js';
import { MACRO_PANELS } from '../src/pages/MacroPage';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const { state, calls } = vi.hoisted(() => ({ state: { country: null, compare: null, petrole: null }, calls: [] }));

vi.mock('../src/hooks/useWorldBank', () => ({
  useWorldBankCountry: (...args) => {
    calls.push(['country', ...args]);
    return state.country;
  },
  useWorldBankCompare: (...args) => {
    calls.push(['compare', ...args]);
    return state.compare;
  },
  useStatePetroleumGas: (...args) => {
    calls.push(['petrole', ...args]);
    return state.petrole;
  },
}));
vi.mock('../src/hooks/useMacroEu', () => ({ useMacroEu: () => { calls.push(['dashboard-eu']); return {}; } }));
vi.mock('../src/hooks/useMacroUs', () => ({ useMacroUs: () => { calls.push(['dashboard-us']); return {}; } }));

import MacroPage from '../src/pages/MacroPage';

const ok = (data) => ({ isLoading: false, isError: false, data });

function Where() {
  const loc = useLocation();
  return <p data-testid="adresse">{loc.pathname + loc.search}</p>;
}

const open = (address = '/macro/pays') =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[address]}>
        <MacroPage panel="pays" />
        <Where />
      </MemoryRouter>
    </QueryClientProvider>
  );

const fiche = () => screen.getByRole('region', { name: 'Fiche pays' });
const comparer = () => screen.getByRole('region', { name: 'Comparer des pays' });

beforeEach(() => {
  cleanup();
  calls.length = 0;
  state.country = ok(FX.country_fra);
  state.compare = ok(FX.compare_inflation);
  state.petrole = ok(PG.FRA.body);
});

describe('Macro › Pays : place et requêtes', () => {
  it('un sous-onglet de Macro, pas une page de premier niveau, avec les deux routes déclarées', () => {
    const macro = NAV.find((t) => t.key === 'macro');
    const pays = macro.subs.find((s) => s.key === 'pays');
    expect(pays.label).toBe('Pays');
    expect(pays.backRoutes).toEqual([
      'GET /api/v1/macro/world-bank/country/{code}',
      'GET /api/v1/macro/world-bank/compare',
      // F200 : les réserves de pétrole et de gaz du pays de la fiche.
      'GET /api/v1/macro/states/petroleum-gas/{country}',
    ]);
    expect(NAV.some((t) => t.key === 'pays')).toBe(false);
    expect(MACRO_PANELS.at(-2)).toEqual({ key: 'pays', sections: [], countries: true });
    expect(MACRO_PANELS.at(-1).key).toBe('series'); // Séries reste le dernier (check:macro-series)
  });

  it('ouvre la France et six entités par défaut, sans lire les tableaux de bord', () => {
    open();
    expect(calls.filter((c) => c[0] === 'country').at(-1)[1]).toBe('FRA');
    expect(calls.filter((c) => c[0] === 'compare').at(-1).slice(1, 3)).toEqual([
      'inflation',
      ['FRA', 'USA', 'DEU', 'JPN', 'SAU', 'MYS'],
    ]);
    expect(calls.some((c) => String(c[0]).startsWith('dashboard'))).toBe(false);
  });
});

describe('Macro › Pays : la fiche', () => {
  it('trois tuiles : dernière valeur, variation, date, source', () => {
    open();
    const f = within(fiche());
    expect(f.getByText('France')).toBeTruthy();
    // Croissance 2025 : 0,804517938987416 → « +0,80 % » ; 2024 : 1,504… → -0,70 pt.
    expect(f.getByText('+0,80 %')).toBeTruthy();
    expect(f.getByText('-0,70 pt')).toBeTruthy();
    // Population : 68 997 455 contre 68 775 952 → +0,32 %, en % et non en points.
    expect(f.getByText('69,00 M hab.')).toBeTruthy();
    expect(f.getByText('+0,32 %')).toBeTruthy();
    expect(f.getAllByText('Année 2025 · publié le 16/12/2026 · publication annuelle')).toHaveLength(3);
    expect(f.getAllByText('Source : Banque mondiale (WDI)')).toHaveLength(3);
    expect(f.getAllByTestId('wb-attribution')[0].textContent).toContain(
      'Source : Banque mondiale, World Development Indicators (WDI), CC BY 4.0'
    );
    expect(f.getAllByTestId('wb-attribution')[0].textContent).toContain('GC.DOD.TOTL.GD.ZS');
  });

  it('un clic ouvre l’historique, la fenêtre et les statistiques', () => {
    open();
    fireEvent.click(within(fiche()).getByRole('button', { name: 'Croissance du PIB : voir l’historique' }));
    const d = within(screen.getByTestId('wb-detail'));
    fireEvent.click(d.getByRole('button', { name: 'Tout' }));
    const stats = screen.getByTestId('wb-stats').textContent;
    // 2015-2025 : plus bas 2020 (-7,44 %), moyenne simple 1,25 %.
    expect(stats).toContain('Plus bas (2020)');
    expect(stats).toContain('-7,44 %');
    expect(stats).toContain('+1,25 %');
    expect(stats).toContain('11 sur 11');
  });

  it('une case vide de la source reste une absence, jamais un zéro (États-Unis, inflation 2025)', () => {
    state.country = ok(FX.country_usa);
    open('/macro/pays?pays=USA');
    const f = within(fiche());
    // La dernière valeur publiée est 2024 : 2,949… → « +2,95 % ».
    expect(f.getByText('+2,95 %')).toBeTruthy();
    expect(f.getByText('Année 2024 · publié le 16/12/2026 · publication annuelle')).toBeTruthy();
    fireEvent.click(f.getByRole('button', { name: 'Inflation : voir l’historique' }));
    expect(screen.getByTestId('wb-gaps').textContent).toContain('2025 (case vide publiée par la Banque mondiale)');
    expect(screen.getByTestId('wb-stats').textContent).toContain('9 sur 10'); // fenêtre par défaut : 10 ans, 2016-2025
    const usa = countryView(FX.country_usa);
    const rows = detailView(usa.tiles[1], null).rows;
    expect(rows[0]).toEqual({ period: '2025', text: '—', reason: 'case vide publiée par la Banque mondiale' });
  });

  it('un agrégat est dit agrégat', () => {
    state.country = ok(FX.country_hic);
    open('/macro/pays?pays=HIC');
    expect(fiche().textContent).toContain('agrégat (un groupe de pays, pas un pays)');
  });

  it('choisir un pays l’écrit dans l’adresse', () => {
    open();
    fireEvent.change(within(fiche()).getByRole('combobox', { name: 'Pays ou agrégat' }), { target: { value: 'USA' } });
    expect(screen.getByTestId('adresse').textContent).toBe('/macro/pays?pays=USA');
  });

  it.each([
    ['country_empty', 'Pas encore de donnée : le premier chargement de la Banque mondiale n’a pas tourné.'],
    ['country_unreachable', 'Base de données injoignable'],
    ['country_unknown', 'Ce code n’est pas dans la table chargée depuis la Banque mondiale.'],
  ])('absence servie %s : dite en clair', (key, sentence) => {
    state.country = ok(FX[key]);
    open();
    expect(fiche().textContent).toContain(sentence);
    expect(fiche().textContent).not.toMatch(/\b0,00\b/);
  });

  it('une panne de la requête n’est pas une absence de donnée', () => {
    state.country = { isLoading: false, isError: true, data: undefined };
    open();
    expect(fiche().textContent).toContain('La requête n’a pas abouti');
  });
});

describe('Macro › Pays : le comparateur', () => {
  it('les entités dans l’ordre servi, le code inconnu nommé, une échelle commune pour un taux', () => {
    open();
    const c = within(comparer());
    const rows = c.getByTestId('wb-compare-table').querySelectorAll('tbody tr');
    expect([...rows].map((r) => r.querySelector('.font-mono').textContent)).toEqual(['FRA', 'USA', 'DEU', 'JPN', 'SAU', 'MYS']);
    // États-Unis : 2025 vide, la dernière valeur publiée est 2024.
    expect(rows[1].textContent).toContain('+2,95 %');
    expect(rows[1].textContent).toContain('2024');
    expect(c.getByTestId('wb-unknown').textContent).toContain('XXX');
    expect(comparer().textContent).toContain('Même échelle pour tous les graphiques.');
  });

  it('population : chaque graphique garde son échelle, l’agrégat est nommé', () => {
    state.compare = ok(FX.compare_population);
    open('/macro/pays?indicateur=population&comparer=FRA,WLD,HIC');
    expect(comparer().textContent).toContain('Chaque graphique a sa propre échelle');
    expect(comparer().textContent).toContain('· agrégat');
    const view = compareView(FX.compare_population);
    expect(view.sharedScale).toBe(false);
    expect(view.rows.map((r) => r.kind)).toEqual(['country', 'aggregate', 'aggregate']);
  });

  it('aucun code connu : la raison et les codes demandés', () => {
    state.compare = ok(FX.compare_unknown);
    open('/macro/pays?comparer=XXX');
    expect(comparer().textContent).toContain(
      'Aucun des codes demandés n’est dans la table chargée depuis la Banque mondiale. Codes demandés : XXX.'
    );
  });

  it('ajouter, retirer, et jamais plus de dix entités', () => {
    open();
    fireEvent.click(within(comparer()).getByRole('button', { name: 'Retirer Malaisie' }));
    expect(screen.getByTestId('adresse').textContent).toBe('/macro/pays?comparer=FRA%2CUSA%2CDEU%2CJPN%2CSAU');
    cleanup();
    open('/macro/pays?comparer=FRA,USA,DEU,JPN,SAU,MYS,ITA,ESP,GBR,CHE,CAN');
    expect(calls.filter((c) => c[0] === 'compare').at(-1)[2]).toHaveLength(10);
    expect(within(comparer()).getByRole('combobox', { name: 'Ajouter un pays ou un agrégat' }).disabled).toBe(true);
  });

  it('les codes saisis sont lus sans invention', () => {
    expect(parseCodes(' fra ; usa,usa  x vnmm ')).toEqual(['FRA', 'USA']);
  });
});

describe('Macro › Pays : aucun verdict', () => {
  it('aucun mot d’achat, de vente ni de jugement à l’écran', () => {
    state.country = ok(FX.country_usa);
    open();
    const text = document.body.textContent.toLowerCase();
    for (const word of ['acheter', 'vendre', 'achat', 'vente', 'surpond', 'sous-pond', 'recommand', 'favorable', 'défavorable']) {
      expect(text.includes(word), word).toBe(false);
    }
  });
});

// F200 : réserves de pétrole et de gaz, corps de la vraie route (back R149-5d).
describe('Macro › Pays : réserves de pétrole et de gaz', () => {
  const bloc = () => screen.getByRole('region', { name: 'Réserves de pétrole et de gaz (CIA, 2021)' });

  it('lit le pays de la fiche, et écrit l’année et la fermeture sous chaque chiffre', () => {
    state.petrole = ok(PG.USA.body);
    open('/macro/pays?pays=USA');
    expect(calls.filter((c) => c[0] === 'petrole').at(-1)[1]).toBe('USA');
    const b = within(bloc());
    expect(b.getByText(/38,21\smilliards de barils/)).toBeTruthy();
    expect(b.getByText(/13\s402\smilliards de m³/)).toBeTruthy();
    expect(b.getAllByText('Estimation 2021 · source fermée depuis février 2026')).toHaveLength(2);
  });

  it('un champ absent de la fiche est « — » avec sa raison, jamais 0', () => {
    state.petrole = ok(PG.CHE.body);
    open('/macro/pays?pays=CHE');
    const b = within(bloc());
    expect(b.getAllByText('—')).toHaveLength(2);
    expect(b.getAllByText('non publié dans la fiche — ce n’est pas une réserve nulle')).toHaveLength(2);
    expect(b.queryByText(/^0/)).toBeNull();
  });

  it('hors du panel de 40 : la phrase du serveur, pas une panne', () => {
    state.petrole = ok({ outOfPanel: true, detail: PG.WLD.body.detail });
    open('/macro/pays?pays=WLD');
    expect(within(bloc()).getByText(/WLD : pays hors du panel de 40/)).toBeTruthy();
    expect(within(bloc()).queryByText(/Réessayez/)).toBeNull();
  });

  it('chargement puis panne', () => {
    state.petrole = { isLoading: true, isError: false, data: undefined };
    open();
    expect(within(bloc()).queryByText(/barils/)).toBeNull();
    cleanup();
    state.petrole = { isLoading: false, isError: true, data: undefined };
    open();
    expect(within(bloc()).getByText(/Réessayez/)).toBeTruthy();
  });
});
