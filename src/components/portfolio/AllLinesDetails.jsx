import { TrendBadge } from '../ui';

/**
 * Sous le résultat de toutes les lignes (F98) : son pourcentage et la base de
 * celui-ci, la part des lignes détenues et celle des lignes vendues, ce qui
 * manque au total. Commun à l'accueil et à la Synthèse ; `view` vient de
 * `allLinesView`.
 */
export default function AllLinesDetails({ view }) {
  return (
    <div className="space-y-1 text-xs text-text-secondary">
      {view.pnlPct !== null && (
        <div>
          <TrendBadge value={view.pnlPct} /> {view.basis}
        </div>
      )}
      {view.reason && <p>{view.reason}</p>}
      {view.parts.map((part) => (
        <div key={part.label}>
          {part.label} <span className="font-mono font-tabular text-text-primary">{part.text}</span>
        </div>
      ))}
      {view.unrecorded && <p className="text-xxs text-text-tertiary leading-relaxed">{view.unrecorded}</p>}
    </div>
  );
}
