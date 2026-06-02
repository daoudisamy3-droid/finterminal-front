import { SEMANTIC_COLORS } from '../markets/colors';
import { formatNumber } from '../../utils/format';

const W = 600;
const H = 160;
const PAD_LEFT = 40;
const PAD_RIGHT = 24;
const PAD_TOP = 22;
const PAD_BOTTOM = 32;

export default function YieldCurveChart({ y2, y10, y30 }) {
  const points = [
    { x: 2, y: y2, label: '2 ans' },
    { x: 10, y: y10, label: '10 ans' },
    { x: 30, y: y30, label: '30 ans' },
  ].filter((p) => p.y !== null && p.y !== undefined && !Number.isNaN(p.y));

  if (points.length < 2) {
    return (
      <div
        className="flex items-center justify-center"
        style={{
          height: `${H}px`,
          color: SEMANTIC_COLORS.textTertiary,
          fontSize: '13px',
        }}
      >
        Donnée indisponible
      </div>
    );
  }

  const yValues = points.map((p) => p.y);
  const yMin = Math.min(...yValues) - 0.3;
  const yMax = Math.max(...yValues) + 0.3;
  const yRange = yMax - yMin || 1;

  const xMin = 2;
  const xMax = 30;
  const innerW = W - PAD_LEFT - PAD_RIGHT;
  const innerH = H - PAD_TOP - PAD_BOTTOM;

  function sx(x) {
    return PAD_LEFT + ((x - xMin) / (xMax - xMin)) * innerW;
  }
  function sy(y) {
    return PAD_TOP + (1 - (y - yMin) / yRange) * innerH;
  }

  const isInverted =
    y10 !== null && y10 !== undefined && y2 !== null && y2 !== undefined && y10 < y2;
  const lineColor = isInverted ? SEMANTIC_COLORS.redMid : '#3B82F6';

  const polyPoints = points.map((p) => `${sx(p.x).toFixed(2)},${sy(p.y).toFixed(2)}`).join(' ');

  const yTicks = [yMin, (yMin + yMax) / 2, yMax];

  return (
    <svg
      width="100%"
      viewBox={`0 0 ${W} ${H}`}
      style={{ overflow: 'visible' }}
      aria-label="Courbe des taux US Treasury"
    >
      {yTicks.map((t, i) => (
        <g key={i}>
          <line
            x1={PAD_LEFT}
            x2={W - PAD_RIGHT}
            y1={sy(t)}
            y2={sy(t)}
            stroke={SEMANTIC_COLORS.cardBorder}
            strokeWidth="0.5"
            strokeDasharray="2 3"
          />
          <text
            x={PAD_LEFT - 8}
            y={sy(t) + 3}
            textAnchor="end"
            fontSize="10"
            fill={SEMANTIC_COLORS.textTertiary}
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            {formatNumber(t, 2)} %
          </text>
        </g>
      ))}

      <polyline
        points={polyPoints}
        fill="none"
        stroke={lineColor}
        strokeWidth="1.75"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {points.map((p) => (
        <g key={p.x}>
          <circle cx={sx(p.x)} cy={sy(p.y)} r="3.5" fill={lineColor} />
          <text
            x={sx(p.x)}
            y={sy(p.y) - 10}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill={SEMANTIC_COLORS.textPrimary}
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            {formatNumber(p.y, 2)} %
          </text>
          <text
            x={sx(p.x)}
            y={H - PAD_BOTTOM + 16}
            textAnchor="middle"
            fontSize="10"
            fill={SEMANTIC_COLORS.textTertiary}
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            {p.label}
          </text>
        </g>
      ))}
    </svg>
  );
}
