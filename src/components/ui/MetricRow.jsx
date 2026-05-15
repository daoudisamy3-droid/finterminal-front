export default function MetricRow({ label, value, comparison }) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-border last:border-b-0">
      <span className="text-text-secondary text-sm">{label}</span>
      <div className="flex items-center gap-3">
        <span className="font-mono text-text-primary font-tabular">{value}</span>
        {comparison && <span className="text-xs">{comparison}</span>}
      </div>
    </div>
  );
}
