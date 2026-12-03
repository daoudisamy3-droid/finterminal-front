// Module PUR (aucun React) : les checks Node l'importent tel quel. Le hook vit
// dans colors.js, qui réexporte tout ce fichier.
import { withAlpha } from '../../theme/alpha.js';

/**
 * Palette des Marchés et de la Macro (F3-b2, lot 3 du labo, tâche 2, fin) :
 * ce sous-arbre dessine en styles en ligne ET en attributs SVG, donc il lui
 * faut des couleurs RÉSOLUES. Chaque teinte de thème est relue dans
 * `useThemeColors()` ; les voiles (fond et bord de carte, ambre doux) sont la
 * couleur du thème plus une opacité en hex (`withAlpha`), qui marche dans un
 * attribut SVG comme dans un style — `color-mix(var(…))` n'y marcherait pas.
 *
 * Opacités reprises de l'ancienne palette fixe : 0,03 → `08`, 0,05 → `0D`,
 * 0,08 → `14`, 0,04 → `0A`, 0,15 → `26`.
 */
export function marketPalette(c) {
  return {
    greenMid: c.positive,
    redMid: c.negative,
    amber: c.accent,
    amberSoft: withAlpha(c.accent, '26'),
    textPrimary: c.textPrimary,
    textSecondary: c.textSecondary,
    textTertiary: c.textTertiary,
    // Texte INFORMATIF : jamais le gris « désactivé », qui tombe à 1,8:1 et dit
    // « inactif » d un contenu qui ne l est pas (F5, HIG accessibility.md).
    textMuted: c.textTertiary,
    cardBg: withAlpha(c.textPrimary, '08'),
    cardBgHover: withAlpha(c.textPrimary, '0D'),
    cardBorder: withAlpha(c.textPrimary, '14'),
    emptyCell: withAlpha(c.textPrimary, '0A'),
  };
}

/**
 * Échelle de la carte de chaleur et des variations fortes : des teintes de
 * DONNÉE, identiques dans les deux thèmes (une case pleine se lit sur les deux
 * fonds), chacune avec SON texte, choisi pour la case et non pour le thème.
 */
export const HEATMAP = {
  greenStrong: '#16A34A',
  greenStrongFill: '#4ADE80',
  greenSoftFill: '#86EFAC',
  redStrong: '#DC2626',
  redStrongFill: '#F87171',
  redSoftFill: '#FCA5A5',
  onStrong: '#E6E9EF',
  greenText: '#052E16',
  greenTextSoft: '#14532D',
  redText: '#450A0A',
  redTextSoft: '#7F1D1D',
};

/**
 * Paire DIVERGENTE pour une carte qui encode un écart à zéro (F14) : deux
 * pôles opposés et un gris neutre au milieu, pas de vert ni de rouge vif de
 * gain ou de perte. Pas tirés de la palette de référence pour fond sombre (skill
 * dataviz, « Diverging pair », bleu ↔ rouge, milieu `#383835`).
 */
export const DIVERGING = {
  neutral: '#383835',
  above: '#3987e5',
  below: '#e66767',
};

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mélange linéaire du gris neutre vers un pôle ; `t` dans [0 ; 1], borné ici. */
export function divergingFill(side, t) {
  if (side !== 'above' && side !== 'below') return DIVERGING.neutral;
  const k = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0;
  const a = hexToRgb(DIVERGING.neutral);
  const b = hexToRgb(DIVERGING[side]);
  const c = a.map((x, i) => Math.round(x + (b[i] - x) * k));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

/** `C` = la palette du composant (`useMarketColors()`), jamais omise. */
export function pnlTextHex(C, value, { strongThreshold = 2 } = {}) {
  if (value === null || value === undefined || Number.isNaN(value)) return C.textSecondary;
  if (value >= strongThreshold) return HEATMAP.greenStrong;
  if (value >= 0) return C.greenMid;
  if (value <= -strongThreshold) return HEATMAP.redStrong;
  return C.redMid;
}

/** `C` = la palette du composant ; seule la case vide suit le thème. */
export function heatmapColors(C, pct) {
  if (pct === null || pct === undefined || Number.isNaN(pct)) {
    return { bg: C.emptyCell, fg: C.textTertiary };
  }
  if (pct >= 2) return { bg: HEATMAP.greenStrong, fg: HEATMAP.onStrong };
  if (pct >= 1) return { bg: HEATMAP.greenStrongFill, fg: HEATMAP.greenText };
  if (pct >= 0) return { bg: HEATMAP.greenSoftFill, fg: HEATMAP.greenTextSoft };
  if (pct >= -1) return { bg: HEATMAP.redSoftFill, fg: HEATMAP.redTextSoft };
  if (pct >= -2) return { bg: HEATMAP.redStrongFill, fg: HEATMAP.redText };
  return { bg: HEATMAP.redStrong, fg: HEATMAP.onStrong };
}
