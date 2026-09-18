import { formatNumber } from '../../utils/format';
import { formatWeight } from '../../utils/marketDiscovery';

/**
 * `weights_sum` — un contrôle d'intégrité gratuit, et il est RENDU.
 *
 * Trois verdicts, et ils ne disent pas la même chose :
 *
 * - `complete` : la somme doit valoir 1 et la vaut (1,000000013 mesuré sur
 *   les onze secteurs). Rien à signaler, mais le chiffre reste lisible.
 * - `incomplete` : la somme s'écarte de 1, donc un secteur manque, et
 *   `missing_sectors` le nomme. Le cas s'est produit en essai — la source a
 *   limité le débit sur un secteur et la réponse est sortie en 200.
 * - `partial_by_design` : la somme NE DOIT PAS valoir 1. Les cinquante
 *   sociétés phares d'un secteur qui en compte 861 pèsent 0,899 du secteur ;
 *   lire cette liste comme le secteur entier surestimerait sa concentration
 *   de 10 points. Le complément est nommé, pas comblé.
 */
export default function WeightsSumControl({ weights, missingSectors = [], basis, label }) {
  if (!weights || weights.kind === 'unknown') return null;

  if (weights.kind === 'partial_by_design') {
    return (
      <p className="text-xxs text-text-tertiary leading-relaxed">
        {label ?? 'Cette liste'} pèse{' '}
        <span className="font-mono font-tabular text-text-secondary">
          {formatWeight(weights.sum)}
        </span>
        {basis ? ` (${basis})` : ''} — les{' '}
        <span className="font-mono font-tabular">{formatWeight(weights.missingShare)}</span>{' '}
        restants sont portés par les autres sociétés, non listées ici. La somme
        ne vaut pas 100 %, et la compléter mentalement surestimerait la
        concentration.
      </p>
    );
  }

  if (weights.kind === 'incomplete') {
    return (
      <p className="text-xxs text-semantic-warning leading-relaxed">
        Contrôle d’intégrité : la somme des poids vaut{' '}
        <span className="font-mono font-tabular">{formatNumber(weights.sum, 6)}</span> au
        lieu de 1 — la vue est incomplète.
        {missingSectors.length > 0 && (
          <> Manquant{missingSectors.length > 1 ? 's' : ''} : {missingSectors.join(', ')}.</>
        )}
      </p>
    );
  }

  return (
    <p className="text-xxs text-text-tertiary">
      Contrôle d’intégrité : somme des poids ={' '}
      <span className="font-mono font-tabular">{formatNumber(weights.sum, 6)}</span>
      {basis ? ` · ${basis}` : ''}
    </p>
  );
}
