// Largeur du rail UNIVERS (F1-d2). En pixels, pas en pourcentage : une largeur
// choisie par le lecteur ne doit pas bouger quand la fenêtre change de taille.
export const RAIL_MIN_PX = 150;
export const RAIL_MAX_PX = 360;
export const RAIL_COLLAPSED_PX = 36;
export const RAIL_STEP_PX = 16;
export const RAIL_STORAGE_KEY = 'ft.rail';

/**
 * Largeur par défaut : celle de F1-d (14 % de la fenêtre, entre 150 et 260 px),
 * pour qu'un lecteur qui ne touche à rien ne voie aucun changement.
 */
export function defaultRailWidth(viewportWidth) {
  const w = Number(viewportWidth);
  if (!Number.isFinite(w) || w <= 0) return RAIL_MIN_PX;
  return Math.round(Math.min(260, Math.max(RAIL_MIN_PX, w * 0.14)));
}

/** Toute largeur demandée (glissé, flèches, valeur relue) est ramenée dans les bornes. */
export function clampRailWidth(px) {
  const n = Number(px);
  if (!Number.isFinite(n)) return null;
  return Math.round(Math.min(RAIL_MAX_PX, Math.max(RAIL_MIN_PX, n)));
}

/**
 * Relit le choix mémorisé. Une valeur absente, illisible ou d'une autre forme
 * rend la largeur par défaut, dépliée : jamais une largeur inventée.
 */
export function readRailPrefs(storage, viewportWidth) {
  const fallback = { width: defaultRailWidth(viewportWidth), collapsed: false };
  let raw = null;
  try {
    raw = storage?.getItem(RAIL_STORAGE_KEY) ?? null;
  } catch {
    return fallback; // stockage refusé par le navigateur (navigation privée, quota)
  }
  if (!raw) return fallback;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return fallback;
  }
  const width = clampRailWidth(parsed?.width);
  return {
    width: width ?? fallback.width,
    collapsed: parsed?.collapsed === true,
  };
}

/** Mémorise le choix ; un stockage refusé ne casse rien, le choix vaut pour la session. */
export function writeRailPrefs(storage, { width, collapsed }) {
  try {
    storage?.setItem(RAIL_STORAGE_KEY, JSON.stringify({ width: clampRailWidth(width), collapsed: collapsed === true }));
    return true;
  } catch {
    return false;
  }
}

/** Ce qu'une touche fait sur le séparateur du rail (`null` : rien). */
export function railKeyAction(key, width) {
  if (key === 'ArrowLeft') return { width: clampRailWidth(width - RAIL_STEP_PX) };
  if (key === 'ArrowRight') return { width: clampRailWidth(width + RAIL_STEP_PX) };
  if (key === 'Home') return { width: RAIL_MIN_PX };
  if (key === 'End') return { width: RAIL_MAX_PX };
  if (key === 'Enter') return { toggle: true };
  return null;
}
