import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Le catalogue Ladle (F4-f). Ce que la CI doit garder vrai sans lancer Ladle :
// chaque composant du catalogue a ses histoires, aucune n'appelle le réseau,
// aucune ne porte un chiffre présenté comme réel ni une couleur en dur.

const ROOT = join(__dirname, '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

// Composant -> fichier d'histoires. TickerTape n'y est PAS : il lit trois
// requêtes réseau (`useMarkets*`), et une histoire n'en appelle aucune. Pas de
// `Logo` non plus : le dépôt n'a pas de composant de ce nom (F19, logo
// provisoire dans la barre d'état). `CorrelationMatrix` lit le portefeuille :
// c'est `EChart`, son enveloppe, qui est au catalogue.
const HISTOIRES = {
  Panel: 'src/components/panel/Panel.stories.jsx',
  BlockGroup: 'src/components/panel/BlockGroup.stories.jsx',
  DataTable: 'src/components/table/DataTable.stories.jsx',
  VirtualList: 'src/components/virtual/VirtualList.stories.jsx',
  EChart: 'src/components/charts/EChart.stories.jsx',
};

describe('catalogue Ladle', () => {
  it.each(Object.entries(HISTOIRES))('%s a son fichier d\'histoires', (_nom, chemin) => {
    expect(existsSync(join(ROOT, chemin))).toBe(true);
    expect(read(chemin)).toMatch(/export const \w+/);
  });

  it.each(Object.entries(HISTOIRES))("%s : aucune histoire n'appelle le réseau", (_nom, chemin) => {
    const src = read(chemin);
    expect(src).not.toMatch(/from ['"][./]*\/?hooks\//);
    expect(src).not.toMatch(/lib\/api/);
    expect(src).not.toMatch(/useQuery|axios|fetch\(/);
  });

  it.each(Object.entries(HISTOIRES))('%s : données intitulées « exemple », aucune couleur en dur', (_nom, chemin) => {
    const src = read(chemin);
    expect(src).toMatch(/exemple/);
    expect(src).not.toMatch(/#[0-9a-fA-F]{6,8}\b/);
    expect(src).not.toMatch(/rgba?\(\s*\d/);
  });

  it('le fournisseur ne fait aucun appel réseau et suit le thème de Ladle', () => {
    const src = read('.ladle/components.jsx');
    expect(src).toMatch(/enabled: false/);
    expect(src).toMatch(/globalState\.theme/);
    expect(src).toMatch(/setTheme/);
    expect(src).not.toMatch(/lib\/api/);
  });

  it('Ladle est en dépendance de développement, version exacte, et ses deux scripts sont déclarés', () => {
    const pkg = JSON.parse(read('package.json'));
    expect(pkg.devDependencies['@ladle/react']).toBe('5.1.1');
    expect(pkg.dependencies?.['@ladle/react']).toBeUndefined();
    expect(pkg.scripts.ladle).toBe('ladle serve');
    expect(pkg.scripts['ladle:build']).toBe('ladle build');
  });
});
