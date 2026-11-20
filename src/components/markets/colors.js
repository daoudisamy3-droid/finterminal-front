export const SEMANTIC_COLORS = {
  greenStrong: '#16A34A',
  greenMid: '#2FC580',
  greenSoft: '#86EFAC',
  greenStrongFill: '#4ADE80',
  greenSoftFill: '#86EFAC',

  redStrong: '#DC2626',
  redMid: '#F0544F',
  redSoft: '#FCA5A5',
  redStrongFill: '#F87171',
  redSoftFill: '#FCA5A5',

  greenText: '#052E16',
  greenTextSoft: '#14532D',
  redText: '#450A0A',
  redTextSoft: '#7F1D1D',

  // Alignées sur src/theme/tokens.css (F1-a) : ce sous-arbre garde ses hex,
  // les styles en ligne ne lisent pas les variables Tailwind.
  amber: '#F5A524',
  amberSoft: 'rgba(245,165,36,0.15)',

  textPrimary: '#E6E9EF',
  textSecondary: '#97A1B0',
  textTertiary: '#5C6677',
  textMuted: '#3A4252',

  cardBg: 'rgba(230,233,239,0.03)',
  cardBgHover: 'rgba(230,233,239,0.05)',
  cardBorder: 'rgba(230,233,239,0.08)',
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

export function pnlTextHex(value, { strongThreshold = 2 } = {}) {
  if (value === null || value === undefined || Number.isNaN(value)) return SEMANTIC_COLORS.textSecondary;
  if (value >= strongThreshold) return SEMANTIC_COLORS.greenStrong;
  if (value >= 0) return SEMANTIC_COLORS.greenMid;
  if (value <= -strongThreshold) return SEMANTIC_COLORS.redStrong;
  return SEMANTIC_COLORS.redMid;
}

export function heatmapColors(pct) {
  if (pct === null || pct === undefined || Number.isNaN(pct)) {
    return { bg: 'rgba(230,233,239,0.04)', fg: SEMANTIC_COLORS.textTertiary };
  }
  if (pct >= 2) return { bg: SEMANTIC_COLORS.greenStrong, fg: SEMANTIC_COLORS.textPrimary };
  if (pct >= 1) return { bg: SEMANTIC_COLORS.greenStrongFill, fg: SEMANTIC_COLORS.greenText };
  if (pct >= 0) return { bg: SEMANTIC_COLORS.greenSoftFill, fg: SEMANTIC_COLORS.greenTextSoft };
  if (pct >= -1) return { bg: SEMANTIC_COLORS.redSoftFill, fg: SEMANTIC_COLORS.redTextSoft };
  if (pct >= -2) return { bg: SEMANTIC_COLORS.redStrongFill, fg: SEMANTIC_COLORS.redText };
  return { bg: SEMANTIC_COLORS.redStrong, fg: SEMANTIC_COLORS.textPrimary };
}
