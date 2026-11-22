import { Line, LineChart, ResponsiveContainer, YAxis } from 'recharts';

import { useMarketColors } from '../markets/colors';
import { useThemeColors } from '../../theme/useThemeColors';

/**
 * Sparkline de l'historique 12 mois d'un indicateur.
 *
 * DOMAINE `['auto', 'auto']`, DÉLIBÉRÉMENT PAS ÉPINGLÉ À ZÉRO. Une ligne
 * encode sa valeur par la POSITION, pas par l'aire — la règle de la
 * ligne de base à zéro appartient aux barres. Épinglée à 0, la sparkline du
 * VIX (15,45 → 17,71) et celle du bilan de la Fed (6 605 962 → 6 740 619 M$)
 * seraient deux traits plats : c'est précisément la variation que la vignette
 * existe pour montrer. Même arbitrage que le graphique de short interest.
 *
 * Aucune couleur directionnelle : la teinte ne dit pas si monter est bon. Un
 * VIX qui monte et un emploi qui monte ne se lisent pas dans le même sens, et
 * une sparkline verte sur le chômage serait un avis déguisé en décoration.
 *
 * LA LÉGENDE EST AILLEURS, ET ELLE COMPTE : `history_sampling` vaut
 * `weekly_last` sur les 39 séries quotidiennes, donc la courbe est
 * hebdomadaire. `IndicatorTile` affiche `historyLegend` sous la vignette et ne
 * dit jamais « quotidien » là.
 */
export default function Sparkline({ points, height = 34, ariaLabel }) {
  const C = useMarketColors();
  // La ligne suit le thème (F3-b) ; la teinte « plate » reste celle de la
  // palette des marchés jusqu'à F3-b2.
  const COLORS = { line: useThemeColors().info, flat: C.textMuted };
  if (!Array.isArray(points) || points.length < 2) {
    return <div style={{ height: `${height}px` }} aria-hidden="true" />;
  }
  const values = points.map((p) => p.value);
  const flat = Math.max(...values) === Math.min(...values);

  return (
    <div style={{ height: `${height}px` }} role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 3, right: 1, bottom: 3, left: 1 }}>
          <YAxis hide domain={['auto', 'auto']} />
          <Line
            type="monotone"
            dataKey="value"
            stroke={flat ? COLORS.flat : COLORS.line}
            strokeWidth={1.4}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
