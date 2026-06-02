export const SEMANTIC_COLORS = {
  greenStrong: '#16A34A',
  greenMid: '#22C55E',
  greenSoft: '#86EFAC',
  greenStrongFill: '#4ADE80',
  greenSoftFill: '#86EFAC',

  redStrong: '#DC2626',
  redMid: '#EF4444',
  redSoft: '#FCA5A5',
  redStrongFill: '#F87171',
  redSoftFill: '#FCA5A5',

  greenText: '#052E16',
  greenTextSoft: '#14532D',
  redText: '#450A0A',
  redTextSoft: '#7F1D1D',

  amber: '#F59E0B',
  amberSoft: 'rgba(245,158,11,0.15)',

  textPrimary: '#FAFAFA',
  textSecondary: '#A3A3A3',
  textTertiary: '#737373',
  textMuted: '#525252',

  cardBg: 'rgba(250,250,250,0.03)',
  cardBgHover: 'rgba(250,250,250,0.05)',
  cardBorder: 'rgba(250,250,250,0.08)',
};

export function pnlTextHex(value, { strongThreshold = 2 } = {}) {
  if (value === null || value === undefined || Number.isNaN(value)) return SEMANTIC_COLORS.textSecondary;
  if (value >= strongThreshold) return SEMANTIC_COLORS.greenStrong;
  if (value >= 0) return SEMANTIC_COLORS.greenMid;
  if (value <= -strongThreshold) return SEMANTIC_COLORS.redStrong;
  return SEMANTIC_COLORS.redMid;
}

export function heatmapColors(pct) {
  if (pct === null || pct === undefined || Number.isNaN(pct)) {
    return { bg: 'rgba(250,250,250,0.04)', fg: SEMANTIC_COLORS.textTertiary };
  }
  if (pct >= 2) return { bg: SEMANTIC_COLORS.greenStrong, fg: SEMANTIC_COLORS.textPrimary };
  if (pct >= 1) return { bg: SEMANTIC_COLORS.greenStrongFill, fg: SEMANTIC_COLORS.greenText };
  if (pct >= 0) return { bg: SEMANTIC_COLORS.greenSoftFill, fg: SEMANTIC_COLORS.greenTextSoft };
  if (pct >= -1) return { bg: SEMANTIC_COLORS.redSoftFill, fg: SEMANTIC_COLORS.redTextSoft };
  if (pct >= -2) return { bg: SEMANTIC_COLORS.redStrongFill, fg: SEMANTIC_COLORS.redText };
  return { bg: SEMANTIC_COLORS.redStrong, fg: SEMANTIC_COLORS.textPrimary };
}
