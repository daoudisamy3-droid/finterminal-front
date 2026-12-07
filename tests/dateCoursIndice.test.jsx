// F61 — sous la comparaison à l'indice, l'écran dit de quel jour date le cours
// d'ISDW.L (back D91-1, forme v4). Corps de la vraie route, portefeuille d'exemple.
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import FX from '../scripts/fixtures/benchmark_date_2026_12_05.json';
import { normalizePortfolioBenchmark } from '../src/utils/portfolioSeries';
import { benchmarkPriceLine, carriedBenchmarkSentence } from '../src/utils/benchmarkPriceDate';

const state = vi.hoisted(() => ({ value: {} }));
vi.mock('../src/hooks/usePortfolioBenchmark', () => ({
  usePortfolioBenchmark: () => state.value,
}));

import PerformanceHeader from '../src/components/portfolio/PerformanceHeader';

const body = (name) => FX[name].body;
const line = (payload) => benchmarkPriceLine(normalizePortfolioBenchmark(payload));

function show(payload) {
  state.value = { isLoading: false, isError: false, data: normalizePortfolioBenchmark(payload) };
  return render(<PerformanceHeader />);
}

describe('Portefeuille › Synthèse : de quel jour date le cours de l’indice', () => {
  it('les corps figés portent bien les cas qu’on croit', () => {
    expect(body('cotation_officielle').benchmark.last_price_source).toBe('official_quote');
    expect(body('cloture_ecrite').benchmark.last_price_source).toBe('daily_series');
    expect(body('cloture_en_retard').session_check.close_behind).toBe(true);
    expect(body('ferie').session_check.exchange_had_session).toBe(false);
    expect(body('non_jugee').session_check.close_behind).toBeNull();
    expect(body('indice_muet').benchmark.last_price_date).toBeNull();
  });

  it('cotation officielle : date, heure tranchée dans l’ISO, clôture pas encore publiée', () => {
    expect(line(body('cotation_officielle'))).toBe(
      'Cours de l’indice du 04/12/2026 : cotation officielle de 16:35 UTC, la clôture n’est pas encore publiée.',
    );
  });

  it('clôture écrite : la date seule', () => {
    expect(line(body('cloture_ecrite'))).toBe('Cours de l’indice du 04/12/2026.');
  });

  it('clôture en retard : les deux dates, et Londres nommée', () => {
    expect(line(body('cloture_en_retard'))).toBe(
      'Cours de l’indice du 03/12/2026 : Londres n’a pas encore publié la clôture du 04/12/2026.',
    );
  });

  it('un férié de la place n’ajoute rien', () => {
    expect(line(body('ferie'))).toBe('Cours de l’indice du 03/12/2026.');
  });

  it('séance non jugée : « non vérifié », jamais « à jour »', () => {
    expect(line(body('non_jugee'))).toBe(
      'Cours de l’indice du 03/12/2026 : retard de clôture non vérifié.',
    );
  });

  it('sans date ni valeur, ou sur un serveur d’avant la forme v4, rien', () => {
    expect(line(body('indice_muet'))).toBeNull();
    const { session_check: _gone, ...old } = body('cotation_officielle');
    expect(line(old)).toBeNull();
    expect(benchmarkPriceLine(null)).toBeNull();
  });

  it('une valeur sans date se dit non vérifiée ; une autre place n’est pas nommée Londres', () => {
    const base = body('cloture_en_retard');
    expect(line({ ...base, benchmark: { ...base.benchmark, last_price_date: null } })).toBe(
      'Date du cours de l’indice non vérifiée.',
    );
    expect(
      line({ ...base, session_check: { ...base.session_check, exchange_calendar: 'XZZZ' } }),
    ).toContain('la place de cotation n’a pas encore publié');
  });

  it('une heure sans fuseau UTC n’est pas écrite', () => {
    const base = body('cotation_officielle');
    const naive = { ...base.benchmark, last_price_priced_at: '2026-12-04T16:35:17' };
    expect(line({ ...base, benchmark: naive })).toBe(
      'Cours de l’indice du 04/12/2026 : cotation officielle, la clôture n’est pas encore publiée.',
    );
  });

  it('la phrase est à l’écran, sous les trois taux', () => {
    show(body('cotation_officielle'));
    expect(screen.getByText(/cotation officielle de 16:35 UTC/)).toBeTruthy();
  });

  it('la courbe ne met plus un retard sur le compte du calendrier', () => {
    const late = normalizePortfolioBenchmark(body('cloture_en_retard'));
    expect(carriedBenchmarkSentence(late)).toBe(
      '5 séances du benchmark dans le même cas — la place de cotation de ISDW.L n’ouvre pas les mêmes jours que celles du portefeuille, ou n’a pas encore publié la clôture du 04/12/2026.',
    );
    const holiday = normalizePortfolioBenchmark(body('ferie'));
    expect(carriedBenchmarkSentence(holiday)).toBe(
      '5 séances du benchmark dans le même cas — la place de cotation de ISDW.L n’ouvre pas les mêmes jours que celles du portefeuille.',
    );
    expect(carriedBenchmarkSentence(normalizePortfolioBenchmark(body('indice_muet')))).toBeNull();
    expect(carriedBenchmarkSentence(null)).toBeNull();
  });
});
