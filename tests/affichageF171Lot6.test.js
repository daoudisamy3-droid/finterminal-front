// F171-6 (Z6-6) : un rapport de division se lit à la française. Le corps FMP est
// celui de la vraie route (NVDA, relevé le 2026-12-29, 5 divisions dont un 3:2).
// Le chemin yfinance sert un facteur flottant : aucun titre du panel n'est servi
// par yfinance ce jour-là, la forme vient de la description de l'outil MCP
// (`{"2026-07-17 00:00:00-04:00": 1.02}`), les valeurs sont celles du test.
import { describe, it, expect } from 'vitest';
import nvda from '../scripts/fixtures/splits_nvda_2026_12_29.json';
import { extractSplitsList, splitRatioLabel } from '../src/utils/tickerData';

describe('Z6-6 rapport de division', () => {
  it('chemin FMP : numérateur et dénominateur servis, un 3:2 reste 3:2', () => {
    const rows = extractSplitsList(nvda);
    expect(rows.map((r) => r.ratio)).toEqual(['10:1', '4:1', '3:2', '2:1', '2:1']);
  });

  it('chemin yfinance : 0.1 est un regroupement 1 pour 10, plus « 0.1:1 »', () => {
    const rows = extractSplitsList({
      data: { splits: { '2024-06-10 00:00:00-04:00': 0.1, '2021-07-20 00:00:00-04:00': 4, '2007-09-11 00:00:00-04:00': 1.5 } },
    });
    expect(rows.map((r) => r.ratio)).toEqual(['1:10', '4:1', '1,5:1']);
  });

  it('une valeur absente ou nulle reste « — », jamais « null:1 »', () => {
    expect(splitRatioLabel(null, 1)).toBe('—');
    expect(splitRatioLabel(0, 1)).toBe('—');
    expect(splitRatioLabel(undefined, undefined)).toBe('—');
  });

  it('un regroupement par la forme FMP s’écrit 1:N', () => {
    expect(splitRatioLabel(1, 10)).toBe('1:10');
    expect(splitRatioLabel(2, 5)).toBe('1:2,5');
  });
});
