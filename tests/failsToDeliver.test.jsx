// R40-2 : la carte « défauts de livraison » sur la sortie de la VRAIE route.
// Le hook est simulé ici seulement ; la vue est calculée par la vraie fonction.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const FX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'fails_to_deliver_2026_12_03.json'), 'utf8')
);

const { hook } = vi.hoisted(() => ({ hook: vi.fn() }));
vi.mock('../src/hooks/useTickerFailsToDeliver', () => ({ useTickerFailsToDeliver: hook }));

import FailsToDeliverCard from '../src/components/smart-money/FailsToDeliverCard';

const ready = (data) => ({ isLoading: false, isError: false, data });
const mount = (state) => {
  hook.mockReturnValue(state);
  return render(
    <MemoryRouter>
      <FailsToDeliverCard symbol="RS" />
    </MemoryRouter>
  );
};
const text = () => document.body.textContent.replace(/\s/g, ' ');
const rows = () => screen.getAllByRole('row').length - 1;

beforeEach(() => {
  cleanup();
  hook.mockReset();
});

describe('défauts de livraison', () => {
  it('RS : dix dates avec une ligne, puis toutes, puis les 248 dates couvertes', () => {
    mount(ready(FX.RS));
    expect(rows()).toBe(10);
    expect(text()).toContain('13/11/2026');
    expect(text()).toContain('$ 448,08');
    expect(text()).toContain('naked');
    fireEvent.click(screen.getByRole('button', { name: 'Voir les 38 dates avec une ligne' }));
    expect(rows()).toBe(38);
    fireEvent.click(screen.getByRole('button', { name: 'Voir les 248 dates couvertes' }));
    expect(rows()).toBe(248);
    expect(screen.getAllByText('aucune ligne publiée').length).toBe(210);
    fireEvent.click(screen.getByRole('button', { name: 'Revenir aux dix dernières' }));
    expect(rows()).toBe(10);
  });

  it('aucune ligne sur un an : le zéro cité, aucun tableau', () => {
    mount(ready(FX.ZZZZQ));
    expect(text()).toContain('Aucune ligne publiée sur les 248 dates couvertes');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('titre hors du jeu : la phrase du serveur', () => {
    mount(ready(FX.CRWD));
    expect(screen.getByText(FX.CRWD.detail)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('chargement puis panne : le titre reste, aucun chiffre', () => {
    mount({ isLoading: true, isError: false, data: undefined });
    expect(screen.getByText(/Défauts de livraison/)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    cleanup();
    mount({ isLoading: false, isError: true, data: undefined });
    expect(screen.getByText(/n’ont pas pu être chargés/)).toBeTruthy();
  });
});
