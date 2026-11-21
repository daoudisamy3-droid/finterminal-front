// F2-b (lot 2 du labo, tâche 2) : le classement de Marchés › Mouvements vit dans
// l'ADRESSE (`?classement=`), et l'Aperçu porte une bande hausses/baisses de
// cinq lignes. Le hook est remplacé : ce qui est testé, c'est quel écran une
// adresse demande, quand la bande lit, et ce qu'elle garde du corps servi.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, act } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

const { calls, bodies } = vi.hoisted(() => ({ calls: [], bodies: {} }));
vi.mock('../src/hooks/useMarketsMovers', () => ({
  useMarketsMovers: (screenKey, opts = {}) => {
    calls.push([screenKey, opts.enabled ?? true]);
    const body = bodies[screenKey];
    return { isLoading: !body, isError: false, data: body };
  },
}));

import MoversTab from '../src/components/markets/movers/MoversTab';
import MoversStrip from '../src/components/markets/movers/MoversStrip';

const HERE = dirname(fileURLToPath(import.meta.url));
// Corps sortis de la vraie route du back (`gen_markets_movers_2026_11_17.py`).
const FX = JSON.parse(readFileSync(join(HERE, '..', 'scripts', 'fixtures', 'markets_movers_2026_11_17.json'), 'utf-8'));

function Where() {
  const loc = useLocation();
  return <p data-testid="adresse">{`${loc.pathname}${loc.search}`}</p>;
}
const at = (path, ui) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      {ui}
      <Where />
    </MemoryRouter>
  );
const screensAsked = () => calls.map(([s]) => s);

beforeEach(() => {
  cleanup();
  calls.length = 0;
  for (const k of Object.keys(bodies)) delete bodies[k];
});

describe('Mouvements : l’écran vient de l’adresse', () => {
  it.each([
    ['/marches/mouvements', 'day_gainers'],
    ['/marches/mouvements?classement=day_losers', 'day_losers'],
    ['/marches/mouvements?classement=most_shorted_stocks', 'most_shorted_stocks'],
    // Inconnu : le premier écran, jamais un écran hors liste demandé au back (422).
    ['/marches/mouvements?classement=inconnu', 'day_gainers'],
  ])('%s demande %s, et lui seul', (path, expected) => {
    at(path, <MoversTab />);
    expect(new Set(screensAsked())).toEqual(new Set([expected]));
  });

  it('un clic sur un écran l’écrit dans l’adresse', () => {
    at('/marches/mouvements', <MoversTab />);
    act(() => screen.getByRole('tab', { name: 'Plus fortes baisses' }).click());
    expect(screen.getByTestId('adresse').textContent).toBe('/marches/mouvements?classement=day_losers');
    expect(screensAsked().at(-1)).toBe('day_losers');
    expect(screen.getByRole('tab', { name: 'Plus fortes baisses' }).getAttribute('aria-selected')).toBe('true');
  });

  it('chaque symbole ouvre sa fiche', () => {
    bodies.day_gainers = FX.day_gainers;
    at('/marches/mouvements', <MoversTab />);
    const first = FX.day_gainers.data.quotes[0].symbol;
    expect(screen.getByRole('link', { name: first }).getAttribute('href')).toBe(`/actions/${first}/synthese`);
  });
});

describe('Aperçu : la bande hausses / baisses', () => {
  it('ne lit rien tant qu’elle n’est pas à l’écran', () => {
    at('/marches/apercu', <MoversStrip enabled={false} />);
    expect(calls.every(([, enabled]) => enabled === false)).toBe(true);
    expect(new Set(screensAsked())).toEqual(new Set(['day_gainers', 'day_losers']));
  });

  it('cinq lignes par écran, dans l’ordre servi, avec le lien vers l’onglet', () => {
    bodies.day_gainers = FX.day_gainers;
    bodies.day_losers = FX.day_losers;
    at('/marches/apercu', <MoversStrip />);
    for (const s of ['day_gainers', 'day_losers']) {
      for (const q of FX[s].data.quotes.slice(0, 5)) {
        expect(screen.getByRole('link', { name: q.symbol }).getAttribute('href')).toBe(`/actions/${q.symbol}/synthese`);
      }
      const sixth = FX[s].data.quotes[5].symbol;
      expect(screen.queryByRole('link', { name: sixth })).toBeNull();
    }
    const voir = screen.getAllByRole('link', { name: 'Voir les 25 lignes et le filtre complet' }).map((a) => a.getAttribute('href'));
    expect(voir).toEqual(['/marches/mouvements?classement=day_gainers', '/marches/mouvements?classement=day_losers']);
    // Le filtre passe avec le classement, même réduit à une ligne.
    expect(screen.getAllByText(/^Filtre de Yahoo : cotations américaines seulement/)).toHaveLength(2);
  });

  it('Yahoo muet sur un écran : l’autre reste', () => {
    bodies.day_gainers = FX.YAHOO_MUET;
    bodies.day_losers = FX.day_losers;
    at('/marches/apercu', <MoversStrip />);
    expect(screen.getByText(/Classement indisponible pour l’instant/)).toBeTruthy();
    expect(screen.getByRole('link', { name: FX.day_losers.data.quotes[0].symbol })).toBeTruthy();
  });
});
