/**
 * Recherche de dépôts bornée par formulaire, rubrique (item) et dates (R19-2),
 * sur `GET /ticker/{s}/filings/search` après le back `#512`.
 *
 * Ce que la mesure du back a tranché (`docs/phase0/recherche-filtree.md` §5) et
 * que l'écran ne doit pas contredire :
 *
 * - **La SEC ignore `items`.** Le tri par rubrique est fait par le back, après
 *   lecture de toutes les pages de la fenêtre : il faut donc des DEUX dates, sans
 *   quoi la route répond 422 `items_need_date_range`. Le formulaire le dit avant
 *   d'envoyer, avec la même règle, au lieu de laisser partir une requête perdue.
 * - **Une lecture peut être incomplète** (`filter.complete` faux : plafond de
 *   pages, total de la SEC non exact). Alors zéro résultat ne veut PAS dire
 *   « aucun dépôt » : il veut dire « aucun dans ce qui a été lu ». Chez JPM,
 *   `424B2` + rubrique 5.02 sur trois ans lit 500 dépôts sur plus de 10 000 et
 *   n'en garde aucun.
 * - **`q` est facultatif dès qu'une borne est posée.** Sans phrase, l'ordre n'est
 *   pas une pertinence : l'écran ne dit « classés par pertinence » que pour la
 *   recherche à phrase seule, l'ancienne.
 *
 * Vérifié par `scripts/check-filings-filtree.mjs`.
 */

import { formatNumber } from './format.js';
import { formatDateShort } from './date.js';

// La forme d'un item de 8-K côté route : `5.02`, `2.02`, `10.01`.
const ITEM = /^\d{1,2}\.\d{2}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

// Tailles servies par le bloc `filter` : une page de 100 résultats de la SEC.
export const SERVER_PAGE = 100;

/** `"5.02, 2.02"` → `["5.02", "2.02"]` ; une entrée vide ne compte pas. */
export function splitItems(raw) {
  return String(raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function validDay(day) {
  if (!DAY.test(day)) return false;
  const d = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === day;
}

/**
 * Les champs du formulaire → les paramètres de la route, ou la phrase qui dit
 * pourquoi on n'envoie rien. Rien n'est inventé : un champ vide ne part pas.
 */
export function buildSearch({ q, form, item, start, end, offset = 0 } = {}) {
  const phrase = (q ?? '').trim();
  const forms = (form ?? '').trim();
  const items = splitItems(item);
  const from = (start ?? '').trim();
  const to = (end ?? '').trim();

  const bad = items.filter((i) => !ITEM.test(i));
  if (bad.length > 0) {
    return {
      ok: false,
      reason: `Rubrique illisible : ${bad.join(', ')}. Écris-la comme 5.02 ou 2.02.`,
    };
  }
  if (Boolean(from) !== Boolean(to)) {
    return { ok: false, reason: 'Donne les deux dates, ou aucune.' };
  }
  if (from && (!validDay(from) || !validDay(to))) {
    return { ok: false, reason: 'Les dates doivent être des jours valides.' };
  }
  if (from && from > to) {
    return { ok: false, reason: 'La date de début est après la date de fin.' };
  }
  if (items.length > 0 && !from) {
    return {
      ok: false,
      reason:
        'Pour filtrer par rubrique, donne les deux dates : la SEC ne sait pas filtrer par rubrique, FinTerminal lit donc tous les dépôts de la période.',
    };
  }
  if (!phrase && !forms && !from) {
    return {
      ok: false,
      reason: 'Écris une phrase, ou choisis un formulaire, ou donne deux dates.',
    };
  }

  const params = {};
  if (phrase) params.q = phrase;
  if (forms) params.forms = forms;
  if (items.length > 0) params.items = items.join(',');
  if (from) {
    params.start = from;
    params.end = to;
  }
  if (offset > 0) params.offset = offset;
  return { ok: true, params, bounded: Boolean(forms || from) };
}

/** Une clé de cache stable pour des paramètres (l'ordre des clés ne compte pas). */
export function searchKey(params) {
  return JSON.stringify(
    Object.keys(params ?? {})
      .sort()
      .map((k) => [k, params[k]])
  );
}

// --- Le bloc `filter` ---------------------------------------------------------

/**
 * Les raisons d'une lecture incomplète, telles que le back les nomme. Une raison
 * inconnue ne reçoit AUCUN libellé : la phrase générale suffit, on n'en invente
 * pas la cause.
 */
export const INCOMPLETE_REASONS = {
  page_cap_reached:
    'le plafond de pages lues par recherche est atteint avant la fin de la période',
  source_count_not_exact:
    'la SEC ne donne pas un total exact pour cette recherche (trop de dépôts)',
  source_returned_fewer_hits:
    'la SEC a rendu moins de dépôts que son propre total',
};

/**
 * Le bloc `filter` de la réponse, lu sans rien recalculer. `null` pour l'ancienne
 * recherche à phrase seule, qui n'en porte pas.
 */
export function filterView(filter) {
  if (!filter || typeof filter !== 'object') return null;
  const byUs = filter.items_filtered_by === 'finterminal';
  const total = filter.source_total ?? null;
  return {
    byUs,
    items: Array.isArray(filter.items) ? filter.items : [],
    // `complete` n'est servi que quand le back a lu la fenêtre lui-même ; sans
    // lecture par item, une page brute n'a pas de « complétude » à annoncer.
    complete: typeof filter.complete === 'boolean' ? filter.complete : null,
    reason: filter.incomplete_reason ?? null,
    reasonLabel: INCOMPLETE_REASONS[filter.incomplete_reason] ?? null,
    scanned: filter.scanned ?? null,
    pagesRead: filter.pages_read ?? null,
    sourceTotal: total && Number.isFinite(total.value) ? total.value : null,
    sourceTotalIsFloor: total?.relation === 'gte',
    offset: filter.offset ?? 0,
    pageSize: filter.page_size ?? SERVER_PAGE,
  };
}

/**
 * La phrase qui dit ce qui a été lu, au-dessus des résultats. Elle est écrite à
 * partir des nombres SERVIS ; elle ne conclut jamais « rien à signaler ».
 */
export function readLine(fv) {
  if (!fv) return null;
  if (!fv.byUs) return null;
  const lus = `${formatNumber(fv.scanned ?? 0, 0)} dépôt${(fv.scanned ?? 0) > 1 ? 's' : ''} lu${(fv.scanned ?? 0) > 1 ? 's' : ''}`;
  const sur =
    fv.sourceTotal === null
      ? ''
      : ` sur ${fv.sourceTotalIsFloor ? 'plus de ' : ''}${formatNumber(fv.sourceTotal, 0)}`;
  if (fv.complete === false) {
    const why = fv.reasonLabel ? ` : ${fv.reasonLabel}` : '';
    return `Lecture incomplète — ${lus}${sur}${why}. Resserre les dates pour tout lire.`;
  }
  return `Période lue en entier — ${lus}${sur}, ${formatNumber(fv.pagesRead ?? 0, 0)} page${(fv.pagesRead ?? 0) > 1 ? 's' : ''} de la SEC.`;
}

/**
 * Le message d'une recherche qui ne rend rien. Incomplète, elle ne dit PAS
 * « aucun dépôt » : c'est la différence entre une absence et une lecture courte.
 */
export function emptyText(fv, { items = [], form = null } = {}) {
  const what = [
    form ? `de formulaire ${form}` : null,
    items.length > 0 ? `portant la rubrique ${items.join(' ou ')}` : null,
  ]
    .filter(Boolean)
    .join(' ');
  if (fv && fv.byUs && fv.complete === false) {
    return {
      title: 'Aucun dépôt trouvé dans ce qui a été lu',
      description: `${readLine(fv)} Ce n’est pas une absence : la lecture s’est arrêtée avant la fin.`,
    };
  }
  return {
    title: what
      ? `Aucun dépôt ${what} sur la période`
      : 'Aucun dépôt ne correspond',
    description:
      fv && fv.byUs
        ? readLine(fv)
        : 'La recherche porte sur les dépôts indexés par EDGAR pour cet émetteur.',
  };
}

/**
 * Le décompte au-dessus d'une recherche bornée. Avec rubrique, c'est ce que le
 * back a gardé parmi ce qu'il a lu — « trouvés dans ce qui a été lu » quand la
 * lecture est incomplète, jamais un total que la période n'a pas garanti.
 */
export function boundedTotalLabel(view) {
  const fv = view?.filter;
  if (!fv) return null;
  const n = view.total;
  const s = n > 1 ? 's' : '';
  if (fv.byUs) {
    return fv.complete === false
      ? `${formatNumber(n, 0)} dépôt${s} trouvé${s} dans ce qui a été lu`
      : `${formatNumber(n, 0)} dépôt${s} sur la période`;
  }
  return `${view.totalIsFloor ? 'plus de ' : ''}${formatNumber(n, 0)} dépôt${s} sur la période`;
}

/** Le texte des résultats d'une page servie par `offset` (recherche sans rubrique). */
export function serverPageLine(fv, total, returned) {
  if (!fv || fv.byUs || returned === 0) return null;
  const first = fv.offset + 1;
  const last = fv.offset + returned;
  return `Résultats ${formatNumber(first, 0)} à ${formatNumber(last, 0)} sur ${formatNumber(total, 0)}`;
}

/** Le texte d'une période, pour le rappel sous le formulaire. */
export function windowText(start, end) {
  if (!start || !end) return null;
  return `du ${formatDateShort(start)} au ${formatDateShort(end)}`;
}
