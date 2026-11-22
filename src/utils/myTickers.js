// Actualités › Mes titres et Dépôts (F2-i, tâche 10 du lot 2 du labo) : la
// liste des titres du lecteur et la règle de chargement progressif. Fonctions
// PURES, vérifiées par `npm run check:my-tickers`.
//
// Le back n'a pas de route agrégée : chaque titre coûte un appel. Ils partent
// donc progressivement, 4 au plus en parallèle, positions d'abord puis liste
// de suivi, et chaque titre s'affiche dès que sa réponse arrive.

export const MAX_PARALLEL = 4;

const clean = (s) => (typeof s === 'string' ? s.trim() : '');

function positionSymbols(summary) {
  const rows = Array.isArray(summary?.open_positions) ? summary.open_positions : [];
  return rows.map((r) => clean(r?.ticker)).filter(Boolean);
}

// La liste de suivi arrive sous sa forme normalisée (`watchlistView` → `rows`)
// ou brute (`items`) : les deux portent `symbol`.
function watchlistSymbols(watchlist) {
  const rows = Array.isArray(watchlist?.rows)
    ? watchlist.rows
    : Array.isArray(watchlist?.items)
      ? watchlist.items
      : [];
  return rows.map((r) => clean(r?.symbol)).filter(Boolean);
}

/**
 * Les titres du lecteur, positions d'abord (ordre servi) puis la liste de
 * suivi, chacun UNE fois. Un titre détenu et suivi est une `position`. La
 * comparaison ignore la casse (le back normalise en majuscules) ; la graphie
 * gardée est celle vue en premier. Deux cotations (AIXA, AIXA.DE) restent deux
 * titres.
 */
export function myTickers(summary, watchlist) {
  const seen = new Set();
  const out = [];
  const add = (symbol, origin) => {
    const k = symbol.toUpperCase();
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ symbol, origin });
  };
  positionSymbols(summary).forEach((s) => add(s, 'position'));
  watchlistSymbols(watchlist).forEach((s) => add(s, 'watchlist'));
  return out;
}

/** Les positions seules (Dépôts), sans doublon, ordre servi. */
export function heldTickers(summary) {
  return myTickers(summary, null).map((t) => t.symbol);
}

const isDone = (s) => s === 'success' || s === 'error';

/**
 * Nombre de requêtes autorisées : une requête i part si
 * i < nombre de requêtes terminées + max. Jamais plus que la liste.
 */
export function enabledUpTo(statuses, max = MAX_PARALLEL) {
  const list = Array.isArray(statuses) ? statuses : [];
  const done = list.filter(isDone).length;
  return Math.min(list.length, done + max);
}

/**
 * Drapeau `enabled` par titre. Même règle que `enabledUpTo`, appliquée aux
 * titres NON terminés dans l'ordre de la liste : un titre déjà servi par le
 * cache (frais) ne prend pas de place, où qu'il soit. Ainsi, au plus `max`
 * requêtes sont actives à la fois, même quand le cache sert des titres dans le
 * désordre.
 */
export function enabledFlags(statuses, max = MAX_PARALLEL) {
  const list = Array.isArray(statuses) ? statuses : [];
  const done = list.filter(isDone).length;
  const slots = enabledUpTo(list, max) - done;
  let rank = 0;
  return list.map((s) => {
    if (isDone(s)) return true;
    const on = rank < slots;
    rank += 1;
    return on;
  });
}

/**
 * L'état d'un titre lu dans le cache TanStack Query (`getQueryState`).
 * `since` est l'instant d'ouverture de la page ; `sticky` dit que ce titre a
 * déjà été vu terminé depuis cette ouverture.
 * - `pending` : une lecture est en cours ;
 * - `success` / `error` : terminé — soit déjà vu terminé (`sticky` : un titre
 *   terminé le RESTE jusqu'au démontage, même devenu périmé, sinon il
 *   reprendrait une place qu'aucune relecture ne libérerait, TanStack ne
 *   relisant pas une requête déjà `enabled`), soit lu depuis l'ouverture, soit,
 *   pour un succès, encore frais au sens du `staleTime` du fil ;
 * - `idle` : rien encore, une donnée périmée lue avant l'ouverture, ou une
 *   ERREUR antérieure à l'ouverture — toutes deux seront relues au montage, et
 *   attendent donc leur place comme les autres.
 */
export function queryProgressStatus(queryState, staleTime, now = Date.now(), since = now, sticky = false) {
  if (!queryState) return 'idle';
  if (queryState.fetchStatus === 'fetching') return 'pending';
  const { status } = queryState;
  if (sticky && (status === 'success' || status === 'error')) return status;
  if (status === 'error') return (queryState.errorUpdatedAt ?? 0) >= since ? 'error' : 'idle';
  if (status === 'success') {
    const at = queryState.dataUpdatedAt ?? 0;
    return now - at < staleTime || at >= since ? 'success' : 'idle';
  }
  return 'idle';
}

/**
 * Le compteur « n titres sur N chargés », accordé sur n (pluriel à partir de
 * 2 : « 1 titre sur 10 chargé », « 3 titres sur 10 chargés »), suivi du nombre
 * de titres en erreur quand il y en a.
 */
export function progressLabel(loaded, total, errors = 0) {
  const plural = loaded >= 2;
  const base = `${loaded} ${plural ? 'titres' : 'titre'} sur ${total} ${plural ? 'chargés' : 'chargé'}`;
  return errors > 0 ? `${base} · ${errors} en erreur` : base;
}
