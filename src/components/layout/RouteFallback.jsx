// État d'attente d'un écran chargé à la demande (F16). Il ne dit que ce qui est
// vrai : le fichier de l'écran arrive, aucune donnée n'est encore demandée.
// `plein` : écran entier (route de premier niveau, avant que la page ait monté
// son propre cadre) ; sinon, zone de contenu d'un onglet de fiche.
import LoadingSkeleton from '../ui/LoadingSkeleton';

export default function RouteFallback({ plein = false }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`${plein ? 'min-h-screen bg-bg text-text-primary' : ''} flex flex-col items-center justify-center gap-3 p-8`}
    >
      <LoadingSkeleton className="h-3 w-48" variant="text" />
      <LoadingSkeleton className="h-3 w-32" variant="text" />
      <span className="text-xs text-text-secondary">Chargement de la page…</span>
    </div>
  );
}
