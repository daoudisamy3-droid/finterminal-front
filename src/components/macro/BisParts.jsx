import { useMarketColors } from '../markets/colors';
import { Card } from './SectionShell';

/** Pièces communes aux deux sections BRI : choix de période, encadrés, pied de source. */

export function PeriodButtons({ periods, value, onChange, label }) {
  const C = useMarketColors();
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {periods.map((p) => (
        <button
          key={p.key}
          type="button"
          aria-pressed={p.key === value}
          onClick={() => onChange(p.key)}
          className="text-[11px] rounded-md px-2.5 py-1"
          style={{
            border: `0.5px solid ${C.cardBorder}`,
            backgroundColor: p.key === value ? C.cardBg : 'transparent',
            color: p.key === value ? C.textPrimary : C.textTertiary,
          }}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

/** Une phrase servie par le back (référence ailleurs, note de zone), rendue telle quelle. */
export function ServedNote({ prefix, text }) {
  const C = useMarketColors();
  if (!text) return null;
  return (
    <div
      className="text-[11px] leading-relaxed"
      style={{
        color: C.textSecondary,
        backgroundColor: C.amberSoft,
        border: `0.5px solid ${C.cardBorder}`,
        borderRadius: '8px',
        padding: '6px 10px',
      }}
    >
      <span style={{ color: C.amber, fontWeight: 600 }}>{prefix} · </span>
      {text}
    </div>
  );
}

/** Pied : la source, le fichier BRI et sa relecture ; un jeu périmé le dit en tête. */
export function BisFreshness({ freshness }) {
  const C = useMarketColors();
  if (!freshness) return null;
  const parts = [freshness.attribution];
  if (freshness.published) parts.push(`fichier BRI du ${freshness.published}`);
  if (freshness.checked) parts.push(`relu le ${freshness.checked}`);
  return (
    <>
      {freshness.staleSentence && (
        <div className="mt-3">
          <ServedNote prefix="Jeu ancien" text={freshness.staleSentence} />
        </div>
      )}
      <div
        className="mt-3 pt-3 text-[10px] leading-relaxed"
        style={{ borderTop: `0.5px solid ${C.cardBorder}`, color: C.textTertiary }}
      >
        {parts.join(' · ')}
      </div>
    </>
  );
}

/** L'état d'une vue détaillée (requête d'une zone) : chargement, refus nommé, panne. */
export function DetailState({ query, view, children }) {
  const C = useMarketColors();
  let body = null;
  if (query.isLoading) body = 'Chargement de l’historique…';
  else if (view?.state === 'unavailable') body = view.unavailableReasonLabel ?? `Indisponible (${view.unavailableReason ?? 'raison non servie'}).`;
  else if (query.isError) body = 'La requête n’a pas abouti. Réessayez dans un instant.';
  else if (!view || view.state !== 'ready') body = 'Aucun historique servi pour cette zone.';
  if (body === null) return children;
  return (
    <Card padding="12px 16px">
      <div className="text-[12px]" style={{ color: C.textSecondary }}>
        {body}
      </div>
    </Card>
  );
}
