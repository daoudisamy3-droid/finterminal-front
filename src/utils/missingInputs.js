/**
 * Les postes qui manquent à un calcul (`missing_inputs`, `inputs_missing`), en
 * français — pour Qualité, Solidité, bandes, rendement et synthèse (F152).
 *
 * Une seule source de mots : la table de l'historique long, déjà tenue complète
 * par `check:non-us`. Les trois libellés de F151 priment, pour que `/dcf` et
 * les autres blocs nomment un même poste de la même façon.
 */
import { CONCEPT_LABELS } from '../components/fundamentals/longHistoryLabels.js';
import { DCF_FILING_LABELS, DERIVED_INPUT_LABELS } from '../components/valuation/labels.js';

const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);

const LABELS = {
  ...Object.fromEntries(Object.entries(CONCEPT_LABELS).map(([k, v]) => [k, lowerFirst(v)])),
  ...DCF_FILING_LABELS,
  ...DERIVED_INPUT_LABELS,
};

/**
 * « capex[2025] » → « investissement (2025) ». L'année rejoint la parenthèse du
 * libellé quand il en a une. Un code sans libellé reste écrit tel quel : le
 * taire cacherait un poste manquant.
 */
function inputLabel(raw) {
  const [, code, year] = String(raw).match(/^(.*?)(?:\[(.+)\])?$/);
  const label = LABELS[code] ?? code;
  if (!year) return label;
  return label.endsWith(')') ? `${label.slice(0, -1)}, ${year})` : `${label} (${year})`;
}

export function missingInputsText(list) {
  if (!Array.isArray(list) || list.length === 0) return null;
  return list.map(inputLabel).join(', ');
}
