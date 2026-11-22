import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SEMANTIC_COLORS } from '../src/components/markets/colors.js';

const root = resolve(__dirname, '..');
const VARS = [
  '--ft-bg', '--ft-bg-card', '--ft-bg-hover', '--ft-border', '--ft-border-hover',
  '--ft-text-primary', '--ft-text-secondary', '--ft-text-tertiary', '--ft-text-disabled',
  '--ft-positive', '--ft-negative', '--ft-warning', '--ft-info', '--ft-premium',
  '--ft-accent', '--ft-accent-bg', '--ft-select', '--ft-select-bg',
];
// Jetons qui reçoivent un modificateur d'opacité Tailwind (/40, /10…).
const RGB = ['--ft-positive', '--ft-negative', '--ft-warning', '--ft-info', '--ft-premium'];

const css = readFileSync(resolve(root, 'src/theme/tokens.css'), 'utf8');
const value = (name) => (css.match(new RegExp(`${name}\\s*:\\s*([^;]+);`)) || [])[1]?.trim();
const hexToChannels = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
};

describe('jetons de la palette', () => {
  it.each(VARS)('définit %s', (name) => {
    expect(value(name)).toBeTruthy();
  });

  // Le labo écrivait `\s` dans un gabarit sans l'échapper (mineur reporté du
  // lot 1) : son motif cherchait la lettre « s ». Ici, le canal RGB doit
  // redonner le hex exact, sinon /40 et le plein n'ont pas la même teinte.
  it.each(RGB)('%s-rgb a les mêmes canaux que %s', (name) => {
    expect(value(`${name}-rgb`)).toBe(hexToChannels(value(name)));
  });

  // F3-a (lot 3 du labo, tâche 1) : un bloc sombre (défaut) et un bloc clair.
  describe('thèmes sombre et clair', () => {
    const block = (sel) => {
      const i = css.indexOf(sel);
      expect(i).toBeGreaterThan(-1);
      return css.slice(css.indexOf('{', i), css.indexOf('}', i));
    };
    const dark = block(':root, :root[data-theme="dark"]');
    const light = block(':root[data-theme="light"]');
    const val = (blk, name) => (blk.match(new RegExp(`${name}\\s*:\\s*([^;]+);`)) || [])[1]?.trim();
    const ALL = [...VARS, '--ft-positive-bg', '--ft-negative-bg', '--ft-info-bg', ...RGB.map((n) => `${n}-rgb`)];
    it.each(ALL)('%s est défini dans les deux blocs', (name) => {
      expect(val(dark, name)).toBeTruthy();
      expect(val(light, name)).toBeTruthy();
    });
    it.each(RGB)('%s-rgb du clair a les canaux de %s du clair', (name) => {
      expect(val(light, `${name}-rgb`)).toBe(hexToChannels(val(light, name)));
    });
    it('le fond clair vaut #F9F9FB, le sombre ne change pas', () => {
      expect(val(light, '--ft-bg')).toBe('#F9F9FB');
      expect(val(dark, '--ft-bg')).toBe('#0A0D12');
    });
    it('color-scheme suit chaque bloc', () => {
      expect(dark).toMatch(/color-scheme:\s*dark;/);
      expect(light).toMatch(/color-scheme:\s*light;/);
    });
  });

  it('tailwind.config.js lit les variables, sans hex en dur sur le fond et le texte', async () => {
    const { colors } = (await import(resolve(root, 'tailwind.config.js'))).default.theme.extend;
    expect(colors.semantic['positive-bg']).toBe('var(--ft-positive-bg)');
    expect(colors.semantic['negative-bg']).toBe('var(--ft-negative-bg)');
    expect(colors.semantic['info-bg']).toBe('var(--ft-info-bg)');
    expect(colors.bg.DEFAULT).toBe('var(--ft-bg)');
    expect(colors.text.primary).toBe('var(--ft-text-primary)');
    expect(colors.semantic.positive).toBe('rgb(var(--ft-positive-rgb) / <alpha-value>)');
    expect(colors.accent.DEFAULT).toBe('var(--ft-accent)');
    expect(colors.select.DEFAULT).toBe('var(--ft-select)');
  });

  it('index.css importe tokens.css et active tnum/cv11', () => {
    const idx = readFileSync(resolve(root, 'src/index.css'), 'utf8');
    expect(idx).toContain("theme/tokens.css");
    expect(idx).toMatch(/font-feature-settings:\s*"tnum",\s*"cv11"/);
    expect(idx).not.toMatch(/#0A0E14|#E5E9F0/i);
  });

  // Les marchés dessinent en styles en ligne : leurs hex doivent suivre la palette.
  it('markets/colors.js est aligné sur la palette', () => {
    expect(SEMANTIC_COLORS.textPrimary).toBe(value('--ft-text-primary'));
    expect(SEMANTIC_COLORS.textSecondary).toBe(value('--ft-text-secondary'));
    expect(SEMANTIC_COLORS.textTertiary).toBe(value('--ft-text-tertiary'));
    expect(SEMANTIC_COLORS.textMuted).toBe(value('--ft-text-disabled'));
    expect(SEMANTIC_COLORS.greenMid).toBe(value('--ft-positive'));
    expect(SEMANTIC_COLORS.redMid).toBe(value('--ft-negative'));
    expect(SEMANTIC_COLORS.amber).toBe(value('--ft-accent'));
  });
});
