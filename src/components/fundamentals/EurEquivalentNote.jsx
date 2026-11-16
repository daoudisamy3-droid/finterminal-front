import { eurRateLine } from '../../utils/eurEquivalent';

/**
 * R8-2 — la ligne qui dit d'où vient le « ≈ x € » posé sous chaque montant.
 *
 * Le taux est TOUJOURS lu avec sa source, sa paire et son heure (arbitrage
 * `#266`) ; un repli sur la BCE dit pourquoi le cours Yahoo n'a pas servi ; un
 * refus dit sa raison servie. Corps antérieur au back `#273` : rien.
 */
export default function EurEquivalentNote({ view }) {
  if (!view?.served) return null;

  if (!view.available) {
    return (
      <p className="text-xxs text-text-tertiary">
        Équivalent en euro :{' '}
        {view.reasonText ?? (
          <>
            non servi (<span className="font-mono">{view.reason ?? 'raison absente'}</span>)
          </>
        )}
      </p>
    );
  }

  return (
    <div className="bg-bg-card border border-border rounded-card px-4 py-2 text-xxs text-text-secondary space-y-1">
      <p>
        <span className="text-text-primary font-medium">Équivalent en euro au cours du jour</span>
        {' '}— indicatif, entre parenthèses sous chaque montant :{' '}
        <span className="font-mono font-tabular">{eurRateLine(view)}</span>
      </p>
      {view.spotReasonText && (
        <p>Repli sur la BCE : {view.spotReasonText}.</p>
      )}
      <p className="text-text-tertiary">
        Le même taux d’aujourd’hui s’applique à tous les exercices : ce n’est pas
        le cours de l’époque, et le montant publié reste la référence. Les nombres
        d’actions ne sont pas convertis.
      </p>
    </div>
  );
}
