import { useMemo } from 'react';

import { useThemeColors } from '../../theme/useThemeColors';
import { marketPalette } from './palette.js';

export * from './palette.js';

/** Palette du thème courant ; à appeler dans chaque composant, avant tout `return`. */
export function useMarketColors() {
  const c = useThemeColors();
  return useMemo(() => marketPalette(c), [c]);
}
