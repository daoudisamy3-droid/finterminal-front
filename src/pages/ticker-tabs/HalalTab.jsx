import { useParams } from 'react-router-dom';
import HalalStatusCard from '../../components/halal/HalalStatusCard';
import IslamicFundsCard from '../../components/halal/IslamicFundsCard';

/**
 * Onglet « Halal » — un onglet et non un badge d'en-tête.
 *
 * Un verdict de conformité ne se lit pas sans son état, sa date et sa
 * péremption : réduit à une pastille dans `TickerHeader`, un « Conforme »
 * périmé depuis huit mois se lirait comme un feu vert du jour, et un « Jamais
 * vérifié » posé sur chaque fiche deviendrait un bruit de fond qu'on finit par
 * lire comme un avis. L'onglet garde le verdict dans son contexte, ne coûte
 * aucun appel aux autres onglets, et accueillera les cartes suivantes du même
 * sujet.
 *
 * Le symbole est celui de l'URL, passé en majuscules comme partout ailleurs —
 * aucune conversion vers une autre forme (cf. `useTickerHalal`).
 */
export default function HalalTab() {
  const { symbol } = useParams();
  const upperSymbol = (symbol || '').toUpperCase();

  return (
    <div className="p-6 space-y-4">
      <div className="max-w-3xl">
        <HalalStatusCard symbol={upperSymbol} />
      </div>
      {/* R14-2 : sous la saisie du certificateur, jamais à sa place. */}
      <div className="max-w-3xl">
        <IslamicFundsCard symbol={upperSymbol} />
      </div>
    </div>
  );
}
