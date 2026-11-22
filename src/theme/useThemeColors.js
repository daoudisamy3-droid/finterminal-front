import { useMemo } from 'react';

import { useUiStore } from '../stores/uiStore';

// Les bibliothèques de graphiques (recharts, SVG, lightweight-charts) veulent
// des couleurs RÉSOLUES : un attribut SVG ou un canvas ne lit pas var(--ft-…).
// Le hook relit donc les jetons de tokens.css sur <html> à chaque changement
// de thème (F3-b, lot 3 du labo, tâche 2).

// Variable CSS de tokens.css lue pour chaque clé du hook.
export const VARS = {
  bg: '--ft-bg',
  bgCard: '--ft-bg-card',
  bgHover: '--ft-bg-hover',
  border: '--ft-border',
  borderHover: '--ft-border-hover',
  textPrimary: '--ft-text-primary',
  textSecondary: '--ft-text-secondary',
  textTertiary: '--ft-text-tertiary',
  textDisabled: '--ft-text-disabled',
  positive: '--ft-positive',
  negative: '--ft-negative',
  warning: '--ft-warning',
  info: '--ft-info',
  infoBg: '--ft-info-bg',
  premium: '--ft-premium',
  accent: '--ft-accent',
  accentBg: '--ft-accent-bg',
  select: '--ft-select',
};

// Copie exacte du bloc sombre de tokens.css (tests/themeColors.test.jsx
// vérifie l'égalité, clé par clé). Sous jsdom aucune feuille de style n'est
// chargée : la lecture rend une chaîne vide, et c'est ce repli qui sert.
export const DARK_FALLBACK = {
  bg: '#0A0D12',
  bgCard: '#10141B',
  bgHover: '#151A23',
  border: '#1F2632',
  borderHover: '#2B3443',
  textPrimary: '#E6E9EF',
  textSecondary: '#97A1B0',
  textTertiary: '#5C6677',
  textDisabled: '#3A4252',
  positive: '#2FC580',
  negative: '#F0544F',
  warning: '#FFB800',
  info: '#4DA3FF',
  infoBg: '#0F2A4D',
  premium: '#8B5CF6',
  accent: '#F5A524',
  accentBg: 'rgba(245,165,36,.10)',
  select: '#4DA3FF',
};

export function readThemeColors() {
  let style = null;
  try {
    style = typeof document !== 'undefined' ? getComputedStyle(document.documentElement) : null;
  } catch {
    style = null;
  }
  const out = {};
  for (const key of Object.keys(VARS)) {
    const raw = style ? style.getPropertyValue(VARS[key]).trim() : '';
    out[key] = raw || DARK_FALLBACK[key];
  }
  return out;
}

/**
 * Ajoute une opacité (deux chiffres hexadécimaux, `'40'`) à une couleur
 * `#RRGGBB`. Une couleur d'une autre forme est rendue telle quelle plutôt que
 * corrompue (`rgba(…)40` ne serait plus une couleur).
 */
export function withAlpha(color, alphaHex) {
  return /^#[0-9A-Fa-f]{6}$/.test(color) ? color + alphaHex : color;
}

/**
 * Voile léger pour un STYLE HTML (fond de piste, de case, de bandeau) : le
 * texte principal du thème à `pct` % d'opacité. Il remplace les
 * `rgba(250,250,250,0.0x)`, voiles clairs posés pour le fond sombre, qui
 * disparaissaient sur le fond clair. Jamais dans un attribut SVG, qui ne lit
 * pas var() : là, le hook.
 */
export function veil(pct) {
  return `color-mix(in srgb, var(--ft-text-primary) ${pct}%, transparent)`;
}

/** Même voile, dans une teinte sémantique du thème (`positive`, `info`…). */
export function tintOf(token, pct) {
  return `color-mix(in srgb, var(--ft-${token}) ${pct}%, transparent)`;
}

/** Couleurs du thème courant, résolues en valeurs. */
export function useThemeColors() {
  const theme = useUiStore((s) => s.theme);
  // Le thème est la seule entrée : readThemeColors lit le DOM, que setTheme a
  // déjà mis à jour avant de changer l'état.
  return useMemo(() => readThemeColors(), [theme]); // eslint-disable-line react-hooks/exhaustive-deps
}
