import { useMemo } from 'react';
import EChart from './EChart';
import { useThemeColors } from '../../theme/useThemeColors';

// Données de démonstration, intitulées « exemple » : aucune corrélation
// ci-dessous n'est une mesure. Les couleurs viennent du thème courant : le
// sélecteur « Thème » de Ladle refait l'option.

export default { title: 'Graphiques / EChart' };

const NOMS = ['A', 'B', 'C'];
const CASES = [
  [0, 0, 1],
  [1, 0, 0.4],
  [2, 0, -0.2],
  [0, 1, 0.4],
  [1, 1, 1],
  [2, 1, 0.1],
  [0, 2, -0.2],
  [1, 2, 0.1],
  [2, 2, 1],
];

function useOption(cases) {
  const c = useThemeColors();
  return useMemo(
    () => ({
      grid: { left: 40, right: 20, top: 10, bottom: 50 },
      xAxis: { type: 'category', data: NOMS, axisLabel: { color: c.textSecondary } },
      yAxis: { type: 'category', data: NOMS, axisLabel: { color: c.textSecondary } },
      visualMap: {
        min: -1,
        max: 1,
        calculable: false,
        orient: 'horizontal',
        left: 'center',
        bottom: 0,
        textStyle: { color: c.textSecondary },
        inRange: { color: [c.bgHover, c.info] },
      },
      series: [{ type: 'heatmap', data: cases, label: { show: true, color: c.textPrimary } }],
    }),
    [c, cases],
  );
}

export const CarteDeChaleurExemple = () => {
  const option = useOption(CASES);
  return <EChart option={option} ariaLabel="Carte de chaleur d'exemple, trois lignes sur trois" height={260} />;
};

export const CarteDeChaleurHaute = () => {
  const option = useOption(CASES);
  return <EChart option={option} ariaLabel="Carte de chaleur d'exemple, version haute" height={420} />;
};
