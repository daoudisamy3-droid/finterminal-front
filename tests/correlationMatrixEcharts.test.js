// SANS mock : le vrai ECharts 6, rendu SVG côté serveur (aucun canvas, aucun
// réseau). Le test mocké de correlationMatrix.test.jsx vérifie l'OPTION ; au
// labo, il a laissé passer « Heatmap must use with visualMap », que seul le
// vrai moteur lève.
import { afterEach, describe, expect, it } from 'vitest';
import { init, use } from 'echarts/core';
import { HeatmapChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, VisualMapComponent } from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';

import { buildOption } from '../src/components/portfolio/CorrelationMatrix';
import { DARK_FALLBACK } from '../src/theme/useThemeColors';

use([HeatmapChart, GridComponent, VisualMapComponent, TooltipComponent, SVGRenderer]);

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

let chart = null;
const ssrChart = () => {
  chart = init(null, null, { renderer: 'svg', ssr: true, width: 400, height: 300 });
  return chart;
};
afterEach(() => {
  chart?.dispose();
  chart = null;
});

// Nombre de cases dessinées : chaque élément graphique de la série heatmap.
function drawnCells(c) {
  let count = 0;
  c.getModel().eachSeriesByType('heatmap', (series) => {
    series.getData().each((idx) => {
      if (series.getData().getItemGraphicEl(idx)) count += 1;
    });
  });
  return count;
}

describe('CorrelationMatrix — vrai ECharts (SSR SVG)', () => {
  it('l’option se pose sans exception et dessine n² cases, la nulle comprise', () => {
    const c = ssrChart();
    const option = buildOption(portfolio, DARK_FALLBACK);
    expect(() => c.setOption(option)).not.toThrow();
    expect(option.series).toHaveLength(1);
    expect(drawnCells(c)).toBe(9);
    const svg = c.renderToSVGString();
    // Libellés : 3 diagonales, 4 valeurs servies, 2 cases nulles en « — ».
    expect(svg.match(/>1,00</g) ?? []).toHaveLength(3);
    expect(svg.match(/>—</g) ?? []).toHaveLength(2);
    expect(svg).toContain('>0,32<');
  });

  it('la case nulle et la diagonale gardent leur couleur de case, pas la palette', () => {
    const option = buildOption(portfolio, DARK_FALLBACK);
    const data = option.series[0].data;
    const nulls = data.filter((d) => d.isNull);
    const diag = data.filter((d) => d.isDiagonal);
    expect(nulls).toHaveLength(2);
    expect(diag).toHaveLength(3);
    for (const d of nulls) expect(d.itemStyle.color).toBe(DARK_FALLBACK.bgCard);
    for (const d of diag) expect(d.itemStyle.color).toBe(DARK_FALLBACK.bgHover);
    // Couleur EFFECTIVEMENT dessinée : le style par case l'emporte sur visualMap.
    const c = ssrChart();
    c.setOption(option);
    const series = c.getModel().getSeriesByIndex(0);
    const fills = data.map((_, idx) => series.getData().getItemGraphicEl(idx)?.style?.fill);
    data.forEach((d, idx) => {
      if (d.isNull) expect(fills[idx]).toBe(DARK_FALLBACK.bgCard);
      else if (d.isDiagonal) expect(fills[idx]).toBe(DARK_FALLBACK.bgHover);
      else expect([DARK_FALLBACK.bgCard, DARK_FALLBACK.bgHover]).not.toContain(fills[idx]);
    });
    // Les cases servies prennent la palette de visualMap (deux teintes ici).
    const paletteFills = new Set(fills.filter((_, idx) => !data[idx].isNull && !data[idx].isDiagonal));
    const pieceColors = option.visualMap.pieces.map((p) => p.color);
    for (const f of paletteFills) expect(pieceColors).toContain(f);
    expect(paletteFills.size).toBe(2);
  });

  it('témoin : une option à deux séries lève « Heatmap must use with visualMap »', () => {
    const option = buildOption(portfolio, DARK_FALLBACK);
    const data = option.series[0].data;
    const [base] = option.series;
    const twoSeries = {
      ...option,
      visualMap: { ...option.visualMap, seriesIndex: 0 },
      series: [
        { ...base, data: data.filter((d) => !d.isNull && !d.isDiagonal) },
        { ...base, data: data.filter((d) => d.isNull || d.isDiagonal) },
      ],
    };
    expect(() => ssrChart().setOption(twoSeries)).toThrow(/Heatmap must use with visualMap/);
  });
});
