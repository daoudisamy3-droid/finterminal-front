// Titres récents du rail (F3-f) : fonctions pures, sans état ni stockage.
export const RECENTS_MAX = 8;

const clean = (symbol) => (typeof symbol === 'string' ? symbol.trim().toUpperCase() : '');

/**
 * Ajoute un symbole en tête : majuscules, sans doublon (le titre déjà présent
 * remonte), 8 au plus. Un symbole vide ou non textuel laisse la liste telle quelle.
 */
export function pushRecent(list, symbol) {
  const s = clean(symbol);
  const base = normalizeRecents(list);
  if (!s) return base;
  return [s, ...base.filter((x) => x !== s)].slice(0, RECENTS_MAX);
}

/** Relit une liste venue du stockage : tout ce qui n'est pas un symbole est écarté. */
export function normalizeRecents(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const item of list) {
    const s = clean(item);
    if (s && !out.includes(s)) out.push(s);
    if (out.length === RECENTS_MAX) break;
  }
  return out;
}
