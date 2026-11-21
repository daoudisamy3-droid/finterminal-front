// F1-d : la coquille terminal (tâche 6 du labo, Review Focus 3 et 4).
// Le réseau est simulé ICI SEULEMENT (`vi.mock` de `lib/api`) : la coquille est
// montée dans un routeur en mémoire, avec la vraie table de routes et des
// écrans factices.
import { Suspense } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Outlet, useLocation, useRoutes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../src/lib/api', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchHealth: vi.fn(),
  fetchPortfolioSummary: vi.fn(),
  fetchWatchlist: vi.fn(),
  fetchSymbolSearch: vi.fn(),
}));

import * as api from '../src/lib/api';
import AppShell, { shortcutFor } from '../src/components/shell/AppShell';
import { commandTarget, promptFor } from '../src/components/shell/CommandLine';
import { findCommand, normalizeCommand } from '../src/components/shell/navCommands';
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

beforeEach(() => {
  vi.mocked(api.fetchHealth).mockReset().mockResolvedValue(HEALTH_OK);
  vi.mocked(api.fetchPortfolioSummary).mockReset().mockResolvedValue({ open_positions: [] });
  vi.mocked(api.fetchWatchlist).mockReset().mockResolvedValue({ items: [], total: 0, count: 0 });
  vi.mocked(api.fetchSymbolSearch).mockReset().mockResolvedValue(null);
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
