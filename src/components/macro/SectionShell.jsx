import { LoadingSkeleton, DataUnavailable } from '../ui';
import { SEMANTIC_COLORS } from '../markets/colors';

const SANS = 'system-ui, -apple-system, BlinkMacSystemFont, Inter, sans-serif';

export function Card({ children, padding = '16px 20px', className = '' }) {
  return (
    <div
      className={className}
      style={{
        backgroundColor: SEMANTIC_COLORS.cardBg,
        border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
        borderRadius: '12px',
        padding,
        fontFamily: SANS,
      }}
    >
      {children}
    </div>
  );
}

/**
 * Pied de section : SOURCE et FRAÎCHEUR, toujours.
 *
 * `cached` vient de l'enveloppe du back et n'est pas décoratif : il distingue
 * une section qui a réellement interrogé FRED d'une section servie depuis
 * Redis, ce qui est exactement ce qu'on veut savoir quand une valeur paraît
 * vieille.
 */
export function SectionFooter({ source, dateText, cached, extra }) {
  const parts = [];
  if (source && source !== 'none') parts.push(`Source : ${source.toUpperCase()}`);
  if (dateText) parts.push(`Dernière observation : ${dateText}`);
  if (cached === true) parts.push('servi depuis le cache');
  if (cached === false) parts.push('lu à la source');
  if (extra) parts.push(extra);
  if (!parts.length) return null;
  return (
    <div
      className="mt-3 pt-3 text-[10px] leading-relaxed"
      style={{ borderTop: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`, color: SEMANTIC_COLORS.textTertiary }}
    >
      {parts.join(' · ')}
    </div>
  );
}

/** Une `note` du back, rendue VERBATIM. Préfixée au plus, jamais réécrite. */
export function BackNote({ note }) {
  if (!note) return null;
  return (
    <div
      className="mt-3 text-[11px] leading-relaxed"
      style={{
        color: SEMANTIC_COLORS.textSecondary,
        backgroundColor: SEMANTIC_COLORS.amberSoft,
        border: `0.5px solid ${SEMANTIC_COLORS.cardBorder}`,
        borderRadius: '8px',
        padding: '8px 10px',
      }}
    >
      <span style={{ color: SEMANTIC_COLORS.amber, fontWeight: 600 }}>Portée de l’historique · </span>
      {note.text}
      {note.labels?.length > 0 && (
        <span style={{ color: SEMANTIC_COLORS.textTertiary }}>
          {' '}
          ({note.labels.length} série{note.labels.length > 1 ? 's' : ''} concernée
          {note.labels.length > 1 ? 's' : ''} : {note.labels.join(', ')})
        </span>
      )}
    </div>
  );
}

/**
 * Réservation de hauteur. `LoadingSkeleton` n'accepte pas de `style` et
 * Tailwind ne peut pas générer une classe de hauteur calculée à l'exécution :
 * la hauteur vit donc sur un conteneur, le squelette le remplit.
 */
export function SectionSkeleton({ height = 220 }) {
  return (
    <div style={{ height: `${height}px` }}>
      <LoadingSkeleton className="h-full w-full" />
    </div>
  );
}

/**
 * LES CINQ ÉTATS D'UNE SECTION ÉTENDUE, dans cet ordre imposé.
 *
 * 1. pas encore visible → réservation de hauteur, AUCUNE requête émise ;
 * 2. `isLoading` → squelette ;
 * 3. `status: "unavailable"` du back → la raison servie, PAS `<DataUnavailable/>`
 *    quand le back en donne une : une limite de configuration (`fred_key_missing`)
 *    n'est pas un incident et ne se retente pas ;
 * 4. `isError` ou rien à rendre → `<DataUnavailable/>` ;
 * 5. contenu, avec `partial` annoncé en tête plutôt qu'en remplacement.
 *
 * C'est la règle de `CLAUDE.md` (« Out-of-coverage is a value, not an error »)
 * appliquée au vocabulaire de la macro étendue.
 */
export default function SectionShell({
  id,
  title,
  hint,
  visible,
  query,
  view,
  skeletonHeight = 220,
  emptyReason = 'Aucun indicateur servi pour cette section.',
  toolbar = null,
  children,
}) {
  let body;
  if (!visible) {
    body = <SectionSkeleton height={skeletonHeight} />;
  } else if (query?.isLoading) {
    body = <SectionSkeleton height={skeletonHeight} />;
  } else if (view?.state === 'unavailable') {
    body = (
      <Card>
        <div className="text-[13px]" style={{ color: SEMANTIC_COLORS.textSecondary }}>
          {view.unavailableReasonLabel ?? view.statusLabel ?? 'Cette section est indisponible.'}
        </div>
        {view.unavailableReason && !view.unavailableReasonLabel && (
          <div className="mt-1 text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            Raison servie : {view.unavailableReason}
          </div>
        )}
      </Card>
    );
  } else if (query?.isError || !view || view.state === 'empty') {
    body = (
      <DataUnavailable
        reason={query?.isError ? 'La requête n’a pas abouti. Réessayez dans un instant.' : emptyReason}
      />
    );
  } else {
    body = children;
  }

  return (
    <section aria-labelledby={`${id}-title`}>
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2
          id={`${id}-title`}
          className="text-[16px] font-medium"
          style={{ color: SEMANTIC_COLORS.textPrimary, fontFamily: SANS }}
        >
          {title}
        </h2>
        {hint && (
          <span className="text-[11px]" style={{ color: SEMANTIC_COLORS.textTertiary }}>
            {hint}
          </span>
        )}
      </div>
      {/* Un sélecteur reste à l'écran dans les cinq états : une série muette
          ne doit pas empêcher d'en choisir une autre. */}
      {toolbar && <div className="mb-2.5">{toolbar}</div>}
      {body}
    </section>
  );
}
