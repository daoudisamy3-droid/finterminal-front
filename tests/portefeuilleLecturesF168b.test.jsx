// F168-2 — trois lectures trompeuses du portefeuille (audit d'affichage du
// 25/12, constats Z3-4, Z2-4, Z2-10). Corps des VRAIES routes `/summary`,
// `/history` et de la vraie fonction du Treynor ; rien n'est écrit à la main.
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import PROD from '../scripts/fixtures/summary_v11_2026_09_14.json';
import FIX from '../scripts/fixtures/portefeuille_lectures_f168_2_2026_12_28.json';
import PERF from '../scripts/fixtures/performance_session_2026_12_05.json';
import {
  RECEIVED_DIVIDENDS_LABEL,
  soldDividendsSentence,
  soldLinesDividends,
} from '../src/utils/soldDividends';
import {
  mergeValueSeries,
  normalizePortfolioHistory,
  partialValueSentence,
} from '../src/utils/portfolioSeries';
import { portfolioPerformanceView } from '../src/utils/portfolioPerformance';

// jsdom n'a pas de ResizeObserver ; le conteneur de recharts en pose un.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const history = vi.hoisted(() => ({ value: {} }));
vi.mock('../src/hooks/usePortfolioHistory', () => ({
  usePortfolioHistory: () => history.value,
}));
vi.mock('../src/hooks/usePortfolioBenchmark', () => ({
  usePortfolioBenchmark: () => ({ isLoading: false, isError: true, data: undefined }),
}));

import PortfolioValueChart from '../src/components/portfolio/PortfolioValueChart';

describe('Z3-4 : « Dividendes perçus » dit qu’il ne compte que les lignes détenues', () => {
  it('le corps de production porte bien le cas : VOXR vendue, 0,10 $ saisis', () => {
    const voxr = PROD.closed_positions.find((p) => p.ticker === 'VOXR');
    expect(voxr.dividends_native).toBe(0.1);
    expect(voxr.dividends_status).toBe('recorded');
  });

  it('le libellé nomme son périmètre', () => {
    expect(RECEIVED_DIVIDENDS_LABEL).toBe('Dividendes perçus (lignes détenues)');
  });

  it('les lignes vendues qui ont perçu sont nommées, en devise, les autres non', () => {
    expect(soldLinesDividends(PROD.closed_positions)).toEqual([{ ticker: 'VOXR', text: '$ 0,10' }]);
    expect(soldDividendsSentence(PROD.closed_positions)).toBe(
      'Hors de ce total, perçus sur des lignes vendues : VOXR $ 0,10 (en devise, sans total en euros).'
    );
  });

  it('aucune ligne vendue n’a rien perçu : aucune phrase', () => {
    const zero = PROD.closed_positions.filter((p) => p.ticker !== 'VOXR');
    expect(zero.length).toBeGreaterThan(0);
    expect(soldDividendsSentence(zero)).toBeNull();
    expect(soldDividendsSentence(undefined)).toBeNull();
  });
});

describe('Z2-4 : la courbe marque les séances qui ne valorisent pas toutes les lignes', () => {
  const gap = normalizePortfolioHistory(FIX.history.gap.body);
  const complete = normalizePortfolioHistory(FIX.history.complete.body);

  it('le gel porte bien un trou : 135 séances complètes sur 149', () => {
    expect(FIX.history.gap._http_status).toBe(200);
    expect(gap.completePoints).toBe(135);
    expect(gap.sessions).toBe(149);
    expect(complete.completePoints).toBe(complete.sessions);
  });

  it('chaque séance servie `complete: false` avec une valeur est marquée, et elles seules', () => {
    const rows = mergeValueSeries(gap, null);
    const served = FIX.history.gap.body.points.filter((p) => p.complete === false && p.value_eur !== null);
    expect(rows.filter((r) => r.portfolioPartial).map((r) => r.date)).toEqual(served.map((p) => p.date));
    expect(served.length).toBe(14);
    expect(mergeValueSeries(complete, null).some((r) => r.portfolioPartial)).toBe(false);
  });

  it('la valeur partielle est bien plus basse que la veille complète : c’est la plongée sans marque', () => {
    const pts = FIX.history.gap.body.points;
    const i = pts.findIndex((p) => p.complete === false);
    expect(pts[i].value_eur).toBeLessThan(pts[i - 1].value_eur);
  });

  it('la phrase cite les deux comptes servis, et se tait quand tout est complet', () => {
    expect(partialValueSentence(gap)).toMatch(/^135 séances sur 149 valorisent toutes les lignes détenues\./);
    expect(partialValueSentence(complete)).toBeNull();
    expect(partialValueSentence({ ...gap, completePoints: null })).toBeNull();
  });

  it('le graphique rend la légende et la phrase', () => {
    history.value = { isLoading: false, isError: false, data: gap };
    render(<PortfolioValueChart />);
    expect(screen.getByText('valeur partielle')).toBeTruthy();
    expect(screen.getByText(/135 séances sur 149/)).toBeTruthy();
  });
});

describe('Z2-10 : le Treynor est un rendement annuel, pas un ratio nu', () => {
  const rel = FIX.treynor.relative;

  it('la vraie fonction le sert en fraction, l’alpha de Jensen en pour cent', () => {
    expect(rel.treynor.unavailable_reason).toBeNull();
    expect(rel.treynor.value).toBeGreaterThan(0.2);
    expect(rel.treynor.value).toBeLessThan(0.3);
    expect(rel.jensen_alpha_pct.value).toBeGreaterThan(1);
  });

  it('il s’affiche en pour cent par an, avec son unité dans le libellé', () => {
    const body = { ...PERF.complete.body, relative: rel };
    const row = portfolioPerformanceView(body).relative.rows.find((r) => r.key === 'treynor');
    expect(row.label).toBe('Treynor (rendement annuel par unité de bêta)');
    expect(row.text).toBe('+25,21 %');
  });
});
