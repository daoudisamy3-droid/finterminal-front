import { useEffect, useRef } from 'react';
import { init, use } from 'echarts/core';
import { HeatmapChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, VisualMapComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

// Porté du labo (lot 3, vague 2, tâche 5), HORS de `src/components/ui/` : ce
// dossier est intouchable dans ce dépôt (le labo y mettait l'enveloppe).
//
// Import module par module : seuls les morceaux d'ECharts réellement utilisés
// entrent dans le bundle. Un nouveau type de graphique s'ajoute ICI, pas ailleurs.
use([HeatmapChart, GridComponent, VisualMapComponent, TooltipComponent, CanvasRenderer]);

/**
 * Enveloppe ECharts minimale : `init` au montage, `setOption` à chaque
 * changement d'option, `resize` quand le conteneur change de taille (vue
 * agrandie d'un Panel comprise), `dispose` au démontage.
 *
 * Les couleurs ne sont PAS lues ici : l'appelant construit l'option avec
 * `useThemeColors()`, donc un changement de thème produit une nouvelle option
 * et un nouvel appel à `setOption` (notMerge, pour ne laisser aucune série
 * périmée).
 *
 * Le conteneur est une image nommée : l'appelant doit doubler le graphique d'un
 * tableau lisible par les lecteurs d'écran.
 */
export default function EChart({ option, ariaLabel, height = 280 }) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    const chart = init(containerRef.current, null, { renderer: 'canvas' });
    chartRef.current = chart;
    let observer = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => chart.resize());
      observer.observe(containerRef.current);
    }
    return () => {
      observer?.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    chartRef.current?.setOption(option, true);
  }, [option]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      style={{ width: '100%', height }}
    />
  );
}
