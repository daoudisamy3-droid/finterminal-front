import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { SEMANTIC_COLORS } from '../markets/colors';
import { formatNumber } from '../../utils/format';
import { useThemeColors } from '../../theme/useThemeColors';

// Teintes des courbes lues dans le thème (F3-b) ; le reste de la carte suit
// encore la palette des marchés (F3-b2).
const paletteOf = (c) => ({
  asOf: c.info,
  m1: c.premium,
  y1: SEMANTIC_COLORS.textMuted,
  real: c.positive,
  grid: c.border,
});

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

function CurveTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        backgroundColor: 'var(--ft-bg-card)',
        border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
        borderRadius: '8px',
        padding: '8px 10px',
        fontFamily: SANS,
        fontSize: '11px',
      }}
    >
      <div style={{ color: SEMANTIC_COLORS.textPrimary, fontWeight: 600, marginBottom: '4px' }}>
        Maturité {label}
      </div>
      {payload.map((entry) => (
        <div key={entry.dataKey} style={{ color: entry.color }}>
          {entry.name} : {formatNumber(entry.value, 2)} %
        </div>
      ))}
    </div>
  );
}

/**
 * Courbe des taux : trois séances nominales et la courbe réelle (TIPS).
 *
 * L'AXE DES ABSCISSES EST LA MATURITÉ, PAS L'INDEX DU TABLEAU. Les lignes
 * arrivent déjà alignées par `alignCurve`, qui joint par nom de maturité : le
 * back garantit qu'une maturité absente sort à `null` plutôt qu'avec la valeur
 * d'une autre séance, et sur la courbe du 1995-06-15 les trois séances rendent
 * `1M: null`. Un alignement par position aurait décalé la courbe d'un cran
 * sans que rien ne le signale.
 *
 * L'espacement est CATÉGORIEL et non proportionnel aux années, volontairement :
 * onze maturités de 1 mois à 30 ans sur un axe linéaire écraseraient le court
 * terme, qui est précisément là où la courbe bouge. Un axe logarithmique
 * mettrait le pas entre le 1 mois et le 3 mois au même niveau que celui entre
 * le 10 et le 30 ans. Les deux lectures se défendent ; l'axe catégoriel est
 * celle des courbes publiées par le Trésor et la Fed.
 *
 * LES TIPS SONT EN POINTILLÉ ET `connectNulls`, LES NOMINALES EN TRAIT PLEIN
 * ET ROMPUES. Ce n'est pas une inversion : les TIPS ne sont cotés QU'À 5, 10
 * et 30 ans, donc `real: null` au 7 ans est une absence de cotation, pas un
 * trou dans la donnée — relier est juste. Une maturité nominale absente est un
 * vrai trou (le 1 mois avant 2001, le 20 ans de 1987 à 1993), et le défaut
 * `connectNulls={false}` de recharts rompt la courbe tout seul. **Ne pas
 * « harmoniser » les deux.**
 *
 * Le domaine est `['auto', 'auto']` : la courbe se lit par sa PENTE, et
 * l'épingler à zéro sur une plage de 3,9 à 5,4 % la rendrait plate.
 */
export default function CurveChart({ rows, curves, hasReal, height = 300 }) {
  const COLORS = paletteOf(useThemeColors());
  if (!Array.isArray(rows) || rows.length < 2) return null;

  const nominalSeries = (curves ?? []).filter((curve) => curve.field);

  return (
    <div style={{ height: `${height}px` }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
          <CartesianGrid stroke={COLORS.grid} strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="tenor"
            tick={{ fill: SEMANTIC_COLORS.textTertiary, fontSize: 10, fontFamily: SANS }}
            axisLine={{ stroke: SEMANTIC_COLORS.cardBorder }}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={4}
          />
          <YAxis
            domain={['auto', 'auto']}
            tick={{ fill: SEMANTIC_COLORS.textTertiary, fontSize: 10, fontFamily: SANS }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${formatNumber(v, 1)} %`}
            width={52}
          />
          <Tooltip content={<CurveTooltip />} />
          <Legend
            wrapperStyle={{ fontSize: '11px', fontFamily: SANS, color: SEMANTIC_COLORS.textSecondary }}
            iconType="plainline"
            iconSize={16}
          />
          {nominalSeries.map((curve) => (
            <Line
              key={curve.key}
              type="monotone"
              dataKey={curve.field}
              name={`${curve.label} (${curve.dateText})`}
              stroke={COLORS[curve.field] ?? COLORS.asOf}
              strokeWidth={curve.field === 'asOf' ? 2 : 1.4}
              dot={false}
              isAnimationActive={false}
              connectNulls={false}
            />
          ))}
          {hasReal && (
            <Line
              type="monotone"
              dataKey="real"
              name="Taux réels (TIPS), aujourd’hui"
              stroke={COLORS.real}
              strokeWidth={1.6}
              strokeDasharray="5 4"
              dot={{ r: 2.5, fill: COLORS.real, strokeWidth: 0 }}
              isAnimationActive={false}
              connectNulls
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
