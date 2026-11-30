// F46 — la contribution de chaque ligne à l'écart avec l'indice, sur le corps servi par
// la vraie route (portefeuille d'exemple).
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import FX from '../scripts/fixtures/portfolio_contribution_2026_11_30.json';
import { portfolioPerformanceView } from '../src/utils/portfolioPerformance';

const state = vi.hoisted(() => ({ value: {} }));
vi.mock('../src/hooks/usePortfolioPerformance', () => ({
  usePortfolioPerformance: () => state.value,
}));

import PerformanceCard from '../src/components/portfolio/PerformanceCard';

const TITRE = /Ce que chaque ligne a apporté face à l’indice/;
const BLOCK = FX.content.body.active_contribution;

function show(body) {
  state.value = { isLoading: false, isError: false, data: portfolioPerformanceView(body) };
  return render(<PerformanceCard />);
}

const withBlock = (patch) => ({ ...FX.content.body, active_contribution: { ...BLOCK, ...patch } });
const bloc = () => screen.getByText(TITRE).parentElement;
const line = (container, ticker) =>
  [...container.querySelector(`[data-contribution="${ticker}"]`).cells].map((td) => td.textContent);

describe('Portefeuille › Performance : ce que chaque ligne a apporté face à l’indice', () => {
  it('rend l’écart et les lignes dans l’ordre servi, sous le pont', () => {
    const { container } = show(FX.content.body);
    const order = [...container.querySelectorAll('[data-contribution]')].map((tr) => tr.dataset.contribution);
    expect(order).toEqual(BLOCK.lines.map((l) => l.ticker));
    expect(within(bloc()).getByText('+47,73 pt')).toBeTruthy();
    expect(bloc().textContent).toContain('ISDW.L');
    const titres = screen.getByText(/D’où vient la performance/).compareDocumentPosition(screen.getByText(TITRE));
    expect(titres & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('chaque contribution porte son écart entre les deux méthodes, et le TWR est à part', () => {
    const { container } = show(FX.content.body);
    expect(line(container, 'KO')).toEqual(['KO', '+15,09 pt', '+1,37 pt', '+16,78 pt', '29,38 %', '189']);
    // Aucune ligne de total : rien ne s'additionne à l'écran.
    expect(bloc().querySelector('tfoot')).toBeNull();
  });

  it('nomme la ligne où les deux méthodes s’écartent le plus, avec les deux chiffres', () => {
    show(FX.content.body);
    const text = bloc().textContent;
    expect(text).toContain('AIXA.DE : +32,24 pt par Carino, +33,88 pt par Menchero');
  });

  it('dit à côté le regroupement par ISIN et la ligne sans ISIN', () => {
    show(FX.content.body);
    const text = bloc().textContent;
    expect(text).toContain('AIXA.DE + AIXA.F');
    expect(text).toContain('+29,15 pt par Carino, +31,57 pt par Menchero');
    expect(text).toContain('Sans code ISIN, jamais rapprochée d’une autre : JNJ.');
  });

  it('ni la note du back ni un nom de champ à l’écran', () => {
    show(FX.content.body);
    const text = bloc().textContent;
    expect(text).not.toContain(BLOCK.note);
    expect(text).not.toMatch(/_pp|_pct|carino_|`/);
  });

  it('bloc refusé : la raison en français, aucun tableau', () => {
    const { container } = show(FX.refused.body);
    expect(within(bloc()).getByText(/ne redonne pas l’écart avec l’indice/)).toBeTruthy();
    expect(container.querySelector('[data-contribution]')).toBeNull();
  });

  it('raison inconnue : son code ; méthode inconnue : aucun tableau', () => {
    const first = show({ ...FX.content.body, active_contribution: { unavailable_reason: 'raison_neuve' } });
    expect(screen.getByText('raison_neuve')).toBeTruthy();
    first.unmount();
    const { container } = show(withBlock({ link: 'autre' }));
    expect(screen.getByText(/méthode que cet écran ne connaît pas/)).toBeTruthy();
    expect(container.querySelector('[data-contribution]')).toBeNull();
  });

  it('un serveur sans le bloc, ou un portefeuille vide, ne montre rien', () => {
    const { active_contribution, ...sans } = FX.content.body;
    const first = show(sans);
    expect(screen.queryByText(TITRE)).toBeNull();
    first.unmount();
    show(FX.empty.body);
    expect(screen.queryByText(TITRE)).toBeNull();
  });
});
