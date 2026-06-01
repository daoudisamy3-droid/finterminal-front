export default function Sparkline({ data, width = 60, height = 20, strokeWidth = 1, color }) {
  if (!Array.isArray(data) || data.length < 5) {
    return <span className="text-text-tertiary text-xxs">—</span>;
  }

  const trendUp = data[data.length - 1] >= data[0];
  const stroke = color || (trendUp ? '#00D395' : '#FF3B5C');

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const stepX = data.length > 1 ? width / (data.length - 1) : 0;

  const points = data
    .map((v, i) => {
      const x = i * stepX;
      const y = height - ((v - min) / range) * height;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(' ');

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="inline-block align-middle"
      aria-hidden="true"
    >
      <polyline
        points={points}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
