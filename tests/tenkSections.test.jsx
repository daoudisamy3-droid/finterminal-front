// R47-2 : la carte « volume des sections » sur la sortie de la VRAIE route.
// Le hook est simulé ici seulement ; la vue est calculée par la vraie fonction.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const FX = JSON.parse(
  readFileSync(join(__dirname, '..', 'scripts', 'fixtures', 'tenk_sections_2026_11_28.json'), 'utf8')
);

const { hook } = vi.hoisted(() => ({ hook: vi.fn() }));
vi.mock('../src/hooks/useTickerTenkSections', () => ({ useTickerTenkSections: hook }));

import TenkSectionsCard from '../src/components/filings/TenkSectionsCard';

const ready = (data) => ({ isLoading: false, isError: false, data });
const mount = (state) => {
  hook.mockReturnValue(state);
  return render(
    <MemoryRouter>
      <TenkSectionsCard symbol="EOG" />
    </MemoryRouter>
  );
};

beforeEach(() => {
  cleanup();
  hook.mockReset();
});

describe('volume des sections du 10-K', () => {
  it('EOG : cinq sections, les écarts servis, un lien par rapport', () => {
    mount(ready(FX.EOG));
    expect(screen.getAllByRole('row')).toHaveLength(6);
    // Écarts identiques à ceux de la production lue au MCP le 2026-11-28.
    const text = document.body.textContent.replace(/\s/g, ' ');
    expect(text).toContain('La section a gagné 9,3 % en volume');
    expect(text).toContain('La section a perdu 4,1 % en volume');
    expect(text).toContain('renvoi');
    const links = screen.getAllByRole('link', { name: 'Lire sur EDGAR' });
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      FX.EOG.data.latest.document_url,
      FX.EOG.data.previous.document_url,
    ]);
    expect(links[0].getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('RIO : aucun 10-K, la phrase du serveur, aucun tableau', () => {
    mount(ready(FX.RIO));
    expect(screen.getByText(FX.RIO.data.detail)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('titre hors du jeu : la phrase du serveur', () => {
    mount(ready(FX.CRWD));
    expect(screen.getByText(FX.CRWD.detail)).toBeTruthy();
  });

  it('chargement puis panne : le titre reste, aucun chiffre', () => {
    mount({ isLoading: true, isError: false, data: undefined });
    expect(screen.getByText(/volume des sections/)).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    cleanup();
    mount({ isLoading: false, isError: true, data: undefined });
    expect(screen.getByText(/n’ont pas pu être chargées/)).toBeTruthy();
  });
});
