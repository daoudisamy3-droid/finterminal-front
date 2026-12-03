import { Info } from 'lucide-react';

/**
 * Les TROIS avertissements servis par le back, rendus plutôt que résumés.
 *
 * 1. **L'univers est AMÉRICAIN.** Un poids de 32,45 % pour la technologie est
 *    celui du marché actions US, jamais celui du monde. Vérifié côté back
 *    plutôt qu'annoncé : sur les 550 sociétés phares des onze secteurs, zéro
 *    symbole à suffixe de place — et SK hynix, société coréenne, y figure
 *    parce que sa cotation est américaine.
 * 2. **Les trois « poids » n'ont pas le même dénominateur**, d'où trois noms
 *    distincts côté back et `weights_sum` comme contrôle d'intégrité.
 * 3. **La source est une API interne non officielle** : ni contrat, ni
 *    version, ni engagement de disponibilité. `source_kind` est un CHAMP
 *    SERVI, pas une note de documentation — un consommateur n'a pas à ouvrir
 *    le dépôt pour l'apprendre.
 *
 * Le `disclaimer` du back est rendu VERBATIM en infobulle : le réécrire
 * créerait deux descriptions divergentes de la même décision.
 */
export default function SourceBanner({
  universeLabel,
  sourceKindLabel,
  disclaimer,
  cached,
  extra,
}) {
  if (!universeLabel && !sourceKindLabel && !disclaimer) return null;
  return (
    <div className="bg-bg-card border border-border rounded-card px-4 py-3 flex items-start gap-2.5">
      <Info size={14} strokeWidth={1.5} className="text-text-tertiary mt-0.5 shrink-0" />
      <div className="min-w-0 space-y-1">
        {universeLabel && (
          <p className="text-xs text-text-secondary leading-relaxed">
            <span className="text-text-primary">Univers :</span> {universeLabel}
          </p>
        )}
        {sourceKindLabel && (
          <p className="text-xxs text-text-tertiary leading-relaxed" title={disclaimer ?? undefined}>
            <span className="text-text-secondary">Source :</span> {sourceKindLabel}
          </p>
        )}
        {extra}
        {cached === false && (
          <p className="text-xxs text-text-tertiary">
            Réponse non mise en cache par le serveur — une vue incomplète n’est
            jamais cachée, sa somme de poids serait fausse pendant tout le
            délai d’expiration.
          </p>
        )}
      </div>
    </div>
  );
}
