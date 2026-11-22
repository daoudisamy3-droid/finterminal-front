/**
 * Ajoute une opacité (deux chiffres hexadécimaux, `'40'`) à une couleur
 * `#RRGGBB`. Une couleur d'une autre forme est rendue telle quelle plutôt que
 * corrompue (`rgba(…)40` ne serait plus une couleur). Module pur, sans React :
 * les checks Node l'importent directement (F3-b2).
 */
export function withAlpha(color, alphaHex) {
  return /^#[0-9A-Fa-f]{6}$/.test(color) ? color + alphaHex : color;
}
