/**
 * Un score qui lit un total des dettes RECONSTRUIT, et non publié (F178, back
 * D33). `reconstructed_inputs` nomme le poste et son exercice
 * (`["liabilities[2025]"]` sur EOG, qui ne publie pas ce total) ; vide quand
 * tout est publié — rien ne s'écrit alors. La règle et sa précision mesurée
 * sont servies une fois pour le corps, dans `liabilities_reconstruction`.
 *
 * « Total des dettes » et non « total passif » (le libellé de l'historique
 * long) : en français, le total du passif comprend les fonds propres, et le
 * poste reconstruit les exclut justement.
 */
import { formatPercent } from './format.js';
import { missingInputsText } from './missingInputs.js';

const OWN_LABELS = { liabilities: 'total des dettes' };

function inputText(raw) {
  const m = String(raw).match(/^(.*?)(?:\[(.+)\])?$/);
  const label = OWN_LABELS[m[1]];
  if (!label) return missingInputsText([raw]);
  return m[2] ? `${label} (${m[2]})` : label;
}

/** « total des dettes (2025) recalculé, non publié », ou `null` si la liste est vide. */
export function reconstructedNote(list) {
  if (!Array.isArray(list) || list.length === 0) return null;
  const several = list.length > 1;
  return `${list.map(inputText).join(', ')} recalculé${several ? 's' : ''}, non publié${several ? 's' : ''}`;
}

/**
 * La règle servie et sa précision, en une phrase. Les deux chiffres sont ceux
 * du corps, jamais réécrits ; un bloc absent ou sans formule ne dit rien.
 */
export function reconstructionRuleText(rule) {
  if (!rule || typeof rule.formula !== 'string' || !rule.formula) return null;
  const parts = [`Recalcul : ${rule.formula}.`];
  const within = rule.within_1_percent;
  if (typeof within === 'number' && Number.isFinite(within)) {
    const on = rule.measured_on ? ` (${rule.measured_on})` : '';
    parts.push(
      `Mesuré sur des bilans qui publient aussi le total${on} : à 1 % près du total publié dans ${formatPercent(
        within,
        { withSign: false },
      )} des cas.`,
    );
  }
  return parts.join(' ');
}
