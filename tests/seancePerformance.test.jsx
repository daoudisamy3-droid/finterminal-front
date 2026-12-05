// F62 — sous la carte Performance, l'écran dit à quelle séance la comparaison
// s'arrête et ce qui attend sa clôture (back D91-2, forme v5). Corps de la vraie
// route, portefeuille d'exemple.
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FX from '../scripts/fixtures/performance_session_2026_12_05.json';
import { portfolioPerformanceView } from '../src/utils/portfolioPerformance';
import { performanceSessionLines } from '../src/utils/performanceSession';

const state = vi.hoisted(() => ({ value: {} }));
vi.mock('../src/hooks/usePortfolioPerformance', () => ({
  usePortfolioPerformance: () => state.value,
}));

import PerformanceCard from '../src/components/portfolio/PerformanceCard';

const body = (name) => FX[name].body;
const lines = (name) => performanceSessionLines(body(name).session_check);

function show(payload) {
  state.value = { isLoading: false, isError: false, data: portfolioPerformanceView(payload) };
  return render(
    <MemoryRouter>
      <PerformanceCard />
    </MemoryRouter>,
  );
}

describe('Portefeuille › Performance : quelle séance attend sa clôture', () => {
  it('les corps figés portent bien les cas qu’on croit', () => {
    expect(body('attente').session_check.complete).toBe(false);
    expect(body('attente_indice').session_check.sessions_excluded[0].lines_behind).toEqual([]);
    expect(body('complete').session_check.complete).toBe(true);
    expect(body('non_jugee').session_check.complete).toBeNull();
    expect(body('vide').unavailable_reason).toBe('no_transaction');
  });

  it('séance exclue : la date d’arrêt, la séance attendue et ce qui manque', () => {
    expect(lines('attente')).toEqual([
      'Performance arrêtée au 03/12/2026 : la séance du 04/12/2026 attend la clôture de : AIXA.DE, l’indice.',
    ]);
    expect(lines('attente_indice')).toEqual([
      'Performance arrêtée au 03/12/2026 : la séance du 04/12/2026 attend la clôture de : l’indice.',
    ]);
  });

  it('plusieurs séances exclues restent dans l’ordre servi', () => {
    const check = body('attente').session_check;
    const two = {
      ...check,
      settled_session: '2026-12-02',
      sessions_excluded: [
        ...check.sessions_excluded,
        { date: '2026-12-03', lines_behind: [], benchmark_behind: true },
      ],
    };
    expect(performanceSessionLines(two)).toEqual([
      'Performance arrêtée au 02/12/2026 : la séance du 04/12/2026 attend la clôture de : AIXA.DE, l’indice ; la séance du 03/12/2026 attend la clôture de : l’indice.',
    ]);
  });

  it('aucune séance commune : pas de date d’arrêt inventée', () => {
    expect(
      performanceSessionLines({ ...body('attente').session_check, settled_session: null }),
    ).toEqual(['La séance du 04/12/2026 attend la clôture de : AIXA.DE, l’indice.']);
  });

  it('séance complète : rien de plus', () => {
    expect(lines('complete')).toEqual([]);
  });

  it('`null` dit « non vérifié » pour les places nommées, une fois chacune', () => {
    expect(lines('non_jugee')).toEqual(['Retard de clôture non vérifié pour : AIXA.DE, l’indice.']);
    const check = body('non_jugee').session_check;
    const twice = { ...check, lines_not_checked: [...check.lines_not_checked, ...check.lines_not_checked] };
    expect(performanceSessionLines(twice)).toEqual(lines('non_jugee'));
    expect(
      performanceSessionLines({ ...check, lines_not_checked: [], benchmark_not_checked: 'no_series' }),
    ).toEqual(['Retard de clôture non vérifié pour : l’indice.']);
    expect(performanceSessionLines({ complete: null })).toEqual(['Retard de clôture non vérifié.']);
  });

  it('une séance exclue ET une place non jugée : les deux sont dites', () => {
    const check = {
      ...body('attente').session_check,
      lines_not_checked: [{ date: '2026-12-04', ticker: '6525.T', reason: 'exchange_not_judged' }],
    };
    expect(performanceSessionLines(check)).toHaveLength(2);
    expect(performanceSessionLines(check)[1]).toBe('Retard de clôture non vérifié pour : 6525.T.');
  });

  it('serveur d’avant la forme v5 : rien', () => {
    const { session_check: _gone, ...old } = body('attente');
    expect(portfolioPerformanceView(old).sessionLines).toEqual([]);
    expect(performanceSessionLines(undefined)).toEqual([]);
  });

  it('la phrase est à l’écran de la carte, et absente quand tout est écrit', () => {
    const { unmount } = show(body('attente'));
    expect(screen.getByText(/attend la clôture de : AIXA\.DE, l’indice/)).toBeTruthy();
    unmount();
    show(body('complete'));
    expect(screen.queryByText(/attend la clôture|non vérifié pour/)).toBeNull();
  });
});
