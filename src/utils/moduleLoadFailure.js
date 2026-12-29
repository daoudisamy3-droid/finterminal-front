const MODULE_LOAD_FAILURE = /dynamically imported module|ChunkLoadError|Failed to fetch/;

/**
 * Vrai quand l'erreur est un fichier de code qui n'arrive pas (morceau disparu
 * après un déploiement, réseau coupé), faux pour toute autre exception de rendu.
 * On lit aussi la chaîne des `cause` : un chargeur qui ré-emballe l'échec
 * (Vitest le fait sur un mock en échec) garde le message d'origine en cause.
 */
export function isModuleLoadFailure(error) {
  const parts = [];
  for (let e = error, depth = 0; e && depth < 5; e = e.cause, depth += 1) {
    parts.push(e.name ?? '', e.message ?? '');
  }
  return MODULE_LOAD_FAILURE.test(parts.join(' '));
}
