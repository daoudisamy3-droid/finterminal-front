// F89 : le taux de résultats au-dessus de l'attendu garde la couleur du texte
// (les seuils 75 % / 50 % n'avaient aucune source), les en-têtes sont en
// français, et le taux dit sur combien de publications il est calculé.
// Corps de la vraie route (fixture de F39 : EOG, source yfinance).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import fixture from '../scripts/fixtures/surprises_anciennes_2026_11_28.json';
import EarningsSurprisesTable from '../src/components/analysts/EarningsSurprisesTable.jsx';
import { extractEarningsSurprises, computeBeatRate, beatRateSample } from '../src/utils/tickerData.js';

const lignes = extractEarningsSurprises(fixture.EOG.body);
const monter = (surprises = lignes) => render(<EarningsSurprisesTable surprises={surprises} currency="USD" />);

describe('surprises de résultats : taux sans teinte, libellés français', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 6, 12, 0));
  });
  afterEach(() => vi.useRealTimers());

  it('le taux garde la couleur du texte, quel que soit son niveau', () => {
    monter();
    const taux = screen.getByTestId('taux-au-dessus-attendu');
    expect(taux.className).toContain('text-text-primary');
    expect(taux.className).not.toMatch(/semantic-/);
    // Même rendu pour un taux de 100 % et de 0 % : aucun seuil.
    for (const [reel, attendu] of [[2, 1], [1, 2]]) {
      const { unmount } = monter([
        { date: '2026-11-05', epsActual: reel, epsEstimated: attendu, surprisePct: null },
        { date: '2026-08-05', epsActual: reel, epsEstimated: attendu, surprisePct: null },
      ]);
      const t = screen.getAllByTestId('taux-au-dessus-attendu').at(-1);
      expect(t.className).not.toMatch(/semantic-/);
      unmount();
    }
  });

  it('les en-têtes sont en français', () => {
    monter();
    for (const mot of ['Taux de résultats au-dessus de l’attendu :', 'BPA attendu', 'BPA publié']) {
      expect(screen.getByText(mot)).toBeTruthy();
    }
    for (const anglais of [/Beat Rate/, /EPS Estimé/, /EPS Réel/, /Historique earnings/]) {
      expect(screen.queryByText(anglais)).toBeNull();
    }
  });

  it('l’état vide aussi', () => {
    render(<EarningsSurprisesTable surprises={[]} />);
    expect(screen.getByText('Historique des résultats')).toBeTruthy();
  });

  it('le taux dit sur combien de publications il est calculé', () => {
    monter();
    const n = beatRateSample(lignes);
    // Mesuré : la ligne à venir (23/02/2027, sans publié) est déjà écartée par
    // l'extracteur, donc les douze lignes du tableau sont comparables.
    expect(n).toBe(12);
    expect(computeBeatRate(lignes)).not.toBeNull();
    expect(screen.getByText(new RegExp(`sur ${n} publications comparables`))).toBeTruthy();
  });

  it('beatRateSample ignore les lignes sans attendu ou sans publié', () => {
    expect(beatRateSample(null)).toBe(0);
    expect(
      beatRateSample([
        { epsActual: 1, epsEstimated: 0.5 },
        { epsActual: null, epsEstimated: 0.5 },
        { epsActual: 1, epsEstimated: null },
        { epsActual: 0, epsEstimated: 0 },
      ]),
    ).toBe(2);
  });
});
