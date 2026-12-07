/**
 * La couleur d'une VARIATION : son signe, rien d'autre (F83). Aucune borne : un
 * niveau (ratio, position) n'a pas de teinte, un zéro ou une absence non plus.
 */
export function signTone(value) {
  if (value === null || value === undefined || Number.isNaN(value) || value === 0) return undefined;
  return value > 0 ? 'text-semantic-positive' : 'text-semantic-negative';
}
