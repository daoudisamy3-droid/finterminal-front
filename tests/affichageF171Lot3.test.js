// F171, lot 3 (audit d'affichage du 25/12, constats Z4-11, Z4-12, Z6-2, Z6-8).
// Les quatre défauts sont des libellés de rendu : aucune fonction pure ne les
// porte, donc le test lit les composants et épingle le correctif, comme le
// font les gardes de source du dépôt. Le formateur de date partagé est lui
// exécuté, sur la forme servie (ISO) et sur une forme qu'il ne reconnaît pas.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dayDisplay } from '../src/utils/marketsSectorPerformance.js';

const source = (chemin) => readFileSync(join(__dirname, '..', 'src', chemin), 'utf-8');

describe('Z4-11 — SKEW : dates en jj/mm/aaaa', () => {
  const tab = source('components/markets/volatility/VolatilityTab.jsx');

  it('l’axe et l’infobulle passent par le formateur de date, jamais la valeur brute', () => {
    expect(tab).toContain('tickFormatter={dayDisplay}');
    expect(tab).toContain('{dayDisplay(row.date)}');
    expect(tab).not.toContain('{row.date}');
  });

  it('le formateur rend 24/12/2026 pour 2026-12-24 et laisse une forme inconnue telle quelle', () => {
    expect(dayDisplay('2026-12-24')).toBe('24/12/2026');
    expect(dayDisplay('24/12/2026')).toBe('24/12/2026');
  });
});

describe('Z4-12 — détail d’un secteur : l’infobulle dit le jour entier', () => {
  const detail = source('components/markets/sectorPerformance/SectorDetail.jsx');

  it('les deux courbes quotidiennes ont un libellé d’infobulle distinct de l’axe', () => {
    expect(detail).toContain('labelFormatter={formatLabel}');
    expect(detail.match(/formatLabel=\{\(\w\) => dayDisplay\(\w\) \?\? ''\}/g)).toHaveLength(2);
  });
});

describe('Z6-2 — industrie : le poids est une part du marché', () => {
  it('ne dit plus « de son secteur »', () => {
    const pane = source('components/discovery/SectorsPane.jsx');
    expect(pane).not.toContain('de son secteur');
    expect(pane).toContain('du marché ·');
  });
});

describe('Z6-8 — fondamentaux sectoriels : la barre d’une médiane négative se distingue', () => {
  it('une médiane négative prend la couleur négative', () => {
    const pane = source('components/discovery/SectorFundamentalsPane.jsx');
    expect(pane).toContain("row.median < 0 ? 'bg-semantic-negative' : 'bg-semantic-info'");
  });
});
