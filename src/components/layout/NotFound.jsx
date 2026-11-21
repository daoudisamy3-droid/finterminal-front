import { Link } from 'react-router-dom';

// Adresse inconnue du manifeste et des redirections (F1-c) : jamais une page
// blanche, toujours une sortie vers 1 ACTIONS. Rendue DANS la coquille terminal
// (F1-d) : barres, ligne de commande et rail restent utilisables autour.
export default function NotFound() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-lg font-semibold text-text-primary">Page introuvable</h1>
      <p className="text-sm text-text-secondary">Cette adresse ne correspond à aucun écran du terminal.</p>
      <Link
        to="/actions"
        className="rounded-btn border border-border px-3 py-1.5 text-sm text-text-primary hover:bg-bg-hover"
      >
        1 ACTIONS
      </Link>
    </div>
  );
}
