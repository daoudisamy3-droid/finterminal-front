import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// echarts/core est mocké : jsdom n'a pas de canvas. On vérifie l'OPTION transmise.
const echarts = vi.hoisted(() => {
  const instance = { setOption: vi.fn(), resize: vi.fn(), dispose: vi.fn() };
  return { instance, init: vi.fn(() => instance), use: vi.fn() };
});
vi.mock('echarts/core', () => ({ init: echarts.init, use: echarts.use }));
vi.mock('echarts/charts', () => ({ HeatmapChart: {} }));
vi.mock('echarts/components', () => ({
  GridComponent: {},
  VisualMapComponent: {},
  TooltipComponent: {},
}));
vi.mock('echarts/renderers', () => ({ CanvasRenderer: {} }));

import CorrelationMatrix from '../src/components/portfolio/CorrelationMatrix';
import { useUiStore } from '../src/stores/uiStore';
import { formatNumber } from '../src/utils/format';

// Exemple illustratif — pas des données servies.
const portfolio = {
  tickers: ['AAA', 'BBB', 'CCC'],
  correlation: [
    [0.9999999999999999, 0.32, -0.6],
    [0.32, 1.0000000000000002, null],
    [-0.6, null, 1],
  ],
  pairwise_sessions: { 'AAA|BBB': 250, 'CCC|AAA': 240 },
};

const lastOption = () => {
  const calls = echarts.instance.setOption.mock.calls;
  return calls[calls.length - 1][0];
};

// EChart est chargé à la demande (React.lazy) : on attend le premier setOption.
const renderMatrix = async (p = portfolio, props = {}) => {
  const view = render(<CorrelationMatrix portfolio={p} {...props} />);
  await waitFor(() => expect(echarts.instance.setOption).toHaveBeenCalled());
  return view;
};

beforeEach(() => {
  echarts.instance.setOption.mockClear();
  echarts.instance.resize.mockClear();
  echarts.instance.dispose.mockClear();
  echarts.init.mockClear();
});
afterEach(() => act(() => useUiStore.getState().setTheme('dark')));

describe('CorrelationMatrix (ECharts)', () => {
  it('porte une case par paire servie, avec rho tel que servi (2 décimales FR)', async () => {
    await renderMatrix();
    const [series] = lastOption().series;
    const pairs = { ...series, data: series.data.filter((d) => !d.isNull && !d.isDiagonal) };
    // 6 cases hors diagonale, dont 2 nulles (CCC/BBB des deux côtés) : 4 numériques.
    expect(pairs.data).toHaveLength(4);
    const texts = pairs.data.map((d) => d.text).sort();
    expect(texts).toEqual(
      [formatNumber(0.32, 2), formatNumber(0.32, 2), formatNumber(-0.6, 2), formatNumber(-0.6, 2)].sort()
    );
    expect(pairs.label.formatter({ data: pairs.data[0] })).toBe(pairs.data[0].text);
    expect(pairs.data.find((d) => d.value[2] === 0.32).text).toBe('0,32');
  });

  it('une corrélation null donne une case sans couleur de palette, libellée « — », jamais 0', async () => {
    await renderMatrix();
    expect(lastOption().series).toHaveLength(1);
    const [neutral] = lastOption().series;
    const nulls = neutral.data.filter((d) => d.isNull);
    expect(nulls).toHaveLength(2);
    for (const cell of nulls) {
      // ECharts saute toute case NaN/null (HeatmapView) : valeur numérique de substitution.
      expect(Number.isFinite(cell.value[2])).toBe(true);
      expect(cell.isNull).toBe(true);
      expect(cell.text).toBe('—');
      expect(cell.itemStyle.color).toBeTruthy();
    }
    // La diagonale est repérée par l'indice et imprime 1,00, même servie à 0,9999999999999999.
    expect(neutral.data.filter((d) => d.isDiagonal && d.text === '1,00')).toHaveLength(3);
    // Une seule série, pilotée par visualMap ; la légende ne filtre pas.
    expect(lastOption().visualMap.seriesIndex).toBe(0);
    expect(lastOption().visualMap.selectedMode).toBe(false);
  });

  it('coupe l’affichage à 0,25 et 0,50 de chaque côté, avec une légende française', async () => {
    await renderMatrix();
    const { pieces } = lastOption().visualMap;
    expect(pieces).toHaveLength(6);
    expect(pieces.map((p) => p.label)).toEqual([
      'forte négative',
      'modérée négative',
      'faible négative',
      'faible positive',
      'modérée positive',
      'forte positive',
    ]);
    const bounds = pieces.flatMap((p) => [p.lt, p.lte, p.gt, p.gte]).filter((x) => x !== undefined);
    expect(new Set(bounds)).toEqual(new Set([-0.5, -0.25, 0, 0.25, 0.5]));
  });

  it('légende en HTML, qui passe à la ligne : le canvas n’en dessine aucune', async () => {
    await renderMatrix();
    // Mesuré dans Chromium : six pièces sur une ligne débordaient d'un cadre de 535 px.
    expect(lastOption().visualMap.show).toBe(false);
    const legend = screen.getByRole('list', { name: 'Légende des teintes' });
    expect(legend.className).toContain('flex-wrap');
    for (const label of lastOption().visualMap.pieces.map((p) => p.label)) {
      expect(legend).toHaveTextContent(label);
    }
  });

  it('teintes info et premium, jamais les teintes de variation de prix', async () => {
    await renderMatrix();
    const colors = lastOption().visualMap.pieces.map((p) => p.color.toUpperCase());
    // Les paliers forts sont la teinte pure du thème sombre.
    expect(colors[0]).toBe('#4DA3FF');
    expect(colors[5]).toBe('#9367F7'); // violet éclairci par F5 (4,5:1)
    for (const c of colors) {
      expect(['#2FC580', '#F0544F']).not.toContain(c);
    }
  });

  it('garde le nombre de séances de la paire dans l’infobulle, rien si non servi', async () => {
    await renderMatrix();
    const { formatter } = lastOption().tooltip;
    const [pairs] = lastOption().series;
    const served = pairs.data.find((d) => d.value[2] === 0.32 && d.pair.includes('AAA') && d.pair.includes('BBB'));
    expect(formatter({ data: served })).toContain('AAA / BBB');
    expect(formatter({ data: served })).toContain('0,32');
    expect(formatter({ data: served })).toContain('250 séances communes');
    const reversed = pairs.data.find((d) => d.value[2] === -0.6 && d.pair.includes('CCC'));
    expect(formatter({ data: reversed })).toContain('240 séances');
    const unserved = pairs.data.find((d) => d.isNull);
    expect(formatter({ data: unserved })).not.toMatch(/séances/);
    expect(formatter({ data: unserved })).toContain('corrélation non servie');
  });

  it('un seul titre : la phrase, pas de graphique', () => {
    render(<CorrelationMatrix portfolio={{ tickers: ['AAA'], correlation: [[1]] }} />);
    expect(screen.getByText('Une seule ligne : pas de corrélation à montrer')).toBeInTheDocument();
    expect(echarts.init).not.toHaveBeenCalled();
  });

  it('aucune matrice servie : rien du tout', () => {
    const { container } = render(<CorrelationMatrix portfolio={{ tickers: ['AAA', 'BBB'] }} />);
    expect(container).toBeEmptyDOMElement();
    expect(echarts.init).not.toHaveBeenCalled();
  });

  it('nomme l’image et double le graphique par un tableau lisible', async () => {
    await renderMatrix();
    expect(screen.getByRole('img', { name: 'Matrice de corrélation de 3 lignes' })).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(table.className).toContain('sr-only');
    expect(table).toHaveTextContent('0,32');
    expect(table).toHaveTextContent('—');
  });

  it('agrandie, prend la hauteur du dialogue', async () => {
    await renderMatrix(portfolio, { expanded: true });
    expect(screen.getByRole('img').style.height).toBe('70vh');
  });

  it('appelle dispose au démontage', async () => {
    const { unmount } = await renderMatrix();
    expect(echarts.instance.dispose).not.toHaveBeenCalled();
    unmount();
    expect(echarts.instance.dispose).toHaveBeenCalledTimes(1);
  });

  it('rappelle setOption quand le thème change', async () => {
    await renderMatrix();
    const before = echarts.instance.setOption.mock.calls.length;
    document.documentElement.style.setProperty('--ft-info', '#112233');
    act(() => useUiStore.getState().setTheme('light'));
    document.documentElement.style.removeProperty('--ft-info');
    expect(echarts.instance.setOption.mock.calls.length).toBeGreaterThan(before);
  });

  it('garde l’infobulle d’une paire à 0,996 et la retire sur la diagonale', async () => {
    await renderMatrix({
      tickers: ['A', 'B'],
      correlation: [
        [1, 0.996],
        [0.996, 1],
      ],
    });
    const { formatter } = lastOption().tooltip;
    const [series] = lastOption().series;
    const pair = series.data.find((d) => !d.isDiagonal);
    const diagonal = series.data.find((d) => d.isDiagonal);
    expect(pair.text).toBe('1,00');
    expect(formatter({ data: pair })).toContain('A / B');
    expect(formatter({ data: diagonal })).toBe('');
  });

  it('distingue trois paliers quand le thème sert des rgb()', async () => {
    document.documentElement.style.setProperty('--ft-info', 'rgb(77, 163, 255)');
    document.documentElement.style.setProperty('--ft-premium', 'rgba(139, 92, 246, 1)');
    document.documentElement.style.setProperty('--ft-bg-hover', 'rgb(21, 26, 35)');
    act(() => useUiStore.getState().setTheme('light'));
    await renderMatrix();
    const colors = lastOption().visualMap.pieces.map((p) => p.color);
    for (const side of [colors.slice(0, 3), colors.slice(3)]) {
      expect(new Set(side).size).toBe(3);
    }
    for (const v of ['--ft-info', '--ft-premium', '--ft-bg-hover']) {
      document.documentElement.style.removeProperty(v);
    }
  });
});
