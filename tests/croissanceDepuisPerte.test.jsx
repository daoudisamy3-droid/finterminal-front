/**
 * F73 — « Croissance attendue du BPA » : quand la base de comparaison est une
 * perte ou zéro, la cellule du titre montre « — », la raison, la base et la
 * prévision. Mesuré le 2026-12-05 sur NAVN : +7 812 % depuis −0,0034 $.
 * Fixture de la vraie route : `gen_growth_perte_2026_12_05.py`.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GrowthEstimatesTable from '../src/components/analysts/GrowthEstimatesTable';
import { useTickerGrowthEstimates } from '../src/hooks/useTickerGrowthEstimates';
import { growthView } from '../src/utils/analysts';
import fixture from '../scripts/fixtures/growth_perte_2026_12_05.json';

vi.mock('../src/hooks/useTickerGrowthEstimates', () => ({ useTickerGrowthEstimates: vi.fn() }));

const mount = (symbol) => {
  useTickerGrowthEstimates.mockReturnValue({ data: growthView(fixture[symbol]), isError: false });
  return render(<GrowthEstimatesTable symbol={symbol} />);
};
const plat = (el) => el.textContent.replace(/\s/g, ' ');
const ligne = (label) => screen.getByText(label).closest('tr');
const cellules = (label) => ligne(label).querySelectorAll('td');

beforeEach(() => useTickerGrowthEstimates.mockReset());
afterEach(cleanup);

describe('F73 — croissance partie d’une perte', () => {
  it('NAVN, exercice en cours : « — », la raison, les montants, pas de pourcentage ni de couleur', () => {
    mount('NAVN');
    const [, titre, indice] = cellules('Exercice en cours');
    const texte = plat(titre);
    expect(texte).toContain('—');
    expect(texte).toContain('L’exercice précédent était en perte : un pourcentage n’a pas de sens.');
    expect(texte).toContain('BPA : $ -0,0034 → $ 0,2622');
    expect(texte).not.toContain('%');
    expect(titre.innerHTML).not.toMatch(/semantic-/);
    expect(plat(indice)).toContain('+33,69 %');
  });

  it('NAVN, exercice suivant : base positive, pourcentage inchangé', () => {
    mount('NAVN');
    expect(plat(cellules('Exercice suivant')[1])).toBe('+53,60 %');
  });

  it('le pied dit que « — » sans mention est une absence, seulement quand une ligne est signalée', () => {
    mount('NAVN');
    expect(screen.getByText(/« — » sans autre mention/)).toBeTruthy();
    cleanup();
    mount('AAPL');
    expect(screen.queryByText(/sans autre mention/)).toBeNull();
    expect(screen.getByText(/« — » : aucune estimation publiée pour la période\./)).toBeTruthy();
  });
});
