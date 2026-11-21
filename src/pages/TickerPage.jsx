import { Suspense } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import RouteFallback from '../components/layout/RouteFallback';
import TickerHeader from '../components/ticker/TickerHeader';

// Mise en page d'une fiche, dans la coquille terminal (F1-d). Les sous-onglets
// et les vues de la fiche sont désormais ceux de la coquille, lus dans le
// manifeste (`SubTabs`, `ViewTabs`) : la barre `TickerTabs` n'est plus montée.
// Son fichier reste jusqu'à F1-e, qui migre vers le manifeste les contrôles qui
// lisent encore ses slugs (`check:valuation`, `check:risk-quality`).
export default function TickerPage() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();

  return (
    <div className="flex min-h-full flex-col">
      <TickerHeader symbol={upperSymbol} />
      {/* Chaque onglet est un fichier à part (F16) : l'attente reste dans la zone
          de contenu, l'en-tête ne clignote pas. */}
      <Suspense fallback={<RouteFallback />}>
        <Outlet />
      </Suspense>
    </div>
  );
}
