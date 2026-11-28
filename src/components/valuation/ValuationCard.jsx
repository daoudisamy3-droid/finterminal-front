import { MetricRow } from '../ui';

export default function ValuationCard({ title, icon: Icon, metrics }) {
  return (
    <div className="bg-bg-card border border-border rounded-card p-5">
      <div className="flex items-center gap-2 mb-4">
        {Icon && (
          <Icon
            size={16}
            strokeWidth={1.5}
            className="text-text-secondary"
          />
        )}
        <h3 className="text-xxs uppercase tracking-wider text-text-tertiary font-medium">
          {title}
        </h3>
      </div>
      <div className="space-y-0">
        {metrics.map((m) => (
          <MetricRow
            key={m.label}
            label={m.label}
            value={
              typeof m.value === 'string' && m.color ? (
                <span className={m.color}>{m.value}</span>
              ) : (
                m.value
              )
            }
            // La raison d'une valeur retenue, à côté de son « — » (F40).
            comparison={m.note ? <span className="text-text-tertiary">{m.note}</span> : undefined}
          />
        ))}
      </div>
    </div>
  );
}
