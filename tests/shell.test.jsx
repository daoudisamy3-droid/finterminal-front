// F1-d : la coquille terminal (tâche 6 du labo, Review Focus 3 et 4).
// Le réseau est simulé ICI SEULEMENT (`vi.mock` de `lib/api`) : la coquille est
// montée dans un routeur en mémoire, avec la vraie table de routes et des
// écrans factices.
import { Suspense } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Outlet, useLocation, useRoutes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchHealth: vi.fn(),
  fetchPortfolioSummary: vi.fn(),
  fetchWatchlist: vi.fn(),
  fetchSymbolSearch: vi.fn(),
  fetchMarketsIndices: vi.fn(),
  fetchMarketsForex: vi.fn(),
  fetchMarketsCommodities: vi.fn(),
}));

import * as api from '../src/lib/api';
import SEARCH_RIO_TINTO from '../scripts/fixtures/search_rio_tinto_2026_09_18.json';
import HEALTH_FRESHNESS from '../scripts/fixtures/health_freshness_2026_12_01.json';
import TAPE from '../scripts/fixtures/markets_tape_2026_11_23.json';
import AppShell, { shortcutFor } from '../src/components/shell/AppShell';
import { commandTarget, promptFor } from '../src/components/shell/CommandLine';
import { PAGE_SHORTCUTS, findCommand, pageShortcut, matchEntries, navEntries, normalizeCommand, paletteKey, subEntries } from '../src/components/shell/navCommands';
import { NAV } from '../src/navigation/manifest';
import {
  RAIL_MAX_PX, RAIL_MIN_PX, RAIL_STORAGE_KEY, clampRailWidth, defaultRailWidth, railKeyAction, readRailPrefs, writeRailPrefs,
} from '../src/components/shell/railWidth';
import { shellLocation } from '../src/components/shell/useShellLocation';
import { healthFailureReason, healthLight } from '../src/hooks/useHealth';
import { buildRoutes, TICKER_LAYOUT } from '../src/navigation/routes.jsx';

const KEYS = [
  '/', '/portfolio', '/markets', '/screener', '/macro', '/news', '/fonds', '/exclusions', '/outils',
  ...['overview', 'prices', 'risk', 'fundamentals', 'quality', 'valuation', 'smart-money', 'governance',
    'halal', 'analysts', 'calendar', 'news'].map((t) => `${TICKER_LAYOUT}/${t}`),
];
const SCREENS = Object.fromEntries(KEYS.map((k) => [k, () => <p data-testid="ecran">{k}</p>]));
SCREENS[TICKER_LAYOUT] = () => <Outlet />;
const routes = buildRoutes(SCREENS, AppShell);

function Where() {
  return <output data-testid="adresse">{useLocation().pathname}</output>;
}
function App() {
  return <>{useRoutes(routes)}<Where /></>;
}
const at = (path) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}>
      <Suspense fallback={<p>attente</p>}><App /></Suspense>
    </MemoryRouter>
  </QueryClientProvider>
);
const address = () => screen.getByTestId('adresse').textContent;

// Corps servis en production, relus au MCP le 2026-11-21 (champs lus par la coquille).
const HEALTH_OK = { status: 'ok', db: { postgres_connected: true }, cache: { redis_connected: true }, timestamp: '2026-11-21T14:00:31.338399+00:00' };

// cmdk mesure sa liste et fait défiler l'élément surligné : jsdom n'a ni l'un ni l'autre.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
Element.prototype.scrollIntoView ??= function scrollIntoView() {};

// Fenêtre large (le rail n'est monté qu'au-dessus de 900 px) ; jsdom n'a pas de matchMedia.
const wideWindow = () => {
  window.matchMedia = vi.fn(() => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
};

beforeEach(() => {
  delete window.matchMedia;
  window.localStorage.clear();
  vi.mocked(api.fetchHealth).mockReset().mockResolvedValue(HEALTH_OK);
  vi.mocked(api.fetchPortfolioSummary).mockReset().mockResolvedValue({ open_positions: [] });
  vi.mocked(api.fetchWatchlist).mockReset().mockResolvedValue({ items: [], total: 0, count: 0 });
  vi.mocked(api.fetchSymbolSearch).mockReset().mockResolvedValue(null);
  for (const [fn, k] of [[api.fetchMarketsIndices, 'indices'], [api.fetchMarketsForex, 'forex'], [api.fetchMarketsCommodities, 'commodities']]) {
    vi.mocked(fn).mockReset().mockResolvedValue(TAPE[k].body);
  }
});

// F3-e : le bandeau est dans la coquille au-dessus de 900 px, absent (et muet) en dessous.
describe('le bandeau défilant', () => {
  it('fenêtre large : le bandeau défile à droite de la ligne de commande', async () => {
    wideWindow();
    at('/macro/taux');
    expect(await screen.findByRole('group', { name: 'Indices, changes et matières premières' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Ligne de commande' })).toBeInTheDocument();
  });

  it('sous 900 px : pas de bandeau, et aucune de ses trois lectures ne part', async () => {
    at('/macro/taux');
    expect(await screen.findByTestId('ecran')).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 250));
    expect(screen.queryByRole('group', { name: 'Indices, changes et matières premières' })).toBeNull();
    expect(api.fetchMarketsIndices).not.toHaveBeenCalled();
    expect(api.fetchMarketsForex).not.toHaveBeenCalled();
    expect(api.fetchMarketsCommodities).not.toHaveBeenCalled();
  });
});

describe('la coquille montée', () => {
  it('neuf onglets numérotés, et l’onglet de l’adresse est allumé', async () => {
    at('/macro/taux');
    const tabs = screen.getByRole('tablist', { name: 'Onglets principaux' });
    const labels = [...tabs.querySelectorAll('[role="tab"]')].map((t) => t.textContent);
    expect(labels).toEqual(['1ACTIONS', '2SCREENER', '3PORTEFEUILLE', '4MARCHÉS', '5MACRO', '6ACTUALITÉS', '7FONDS', '8EXCLUSIONS', '9OUTILS']);
    expect(screen.getByRole('tab', { name: /5\s*MACRO/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Taux' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByTestId('ecran')).toHaveTextContent('/macro');
  });

  it('sur une fiche, 1 ACTIONS est allumé et les sous-onglets gardent le symbole', async () => {
    at('/actions/aixa.de/financiers/qualite');
    expect(screen.getByRole('tab', { name: /1\s*ACTIONS/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Cours' })).toHaveAttribute('href', '/actions/AIXA.DE/cours');
    expect(screen.getByRole('tab', { name: 'Qualité' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByTestId('ecran')).toHaveTextContent('/ticker/:symbol/quality');
  });

  it('« Page introuvable » est rendue DANS la coquille, aucun onglet allumé', async () => {
    at('/foo');
    expect(await screen.findByText('Page introuvable')).toBeInTheDocument();
    expect(screen.getByTestId('app-shell')).toBeInTheDocument();
    expect(screen.queryAllByRole('tab', { selected: true })).toHaveLength(0);
  });

  it('Alt+2 change d’onglet, même depuis un champ, sans perdre la saisie', async () => {
    at('/macro/taux');
    const input = screen.getByRole('combobox', { name: 'Ligne de commande' });
    fireEvent.change(input, { target: { value: 'rio' } });
    fireEvent.keyDown(input, { key: '2', code: 'Digit2', altKey: true });
    await waitFor(() => expect(address()).toBe('/screener/us'));
    expect(input).toHaveValue('rio');
  });

  it('« / » hors d’un champ donne le focus à la ligne de commande', () => {
    at('/macro/taux');
    const input = screen.getByRole('combobox', { name: 'Ligne de commande' });
    expect(input).not.toHaveFocus();
    fireEvent.keyDown(document.body, { key: '/', code: 'Digit7', shiftKey: true });
    expect(input).toHaveFocus();
  });

  it('back injoignable : « SVC — » avec la raison en infobulle, la coquille reste là', async () => {
    vi.mocked(api.fetchHealth).mockRejectedValue(Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' }));
    at('/macro/taux');
    const light = screen.getByTestId('svc-light');
    await waitFor(() => expect(light).toHaveTextContent('SVC —'));
    expect(light.getAttribute('title')).toMatch(/Back injoignable/);
    expect(screen.getByRole('combobox', { name: 'Ligne de commande' })).toBeInTheDocument();
  });

  it('back joignable : « SVC OK »', async () => {
    at('/macro/taux');
    await waitFor(() => expect(screen.getByTestId('svc-light')).toHaveTextContent('SVC OK'));
  });

  // F2-j : corps de la vraie route `/health` (fixture `health_freshness_2026_12_01.json`).
  it('fraîcheur : « JEUX 1 PÉRIMÉ » en accent, une ligne par jeu en infobulle, aucune requête de plus', async () => {
    vi.mocked(api.fetchHealth).mockResolvedValue(HEALTH_FRESHNESS.stale_universe.body);
    at('/macro/taux');
    const jeux = screen.getByTestId('jeux-light');
    await waitFor(() => expect(jeux).toHaveTextContent('JEUX 1 PÉRIMÉ'));
    expect(jeux).toHaveClass('text-accent');
    expect(jeux.getAttribute('title')).toMatch(/^Âge des jeux de données reconstruits par le back/);
    expect(jeux.getAttribute('title')).toMatch(/Univers d'actions : 200 j \/ 100 j max — périmé/);
    expect(api.fetchHealth).toHaveBeenCalledTimes(1);
  });

  it('fraîcheur : tous frais → « JEUX 19/19 », sans accent', async () => {
    const body = HEALTH_FRESHNESS.fresh_universe.body;
    const allFresh = Object.fromEntries(Object.entries(body.freshness).map(([k, e]) => [k, { ...e, age_days: 1, stale: false }]));
    vi.mocked(api.fetchHealth).mockResolvedValue({ ...body, freshness: allFresh });
    at('/macro/taux');
    const jeux = screen.getByTestId('jeux-light');
    await waitFor(() => expect(jeux).toHaveTextContent('JEUX 19/19'));
    expect(jeux).not.toHaveClass('text-accent');
  });

  it('fraîcheur : bloc absent → « JEUX — », back injoignable → « JEUX — » avec la raison', async () => {
    at('/macro/taux');
    await waitFor(() => expect(screen.getByTestId('jeux-light')).toHaveTextContent('JEUX —'));
    cleanup();
    vi.mocked(api.fetchHealth).mockRejectedValue(Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' }));
    at('/macro/taux');
    const jeux = screen.getByTestId('jeux-light');
    await waitFor(() => expect(jeux.getAttribute('title')).toMatch(/^Âge des jeux non lu : Back injoignable/));
    expect(jeux).toHaveTextContent('JEUX —');
  });

  it('une commande tapée en entier mène à sa place', async () => {
    at('/actions');
    const input = screen.getByRole('combobox', { name: 'Ligne de commande' });
    fireEvent.change(input, { target: { value: 'marchés › secteurs' } });
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(address()).toBe('/marches/secteurs');
  });
});

describe('la palette Ctrl+K (F1-d2)', () => {
  it('Ctrl+K l’ouvre depuis un champ, une commande filtrée mène à sa place, et la palette se referme', async () => {
    at('/actions');
    const input = screen.getByRole('combobox', { name: 'Ligne de commande' });
    fireEvent.keyDown(input, { key: 'k', code: 'KeyK', ctrlKey: true });
    // Premier Ctrl+K du fichier : le module de la palette (cmdk, Radix) se charge
    // à froid. Mesuré le 2026-11-22 (F2-j) : au-delà du délai d'une seconde par
    // défaut en suite complète, sous la seconde lancé seul ; les suivants sont en cache.
    const dialog = await screen.findByRole('dialog', { name: 'Palette de commandes' }, { timeout: 5000 });
    const search = within(dialog).getByPlaceholderText(/Aller à/);
    fireEvent.change(search, { target: { value: 'macro taux' } });
    const option = await within(dialog).findByRole('option', { name: /MACRO › Taux/ });
    expect(within(dialog).getAllByRole('option')).toHaveLength(1);
    await act(async () => {
      fireEvent.click(option);
    });
    expect(address()).toBe('/macro/taux');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('les titres viennent de /search, groupés, et Entrée ouvre celui que le lecteur a surligné', async () => {
    // Corps réel de `/search?q=Rio Tinto` (fixture du dépôt) : l'ADR RIO y arrive avant RIO.L.
    vi.mocked(api.fetchSymbolSearch).mockResolvedValue(SEARCH_RIO_TINTO);
    at('/actions');
    fireEvent.keyDown(document.body, { key: 'k', code: 'KeyK', ctrlKey: true });
    const dialog = await screen.findByRole('dialog', { name: 'Palette de commandes' });
    fireEvent.change(within(dialog).getByPlaceholderText(/Aller à/), { target: { value: 'rio tinto' } });
    const search = within(dialog).getByPlaceholderText(/Aller à/);
    const london = await within(dialog).findByRole('option', { name: /RIO\.L/ }, { timeout: 2000 });
    expect(within(dialog).getByText(/arrive avant la cotation d’origine/)).toBeInTheDocument();
    // Aucune commande ne répond à « rio tinto » : la première ligne est l'ADR, surligné et visible.
    expect(within(dialog).getByRole('option', { name: 'RIO · Rio Tinto Group · NYSE' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(search, { key: 'ArrowDown' });
    expect(london).toHaveAttribute('aria-selected', 'true');
    await act(async () => {
      fireEvent.keyDown(search, { key: 'Enter' });
    });
    expect(address()).toBe('/actions/RIO.L/synthese');
  });

  it('Échap referme sans naviguer', async () => {
    at('/macro/taux');
    fireEvent.keyDown(document.body, { key: 'k', code: 'KeyK', metaKey: true });
    const dialog = await screen.findByRole('dialog', { name: 'Palette de commandes' });
    fireEvent.keyDown(within(dialog).getByPlaceholderText(/Aller à/), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(address()).toBe('/macro/taux');
  });
});

describe('les raccourcis de la palette (Ctrl+K puis Ctrl+S / P / M, puis un chiffre)', () => {
  const open = async () => {
    fireEvent.keyDown(document.body, { key: 'Control', code: 'ControlLeft', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: 'k', code: 'KeyK', ctrlKey: true });
    return screen.findByRole('dialog', { name: 'Palette de commandes' }, { timeout: 5000 });
  };
  const field = (dialog) => within(dialog).getByRole('combobox');

  it('Ctrl resté enfoncé : Ctrl+K puis Ctrl+P ouvre Portefeuille et liste ses sous-onglets numérotés', async () => {
    at('/macro/taux');
    const dialog = await open();
    const ev = fireEvent.keyDown(field(dialog), { key: 'p', code: 'KeyP', ctrlKey: true });
    expect(ev).toBe(false); // preventDefault : pas de boîte d’impression
    await waitFor(() => expect(address()).toBe('/portefeuille/synthese'));
    const options = within(dialog).getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual(
      NAV.find((t) => t.key === 'portefeuille').subs.map((s, i) => `${i + 1}${s.label}`),
    );
    expect(within(dialog).getByRole('status')).toHaveTextContent(/PORTEFEUILLE ouvert/);
  });

  it('Ctrl relâché puis rappuyé : Ctrl+S ouvre Screener ; puis 3 ouvre son troisième sous-onglet et ferme', async () => {
    at('/macro/taux');
    const dialog = await open();
    fireEvent.keyUp(field(dialog), { key: 'Control', code: 'ControlLeft' });
    fireEvent.keyDown(field(dialog), { key: 'Control', code: 'ControlLeft', ctrlKey: true });
    expect(fireEvent.keyDown(field(dialog), { key: 's', code: 'KeyS', ctrlKey: true })).toBe(false);
    await waitFor(() => expect(address()).toBe('/screener/us'));
    // Sans Ctrl (Ctrl+3 change d’onglet dans le navigateur). AZERTY : la touche « " » porte le 3.
    const digit = fireEvent.keyDown(field(dialog), { key: '"', code: 'Digit3' });
    expect(digit).toBe(false);
    await waitFor(() => expect(address()).toBe('/screener/inities'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('Ctrl+M ouvre Marchés ; le dixième sous-onglet est sur 0 ; Échap ferme sans bouger', async () => {
    at('/macro/taux');
    let dialog = await open();
    fireEvent.keyDown(field(dialog), { key: 'm', code: 'Semicolon', ctrlKey: true }); // AZERTY : M est à droite de L
    await waitFor(() => expect(address()).toBe('/marches/apercu'));
    const subs = NAV.find((t) => t.key === 'marches').subs;
    expect(within(dialog).getAllByRole('option')).toHaveLength(subs.length);
    fireEvent.keyDown(field(dialog), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(address()).toBe('/marches/apercu');
    dialog = await open();
    fireEvent.keyDown(field(dialog), { key: 'm', code: 'KeyM', ctrlKey: true });
    fireEvent.keyDown(field(dialog), { key: 'à', code: 'Digit0' });
    await waitFor(() => expect(address()).toBe(`/marches/${subs[9].key}`));
  });

  it('une lettre SANS Ctrl va dans la recherche, et Entrée au second niveau ouvre le sous-onglet surligné', async () => {
    at('/macro/taux');
    const dialog = await open();
    const typed = fireEvent.keyDown(field(dialog), { key: 's', code: 'KeyS' });
    expect(typed).toBe(true);
    fireEvent.change(field(dialog), { target: { value: 's' } });
    expect(address()).toBe('/macro/taux');
    expect(field(dialog)).toHaveValue('s');
    fireEvent.keyDown(field(dialog), { key: 'p', code: 'KeyP', ctrlKey: true });
    await waitFor(() => expect(address()).toBe('/portefeuille/synthese'));
    expect(field(dialog)).toHaveValue('');
    fireEvent.change(field(dialog), { target: { value: 'fisc' } });
    expect(within(dialog).getAllByRole('option')).toHaveLength(1);
    await act(async () => {
      fireEvent.keyDown(field(dialog), { key: 'Enter' });
    });
    expect(address()).toBe('/portefeuille/fiscalite');
  });

  it('Retour arrière sur un champ vide revient au premier niveau', async () => {
    at('/macro/taux');
    const dialog = await open();
    fireEvent.keyDown(field(dialog), { key: 'p', code: 'KeyP', ctrlKey: true });
    await waitFor(() => expect(within(dialog).getAllByRole('option')).toHaveLength(9));
    fireEvent.keyDown(field(dialog), { key: 'Backspace' });
    await waitFor(() => expect(within(dialog).getByRole('option', { name: /MACRO › Taux/ })).toBeInTheDocument());
  });

  it('les indices des raccourcis sont affichés dans la palette', async () => {
    at('/macro/taux');
    const dialog = await open();
    expect(within(dialog).getByRole('option', { name: /2 SCREENER/ })).toHaveAttribute('aria-keyshortcuts', 'Control+S');
    expect(within(dialog).getByText(/CTRL P/)).toBeInTheDocument();
  });

  it('Ctrl+P aussitôt après Ctrl+K, avant que la palette soit chargée : pas d’impression, Portefeuille s’ouvre', async () => {
    at('/macro/taux');
    fireEvent.keyDown(document.body, { key: 'k', code: 'KeyK', ctrlKey: true });
    // Aucune attente : le module de la palette n'est peut-être pas encore monté.
    expect(fireEvent.keyDown(document.body, { key: 'p', code: 'KeyP', ctrlKey: true })).toBe(false);
    await waitFor(() => expect(address()).toBe('/portefeuille/synthese'));
    const dialog = await screen.findByRole('dialog', { name: 'Palette de commandes' }, { timeout: 5000 });
    await waitFor(() => expect(within(dialog).getAllByRole('option')).toHaveLength(9));
  });

  it('palette fermée : Ctrl+S et Ctrl+P gardent leur comportement normal', async () => {
    at('/macro/taux');
    expect(fireEvent.keyDown(document.body, { key: 's', code: 'KeyS', ctrlKey: true })).toBe(true);
    expect(fireEvent.keyDown(document.body, { key: 'p', code: 'KeyP', ctrlKey: true })).toBe(true);
    expect(address()).toBe('/macro/taux');
  });
});

describe('les touches de la palette, en fonction pure', () => {
  const ev = (o) => ({ getModifierState: () => false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...o });
  it('Ctrl ou Cmd + S / P / M, à tout niveau ; ni AltGr, ni Maj, ni sans Ctrl', () => {
    expect(pageShortcut(ev({ key: 's', ctrlKey: true }))).toEqual({ tab: 'screener', path: '/screener/us' });
    expect(pageShortcut(ev({ key: 'P', metaKey: true }))).toEqual({ tab: 'portefeuille', path: '/portefeuille/synthese' });
    expect(pageShortcut(ev({ key: 'm', code: 'Semicolon', ctrlKey: true }))).toEqual({ tab: 'marches', path: '/marches/apercu' });
    expect(pageShortcut(ev({ key: 's' }))).toBeNull();
    expect(pageShortcut(ev({ key: 's', ctrlKey: true, altKey: true }))).toBeNull();
    expect(pageShortcut(ev({ key: 's', ctrlKey: true, getModifierState: (k) => k === 'AltGraph' }))).toBeNull();
    expect(pageShortcut(ev({ key: 'P', ctrlKey: true, shiftKey: true }))).toBeNull();
    expect(pageShortcut(ev({ key: 'a', ctrlKey: true }))).toBeNull();
    expect(Object.values(PAGE_SHORTCUTS).every((k) => NAV.some((t) => t.key === k))).toBe(true);
  });
  it('les chiffres ne valent qu’au second niveau, sans Ctrl, lus sur la touche physique', () => {
    expect(paletteKey(ev({ key: '&', code: 'Digit1' }), 'portefeuille', '')).toEqual({ type: 'sub', path: '/portefeuille/synthese' });
    expect(paletteKey(ev({ key: '1', code: 'Numpad1' }), 'screener', '')).toEqual({ type: 'sub', path: '/screener/us' });
    expect(paletteKey(ev({ key: '&', code: 'Digit1' }), null, '')).toBeNull();
    expect(paletteKey(ev({ key: '&', code: 'Digit1', ctrlKey: true }), 'portefeuille', '')).toBeNull();
    expect(paletteKey(ev({ key: '(', code: 'Digit5' }), 'screener', '')).toBeNull(); // Screener n’a que 3 sous-onglets
  });
  it('Retour arrière ne remonte que sur un champ vide', () => {
    expect(paletteKey(ev({ key: 'Backspace' }), 'portefeuille', '')).toEqual({ type: 'back' });
    expect(paletteKey(ev({ key: 'Backspace' }), 'portefeuille', 'fi')).toBeNull();
    expect(paletteKey(ev({ key: 'Backspace' }), null, '')).toBeNull();
  });
  it('les sous-onglets numérotés viennent du manifeste, 1 à 9 puis 0', () => {
    const subs = subEntries('marches');
    expect(subs.map((s) => s.path)).toEqual(NAV.find((t) => t.key === 'marches').subs.map((s) => `/marches/${s.key}`));
    expect(subs.map((s) => s.num)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].slice(0, subs.length));
    expect(subEntries('inconnu')).toEqual([]);
  });
  it('Ctrl+S n’est pas un raccourci de la coquille', () => {
    expect(shortcutFor(ev({ key: 's', code: 'KeyS', ctrlKey: true, target: document.body }))).toBeNull();
  });
});

describe('le rail réglable (F1-d2)', () => {
  it('flèches au clavier par pas de 16 px, bornées, et la largeur est mémorisée', () => {
    wideWindow();
    at('/macro/taux');
    const sep = screen.getByRole('separator', { name: 'Largeur du rail Univers' });
    expect(sep).toHaveAttribute('aria-valuenow', '150'); // jsdom : 1 024 px × 14 % = 143, ramené à 150
    fireEvent.keyDown(sep, { key: 'ArrowRight' });
    expect(sep).toHaveAttribute('aria-valuenow', '166');
    expect(JSON.parse(window.localStorage.getItem(RAIL_STORAGE_KEY))).toEqual({ width: 166, collapsed: false });
    fireEvent.keyDown(sep, { key: 'ArrowLeft' });
    fireEvent.keyDown(sep, { key: 'ArrowLeft' });
    expect(sep).toHaveAttribute('aria-valuenow', String(RAIL_MIN_PX));
    fireEvent.keyDown(sep, { key: 'End' });
    expect(sep).toHaveAttribute('aria-valuenow', String(RAIL_MAX_PX));
  });

  it('« [ » replie le rail (il n’est plus monté), le bouton le déplie, et le choix revient au rechargement', async () => {
    wideWindow();
    window.localStorage.setItem(RAIL_STORAGE_KEY, JSON.stringify({ width: 240, collapsed: false }));
    const first = at('/macro/taux');
    expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '240');
    expect(screen.getByRole('complementary', { name: 'Univers' })).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: '[', code: 'BracketLeft' });
    expect(screen.queryByRole('complementary', { name: 'Univers' })).not.toBeInTheDocument();
    first.unmount();
    at('/macro/taux');
    const unfold = screen.getByRole('button', { name: 'Déplier le rail Univers' });
    fireEvent.click(unfold);
    expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '240');
  });

  it('sous 900 px, « [ » ne fait rien et suit son cours', () => {
    at('/macro/taux');
    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
    const event = new KeyboardEvent('keydown', { key: '[', code: 'BracketLeft', cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});

describe('la largeur du rail, en fonction pure', () => {
  const memory = (initial = {}) => {
    const m = new Map(Object.entries(initial));
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) };
  };
  it('par défaut, celle de F1-d : 14 % de la fenêtre entre 150 et 260 px', () => {
    expect(defaultRailWidth(1440)).toBe(202);
    expect(defaultRailWidth(900)).toBe(150);
    expect(defaultRailWidth(2560)).toBe(260);
    expect(defaultRailWidth(null)).toBe(RAIL_MIN_PX);
  });
  it('bornée, et une valeur illisible n’est jamais une largeur', () => {
    expect(clampRailWidth(10)).toBe(RAIL_MIN_PX);
    expect(clampRailWidth(9999)).toBe(RAIL_MAX_PX);
    expect(clampRailWidth(200.4)).toBe(200);
    expect(clampRailWidth('abc')).toBeNull();
  });
  it('relue : absente, illisible ou hors bornes, rien n’est inventé', () => {
    expect(readRailPrefs(memory(), 1440)).toEqual({ width: 202, collapsed: false });
    expect(readRailPrefs(memory({ [RAIL_STORAGE_KEY]: '{pas du json' }), 1440)).toEqual({ width: 202, collapsed: false });
    expect(readRailPrefs(memory({ [RAIL_STORAGE_KEY]: '{"width":"x","collapsed":"oui"}' }), 1440)).toEqual({ width: 202, collapsed: false });
    expect(readRailPrefs(memory({ [RAIL_STORAGE_KEY]: '{"width":900,"collapsed":true}' }), 1440)).toEqual({ width: RAIL_MAX_PX, collapsed: true });
    const refused = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('QuotaExceededError'); } };
    expect(readRailPrefs(refused, 1440)).toEqual({ width: 202, collapsed: false });
    expect(writeRailPrefs(refused, { width: 200, collapsed: false })).toBe(false);
  });
  it('au clavier : pas de 16 px, Début et Fin aux bornes, Entrée replie, le reste ne fait rien', () => {
    expect(railKeyAction('ArrowRight', 200)).toEqual({ width: 216 });
    expect(railKeyAction('ArrowLeft', 155)).toEqual({ width: RAIL_MIN_PX });
    expect(railKeyAction('Home', 300)).toEqual({ width: RAIL_MIN_PX });
    expect(railKeyAction('End', 200)).toEqual({ width: RAIL_MAX_PX });
    expect(railKeyAction('Enter', 200)).toEqual({ toggle: true });
    expect(railKeyAction('a', 200)).toBeNull();
  });
});

describe('les raccourcis, en fonction pure', () => {
  const ev = (o) => ({ getModifierState: () => false, ctrlKey: false, metaKey: false, altKey: false, target: document.body, ...o });
  it('Alt+chiffre : par la touche physique, 1 à 9', () => {
    expect(shortcutFor(ev({ altKey: true, code: 'Digit9', key: 'ç' }))).toEqual({ type: 'tab', path: '/outils/objectif' });
    expect(shortcutFor(ev({ altKey: true, code: 'Numpad1', key: '1' }))).toEqual({ type: 'tab', path: '/actions' });
    expect(shortcutFor(ev({ altKey: true, code: 'Digit0', key: 'à' }))).toBeNull();
  });
  it('AltGr (Ctrl+Alt) est une frappe de caractère, pas un raccourci', () => {
    expect(shortcutFor(ev({ altKey: true, ctrlKey: true, code: 'Digit2', key: '~' }))).toBeNull();
    expect(shortcutFor(ev({ altKey: true, code: 'Digit2', getModifierState: (k) => k === 'AltGraph' }))).toBeNull();
  });
  it('« / » dans un champ s’y écrit', () => {
    const input = document.createElement('input');
    expect(shortcutFor(ev({ key: '/', target: input }))).toBeNull();
    expect(shortcutFor(ev({ key: '/', target: document.createElement('textarea') }))).toBeNull();
    expect(shortcutFor(ev({ key: '/' }))).toEqual({ type: 'focus' });
  });
  it('Ctrl+K et Cmd+K ouvrent la palette, même depuis un champ ; AltGr+K non', () => {
    const input = document.createElement('input');
    expect(shortcutFor(ev({ key: 'k', code: 'KeyK', ctrlKey: true, target: input }))).toEqual({ type: 'palette' });
    expect(shortcutFor(ev({ key: 'K', code: 'KeyK', metaKey: true }))).toEqual({ type: 'palette' });
    expect(shortcutFor(ev({ key: 'k', code: 'KeyK', ctrlKey: true, altKey: true }))).toBeNull();
    expect(shortcutFor(ev({ key: 'k', code: 'KeyK' }))).toBeNull();
  });
  it('« [ » replie le rail hors d’un champ, y compris par AltGr+5 (AZERTY)', () => {
    expect(shortcutFor(ev({ key: '[', code: 'BracketLeft' }))).toEqual({ type: 'rail' });
    expect(shortcutFor(ev({ key: '[', code: 'Digit5', ctrlKey: true, altKey: true }))).toEqual({ type: 'rail' });
    expect(shortcutFor(ev({ key: '[', target: document.createElement('input') }))).toBeNull();
    expect(shortcutFor(ev({ key: '[', ctrlKey: true }))).toBeNull();
  });
  it('les touches F1-F12 ne sont jamais prises', () => {
    for (let i = 1; i <= 12; i += 1) {
      expect(shortcutFor(ev({ key: `F${i}`, code: `F${i}` }))).toBeNull();
      expect(shortcutFor(ev({ key: `F${i}`, code: `F${i}`, altKey: true }))).toBeNull();
    }
  });
});

describe('la ligne de commande, en fonction pure', () => {
  it('l’invite reflète l’adresse', () => {
    expect(promptFor(shellLocation('/actions/rio/financiers/qualite'))).toBe('RIO FINANCIERS QUALITÉ>');
    expect(promptFor(shellLocation('/macro/taux'))).toBe('MACRO TAUX>');
    expect(promptFor(shellLocation('/foo'))).toBe('FT>');
  });
  it('les commandes ignorent casse, accents et « › »', () => {
    expect(normalizeCommand('Marchés › IPO')).toBe('MARCHES IPO');
    expect(findCommand('macro  TAUX')).toBe('/macro/taux');
    expect(findCommand('Marchés › Séances')).toBe('/marches/seances');
    expect(findCommand('rio cours', 'RIO')).toBe('/actions/RIO/cours');
    expect(findCommand('rio cours')).toBeNull();
  });
  it('la palette filtre mot par mot, dans n’importe quel ordre, et le numéro d’onglet compte', () => {
    const entries = navEntries('RIO');
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
    expect(matchEntries(entries, 'taux mac').map((e) => e.path)).toEqual(['/macro/taux']);
    expect(matchEntries(entries, '5').map((e) => e.path)).toContain(findCommand('macro'));
    expect(matchEntries(entries, 'rio cours').map((e) => e.path)).toEqual(['/actions/RIO/cours']);
    expect(matchEntries(entries, '  ')).toBe(entries);
    expect(matchEntries(entries, 'zzz')).toEqual([]);
  });
  it('Entrée ne prend jamais la première cotation trouvée', () => {
    const fresh = [{ symbol: 'RIO' }, { symbol: 'RIO.L' }];
    expect(commandTarget('rio.l', { fresh })).toBe('/actions/RIO.L/synthese');
    // « Rio Tinto » a un espace : aucun symbole tel quel, la liste reste ouverte.
    expect(commandTarget('Rio Tinto', { fresh })).toBeNull();
    expect(commandTarget('aixa.de')).toBe('/actions/AIXA.DE/synthese');
    expect(commandTarget('x', { highlighted: { symbol: 'RIO.L' } })).toBe('/actions/RIO.L/synthese');
    expect(commandTarget('   ')).toBeNull();
  });
});

describe('le voyant, en fonction pure', () => {
  it('trois états, et un 200 non « ok » n’est pas un OK', () => {
    expect(healthLight({ isPending: true }).text).toBe('SVC …');
    expect(healthLight({ data: HEALTH_OK }).text).toBe('SVC OK');
    expect(healthLight({ data: HEALTH_OK }).title).toMatch(/relevé le 21\/11 15:00 \(Paris\)/);
    expect(healthLight({ data: { status: 'degraded' } })).toMatchObject({ text: 'SVC —', title: 'Statut servi : degraded' });
    const down = healthLight({ data: { ...HEALTH_OK, db: { postgres_connected: false } } });
    expect(down.title).toMatch(/base Postgres non connectée/);
  });
  it('la raison d’un échec relaie le back, et n’invente pas de cause réseau', () => {
    expect(healthFailureReason({ response: { status: 503, data: { detail: 'maintenance' } } })).toBe('Le back a répondu HTTP 503 : maintenance');
    expect(healthFailureReason({ code: 'ECONNABORTED', message: 'timeout of 8000ms exceeded' })).toMatch(/délai d’attente dépassé/);
    expect(healthFailureReason({ code: 'ERR_NETWORK', message: 'Network Error' })).toMatch(/le navigateur ne dit pas laquelle/);
  });
});
