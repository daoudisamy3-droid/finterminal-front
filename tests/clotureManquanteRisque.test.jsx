// F64 — sur Portefeuille › Risque, le risque et le stress disent quelle ligne
// attend sa clôture (back D90-1 et D90-2, bloc `session_check`). Corps des vraies
// routes, portefeuille d'exemple.
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FX from '../scripts/fixtures/risk_session_2026_12_05.json';
import { sessionCloseLines } from '../src/utils/sessionClose';
import { historicalStressView } from '../src/utils/portfolioStress';

const state = vi.hoisted(() => ({ risk: {}, stress: {} }));
vi.mock('../src/hooks/usePortfolioRisk', () => ({
  usePortfolioRisk: () => state.risk,
}));
vi.mock('../src/hooks/usePortfolioHistoricalStress', () => ({
  usePortfolioHistoricalStress: () => state.stress,
}));

import RiskSection from '../src/components/portfolio/RiskSection';
import StressHistoricalSection from '../src/components/portfolio/StressHistoricalSection';

const body = (route, name) => FX[route][name].body;
const ready = (data) => ({ isLoading: false, isError: false, data });
const mount = (node) => render(<MemoryRouter>{node}</MemoryRouter>);

const BEHIND =
  'Calculé avec la clôture du 03/12/2026 pour AIXA.DE : sa place a coté depuis (séance de référence : 04/12/2026), aucune clôture plus récente n’est publiée.';

describe('Portefeuille › Risque : quelle ligne attend sa clôture', () => {
  it('les corps figés portent bien les cas qu’on croit', () => {
    for (const route of ['risk', 'stress']) {
      expect(body(route, 'attente').session_check.complete).toBe(false);
      expect(body(route, 'complete').session_check.complete).toBe(true);
      expect(body(route, 'non_jugee').session_check.complete).toBeNull();
      expect(FX[route].vide._http_status).toBe(404);
    }
  });

  it('une ligne en retard : sa dernière clôture, son ticker, la séance de référence', () => {
    expect(sessionCloseLines(body('risk', 'attente').session_check)).toEqual([BEHIND]);
    expect(sessionCloseLines(body('stress', 'attente').session_check, 'Poids calculés')).toEqual([
      BEHIND.replace('Calculé', 'Poids calculés'),
    ]);
  });

  it('deux dates de clôture font deux phrases, les tickers d’une même date ensemble, ordre servi', () => {
    const check = body('risk', 'attente').session_check;
    const [first] = check.lines_behind;
    const many = {
      ...check,
      lines_behind: [
        { ...first, ticker: 'AIXA' },
        first,
        { ...first, ticker: 'RIO', last_close: '2026-12-02' },
      ],
    };
    const lines = sessionCloseLines(many);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('la clôture du 03/12/2026 pour AIXA, AIXA.DE :');
    expect(lines[1]).toContain('la clôture du 02/12/2026 pour RIO :');
  });

  it('séance complète, ou serveur sans le bloc : rien', () => {
    expect(sessionCloseLines(body('risk', 'complete').session_check)).toEqual([]);
    expect(sessionCloseLines(undefined)).toEqual([]);
    expect(sessionCloseLines(null)).toEqual([]);
  });

  it('`complete: null` dit « non vérifié », par raison, un code inconnu gardé', () => {
    const check = body('risk', 'non_jugee').session_check;
    expect(sessionCloseLines(check)).toEqual([
      'Retard de clôture non vérifié pour : AIXA.DE, KO, JNJ (date hors du calendrier publié).',
    ]);
    expect(
      sessionCloseLines({
        ...check,
        lines_not_checked: [
          { ticker: '6525.T', reason: 'exchange_not_tabulated' },
          { ticker: 'XYZ', reason: 'motif_neuf' },
        ],
      }),
    ).toEqual([
      'Retard de clôture non vérifié pour : 6525.T (place sans calendrier ici).',
      'Retard de clôture non vérifié pour : XYZ (motif_neuf).',
    ]);
    expect(sessionCloseLines({ complete: null })).toEqual(['Retard de clôture non vérifié.']);
  });

  it('un retard ET une ligne non jugée : les deux sont dits', () => {
    const check = {
      ...body('risk', 'attente').session_check,
      lines_not_checked: [{ ticker: '6525.T', reason: 'exchange_not_tabulated' }],
    };
    expect(sessionCloseLines(check)).toHaveLength(2);
  });

  it('carte Risque : la phrase à l’écran, absente quand tout est publié', () => {
    state.risk = ready(body('risk', 'attente'));
    const { unmount } = mount(<RiskSection />);
    expect(screen.getByText(BEHIND)).toBeTruthy();
    unmount();
    state.risk = ready(body('risk', 'complete'));
    mount(<RiskSection />);
    expect(screen.queryByText(/clôture la plus|aucune clôture plus récente|non vérifié pour/)).toBeNull();
  });

  it('carte Stress : les poids disent leur clôture', () => {
    state.stress = ready(historicalStressView(body('stress', 'attente')));
    const { unmount } = mount(<StressHistoricalSection />);
    expect(screen.getByText(BEHIND.replace('Calculé', 'Poids calculés'))).toBeTruthy();
    unmount();
    state.stress = ready(historicalStressView(body('stress', 'complete')));
    mount(<StressHistoricalSection />);
    expect(screen.queryByText(/aucune clôture plus récente|non vérifié pour/)).toBeNull();
  });
});
