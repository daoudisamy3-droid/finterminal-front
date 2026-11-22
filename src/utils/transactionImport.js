/**
 * Import Excel des transactions (`POST /portfolio/import`) — F2-g, lot 2 du
 * labo, tâche 8.
 *
 * Logique pure. La route est la SEULE du dépôt qui puisse vider
 * `transactions` (`replace=true`), d'où trois règles lues sur la vraie route
 * (fixture `portfolio_import_2026_11_22.json`, base d'exemple en mémoire) :
 *
 * - un 200 avec `imported: 0` n'est JAMAIS un succès : `errors` rempli =
 *   fichier illisible, `errors` vide = feuille sans ligne ;
 * - un 200 avec `warning` = des transactions sont déjà là, rien n'a été écrit ;
 * - un 400 `import_aborted` = la purge a été annulée, `detail` le dit (« La
 *   table n'a pas été modifiée. ») et se rend tel quel.
 */

/** La feuille lue par le back, et elle seule (`_SHEET` de `portfolio_import.py`). */
export const IMPORT_SHEET = 'Transactions';
export const IMPORT_ACCEPT = '.xlsx,.xls';

/**
 * Le back numérote les lignes depuis 0 SOUS la ligne d'en-têtes (index pandas) :
 * mesuré, le sens « Transfert » posé à la ligne 4 du classeur sort « Ligne 2 ».
 */
export const LINE_NUMBERING_NOTE =
  '« Ligne n » compte à partir de 0 sous la ligne d’en-têtes : la ligne 0 est la ligne 2 du classeur.';

function count(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function strings(v) {
  return Array.isArray(v) ? v.filter((s) => typeof s === 'string') : [];
}

/**
 * `{ kind, … }` d'une réponse de la route.
 * kind ∈ success | already_filled | failed | empty | aborted | refused | malformed.
 */
export function readImportResult(status, body) {
  if (!body || typeof body !== 'object') return { kind: 'malformed' };

  if (status === 400 && body.error === 'import_aborted') {
    return {
      kind: 'aborted',
      detail: typeof body.detail === 'string' ? body.detail : null,
      existing: count(body.existing),
      unreadableRows: count(body.unreadable_rows),
      errors: strings(body.errors),
    };
  }

  // 422 de FastAPI (aucun fichier joint) : liste `detail` lue champ par champ.
  if (status === 422) {
    const detail = Array.isArray(body.detail)
      ? body.detail.map((d) => d?.msg).filter((m) => typeof m === 'string')
      : strings([body.detail]);
    return { kind: 'refused', errors: detail };
  }

  if (status !== 200) return { kind: 'malformed' };

  if (typeof body.warning === 'string') {
    return { kind: 'already_filled', warning: body.warning, existing: count(body.skipped) };
  }

  const imported = count(body.imported);
  if (imported === null) return { kind: 'malformed' };
  const errors = strings(body.errors);

  if (imported === 0) {
    return errors.length > 0 ? { kind: 'failed', errors } : { kind: 'empty' };
  }

  const replaced = Array.isArray(body.replaced) ? body.replaced : [];
  return {
    kind: 'success',
    imported,
    errors,
    unreadableRows: count(body.unreadable_rows),
    replaced,
    replacedCount: count(body.replaced_count),
  };
}

/** Phrase du bandeau de remplacement, sur le nombre SERVI (`skipped`). */
export function replaceWarning(existing) {
  if (existing === null || existing === undefined) {
    return 'Cette action efface toutes les transactions existantes.';
  }
  if (existing === 1) return 'Cette action efface la transaction existante.';
  return `Cette action efface les ${existing} transactions existantes.`;
}

/** Nom du fichier des transactions écrasées, daté du jour de l'import (ISO). */
export function replacedFileName(isoDate) {
  return `transactions-ecrasees-${isoDate}.json`;
}
