export default function KPICard({ label, value, valueClassName = '', footer }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-4 min-h-[100px] flex flex-col justify-between">
      <div className="text-xxs uppercase tracking-wider text-text-tertiary">
        {label}
      </div>
      <div className={`font-mono text-2xl font-semibold text-text-primary font-tabular ${valueClassName}`}>
        {value}
      </div>
      {footer && (
        <div className="text-xs text-text-secondary mt-1">{footer}</div>
      )}
    </div>
  );
}
