// F39 : le bloc des surprises dit la période couverte, et ne tire aucun « Beat
// Rate » de publications vieilles de plus de 18 mois. Corps de la vraie route.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import fixture from '../scripts/fixtures/surprises_anciennes_2026_11_28.json';
import EarningsSurprisesTable from '../src/components/analysts/EarningsSurprisesTable.jsx';
import { extractEarningsSurprises } from '../src/utils/tickerData.js';

const monter = (symbol) =>
  render(<EarningsSurprisesTable surprises={extractEarningsSurprises(fixture[symbol].body)} currency="USD" />);

describe('surprises de résultats : période couverte et publications anciennes', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 28, 15, 0));
  });
  afterEach(() => vi.useRealTimers());

  it('RIO : publications de 2002 à 2008, aucun Beat Rate, la raison est dite', () => {
    monter('RIO');
    expect(screen.getByText('Surprises historiques (11 publications)')).toBeTruthy();
    expect(screen.getByText('Du 31/01/2002 au 26/08/2008')).toBeTruthy();
    expect(screen.queryByText(/Taux de résultats au-dessus de l’attendu :/)).toBeNull();
    expect(
      screen.getByText(
        'La source n’a aucune publication plus récente que le 26/08/2008 : pas de taux de résultats au-dessus de l’attendu sur des résultats aussi anciens.',
      ),
    ).toBeTruthy();
    // Les lignes datées restent lisibles.
    expect(screen.getAllByRole('row')).toHaveLength(12);
  });

  it('RIO.L : même règle, dernière publication en 2016', () => {
    monter('RIO.L');
    expect(screen.getByText('Surprises historiques (4 publications)')).toBeTruthy();
    expect(screen.queryByText(/Taux de résultats au-dessus de l’attendu :/)).toBeNull();
  });

  it('EOG, à jour : le taux reste, avec la période, sans le mot « trimestre » au titre', () => {
    monter('EOG');
    expect(screen.getByText('Surprises historiques (12 publications)')).toBeTruthy();
    expect(screen.getByText('Du 22/02/2024 au 05/11/2026')).toBeTruthy();
    expect(screen.getByText('Taux de résultats au-dessus de l’attendu :')).toBeTruthy();
    expect(screen.queryByText(/aucune publication plus récente/)).toBeNull();
  });
});
