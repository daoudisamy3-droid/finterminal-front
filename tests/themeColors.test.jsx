import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { useUiStore } from '../src/stores/uiStore';
import { DARK_FALLBACK, VARS, useThemeColors, withAlpha } from '../src/theme/useThemeColors';

afterEach(() => {
  document.documentElement.style.removeProperty('--ft-bg');
  act(() => useUiStore.getState().setTheme('dark'));
});

const css = readFileSync(resolve(__dirname, '..', 'src/theme/tokens.css'), 'utf8');
const block = (sel) => {
  const i = css.indexOf(sel);
  return css.slice(css.indexOf('{', i), css.indexOf('}', i));
};
const val = (blk, name) => (blk.match(new RegExp(`${name}\\s*:\\s*([^;]+);`)) || [])[1]?.trim();

describe('useThemeColors (F3-b)', () => {
  it('rend le repli sombre sous jsdom (aucune feuille de style chargée)', () => {
    const { result } = renderHook(() => useThemeColors());
    expect(result.current).toEqual(DARK_FALLBACK);
  });

  it('relit la variable CSS quand le thème change', () => {
    const { result } = renderHook(() => useThemeColors());
    expect(result.current.bg).toBe(DARK_FALLBACK.bg);
    document.documentElement.style.setProperty('--ft-bg', '#F9F9FB');
    act(() => useUiStore.getState().setTheme('light'));
    expect(result.current.bg).toBe('#F9F9FB');
    // Une variable non posée garde le repli, jamais une chaîne vide.
    expect(result.current.textPrimary).toBe(DARK_FALLBACK.textPrimary);
  });

  it('le repli reprend exactement le bloc sombre de tokens.css', () => {
    const dark = block(':root, :root[data-theme="dark"]');
    expect(Object.keys(DARK_FALLBACK)).toEqual(Object.keys(VARS));
    for (const [key, name] of Object.entries(VARS)) {
      expect(val(dark, name), name).toBe(DARK_FALLBACK[key]);
    }
  });

  it('chaque variable lue existe aussi dans le bloc clair', () => {
    const light = block(':root[data-theme="light"]');
    for (const name of Object.values(VARS)) expect(val(light, name), name).toBeTruthy();
  });

  it('withAlpha n’ajoute une opacité qu’à un #RRGGBB', () => {
    expect(withAlpha('#2FC580', '40')).toBe('#2FC58040');
    expect(withAlpha('rgba(245,165,36,.10)', '40')).toBe('rgba(245,165,36,.10)');
  });
});
