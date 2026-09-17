// Coquille et cellule partagées par l'onglet Risque et la carte Performance du
// portefeuille. Même grammaire que les cartes de l'onglet Analystes : titre à
// gauche, source à droite, note de bas de carte en `text-xxs`.

export function RiskCard({ title, subtitle, source, children, footer, className = '' }) {
  return (
    <div className={`bg-bg-card border border-border rounded-card overflow-hidden ${className}`}>
      <div className="px-4 py-3 border-b border-border flex items-baseline justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
          {subtitle && <p className="text-xxs text-text-tertiary">{subtitle}</p>}
        </div>
        {source && <span className="text-xxs text-text-tertiary">Source : {source}</span>}
      </div>
      <div className="p-4">{children}</div>
      {footer && (
        <div className="px-4 py-2 border-t border-border text-xxs text-text-tertiary leading-relaxed space-y-1">
          {footer}
        </div>
      )}
    </div>
  );
}

/**
 * Une mesure à seuil (`metricView`) : la valeur, ou « — » avec sa raison et,
 * sous le seuil, quand elle arrivera. Le compteur d'observations est affiché
 * dans les deux cas quand le back le sert.
 */
export function MetricValue({ metric, align = 'right', showCount = true }) {
  const alignClass = align === 'right' ? 'text-right' : 'text-left';
  if (!metric) return <span className="text-text-tertiary">—</span>;
  return (
    <div className={alignClass}>
      <div
        className={`font-mono font-tabular text-[13px] whitespace-nowrap ${
          metric.missing ? 'text-text-tertiary' : 'text-text-primary'
        }`}
        title={metric.reason ?? undefined}
      >
        {metric.text}
      </div>
      {metric.missing && (metric.pending || metric.reason) && (
        <div className="text-xxs text-text-tertiary leading-snug">
          {metric.pending ?? metric.reason}
        </div>
      )}
      {showCount && !metric.pending && metric.count && (
        <div className="text-xxs text-text-tertiary font-mono font-tabular">{metric.count}</div>
      )}
    </div>
  );
}
