// F97 : Marchés › Mouvements et la bande de l'Aperçu disent de quelle séance
// sont les hausses et les baisses. Lu au MCP le lundi 2026-12-07 avant
// l'ouverture : les « hausses du jour » étaient celles du vendredi 04/12. Le
// hook est remplacé ; les corps sortent de la vraie route après D130
// (`gen_markets_movers_seance_2026_12_07.py`).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { bodies } = vi.hoisted(() => ({ bodies: {} }));
vi.mock('../src/hooks/useMarketsMovers', () => ({
  useMarketsMovers: (screenKey) => {
    const body = bodies[screenKey];
    return { isLoading: !body, isError: false, data: body };
  },
}));

import MoversTab from '../src/components/markets/movers/MoversTab';
import MoversStrip from '../src/components/markets/movers/MoversStrip';

const HERE = dirname(fileURLToPath(import.meta.url));
const FS = JSON.parse(
  readFileSync(join(HERE, '..', 'scripts', 'fixtures', 'markets_movers_seance_2026_12_07.json'), 'utf-8')
);

const at = (path, ui) => render(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>);

beforeEach(() => {
  cleanup();
  for (const k of Object.keys(bodies)) delete bodies[k];
});

describe('Mouvements : la séance en tête de l’onglet', () => {
  it('une seule séance : sa date, l’état servi et l’heure de lecture, sans colonne « Séance »', () => {
    bodies.day_gainers = FS.day_gainers;
    at('/marches/mouvements', <MoversTab />);
    expect(screen.getByRole('heading', { name: 'Séance du 04/12/2026' })).toBeTruthy();
    expect(screen.getByText('État de séance servi : pré-ouverture (25 lignes)')).toBeTruthy();
    expect(screen.getByText('Lu chez Yahoo le 07/12/2026 à 10:18 UTC')).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Variation de la séance' })).toBeTruthy();
    expect(screen.queryByRole('columnheader', { name: 'Séance' })).toBeNull();
  });

  it('deux séances : dites avec leur nombre de lignes, et chaque ligne dit la sienne', () => {
    bodies.day_gainers = FS.DEUX_SEANCES;
    at('/marches/mouvements', <MoversTab />);
    expect(
      screen.getByRole('heading', {
        name: 'Plusieurs séances dans cet écran : 04/12/2026 (15 lignes), 07/12/2026 (10 lignes)',
      })
    ).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Séance' })).toBeTruthy();
    expect(screen.getAllByText('07/12/2026')).toHaveLength(10);
    expect(screen.getAllByText('04/12/2026')).toHaveLength(15);
  });

  it('date absente : dite avec sa raison, jamais devinée', () => {
    bodies.day_losers = FS.SANS_DATE;
    at('/marches/mouvements?classement=day_losers', <MoversTab />);
    expect(screen.getByRole('heading', { name: 'Séance du 04/12/2026 (22 lignes)' })).toBeTruthy();
    expect(screen.getByText('3 lignes sans date de séance : heure de cotation non servie par Yahoo')).toBeTruthy();
    expect(screen.getAllByText('heure de cotation non servie par Yahoo')).toHaveLength(3);
  });

  it('serveur d’avant D130 : la date est dite non servie', () => {
    bodies.most_actives = FS.AVANT_D130;
    at('/marches/mouvements?classement=most_actives', <MoversTab />);
    expect(
      screen.getByRole('heading', {
        name: 'Date de la séance non servie : ces variations peuvent être celles d’une séance précédente',
      })
    ).toBeTruthy();
  });

  it('en chargement : aucune date affichée', () => {
    at('/marches/mouvements', <MoversTab />);
    expect(screen.queryByText(/Séance du/)).toBeNull();
  });
});

describe('Aperçu : la séance de chaque colonne de la bande', () => {
  it('la date des cinq lignes montrées, pour chaque écran', () => {
    bodies.day_gainers = FS.DEUX_SEANCES;
    bodies.day_losers = FS.day_losers;
    at('/marches/apercu', <MoversStrip />);
    expect(screen.getByText('Mouvements de la séance')).toBeTruthy();
    // Les cinq premières lignes du mélange dérivé sont toutes du 07/12.
    expect(screen.getByText('Séance du 07/12/2026')).toBeTruthy();
    expect(screen.getByText('Séance du 04/12/2026')).toBeTruthy();
    expect(screen.getAllByText(/État de séance servi : pré-ouverture \(5 lignes\)/)).toHaveLength(2);
  });
});
