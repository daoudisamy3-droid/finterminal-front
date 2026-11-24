import { useParams } from 'react-router-dom';
import IslamicFundsCard from '../../components/halal/IslamicFundsCard';

/**
 * Écran « Halal » de la Synthèse, monté APRÈS la Vue d'ensemble (manifeste :
 * `screens: [tick('overview'), tick('halal')]`).
 *
 * Depuis F4-a, la saisie du certificateur (`HalalStatusCard`) vit dans le bloc
 * « Statut halal » de la Vue d'ensemble, et seulement là : la Synthèse montait
 * deux fois la même carte sinon. Cet écran ne garde que la présence dans les
 * fonds islamiques US (R14-2), toujours SOUS la saisie du certificateur, jamais
 * à sa place — l'ordre est tenu par celui des écrans au manifeste.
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
        <IslamicFundsCard symbol={upperSymbol} />
      </div>
    </div>
  );
}
