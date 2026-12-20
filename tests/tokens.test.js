import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { marketPalette, pnlTextHex, heatmapColors } from '../src/components/markets/palette.js';
import { VARS as THEME_VARS, DARK_FALLBACK } from '../src/theme/useThemeColors.js';

const root = resolve(__dirname, '..');
const VARS = [
  '--ft-bg', '--ft-bg-card', '--ft-bg-hover', '--ft-border', '--ft-border-hover',
  '--ft-text-primary', '--ft-text-secondary', '--ft-text-tertiary', '--ft-text-disabled',
  '--ft-positive', '--ft-negative', '--ft-warning', '--ft-info', '--ft-premium',
  '--ft-accent', '--ft-accent-bg', '--ft-select', '--ft-select-bg',
];
// Jetons qui reçoivent un modificateur d'opacité Tailwind (/40, /10…).
const RGB = ['--ft-positive', '--ft-negative', '--ft-warning', '--ft-info', '--ft-premium', '--ft-border', '--ft-border-hover'];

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
    // F3-c : le voile et l'ombre de la vue agrandie d'un Panel suivent le thème.
    it.each(['--ft-overlay', '--ft-shadow-elev'])('%s est défini dans les deux blocs, différent', (name) => {
      expect(val(dark, name)).toBeTruthy();
      expect(val(light, name)).toBeTruthy();
      expect(val(dark, name)).not.toBe(val(light, name));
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
    expect(colors.border.DEFAULT).toBe('rgb(var(--ft-border-rgb) / <alpha-value>)');
    expect(colors.border.hover).toBe('rgb(var(--ft-border-hover-rgb) / <alpha-value>)');
    expect(colors.accent.DEFAULT).toBe('var(--ft-accent)');
    expect(colors.select.DEFAULT).toBe('var(--ft-select)');
    expect(colors.overlay).toBe('var(--ft-overlay)');
    const { boxShadow } = (await import(resolve(root, 'tailwind.config.js'))).default.theme.extend;
    expect(boxShadow.elev).toBe('var(--ft-shadow-elev)');
  });

  it('index.css importe tokens.css et active tnum/cv11', () => {
    const idx = readFileSync(resolve(root, 'src/index.css'), 'utf8');
    expect(idx).toContain("theme/tokens.css");
    expect(idx).toMatch(/font-feature-settings:\s*"tnum",\s*"cv11"/);
    expect(idx).not.toMatch(/#0A0E14|#E5E9F0/i);
  });

  // F3-b2 : la palette des marchés est DÉRIVÉE du thème, dans les deux blocs.
  describe('markets/colors.js suit le thème', () => {
    const blockOf = (sel) => {
      const i = css.indexOf(sel);
      return css.slice(css.indexOf('{', i), css.indexOf('}', i));
    };
    const themeOf = (sel) => {
      const blk = blockOf(sel);
      const v = (name) => (blk.match(new RegExp(`${name}\\s*:\\s*([^;]+);`)) || [])[1]?.trim();
      return Object.fromEntries(Object.entries(THEME_VARS).map(([k, name]) => [k, v(name)]));
    };
    it.each([
      ['sombre', ':root, :root[data-theme="dark"]'],
      ['clair', ':root[data-theme="light"]'],
    ])('en %s, texte, gain, perte et ambre sont les jetons du bloc', (_, sel) => {
      const t = themeOf(sel);
      const C = marketPalette(t);
      expect(C.textPrimary).toBe(t.textPrimary);
      expect(C.textSecondary).toBe(t.textSecondary);
      expect(C.textTertiary).toBe(t.textTertiary);
      // F5 : texte informatif, jamais le gris « désactivé » (1,8:1).
      expect(C.textMuted).toBe(t.textTertiary);
      expect(C.greenMid).toBe(t.positive);
      expect(C.redMid).toBe(t.negative);
      expect(C.amber).toBe(t.accent);
      // Voiles : la couleur du texte du thème plus une opacité, lisible en attribut SVG.
      expect(C.cardBorder).toBe(`${t.textPrimary}14`);
      expect(C.cardBg).toBe(`${t.textPrimary}08`);
      expect(C.amberSoft).toBe(`${t.accent}26`);
    });
    it('le repli sombre redonne les valeurs de l’ancienne palette figée', () => {
      const C = marketPalette(DARK_FALLBACK);
      expect([C.textPrimary, C.greenMid, C.redMid, C.amber]).toEqual(['#E6E9EF', '#2FC580', '#F0544F', '#F5A524']);
    });
    it('pnlTextHex et heatmapColors lisent la palette reçue', () => {
      const light = marketPalette(themeOf(':root[data-theme="light"]'));
      // F5 : gain et texte discret du clair foncés pour atteindre 4,5:1.
      expect(pnlTextHex(light, 0.5)).toBe('#1F7B53');
      expect(pnlTextHex(light, -0.5)).toBe('#CE2C31');
      expect(pnlTextHex(light, null)).toBe('#60646C');
      expect(heatmapColors(light, null)).toEqual({ bg: '#1C20240A', fg: '#6A6C76' });
      // Les cases pleines sont des teintes de donnée : identiques dans les deux thèmes.
      expect(heatmapColors(light, 3)).toEqual(heatmapColors(marketPalette(DARK_FALLBACK), 3));
    });
  });
});
